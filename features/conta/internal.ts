import "server-only";
import prisma, { withTransaction, type Db } from "@/lib/prisma";
import { ConflictError, RuleViolationError } from "@/lib/errors";
import { leaveTorneiosSemConfrontos } from "@/features/torneios/internal";
import { NOME_ANONIMIZADO, emailAnonimizado } from "./domain/exclusao";
import type { TorneioEmAndamentoDTO } from "./types";

export const TORNEIOS_EM_ANDAMENTO_MENSAGEM =
  "Finalize ou exclua os torneios que você criou antes de excluir a conta.";

export async function listTorneiosCriadosEmAndamento(
  userId: string,
  db: Db = prisma,
): Promise<TorneioEmAndamentoDTO[]> {
  return db.torneio.findMany({
    where: { criadorId: userId, finalizado: false },
    orderBy: { createdAt: "asc" },
    select: { id: true, nome: true },
  });
}

export async function anonymizeUser(userId: string, tx?: Db): Promise<void> {
  await withTransaction(tx, async (db) => {
    await leaveTorneiosSemConfrontos(userId, db);
    await db.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;

    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { anonimizadoEm: true },
    });
    if (user.anonimizadoEm) throw new ConflictError("Esta conta já foi excluída.");

    if ((await listTorneiosCriadosEmAndamento(userId, db)).length > 0) {
      throw new RuleViolationError(TORNEIOS_EM_ANDAMENTO_MENSAGEM);
    }

    await db.userAchievement.deleteMany({ where: { userId } });
    await db.userActivityDay.deleteMany({ where: { userId } });
    await db.puzzleCompletion.deleteMany({ where: { userId } });
    await db.puzzleForfeit.deleteMany({ where: { userId } });
    await db.pointsHistory.deleteMany({ where: { userId } });
    await db.userAvatar.deleteMany({ where: { userId } });
    await db.session.deleteMany({ where: { userId } });
    await db.account.deleteMany({ where: { userId } });
    await db.verification.deleteMany({ where: { value: userId } });
    await db.user.update({
      where: { id: userId },
      data: {
        name: NOME_ANONIMIZADO,
        email: emailAnonimizado(userId),
        emailVerified: false,
        image: null,
        points: 0,
        anonimizadoEm: new Date(),
      },
    });
  });
}
