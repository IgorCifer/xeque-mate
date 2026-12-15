import "server-only";
import prisma, { type Db } from "@/lib/prisma";
import { ConflictError, ForbiddenError, NotFoundError, RuleViolationError } from "@/lib/errors";
import type { Actor } from "@/lib/session";
import { recordTournamentFinished, recordTournamentJoined } from "@/features/conquistas/internal";
import { awardTournamentPoints } from "@/features/pontos/internal";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import { ResultadoPartida } from "@/app/generated/prisma2/enums";
import { rankTournament } from "./domain/classificacao";
import { formatDataInput } from "./domain/data";
import { LIMITE_TORNEIOS_CRIADOS, LIMITE_TORNEIOS_PARTICIPANDO } from "./domain/limites";
import { normalizarModo } from "./domain/modos";
import { gerarRodadasSuicas } from "./domain/pareamento";
import { resultadoChangeDelta, type ParticipanteStats } from "./domain/resultados";
import type { TorneioInput } from "./schemas";
import type {
  ConviteDTO,
  ParticipanteDTO,
  RodadaDTO,
  TorneioDTO,
  TorneioEdicaoDTO,
  TorneioResumoDTO,
  TorneiosDTO,
} from "./types";

async function torneioAbertoAoConvite(torneioId: string) {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: {
      id: true,
      nome: true,
      data: true,
      finalizado: true,
      _count: { select: { partidas: true } },
    },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");
  if (torneio.finalizado) throw new ConflictError("Torneio já finalizado");
  if (torneio._count.partidas > 0) throw new ConflictError("Confrontos já foram gerados");
  return torneio;
}

export async function getConvite(_actor: Actor, torneioId: string): Promise<ConviteDTO> {
  const torneio = await torneioAbertoAoConvite(torneioId);
  return { id: torneio.id, nome: torneio.nome, data: torneio.data };
}

export async function acceptConvite(actor: Actor, torneioId: string): Promise<UnlockedAchievement[]> {
  await torneioAbertoAoConvite(torneioId);
  const userId = actor.userId;

  const jaParticipa = await prisma.participante.findUnique({
    where: { torneioId_userId: { torneioId, userId } },
    select: { id: true },
  });
  if (jaParticipa) throw new ConflictError("Usuário já é participante");

  const participando = await prisma.participante.count({
    where: { userId, torneio: { finalizado: false, criadorId: { not: userId } } },
  });
  if (participando >= LIMITE_TORNEIOS_PARTICIPANDO) {
    throw new RuleViolationError(
      `Limite de ${LIMITE_TORNEIOS_PARTICIPANDO} torneios em andamento participando atingido`,
    );
  }

  const { count } = await prisma.participante.createMany({
    data: [{ torneioId, userId }],
    skipDuplicates: true,
  });
  if (count === 0) throw new ConflictError("Usuário já é participante");

  return recordTournamentJoined(userId);
}

export async function getTorneio(_actor: Actor, torneioId: string): Promise<TorneioDTO> {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: {
      id: true,
      nome: true,
      data: true,
      modo: true,
      descricao: true,
      finalizado: true,
      criadorId: true,
      participantes: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          userId: true,
          pontos: true,
          partidas: true,
          vitorias: true,
          derrotas: true,
          empates: true,
          user: { select: { name: true, image: true } },
        },
      },
      partidas: {
        orderBy: [{ rodada: "asc" }, { createdAt: "asc" }],
        select: { id: true, rodada: true, whiteId: true, blackId: true, resultado: true },
      },
    },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");

  const participantes = new Map<string, ParticipanteDTO>(
    torneio.participantes.map((p) => [
      p.id,
      { id: p.id, userId: p.userId, nome: p.user.name, image: p.user.image },
    ]),
  );
  const participante = (id: string): ParticipanteDTO =>
    participantes.get(id) ?? { id, userId: "", nome: "Participante", image: null };

  const rodadas: RodadaDTO[] = [];
  for (const partida of torneio.partidas) {
    let rodada = rodadas.at(-1);
    if (rodada?.rodada !== partida.rodada) {
      rodada = { rodada: partida.rodada, partidas: [] };
      rodadas.push(rodada);
    }
    rodada.partidas.push({
      id: partida.id,
      resultado: partida.resultado,
      white: participante(partida.whiteId),
      black: partida.blackId ? participante(partida.blackId) : null,
    });
  }

  const classificacao = rankTournament(
    torneio.participantes.map((p) => ({
      id: p.id,
      pontos: p.pontos,
      partidas: p.partidas,
      vitorias: p.vitorias,
      derrotas: p.derrotas,
      empates: p.empates,
    })),
    torneio.partidas,
  ).map((p) => ({ ...participante(p.id), ...p }));

  return {
    id: torneio.id,
    nome: torneio.nome,
    data: torneio.data,
    modo: torneio.modo,
    descricao: torneio.descricao,
    finalizado: torneio.finalizado,
    criadorId: torneio.criadorId,
    participantes: [...participantes.values()],
    rodadas,
    classificacao,
  };
}

async function torneioDoCriador(actor: Actor, torneioId: string) {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { id: true, nome: true, data: true, modo: true, descricao: true, criadorId: true },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");
  if (torneio.criadorId !== actor.userId) {
    throw new ForbiddenError("Somente o criador pode editar o torneio");
  }
  return torneio;
}

export async function getTorneioParaEdicao(actor: Actor, torneioId: string): Promise<TorneioEdicaoDTO> {
  const torneio = await torneioDoCriador(actor, torneioId);
  return {
    id: torneio.id,
    nome: torneio.nome,
    data: formatDataInput(torneio.data),
    modo: normalizarModo(torneio.modo) ?? "",
    descricao: torneio.descricao ?? "",
  };
}

export async function updateTorneio(
  actor: Actor,
  torneioId: string,
  input: TorneioInput,
): Promise<void> {
  await torneioDoCriador(actor, torneioId);
  await prisma.torneio.update({
    where: { id: torneioId },
    data: { nome: input.nome, data: input.data, modo: input.modo, descricao: input.descricao },
  });
}

function incrementos(delta: ParticipanteStats) {
  return {
    pontos: { increment: delta.pontos },
    vitorias: { increment: delta.vitorias },
    derrotas: { increment: delta.derrotas },
    empates: { increment: delta.empates },
    partidas: { increment: delta.partidas },
  };
}

async function travarTorneio(tx: Db, torneioId: string) {
  await tx.$queryRaw`SELECT 1 FROM "torneio" WHERE "id" = ${torneioId} FOR UPDATE`;
}

export async function generateRodadas(actor: Actor, torneioId: string, rodadas: number): Promise<number[]> {
  return prisma.$transaction(async (tx) => {
    await travarTorneio(tx, torneioId);
    const torneio = await tx.torneio.findUnique({
      where: { id: torneioId },
      select: {
        criadorId: true,
        finalizado: true,
        participantes: { select: { id: true, pontos: true } },
        partidas: { select: { rodada: true, whiteId: true, blackId: true } },
      },
    });
    if (!torneio) throw new NotFoundError("Torneio não encontrado");
    if (torneio.criadorId !== actor.userId) {
      throw new ForbiddenError("Somente o criador pode gerar confrontos");
    }
    if (torneio.finalizado) {
      throw new ConflictError("Torneio finalizado: não é possível gerar confrontos");
    }
    if (torneio.participantes.length < 2) {
      throw new RuleViolationError("É necessário ao menos 2 participantes");
    }

    const geradas = gerarRodadasSuicas(torneio.participantes, torneio.partidas, rodadas);
    if (!geradas.length) throw new RuleViolationError("Não foi possível gerar novos confrontos");

    await tx.partida.createMany({
      data: geradas.map((partida) => ({
        torneioId,
        rodada: partida.rodada,
        whiteId: partida.whiteId,
        blackId: partida.blackId,
        resultado: partida.blackId ? null : ResultadoPartida.WHITE_WIN,
      })),
    });
    for (const bye of geradas.filter((partida) => !partida.blackId)) {
      await tx.participante.update({
        where: { id: bye.whiteId },
        data: { pontos: { increment: 1 }, vitorias: { increment: 1 }, partidas: { increment: 1 } },
      });
    }

    return [...new Set(geradas.map((partida) => partida.rodada))];
  });
}

export async function deleteRodadas(actor: Actor, torneioId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await travarTorneio(tx, torneioId);
    const torneio = await tx.torneio.findUnique({
      where: { id: torneioId },
      select: { criadorId: true, finalizado: true },
    });
    if (!torneio) throw new NotFoundError("Torneio não encontrado");
    if (torneio.criadorId !== actor.userId) {
      throw new ForbiddenError("Somente o criador pode excluir confrontos");
    }
    if (torneio.finalizado) {
      throw new ConflictError("Torneio finalizado: não é possível excluir confrontos");
    }

    await tx.partida.deleteMany({ where: { torneioId } });
    await tx.participante.updateMany({
      where: { torneioId },
      data: { pontos: 0, vitorias: 0, derrotas: 0, empates: 0, partidas: 0 },
    });
  });
}

export async function updateResultado(
  actor: Actor,
  torneioId: string,
  partidaId: string,
  resultado: ResultadoPartida,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await travarTorneio(tx, torneioId);
    const partida = await tx.partida.findUnique({
      where: { id: partidaId },
      select: {
        torneioId: true,
        whiteId: true,
        blackId: true,
        resultado: true,
        torneio: { select: { criadorId: true, finalizado: true } },
      },
    });
    if (!partida || partida.torneioId !== torneioId) throw new NotFoundError("Partida não encontrada");
    if (partida.torneio.criadorId !== actor.userId) {
      throw new ForbiddenError("Somente o criador pode registrar resultados");
    }
    if (partida.torneio.finalizado) {
      throw new ConflictError("Torneio finalizado: não é possível alterar resultados");
    }

    await tx.partida.update({ where: { id: partidaId }, data: { resultado } });
    await tx.participante.update({
      where: { id: partida.whiteId },
      data: incrementos(resultadoChangeDelta(partida.resultado, resultado, "WHITE")),
    });
    if (partida.blackId) {
      await tx.participante.update({
        where: { id: partida.blackId },
        data: incrementos(resultadoChangeDelta(partida.resultado, resultado, "BLACK")),
      });
    }
  });
}

export async function removeParticipante(actor: Actor, torneioId: string, participanteId: string): Promise<void> {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { criadorId: true, finalizado: true, _count: { select: { partidas: true } } },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");

  const participante = await prisma.participante.findUnique({
    where: { id: participanteId },
    select: { torneioId: true, userId: true },
  });
  if (!participante || participante.torneioId !== torneioId) {
    throw new NotFoundError("Participante não encontrado");
  }

  const isSelf = participante.userId === actor.userId;
  if (participante.userId === torneio.criadorId) {
    throw new RuleViolationError("Não é possível remover o líder do torneio");
  }
  if (torneio.criadorId !== actor.userId && !isSelf) throw new ForbiddenError("Sem permissão");
  if (isSelf && torneio._count.partidas > 0 && !torneio.finalizado) {
    throw new RuleViolationError(
      "Não é possível sair com confrontos gerados. Aguarde excluir confrontos ou finalizar.",
    );
  }

  await prisma.participante.deleteMany({ where: { id: participanteId } });
}

export async function finalizeTorneio(actor: Actor, torneioId: string): Promise<UnlockedAchievement[]> {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { criadorId: true },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");
  if (torneio.criadorId !== actor.userId) {
    throw new ForbiddenError("Somente o criador pode finalizar o torneio");
  }

  const awards = await prisma.$transaction(async (tx) => {
    const { count } = await tx.torneio.updateMany({
      where: { id: torneioId, finalizado: false },
      data: { finalizado: true },
    });
    if (count === 0) throw new ConflictError("Torneio já finalizado");
    return awardTournamentPoints(torneioId, tx);
  });

  const desbloqueadas = await Promise.all(
    awards.map(async ({ userId }) => ({ userId, unlocked: await recordTournamentFinished(userId) })),
  );
  return desbloqueadas.find((d) => d.userId === actor.userId)?.unlocked ?? [];
}

const resumoSelect = {
  id: true,
  nome: true,
  data: true,
  modo: true,
  finalizado: true,
  criadorId: true,
  _count: { select: { partidas: true } },
} as const;

function toResumo({ _count, ...torneio }: {
  id: string;
  nome: string;
  data: Date;
  modo: string;
  finalizado: boolean;
  criadorId: string;
  _count: { partidas: number };
}): TorneioResumoDTO {
  return { ...torneio, temConfrontos: _count.partidas > 0 };
}

export async function listTorneios(actor: Actor): Promise<TorneiosDTO> {
  const [criados, participacoes] = await Promise.all([
    prisma.torneio.findMany({
      where: { criadorId: actor.userId },
      orderBy: { createdAt: "desc" },
      select: resumoSelect,
    }),
    prisma.participante.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, torneio: { select: resumoSelect } },
    }),
  ]);

  return {
    criados: criados.map(toResumo),
    participando: participacoes.map((p) => ({ ...toResumo(p.torneio), participanteId: p.id })),
  };
}

export async function createTorneio(
  actor: Actor,
  input: TorneioInput,
): Promise<{ id: string; achievements: UnlockedAchievement[] }> {
  const userId = actor.userId;
  const { id } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
    const emAndamento = await tx.torneio.count({ where: { criadorId: userId, finalizado: false } });
    if (emAndamento >= LIMITE_TORNEIOS_CRIADOS) {
      throw new RuleViolationError(`Limite de ${LIMITE_TORNEIOS_CRIADOS} torneios em andamento atingido`);
    }
    return tx.torneio.create({
      data: {
        nome: input.nome,
        data: input.data,
        modo: input.modo,
        descricao: input.descricao,
        criadorId: userId,
        participantes: { create: { userId } },
      },
      select: { id: true },
    });
  });

  return { id, achievements: await recordTournamentJoined(userId) };
}

export async function deleteTorneio(actor: Actor, torneioId: string): Promise<void> {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { criadorId: true },
  });
  if (!torneio) throw new NotFoundError("Torneio não encontrado");
  if (torneio.criadorId !== actor.userId) {
    throw new ForbiddenError("Somente o criador pode excluir o torneio");
  }
  await prisma.torneio.deleteMany({ where: { id: torneioId } });
}
