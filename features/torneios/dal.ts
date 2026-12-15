import "server-only";
import prisma from "@/lib/prisma";
import { ConflictError, ForbiddenError, NotFoundError, RuleViolationError } from "@/lib/errors";
import type { Actor } from "@/lib/session";
import { recordTournamentJoined } from "@/features/conquistas/internal";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import { rankTournament } from "./domain/classificacao";
import { formatDataInput } from "./domain/data";
import { LIMITE_TORNEIOS_PARTICIPANDO } from "./domain/limites";
import { normalizarModo } from "./domain/modos";
import type { UpdateTorneioInput } from "./schemas";
import type {
  ConviteDTO,
  ParticipanteDTO,
  RodadaDTO,
  TorneioDTO,
  TorneioEdicaoDTO,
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
          user: { select: { name: true } },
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
    torneio.participantes.map((p) => [p.id, { id: p.id, userId: p.userId, nome: p.user.name }]),
  );
  const participante = (id: string): ParticipanteDTO =>
    participantes.get(id) ?? { id, userId: "", nome: "Participante" };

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
  input: UpdateTorneioInput,
): Promise<void> {
  await torneioDoCriador(actor, torneioId);
  await prisma.torneio.update({
    where: { id: torneioId },
    data: { nome: input.nome, data: input.data, modo: input.modo, descricao: input.descricao },
  });
}
