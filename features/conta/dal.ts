import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import prisma, { type Db } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { NotFoundError, RuleViolationError } from "@/lib/errors";
import type { Actor } from "@/lib/session";
import {
  EXCLUSAO_IDENTIFIER_PREFIX,
  EXCLUSAO_LINK_VALIDADE_MS,
  exclusaoIdentifier,
  exclusaoUrl,
} from "./domain/exclusao";
import {
  TORNEIOS_EM_ANDAMENTO_MENSAGEM,
  anonymizeUser,
  listTorneiosCriadosEmAndamento,
} from "./internal";
import type { ConfirmacaoExclusaoDTO, ExclusaoContaDTO } from "./types";

const LINK_INVALIDO_MENSAGEM = "Link de exclusão inválido ou expirado. Peça um novo.";
const TENTATIVAS_JANELA_MS = 60 * 1000;

async function consumeTentativa(key: string, max: number) {
  const agora = BigInt(Date.now());
  const inicioDaJanela = agora - BigInt(TENTATIVAS_JANELA_MS);
  const [linha] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "rate_limit" ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${agora})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "rate_limit"."lastRequest" < ${inicioDaJanela} THEN 1 ELSE "rate_limit"."count" + 1 END,
      "lastRequest" = CASE WHEN "rate_limit"."lastRequest" < ${inicioDaJanela} THEN ${agora} ELSE "rate_limit"."lastRequest" END
    RETURNING "count"
  `;
  if (!linha || linha.count > max) {
    throw new RuleViolationError("Muitas tentativas. Aguarde um minuto e tente de novo.");
  }
}

async function senhaDaConta(userId: string): Promise<string | null> {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: "credential", password: { not: null } },
    select: { password: true },
  });
  return account?.password ?? null;
}

async function linkValido(userId: string, token: string, db: Db = prisma): Promise<boolean> {
  const verificacao = await db.verification.findFirst({
    where: { identifier: exclusaoIdentifier(token), value: userId, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  return verificacao !== null;
}

export async function getExclusaoConta(actor: Actor): Promise<ExclusaoContaDTO> {
  const [hash, torneiosEmAndamento] = await Promise.all([
    senhaDaConta(actor.userId),
    listTorneiosCriadosEmAndamento(actor.userId),
  ]);
  return { temSenha: hash !== null, torneiosEmAndamento };
}

export async function getConfirmacaoExclusao(
  actor: Actor,
  token: string,
): Promise<ConfirmacaoExclusaoDTO> {
  const [valido, torneiosEmAndamento] = await Promise.all([
    linkValido(actor.userId, token),
    listTorneiosCriadosEmAndamento(actor.userId),
  ]);
  return { linkValido: valido, torneiosEmAndamento };
}

export async function deleteAccount(actor: Actor, password: string): Promise<void> {
  await consumeTentativa(`excluir-conta|${actor.userId}`, 5);

  const hash = await senhaDaConta(actor.userId);
  if (!hash) {
    throw new RuleViolationError("Sua conta não tem senha. Peça o link de confirmação por e-mail.");
  }
  const context = await auth.$context;
  if (!(await context.password.verify({ hash, password }))) {
    throw new RuleViolationError("Senha incorreta.");
  }

  await anonymizeUser(actor.userId);
}

export async function requestAccountDeletion(actor: Actor): Promise<void> {
  await consumeTentativa(`excluir-conta-link|${actor.userId}`, 3);

  if (await senhaDaConta(actor.userId)) {
    throw new RuleViolationError("Confirme a exclusão com a sua senha.");
  }
  if ((await listTorneiosCriadosEmAndamento(actor.userId)).length > 0) {
    throw new RuleViolationError(TORNEIOS_EM_ANDAMENTO_MENSAGEM);
  }
  const user = await prisma.user.findUnique({
    where: { id: actor.userId },
    select: { email: true },
  });
  if (!user) throw new NotFoundError("Usuário não encontrado");
  const baseUrl = process.env.BETTER_AUTH_URL;
  if (!baseUrl) throw new Error("BETTER_AUTH_URL não configurada.");

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.verification.deleteMany({
      where: { value: actor.userId, identifier: { startsWith: EXCLUSAO_IDENTIFIER_PREFIX } },
    }),
    prisma.verification.create({
      data: {
        id: randomUUID(),
        identifier: exclusaoIdentifier(token),
        value: actor.userId,
        expiresAt: new Date(Date.now() + EXCLUSAO_LINK_VALIDADE_MS),
      },
    }),
  ]);

  await sendEmail({
    to: user.email,
    subject: "Confirme a exclusão da sua conta - Xeque-Mate",
    text: `Recebemos um pedido para excluir a sua conta no Xeque-Mate. Para confirmar, abra o link abaixo:\n\n${exclusaoUrl(baseUrl, token)}\n\nO link vale por 1 hora. Se não foi você, ignore esta mensagem: nada será excluído.`,
  });
}

export async function confirmAccountDeletion(actor: Actor, token: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (!(await linkValido(actor.userId, token, tx))) throw new NotFoundError(LINK_INVALIDO_MENSAGEM);
    await anonymizeUser(actor.userId, tx);
  });
}
