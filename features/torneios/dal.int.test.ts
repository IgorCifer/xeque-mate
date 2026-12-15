import { describe, expect, it } from "vitest";
import prisma from "@/lib/prisma";
import { ConflictError, ForbiddenError, NotFoundError, RuleViolationError } from "@/lib/errors";
import { createUser, createUsers } from "@/test/integration/users";
import {
  criarTorneio,
  gerarRodadas,
  lancarResultado,
  seedTorneio,
} from "@/test/integration/ops/torneios";
import { acceptConvite, getConvite, getTorneio, getTorneioParaEdicao, updateTorneio } from "./dal";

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
    await gerarRodadas(emDisputa.criador, emDisputa.torneioId);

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
      const criado = await criarTorneio(criador);
      torneios.push(criado.json?.id as string);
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
      const criado = await criarTorneio(criador);
      torneios.push(criado.json?.id as string);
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
    await gerarRodadas(criador, torneioId);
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
    await gerarRodadas(criador, torneioId);

    const torneio = await getTorneio({ userId: criador.id }, torneioId);

    const partidas = torneio.rodadas[0].partidas;
    expect(partidas).toHaveLength(2);
    expect(partidas.filter((p) => p.black === null)).toEqual([
      expect.objectContaining({ resultado: "WHITE_WIN" }),
    ]);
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
