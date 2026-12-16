import { describe, expect, it } from "vitest";
import prisma from "@/lib/prisma";
import { ConflictError, ForbiddenError, NotFoundError, RuleViolationError } from "@/lib/errors";
import { createUser, createUsers, type TestUser } from "@/test/integration/users";
import {
  criarTorneio,
  finalizar,
  gerarRodada,
  lancarResultado,
  seedTorneio,
} from "@/test/integration/ops/torneios";
import {
  acceptConvite,
  createTorneio,
  deleteRodadas,
  deleteTorneio,
  getConvite,
  getTorneio,
  getTorneioParaEdicao,
  listTorneios,
  removeParticipante,
  updateTorneio,
} from "./dal";

describe("convite", () => {
  it("mostra o torneio aberto a quem tem o link", async () => {
    const { torneioId } = await seedTorneio(1);
    const convidado = await createUser("Convidado");

    const convite = await getConvite({ userId: convidado.id }, torneioId);

    expect(convite).toEqual({ id: torneioId, nome: "Torneio de teste", data: expect.any(Date) });
  });

  it("recusa torneio inexistente, finalizado ou com confrontos gerados", async () => {
    const convidado = await createUser("Convidado");
    const actor = { userId: convidado.id };
    const finalizado = await seedTorneio(1);
    await prisma.torneio.update({ where: { id: finalizado.torneioId }, data: { finalizado: true } });
    const emDisputa = await seedTorneio(2);
    await gerarRodada(emDisputa.criador, emDisputa.torneioId);

    await expect(getConvite(actor, "5b0f8c9e-2f7e-4c55-9a4f-1b2c3d4e5f60")).rejects.toBeInstanceOf(NotFoundError);
    await expect(getConvite(actor, finalizado.torneioId)).rejects.toThrow("Torneio já finalizado");
    await expect(getConvite(actor, emDisputa.torneioId)).rejects.toThrow("Confrontos já foram gerados");

    await expect(acceptConvite(actor, finalizado.torneioId)).rejects.toBeInstanceOf(ConflictError);
    await expect(acceptConvite(actor, emDisputa.torneioId)).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.participante.count({ where: { userId: convidado.id } })).toBe(0);
  });

  it("inscreve o convidado uma vez só, mesmo aceitando de novo", async () => {
    const { torneioId } = await seedTorneio(1);
    const convidado = await createUser("Convidado");

    await acceptConvite({ userId: convidado.id }, torneioId);
    await expect(acceptConvite({ userId: convidado.id }, torneioId)).rejects.toBeInstanceOf(ConflictError);

    const inscricoes = await prisma.participante.count({
      where: { torneioId, userId: convidado.id },
    });
    expect(inscricoes).toBe(1);
  });

  it("inscreve uma vez só com aceites simultâneos", async () => {
    const { torneioId } = await seedTorneio(1);
    const convidado = await createUser("Convidado");

    const resultados = await Promise.allSettled(
      Array.from({ length: 5 }, () => acceptConvite({ userId: convidado.id }, torneioId)),
    );

    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.participante.count({ where: { torneioId, userId: convidado.id } })).toBe(1);
  });

  it("recusa um id que não existe sem gravar nada", async () => {
    const convidado = await createUser("Convidado");

    await expect(acceptConvite({ userId: convidado.id }, "nao-e-uuid")).rejects.toBeInstanceOf(NotFoundError);

    expect(await prisma.participante.count({ where: { userId: convidado.id } })).toBe(0);
  });

  it("limita a 5 torneios em andamento de outras pessoas", async () => {
    const criadores = await createUsers(6, "Criador");
    const convidado = await createUser("Convidado");
    const torneios: string[] = [];
    for (const criador of criadores) {
      torneios.push((await criarTorneio(criador)).id);
    }

    for (const torneioId of torneios.slice(0, 5)) {
      await acceptConvite({ userId: convidado.id }, torneioId);
    }
    await expect(acceptConvite({ userId: convidado.id }, torneios[5])).rejects.toBeInstanceOf(RuleViolationError);

    const inscritos = await prisma.participante.findMany({
      where: { userId: convidado.id },
      select: { torneioId: true },
    });
    expect(inscritos).toHaveLength(5);
    expect(inscritos.map((i) => i.torneioId)).not.toContain(torneios[5]);
  });

  it("torneios finalizados e os criados pela pessoa não contam no limite", async () => {
    const criadores = await createUsers(6, "Criador");
    const convidado = await createUser("Convidado");
    const torneios: string[] = [];
    for (const criador of criadores) {
      torneios.push((await criarTorneio(criador)).id);
    }
    await criarTorneio(convidado, "Torneio do convidado");
    for (const torneioId of torneios.slice(0, 5)) {
      await acceptConvite({ userId: convidado.id }, torneioId);
    }
    await prisma.torneio.update({ where: { id: torneios[0] }, data: { finalizado: true } });

    await acceptConvite({ userId: convidado.id }, torneios[5]);

    expect(await prisma.participante.count({ where: { userId: convidado.id, torneioId: torneios[5] } })).toBe(1);
  });

  it("devolve as conquistas desbloqueadas ao entrar", async () => {
    const { torneioId } = await seedTorneio(1);
    const convidado = await createUser("Convidado");

    const conquistas = await acceptConvite({ userId: convidado.id }, torneioId);

    const gravadas = await prisma.userAchievement.findMany({
      where: { userId: convidado.id },
      select: { achievementId: true },
    });
    expect(conquistas.length).toBeGreaterThan(0);
    expect(conquistas.map((c) => c.id).sort()).toEqual(gravadas.map((g) => g.achievementId).sort());
  });
});

describe("página do torneio", () => {
  it("mostra participantes, rodadas e classificação a qualquer pessoa logada", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    const visitante = await createUser("Visitante");
    await gerarRodada(criador, torneioId);
    const partida = await prisma.partida.findFirstOrThrow({ where: { torneioId } });
    await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");

    const torneio = await getTorneio({ userId: visitante.id }, torneioId);

    expect(torneio).toMatchObject({
      id: torneioId,
      nome: "Torneio de teste",
      modo: "Blitz",
      descricao: null,
      finalizado: false,
      criadorId: criador.id,
    });
    expect(torneio.participantes.map((p) => p.userId)).toEqual([criador.id, convidados[0].id]);
    expect(torneio.participantes.map((p) => p.nome)).toEqual(["Criador", "Convidado 1"]);
    expect(torneio.rodadas).toHaveLength(1);
    expect(torneio.rodadas[0].rodada).toBe(1);
    expect(torneio.rodadas[0].partidas).toEqual([
      expect.objectContaining({ id: partida.id, resultado: "WHITE_WIN" }),
    ]);

    const [vencedor, perdedor] = torneio.classificacao;
    expect(vencedor).toMatchObject({
      id: partida.whiteId,
      posicao: 1,
      pontos: 1,
      partidas: 1,
      vitorias: 1,
      derrotas: 0,
      buchholz: 0,
      sonnebornBerger: 0,
    });
    expect(perdedor).toMatchObject({
      id: partida.blackId,
      posicao: 2,
      pontos: 0,
      derrotas: 1,
      buchholz: 1,
      sonnebornBerger: 0,
    });
  });

  it("mostra o bye como partida sem adversário", async () => {
    const { criador, torneioId } = await seedTorneio(3);
    await gerarRodada(criador, torneioId);

    const torneio = await getTorneio({ userId: criador.id }, torneioId);

    const partidas = torneio.rodadas[0].partidas;
    expect(partidas).toHaveLength(2);
    expect(partidas.filter((p) => p.black === null)).toEqual([
      expect.objectContaining({ resultado: "WHITE_WIN" }),
    ]);
  });

  it("traz a foto de cada participante nas listas, nas partidas e na classificação", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    const foto = `/api/avatar/${criador.id}?v=1`;
    await prisma.user.update({ where: { id: criador.id }, data: { image: foto } });
    await gerarRodada(criador, torneioId);

    const torneio = await getTorneio({ userId: criador.id }, torneioId);

    const fotos = Object.fromEntries(torneio.participantes.map((p) => [p.userId, p.image]));
    expect(fotos).toEqual({ [criador.id]: foto, [convidados[0].id]: null });
    const [partida] = torneio.rodadas[0].partidas;
    expect([partida.white, partida.black].map((j) => j?.image).sort()).toEqual([foto, null].sort());
    expect(torneio.classificacao.map((c) => fotos[c.userId])).toEqual(torneio.classificacao.map((c) => c.image));
  });

  it("não expõe o e-mail dos participantes", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);

    const torneio = JSON.stringify(await getTorneio({ userId: criador.id }, torneioId));

    expect(torneio).not.toContain(criador.email);
    expect(torneio).not.toContain(convidados[0].email);
  });

  it("recusa torneio inexistente", async () => {
    const visitante = await createUser("Visitante");

    await expect(
      getTorneio({ userId: visitante.id }, "5b0f8c9e-2f7e-4c55-9a4f-1b2c3d4e5f60"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("edição", () => {
  const novosDados = {
    nome: "Torneio renomeado",
    data: new Date(2099, 5, 20),
    modo: "Rapid" as const,
    descricao: "Rodadas às 19h",
  };

  it("o criador edita nome, data, modo e descrição", async () => {
    const { criador, torneioId } = await seedTorneio(1);

    await updateTorneio({ userId: criador.id }, torneioId, novosDados);

    const torneio = await prisma.torneio.findUniqueOrThrow({
      where: { id: torneioId },
      select: { nome: true, data: true, modo: true, descricao: true },
    });
    expect(torneio).toEqual(novosDados);
    expect(await getTorneioParaEdicao({ userId: criador.id }, torneioId)).toEqual({
      id: torneioId,
      nome: "Torneio renomeado",
      data: "2099-06-20",
      modo: "Rapid",
      descricao: "Rodadas às 19h",
    });
  });

  it("só o criador edita", async () => {
    const { convidados, torneioId } = await seedTorneio(2);
    const convidado = { userId: convidados[0].id };

    await expect(getTorneioParaEdicao(convidado, torneioId)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateTorneio(convidado, torneioId, novosDados)).rejects.toBeInstanceOf(ForbiddenError);

    const torneio = await prisma.torneio.findUniqueOrThrow({ where: { id: torneioId } });
    expect(torneio.nome).toBe("Torneio de teste");
  });

  it("torneio finalizado continua editável", async () => {
    const { criador, torneioId } = await seedTorneio(1);
    await prisma.torneio.update({ where: { id: torneioId }, data: { finalizado: true } });

    await updateTorneio({ userId: criador.id }, torneioId, novosDados);

    const torneio = await prisma.torneio.findUniqueOrThrow({ where: { id: torneioId } });
    expect(torneio).toMatchObject({ nome: "Torneio renomeado", finalizado: true });
  });

  it("traduz o modo antigo em português para o formulário", async () => {
    const { criador, torneioId } = await seedTorneio(1);
    await prisma.torneio.update({ where: { id: torneioId }, data: { modo: "Clássico", descricao: null } });

    const torneio = await getTorneioParaEdicao({ userId: criador.id }, torneioId);

    expect(torneio).toMatchObject({ modo: "Classic", descricao: "", data: "2099-01-01" });
  });

  it("recusa torneio inexistente", async () => {
    const criador = await createUser("Criador");
    const inexistente = "5b0f8c9e-2f7e-4c55-9a4f-1b2c3d4e5f60";

    await expect(getTorneioParaEdicao({ userId: criador.id }, inexistente)).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateTorneio({ userId: criador.id }, inexistente, novosDados)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

async function placar(participanteId: string) {
  const { torneioId, userId } = await prisma.participante.findUniqueOrThrow({ where: { id: participanteId } });
  const { classificacao } = await getTorneio({ userId }, torneioId);
  const { pontos, vitorias, derrotas, empates, partidas } = classificacao.find((c) => c.id === participanteId)!;
  return { pontos, vitorias, derrotas, empates, partidas };
}

async function partidaComDoisJogadores(torneioId: string) {
  return prisma.partida.findFirstOrThrow({
    where: { torneioId, blackId: { not: null } },
  });
}

const placarZerado = { pontos: 0, vitorias: 0, derrotas: 0, empates: 0, partidas: 0 };

describe("rodadas", () => {
  it("só o criador gera os confrontos", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);

    await expect(gerarRodada(convidados[0], torneioId)).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(0);

    await gerarRodada(criador, torneioId);
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(1);
  });

  it("o bye vale uma vitória na classificação", async () => {
    const { criador, torneioId } = await seedTorneio(3);

    expect(await gerarRodada(criador, torneioId)).toEqual([1]);

    const [bye] = await prisma.partida.findMany({ where: { torneioId, blackId: null } });
    expect(bye.resultado).toBe("WHITE_WIN");
    expect(await placar(bye.whiteId)).toEqual({ pontos: 1, vitorias: 1, derrotas: 0, empates: 0, partidas: 1 });
  });

  it("só gera a próxima rodada depois de lançados os resultados da atual", async () => {
    const { criador, torneioId } = await seedTorneio(4);
    await gerarRodada(criador, torneioId);
    const [primeira, segunda] = await prisma.partida.findMany({ where: { torneioId }, orderBy: { createdAt: "asc" } });
    await lancarResultado(criador, torneioId, primeira.id, "WHITE_WIN");

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow(
      "Lance todos os resultados da rodada 1 antes de gerar a próxima",
    );
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(2);

    await lancarResultado(criador, torneioId, segunda.id, "BLACK_WIN");
    expect(await gerarRodada(criador, torneioId)).toEqual([2]);
  });

  it("pareia a segunda rodada pela classificação: vencedores contra vencedores", async () => {
    const { criador, torneioId } = await seedTorneio(4);
    await gerarRodada(criador, torneioId);
    const primeiraRodada = await prisma.partida.findMany({ where: { torneioId } });
    for (const partida of primeiraRodada) await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");
    const vencedores = primeiraRodada.map((p) => p.whiteId).sort();

    await gerarRodada(criador, torneioId);

    const segundaRodada = await prisma.partida.findMany({ where: { torneioId, rodada: 2 } });
    expect(segundaRodada).toHaveLength(2);
    expect(segundaRodada.some((p) => [p.whiteId, p.blackId].sort().join() === vencedores.join())).toBe(true);
  });

  it("recusa a rodada quando não há confronto sem repetir", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    await lancarResultado(criador, torneioId, (await partidaComDoisJogadores(torneioId)).id, "DRAW");

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow(
      "Não há mais confrontos possíveis sem repetir adversário ou bye",
    );
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(1);
  });

  it("com três jogadores, cada um recebe um bye e ninguém se repete em três rodadas", async () => {
    const { criador, torneioId } = await seedTorneio(3);
    for (let rodada = 1; rodada <= 3; rodada += 1) {
      await gerarRodada(criador, torneioId);
      const pendente = await prisma.partida.findFirstOrThrow({ where: { torneioId, rodada, blackId: { not: null } } });
      await lancarResultado(criador, torneioId, pendente.id, "DRAW");
    }

    const partidas = await prisma.partida.findMany({ where: { torneioId } });
    const byes = partidas.filter((p) => !p.blackId).map((p) => p.whiteId);
    expect(new Set(byes).size).toBe(3);
    const confrontos = partidas.filter((p) => p.blackId).map((p) => [p.whiteId, p.blackId].sort().join());
    expect(new Set(confrontos).size).toBe(3);
  });

  it("exige ao menos 2 participantes", async () => {
    const { criador, torneioId } = await seedTorneio(1);

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow("É necessário ao menos 2 participantes");
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(0);
  });

  it("não gera confrontos em torneio finalizado", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await prisma.torneio.update({ where: { id: torneioId }, data: { finalizado: true } });

    await expect(gerarRodada(criador, torneioId)).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(0);
  });

  it("excluir os confrontos apaga as partidas e zera o placar", async () => {
    const { criador, torneioId } = await seedTorneio(3);
    await gerarRodada(criador, torneioId);
    await lancarResultado(criador, torneioId, (await partidaComDoisJogadores(torneioId)).id, "DRAW");

    await deleteRodadas({ userId: criador.id }, torneioId);

    expect(await prisma.partida.count({ where: { torneioId } })).toBe(0);
    const participantes = await prisma.participante.findMany({ where: { torneioId }, select: { id: true } });
    for (const { id } of participantes) {
      expect(await placar(id)).toEqual(placarZerado);
    }
  });

  it("só o criador exclui os confrontos, e nunca de torneio finalizado", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);

    await expect(deleteRodadas({ userId: convidados[0].id }, torneioId)).rejects.toBeInstanceOf(ForbiddenError);
    await prisma.torneio.update({ where: { id: torneioId }, data: { finalizado: true } });
    await expect(deleteRodadas({ userId: criador.id }, torneioId)).rejects.toBeInstanceOf(ConflictError);

    expect(await prisma.partida.count({ where: { torneioId } })).toBe(1);
  });
});

describe("todos contra todos", () => {
  const confronto = (p: { whiteId: string; blackId: string | null }) => [p.whiteId, p.blackId].sort().join();

  it("gera todas as rodadas de uma vez, com cada um enfrentando todos os outros uma vez", async () => {
    const { criador, torneioId } = await seedTorneio(4, "TODOS_CONTRA_TODOS");

    expect(await gerarRodada(criador, torneioId)).toEqual([1, 2, 3]);

    const partidas = await prisma.partida.findMany({ where: { torneioId } });
    expect(partidas).toHaveLength(6);
    expect(new Set(partidas.map(confronto)).size).toBe(6);
    expect(partidas.every((p) => p.blackId && p.resultado === null)).toBe(true);
    for (const rodada of [1, 2, 3]) {
      const jogadores = partidas.filter((p) => p.rodada === rodada).flatMap((p) => [p.whiteId, p.blackId]);
      expect(new Set(jogadores).size).toBe(4);
    }
  });

  it("com número ímpar, cada um folga uma rodada, e a folga vale uma vitória", async () => {
    const { criador, torneioId } = await seedTorneio(5, "TODOS_CONTRA_TODOS");

    expect(await gerarRodada(criador, torneioId)).toEqual([1, 2, 3, 4, 5]);

    const partidas = await prisma.partida.findMany({ where: { torneioId } });
    const byes = partidas.filter((p) => !p.blackId);
    expect(byes.map((p) => p.rodada).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(byes.map((p) => p.whiteId)).size).toBe(5);
    expect(byes.every((p) => p.resultado === "WHITE_WIN")).toBe(true);
    const confrontos = partidas.filter((p) => p.blackId).map(confronto);
    expect(new Set(confrontos).size).toBe(10);
  });

  it("não gera mais rodadas depois de geradas, mas gera de novo depois de excluídas", async () => {
    const { criador, torneioId } = await seedTorneio(3, "TODOS_CONTRA_TODOS");
    await gerarRodada(criador, torneioId);

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow("Todas as rodadas do torneio já foram geradas");
    expect(await prisma.partida.count({ where: { torneioId } })).toBe(6);

    await deleteRodadas({ userId: criador.id }, torneioId);
    expect(await gerarRodada(criador, torneioId)).toEqual([1, 2, 3]);
  });

  it("aceita resultados em qualquer ordem e vai até a finalização", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(3, "TODOS_CONTRA_TODOS");
    await gerarRodada(criador, torneioId);
    const partidas = await prisma.partida.findMany({
      where: { torneioId, blackId: { not: null } },
      orderBy: { rodada: "desc" },
      include: { white: true, black: true },
    });
    for (const partida of partidas) {
      const criadorDeBrancas = partida.white.userId === criador.id;
      const criadorJoga = criadorDeBrancas || partida.black?.userId === criador.id;
      const resultado = !criadorJoga ? "DRAW" : criadorDeBrancas ? "WHITE_WIN" : "BLACK_WIN";
      await lancarResultado(criador, torneioId, partida.id, resultado);
    }

    await finalizar(criador, torneioId);

    const { classificacao } = await getTorneio({ userId: criador.id }, torneioId);
    const [primeiro, ...demais] = classificacao;
    expect(primeiro).toMatchObject({ userId: criador.id, posicao: 1, pontos: 3 });
    expect(demais.map((c) => [c.posicao, c.pontos])).toEqual([[2, 1.5], [2, 1.5]]);
    expect(demais.map((c) => c.userId).sort()).toEqual(convidados.map((c) => c.id).sort());
    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(3);
  });
});

describe("eliminatória", () => {
  async function fase(torneioId: string, rodada: number) {
    return prisma.partida.findMany({ where: { torneioId, rodada }, orderBy: { mesa: "asc" } });
  }

  async function brancasVencem(criador: TestUser, torneioId: string, rodada: number) {
    for (const partida of await fase(torneioId, rodada)) {
      if (partida.blackId) await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");
    }
  }

  it("completa a primeira fase com byes até a potência de 2, numerando as mesas", async () => {
    const { criador, torneioId } = await seedTorneio(5, "ELIMINATORIA");

    expect(await gerarRodada(criador, torneioId)).toEqual([1]);

    const primeira = await fase(torneioId, 1);
    expect(primeira.map((p) => p.mesa)).toEqual([1, 2, 3, 4]);
    const byes = primeira.filter((p) => !p.blackId);
    expect(byes).toHaveLength(3);
    expect(byes.every((p) => p.resultado === "WHITE_WIN")).toBe(true);
  });

  it("cruza os vencedores mesa a mesa e só gera a fase seguinte com todos os resultados", async () => {
    const { criador, torneioId } = await seedTorneio(4, "ELIMINATORIA");
    await gerarRodada(criador, torneioId);
    const [mesa1, mesa2] = await fase(torneioId, 1);
    await lancarResultado(criador, torneioId, mesa1.id, "BLACK_WIN");

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow(
      "Lance todos os resultados da rodada 1 antes de gerar a próxima",
    );

    await lancarResultado(criador, torneioId, mesa2.id, "WHITE_WIN");
    expect(await gerarRodada(criador, torneioId)).toEqual([2]);
    const [final] = await fase(torneioId, 2);
    expect([final.whiteId, final.blackId].sort()).toEqual([mesa1.blackId, mesa2.whiteId].sort());
  });

  it("empate exige quem avançou no desempate, e quem avançou segue na chave", async () => {
    const { criador, torneioId } = await seedTorneio(4, "ELIMINATORIA");
    await gerarRodada(criador, torneioId);
    const [mesa1, mesa2] = await fase(torneioId, 1);

    await expect(lancarResultado(criador, torneioId, mesa1.id, "DRAW")).rejects.toThrow(
      "Informe quem avançou no desempate",
    );
    const deFora = mesa2.whiteId;
    await expect(lancarResultado(criador, torneioId, mesa1.id, "DRAW", deFora)).rejects.toBeInstanceOf(
      RuleViolationError,
    );
    expect((await prisma.partida.findUniqueOrThrow({ where: { id: mesa1.id } })).resultado).toBeNull();

    await lancarResultado(criador, torneioId, mesa1.id, "DRAW", mesa1.blackId);
    await lancarResultado(criador, torneioId, mesa2.id, "WHITE_WIN");
    await gerarRodada(criador, torneioId);

    const [final] = await fase(torneioId, 2);
    expect([final.whiteId, final.blackId]).toContain(mesa1.blackId);
    expect((await prisma.partida.findUniqueOrThrow({ where: { id: mesa1.id } })).vencedorDesempateId).toBe(
      mesa1.blackId,
    );
  });

  it("trocar o empate por vitória apaga o desempate, e o resultado não muda depois da fase seguinte", async () => {
    const { criador, torneioId } = await seedTorneio(4, "ELIMINATORIA");
    await gerarRodada(criador, torneioId);
    const [mesa1, mesa2] = await fase(torneioId, 1);
    await lancarResultado(criador, torneioId, mesa1.id, "DRAW", mesa1.whiteId);
    await lancarResultado(criador, torneioId, mesa1.id, "BLACK_WIN", mesa1.whiteId);
    expect(await prisma.partida.findUniqueOrThrow({ where: { id: mesa1.id } })).toMatchObject({
      resultado: "BLACK_WIN",
      vencedorDesempateId: null,
    });

    await lancarResultado(criador, torneioId, mesa2.id, "WHITE_WIN");
    await gerarRodada(criador, torneioId);

    await expect(lancarResultado(criador, torneioId, mesa1.id, "WHITE_WIN")).rejects.toThrow(
      "Na eliminatória, o resultado só muda antes de gerar a rodada seguinte",
    );
    expect((await prisma.partida.findUniqueOrThrow({ where: { id: mesa1.id } })).resultado).toBe("BLACK_WIN");
  });

  it("vai até a final e premia campeão, vice, semifinalistas e quem caiu antes", async () => {
    const { criador, torneioId } = await seedTorneio(6, "ELIMINATORIA");
    for (let rodada = 1; rodada <= 3; rodada += 1) {
      await gerarRodada(criador, torneioId);
      await brancasVencem(criador, torneioId, rodada);
    }

    await expect(gerarRodada(criador, torneioId)).rejects.toThrow("A final já foi disputada: finalize o torneio");

    await finalizar(criador, torneioId);
    const [final] = await fase(torneioId, 3);
    const campeao = await prisma.participante.findUniqueOrThrow({ where: { id: final.whiteId } });
    const premios = await prisma.pointsHistory.findMany({ where: { referenceId: torneioId } });
    expect(premios.map((p) => p.points).sort((a, b) => b - a)).toEqual([100, 60, 30, 30, 10, 10]);
    expect(premios.find((p) => p.userId === campeao.userId)?.points).toBe(100);
  });

  it("não remove participante com confrontos gerados", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(3, "ELIMINATORIA");
    await gerarRodada(criador, torneioId);
    const participante = await prisma.participante.findFirstOrThrow({
      where: { torneioId, userId: convidados[0].id },
    });

    await expect(removeParticipante({ userId: criador.id }, torneioId, participante.id)).rejects.toThrow(
      "Na eliminatória, não é possível remover participante com confrontos gerados",
    );
    expect(await prisma.participante.count({ where: { torneioId } })).toBe(3);
  });

  it("fora da eliminatória, o desempate é ignorado", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    const partida = await partidaComDoisJogadores(torneioId);

    await lancarResultado(criador, torneioId, partida.id, "DRAW", partida.whiteId);

    expect(await prisma.partida.findUniqueOrThrow({ where: { id: partida.id } })).toMatchObject({
      resultado: "DRAW",
      vencedorDesempateId: null,
    });
  });
});

describe("resultado", () => {
  it("editar o resultado não deixa resíduo no placar", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    const partida = await partidaComDoisJogadores(torneioId);

    await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");
    await lancarResultado(criador, torneioId, partida.id, "DRAW");
    await lancarResultado(criador, torneioId, partida.id, "BLACK_WIN");

    expect(await placar(partida.whiteId)).toEqual({
      pontos: 0,
      vitorias: 0,
      derrotas: 1,
      empates: 0,
      partidas: 1,
    });
    expect(await placar(partida.blackId!)).toEqual({
      pontos: 1,
      vitorias: 1,
      derrotas: 0,
      empates: 0,
      partidas: 1,
    });
  });

  it("resultados lançados ao mesmo tempo não deixam resíduo no placar", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    const partida = await partidaComDoisJogadores(torneioId);

    await Promise.all(
      (["WHITE_WIN", "DRAW", "BLACK_WIN", "DRAW", "WHITE_WIN"] as const).map((resultado) =>
        lancarResultado(criador, torneioId, partida.id, resultado),
      ),
    );

    const { resultado } = await prisma.partida.findUniqueOrThrow({ where: { id: partida.id } });
    const brancas = await placar(partida.whiteId);
    const pretas = await placar(partida.blackId!);
    expect(brancas.partidas).toBe(1);
    expect(pretas.partidas).toBe(1);
    expect(brancas.pontos + pretas.pontos).toBe(1);
    expect(brancas.pontos).toBe(resultado === "WHITE_WIN" ? 1 : resultado === "DRAW" ? 0.5 : 0);
  });

  it("só o criador lança resultado", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    const partida = await partidaComDoisJogadores(torneioId);

    await expect(lancarResultado(convidados[0], torneioId, partida.id, "WHITE_WIN")).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    expect((await prisma.partida.findUniqueOrThrow({ where: { id: partida.id } })).resultado).toBeNull();
    expect(await placar(partida.whiteId)).toEqual(placarZerado);
  });

  it("recusa partida de outro torneio", async () => {
    const outro = await seedTorneio(2);
    await gerarRodada(outro.criador, outro.torneioId);
    const partida = await partidaComDoisJogadores(outro.torneioId);
    const { criador, torneioId } = await seedTorneio(2);

    await expect(lancarResultado(criador, torneioId, partida.id, "DRAW")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("não muda o resultado de um torneio finalizado", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await gerarRodada(criador, torneioId);
    const partida = await partidaComDoisJogadores(torneioId);
    await lancarResultado(criador, torneioId, partida.id, "WHITE_WIN");
    await finalizar(criador, torneioId);
    const antes = await placar(partida.whiteId);

    await expect(lancarResultado(criador, torneioId, partida.id, "DRAW")).rejects.toBeInstanceOf(ConflictError);

    const depois = await prisma.partida.findUniqueOrThrow({ where: { id: partida.id } });
    expect(depois.resultado).toBe("WHITE_WIN");
    expect(await placar(partida.whiteId)).toEqual(antes);
  });
});

describe("participantes", () => {
  async function participanteDe(torneioId: string, userId: string) {
    return prisma.participante.findUniqueOrThrow({ where: { torneioId_userId: { torneioId, userId } } });
  }

  it("o criador remove um participante", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    const convidado = await participanteDe(torneioId, convidados[0].id);

    await removeParticipante({ userId: criador.id }, torneioId, convidado.id);

    expect(await prisma.participante.count({ where: { torneioId } })).toBe(1);
  });

  it("ninguém remove o líder", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    const lider = await participanteDe(torneioId, criador.id);

    await expect(removeParticipante({ userId: criador.id }, torneioId, lider.id)).rejects.toThrow(
      "Não é possível remover o líder do torneio",
    );
    expect(await prisma.participante.count({ where: { torneioId } })).toBe(2);
  });

  it("quem não é o criador não remove outra pessoa", async () => {
    const { convidados, torneioId } = await seedTorneio(3);
    const outro = await participanteDe(torneioId, convidados[1].id);

    await expect(removeParticipante({ userId: convidados[0].id }, torneioId, outro.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(await prisma.participante.count({ where: { torneioId } })).toBe(3);
  });

  it("o participante sai antes dos confrontos ou depois de finalizado, mas não no meio", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(3);
    const [primeiro, segundo] = convidados;
    await removeParticipante({ userId: primeiro.id }, torneioId, (await participanteDe(torneioId, primeiro.id)).id);
    await gerarRodada(criador, torneioId);
    const inscricao = await participanteDe(torneioId, segundo.id);

    await expect(removeParticipante({ userId: segundo.id }, torneioId, inscricao.id)).rejects.toThrow(
      "Não é possível sair com confrontos gerados",
    );

    await prisma.torneio.update({ where: { id: torneioId }, data: { finalizado: true } });
    await removeParticipante({ userId: segundo.id }, torneioId, inscricao.id);
    expect(await prisma.participante.findMany({ where: { torneioId }, select: { userId: true } })).toEqual([
      { userId: criador.id },
    ]);
  });

  it("recusa participante de outro torneio", async () => {
    const outro = await seedTorneio(2);
    const participante = await participanteDe(outro.torneioId, outro.convidados[0].id);
    const { criador, torneioId } = await seedTorneio(1);

    await expect(removeParticipante({ userId: criador.id }, torneioId, participante.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(await prisma.participante.count({ where: { torneioId: outro.torneioId } })).toBe(2);
  });
});

describe("finalização", () => {
  it("concede os pontos uma vez só, mesmo com pedidos simultâneos", async () => {
    const { criador, torneioId } = await seedTorneio(3);

    const respostas = await Promise.allSettled(
      Array.from({ length: 5 }, () => finalizar(criador, torneioId)),
    );

    expect(respostas.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(3);
    const participantes = await prisma.participante.findMany({
      where: { torneioId },
      select: { user: { select: { id: true, points: true } } },
    });
    for (const { user } of participantes) {
      const historico = await prisma.pointsHistory.aggregate({
        where: { userId: user.id },
        _sum: { points: true },
      });
      expect(user.points).toBe(historico._sum.points);
    }
  });

  it("não concede pontos quando quem pede não é o criador", async () => {
    const { convidados, torneioId } = await seedTorneio(2);

    await expect(finalizar(convidados[0], torneioId)).rejects.toBeInstanceOf(ForbiddenError);

    const torneio = await prisma.torneio.findUniqueOrThrow({ where: { id: torneioId } });
    expect(torneio.finalizado).toBe(false);
    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(0);
  });

  it("finalizar de novo dá conflito e não concede pontos outra vez", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    await finalizar(criador, torneioId);

    await expect(finalizar(criador, torneioId)).rejects.toBeInstanceOf(ConflictError);

    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(2);
  });

  it("devolve as conquistas desbloqueadas de quem finalizou", async () => {
    const { criador, torneioId } = await seedTorneio(2);
    const conquistasDoCriador = async () =>
      (await prisma.userAchievement.findMany({ where: { userId: criador.id }, select: { achievementId: true } })).map(
        (c) => c.achievementId,
      );
    const antes = await conquistasDoCriador();

    const conquistas = await finalizar(criador, torneioId);

    const novas = (await conquistasDoCriador()).filter((id) => !antes.includes(id));
    expect(conquistas.map((c) => c.id).sort()).toEqual(novas.sort());
  });

  it("recusa torneio inexistente", async () => {
    const { criador } = await seedTorneio(1);

    await expect(finalizar(criador, "5b0f8c9e-2f7e-4c55-9a4f-1b2c3d4e5f60")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("lista e criação", () => {
  const dados = {
    nome: "Torneio novo",
    data: new Date(2099, 2, 10),
    modo: "Rapid" as const,
    formato: "TODOS_CONTRA_TODOS" as const,
    descricao: "Na sede",
  };

  it("cria o torneio com o criador inscrito e devolve as conquistas", async () => {
    const criador = await createUser("Criador");

    const { id, achievements } = await createTorneio({ userId: criador.id }, dados);

    const torneio = await prisma.torneio.findUniqueOrThrow({
      where: { id },
      select: { nome: true, data: true, modo: true, formato: true, descricao: true, criadorId: true, finalizado: true },
    });
    expect(torneio).toEqual({ ...dados, criadorId: criador.id, finalizado: false });
    expect(await prisma.participante.findMany({ where: { torneioId: id }, select: { userId: true } })).toEqual([
      { userId: criador.id },
    ]);
    const gravadas = await prisma.userAchievement.findMany({
      where: { userId: criador.id },
      select: { achievementId: true },
    });
    expect(achievements.map((c) => c.id).sort()).toEqual(gravadas.map((g) => g.achievementId).sort());
  });

  it("limita a 5 torneios criados em andamento", async () => {
    const criador = await createUser("Criador");
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) ids.push((await createTorneio({ userId: criador.id }, dados)).id);

    await expect(createTorneio({ userId: criador.id }, dados)).rejects.toThrow(
      "Limite de 5 torneios em andamento atingido",
    );
    expect(await prisma.torneio.count({ where: { criadorId: criador.id } })).toBe(5);

    await prisma.torneio.update({ where: { id: ids[0] }, data: { finalizado: true } });
    await createTorneio({ userId: criador.id }, dados);
    expect(await prisma.torneio.count({ where: { criadorId: criador.id } })).toBe(6);
  });

  it("respeita o limite mesmo com criações simultâneas", async () => {
    const criador = await createUser("Criador");

    await Promise.allSettled(Array.from({ length: 8 }, () => createTorneio({ userId: criador.id }, dados)));

    expect(await prisma.torneio.count({ where: { criadorId: criador.id } })).toBe(5);
  });

  it("lista os torneios criados e os de que a pessoa participa, do mais novo para o mais antigo", async () => {
    const pessoa = await createUser("Pessoa");
    const primeiro = await createTorneio({ userId: pessoa.id }, { ...dados, nome: "Primeiro" });
    const segundo = await createTorneio({ userId: pessoa.id }, { ...dados, nome: "Segundo" });
    const deOutro = await seedTorneio(2);
    await acceptConvite({ userId: pessoa.id }, deOutro.torneioId);
    await gerarRodada(deOutro.criador, deOutro.torneioId);
    await createTorneio({ userId: deOutro.criador.id }, { ...dados, nome: "Sem a pessoa" });

    const { criados, participando } = await listTorneios({ userId: pessoa.id });

    expect(criados.map((t) => t.nome)).toEqual(["Segundo", "Primeiro"]);
    expect(criados[0]).toEqual({
      id: segundo.id,
      nome: "Segundo",
      data: dados.data,
      modo: "Rapid",
      finalizado: false,
      criadorId: pessoa.id,
      temConfrontos: false,
    });
    expect(participando.map((t) => t.id)).toEqual([deOutro.torneioId, segundo.id, primeiro.id]);
    const inscricao = await prisma.participante.findUniqueOrThrow({
      where: { torneioId_userId: { torneioId: deOutro.torneioId, userId: pessoa.id } },
    });
    expect(participando[0]).toMatchObject({ participanteId: inscricao.id, temConfrontos: true });
  });

  it("só o criador exclui o torneio, inclusive finalizado", async () => {
    const { criador, convidados, torneioId } = await seedTorneio(2);
    await prisma.torneio.update({ where: { id: torneioId }, data: { finalizado: true } });

    await expect(deleteTorneio({ userId: convidados[0].id }, torneioId)).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.torneio.count({ where: { id: torneioId } })).toBe(1);

    await deleteTorneio({ userId: criador.id }, torneioId);
    expect(await prisma.torneio.count({ where: { id: torneioId } })).toBe(0);
    expect(await prisma.participante.count({ where: { torneioId } })).toBe(0);
    await expect(deleteTorneio({ userId: criador.id }, torneioId)).rejects.toBeInstanceOf(NotFoundError);
  });
});
