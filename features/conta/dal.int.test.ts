import { afterEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { emailService, type EmailMessage } from "@/lib/email";
import prisma from "@/lib/prisma";
import { getRankings } from "@/features/ranking/dal";
import { createUser, type TestUser } from "@/test/integration/users";
import {
  confirmarExclusao,
  entrarComEmail,
  excluirConta,
  extrairUrlDoTexto,
  pedirLinkDeExclusao,
} from "@/test/integration/ops/conta";
import {
  aceitarConvite,
  criarTorneio,
  finalizar,
  gerarRodada,
  lancarResultado,
  seedTorneio,
} from "@/test/integration/ops/torneios";
import { getConfirmacaoExclusao, getExclusaoConta } from "./dal";

const TORNEIOS_EM_ANDAMENTO = "Finalize ou exclua os torneios que você criou antes de excluir a conta.";

function capturarEmails() {
  const enviados: EmailMessage[] = [];
  vi.spyOn(emailService, "send").mockImplementation(async (message) => {
    enviados.push(message);
  });
  return enviados;
}

afterEach(() => {
  vi.restoreAllMocks();
});

async function createGoogleUser(name = "Jogador Google"): Promise<TestUser> {
  const user = await createUser(name);
  await prisma.account.updateMany({
    where: { userId: user.id },
    data: { providerId: "google", accountId: `google-${user.id}`, password: null },
  });
  return user;
}

async function lancarTodosOsResultados(criador: TestUser, torneioId: string) {
  const partidas = await prisma.partida.findMany({
    where: { torneioId, blackId: { not: null }, resultado: null },
  });
  for (const partida of partidas) {
    await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");
  }
}

async function darDadosPessoais(user: TestUser) {
  const puzzle = await prisma.puzzle.create({
    data: {
      externalId: `puzzle-${user.id}`,
      fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      moves: "d1d8 g8h7",
      rating: 1500,
      ratingDeviation: 75,
      popularity: 95,
      nbPlays: 5000,
      themes: "mateIn1",
    },
  });
  await prisma.puzzleCompletion.create({ data: { userId: user.id, puzzleId: puzzle.id, type: "daily" } });
  await prisma.puzzleForfeit.create({ data: { userId: user.id, puzzleId: puzzle.id, type: "weekly" } });
  await prisma.userActivityDay.create({ data: { userId: user.id, day: new Date("2026-12-01T00:00:00Z") } });
  await prisma.userAvatar.create({
    data: { userId: user.id, data: new Uint8Array([0xff, 0xd8, 0xff]), contentType: "image/jpeg" },
  });
  await prisma.user.update({ where: { id: user.id }, data: { image: `/api/avatar/${user.id}?v=1` } });
}

async function contarDadosPessoais(userId: string) {
  const where = { where: { userId } };
  return {
    sessoes: await prisma.session.count(where),
    contas: await prisma.account.count(where),
    conquistas: await prisma.userAchievement.count(where),
    diasDeUso: await prisma.userActivityDay.count(where),
    puzzlesResolvidos: await prisma.puzzleCompletion.count(where),
    puzzlesPerdidos: await prisma.puzzleForfeit.count(where),
    historicoDePontos: await prisma.pointsHistory.count(where),
    foto: await prisma.userAvatar.count(where),
  };
}

describe("exclusão de conta com senha", () => {
  it("recusa senha errada ou vazia sem mudar nada", async () => {
    const jogador = await createUser();

    const vazia = await excluirConta(jogador);
    const errada = await excluirConta(jogador, "senha-errada");

    expect(vazia.ok).toBe(false);
    expect(errada.ok).toBe(false);
    expect(errada.ok === false && errada.error.message).toBe("Senha incorreta.");
    const user = await prisma.user.findUniqueOrThrow({ where: { id: jogador.id } });
    expect(user).toMatchObject({ name: jogador.name, email: jogador.email, anonimizadoEm: null });
    expect(await prisma.session.count({ where: { userId: jogador.id } })).toBe(1);
  });

  it("anonimiza a conta, apaga os dados pessoais e mantém os torneios e as partidas dos outros", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(3);
    const [removido, outro] = convidados;
    await gerarRodada(criador, torneioId);
    await lancarTodosOsResultados(criador, torneioId);
    await finalizar(criador, torneioId);
    await darDadosPessoais(removido);
    const partidasAntes = await prisma.partida.findMany({ where: { torneioId }, orderBy: { id: "asc" } });
    const pontosDosOutros = await prisma.user.findMany({
      where: { id: { in: [criador.id, outro.id] } },
      select: { id: true, points: true },
      orderBy: { id: "asc" },
    });
    expect(await prisma.pointsHistory.count({ where: { userId: removido.id } })).toBe(1);

    expect((await excluirConta(removido, removido.password)).ok).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: removido.id } });
    expect(user).toMatchObject({
      name: "Jogador removido",
      email: `removido-${removido.id}@xeque-mate.invalid`,
      emailVerified: false,
      image: null,
      points: 0,
    });
    expect(user.anonimizadoEm).toBeInstanceOf(Date);
    expect(await contarDadosPessoais(removido.id)).toEqual({
      sessoes: 0,
      contas: 0,
      conquistas: 0,
      diasDeUso: 0,
      puzzlesResolvidos: 0,
      puzzlesPerdidos: 0,
      historicoDePontos: 0,
      foto: 0,
    });
    expect(await prisma.torneio.count({ where: { id: torneioId } })).toBe(1);
    expect(await prisma.participante.count({ where: { torneioId, userId: removido.id } })).toBe(1);
    expect(await prisma.partida.findMany({ where: { torneioId }, orderBy: { id: "asc" } })).toEqual(partidasAntes);
    expect(
      await prisma.user.findMany({
        where: { id: { in: [criador.id, outro.id] } },
        select: { id: true, points: true },
        orderBy: { id: "asc" },
      }),
    ).toEqual(pontosDosOutros);
  });

  it("derruba a sessão e impede entrar de novo", async () => {
    const jogador = await createUser();

    expect((await excluirConta(jogador, jogador.password)).ok).toBe(true);

    expect(await auth.api.getSession({ headers: new Headers({ cookie: jogador.cookie }) })).toBeNull();
    expect((await entrarComEmail(jogador.email, jogador.password)).ok).toBe(false);
  });

  it("recusa quem criou um torneio em andamento e desfaz tudo", async () => {
    const criador = await createUser("Criador");
    const { id: proprio } = await criarTorneio(criador, "Meu torneio");
    const deOutro = await seedTorneio(1);
    await aceitarConvite(criador, deOutro.torneioId);

    expect(await getExclusaoConta({ userId: criador.id })).toEqual({
      temSenha: true,
      torneiosEmAndamento: [{ id: proprio, nome: "Meu torneio" }],
    });
    const recusada = await excluirConta(criador, criador.password);

    expect(recusada.ok === false && recusada.error.message).toBe(TORNEIOS_EM_ANDAMENTO);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: criador.id } })).toMatchObject({
      name: "Criador",
      anonimizadoEm: null,
    });
    expect(
      await prisma.participante.count({ where: { torneioId: deOutro.torneioId, userId: criador.id } }),
    ).toBe(1);

    await finalizar(criador, proprio);
    expect((await excluirConta(criador, criador.password)).ok).toBe(true);
    expect(await prisma.torneio.count({ where: { id: proprio } })).toBe(1);
  });

  it("sai dos torneios dos outros sem confrontos e continua nos que já têm confrontos", async () => {
    const jogador = await createUser("Jogador");
    const aberto = await seedTorneio(2);
    const emDisputa = await seedTorneio(2);
    await aceitarConvite(jogador, aberto.torneioId);
    await aceitarConvite(jogador, emDisputa.torneioId);
    await gerarRodada(emDisputa.criador, emDisputa.torneioId);

    expect((await excluirConta(jogador, jogador.password)).ok).toBe(true);

    expect(await prisma.participante.count({ where: { torneioId: aberto.torneioId } })).toBe(2);
    expect(
      await prisma.participante.count({ where: { torneioId: aberto.torneioId, userId: jogador.id } }),
    ).toBe(0);
    expect(
      await prisma.participante.count({ where: { torneioId: emDisputa.torneioId, userId: jogador.id } }),
    ).toBe(1);
  });

  it("não dá pontos nem conquistas a quem foi anonimizado quando o torneio é finalizado depois", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(3);
    const [removido] = convidados;
    await gerarRodada(criador, torneioId);
    await lancarTodosOsResultados(criador, torneioId);

    expect((await excluirConta(removido, removido.password)).ok).toBe(true);
    await finalizar(criador, torneioId);

    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(2);
    expect(await prisma.pointsHistory.count({ where: { userId: removido.id } })).toBe(0);
    expect(await prisma.userAchievement.count({ where: { userId: removido.id } })).toBe(0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: removido.id } })).points).toBe(0);
  });

  it("tira a pessoa dos rankings", async () => {
    const ativo = await createUser("Ativo");
    const removido = await createUser("Removido");

    expect((await excluirConta(removido, removido.password)).ok).toBe(true);

    const { allTime, weekly, monthly } = await getRankings({ userId: ativo.id });
    expect(allTime.map((item) => item.name)).toEqual(["Ativo"]);
    expect(weekly).toEqual([]);
    expect(monthly).toEqual([]);
  });

  it("bloqueia depois de 5 tentativas em um minuto", async () => {
    const jogador = await createUser();

    for (let i = 0; i < 5; i += 1) {
      const tentativa = await excluirConta(jogador, "senha-errada");
      expect(tentativa.ok === false && tentativa.error.message).toBe("Senha incorreta.");
    }
    const bloqueada = await excluirConta(jogador, jogador.password);

    expect(bloqueada.ok === false && bloqueada.error.message).toBe(
      "Muitas tentativas. Aguarde um minuto e tente de novo.",
    );
    expect((await prisma.user.findUniqueOrThrow({ where: { id: jogador.id } })).anonimizadoEm).toBeNull();
  });
});

describe("exclusão de conta sem senha (Google)", () => {
  it("não aceita senha e pede o link por e-mail", async () => {
    const jogador = await createGoogleUser();

    expect(await getExclusaoConta({ userId: jogador.id })).toEqual({
      temSenha: false,
      torneiosEmAndamento: [],
    });
    const recusada = await excluirConta(jogador, "qualquer-senha");

    expect(recusada.ok === false && recusada.error.message).toBe(
      "Sua conta não tem senha. Peça o link de confirmação por e-mail.",
    );
  });

  it("exclui só com o link enviado ao e-mail da conta, uma vez", async () => {
    const jogador = await createGoogleUser();
    const outro = await createGoogleUser("Outro");
    const enviados = capturarEmails();

    expect((await pedirLinkDeExclusao(jogador)).ok).toBe(true);
    expect(enviados).toHaveLength(1);
    expect(enviados[0]?.to).toBe(jogador.email);
    const url = new URL(extrairUrlDoTexto(enviados[0]!.text));
    expect(url.origin + url.pathname).toBe("http://localhost:3000/userSettings/account-delete/confirmar");
    const token = url.searchParams.get("token") ?? "";
    expect((await prisma.user.findUniqueOrThrow({ where: { id: jogador.id } })).anonimizadoEm).toBeNull();

    expect(await getConfirmacaoExclusao({ userId: jogador.id }, token)).toEqual({
      linkValido: true,
      torneiosEmAndamento: [],
    });
    expect((await getConfirmacaoExclusao({ userId: outro.id }, token)).linkValido).toBe(false);
    expect((await confirmarExclusao(jogador, "token-errado")).ok).toBe(false);
    expect((await confirmarExclusao(outro, token)).ok).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: outro.id } })).anonimizadoEm).toBeNull();

    expect((await confirmarExclusao(jogador, token)).ok).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: jogador.id } });
    expect(user.name).toBe("Jogador removido");
    expect(user.anonimizadoEm).toBeInstanceOf(Date);
    expect(await prisma.account.count({ where: { userId: jogador.id } })).toBe(0);
    expect(await prisma.verification.count({ where: { value: jogador.id } })).toBe(0);

    expect((await confirmarExclusao(jogador, token)).ok).toBe(false);
  });

  it("recusa link expirado ou substituído por um pedido novo", async () => {
    const jogador = await createGoogleUser();
    const enviados = capturarEmails();
    await pedirLinkDeExclusao(jogador);
    await pedirLinkDeExclusao(jogador);
    const [primeiro, segundo] = enviados.map(
      (email) => new URL(extrairUrlDoTexto(email.text)).searchParams.get("token") ?? "",
    );

    expect((await confirmarExclusao(jogador, primeiro)).ok).toBe(false);

    await prisma.verification.updateMany({
      where: { value: jogador.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await getConfirmacaoExclusao({ userId: jogador.id }, segundo)).linkValido).toBe(false);
    expect((await confirmarExclusao(jogador, segundo)).ok).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: jogador.id } })).anonimizadoEm).toBeNull();
  });

  it("não manda link para quem tem senha nem para quem criou torneio em andamento", async () => {
    const comSenha = await createUser();
    const criador = await createGoogleUser("Criador");
    await criarTorneio(criador);
    const enviados = capturarEmails();

    const comSenhaResultado = await pedirLinkDeExclusao(comSenha);
    const criadorResultado = await pedirLinkDeExclusao(criador);

    expect(comSenhaResultado.ok === false && comSenhaResultado.error.message).toBe(
      "Confirme a exclusão com a sua senha.",
    );
    expect(criadorResultado.ok === false && criadorResultado.error.message).toBe(TORNEIOS_EM_ANDAMENTO);
    expect(enviados).toHaveLength(0);
  });
});
