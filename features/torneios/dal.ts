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
import { gerarPrimeiraFase, gerarProximaFase, vencedorDaPartida } from "./domain/eliminatoria";
import type { Formato } from "./domain/formatos";
import { LIMITE_TORNEIOS_CRIADOS, LIMITE_TORNEIOS_PARTICIPANDO } from "./domain/limites";
import { normalizarModo } from "./domain/modos";
import { gerarTodosContraTodos, parearProximaRodada, type PartidaGerada } from "./domain/pareamento";
import type { NovoTorneioInput, TorneioInput } from "./schemas";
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
      formato: true,
      descricao: true,
      finalizado: true,
      criadorId: true,
      participantes: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          userId: true,
          user: { select: { name: true, image: true } },
        },
      },
      partidas: {
        orderBy: [{ rodada: "asc" }, { mesa: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          rodada: true,
          whiteId: true,
          blackId: true,
          resultado: true,
          vencedorDesempateId: true,
        },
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
      vencedorDesempateId: partida.vencedorDesempateId,
      white: participante(partida.whiteId),
      black: partida.blackId ? participante(partida.blackId) : null,
    });
  }

  const classificacao = rankTournament(
    torneio.participantes.map((p) => ({ id: p.id })),
    torneio.partidas,
    torneio.formato,
  ).map((p) => ({ ...participante(p.id), ...p }));

  return {
    id: torneio.id,
    nome: torneio.nome,
    data: torneio.data,
    modo: torneio.modo,
    formato: torneio.formato,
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

async function travarTorneio(tx: Db, torneioId: string) {
  await tx.$queryRaw`SELECT 1 FROM "torneio" WHERE "id" = ${torneioId} FOR UPDATE`;
}

function proximasPartidas(torneio: {
  formato: Formato;
  participantes: { id: string }[];
  partidas: {
    rodada: number;
    mesa: number | null;
    whiteId: string;
    blackId: string | null;
    resultado: ResultadoPartida | null;
    vencedorDesempateId: string | null;
  }[];
}): PartidaGerada[] {
  if (torneio.formato === "TODOS_CONTRA_TODOS") {
    if (torneio.partidas.length > 0) {
      throw new ConflictError("Todas as rodadas do torneio já foram geradas");
    }
    return gerarTodosContraTodos(torneio.participantes.map((p) => p.id));
  }

  const pendente = torneio.partidas.find(
    (partida) => !partida.resultado || (torneio.formato === "ELIMINATORIA" && !vencedorDaPartida(partida)),
  );
  if (pendente) {
    throw new RuleViolationError(
      `Lance todos os resultados da rodada ${pendente.rodada} antes de gerar a próxima`,
    );
  }

  if (torneio.formato === "ELIMINATORIA") {
    if (torneio.partidas.length === 0) return gerarPrimeiraFase(torneio.participantes.map((p) => p.id));
    const proxima = gerarProximaFase(torneio.partidas);
    if (!proxima) throw new ConflictError("A final já foi disputada: finalize o torneio");
    return proxima;
  }

  const classificacao = rankTournament(torneio.participantes, torneio.partidas).map((p) => p.id);
  const geradas = parearProximaRodada(classificacao, torneio.partidas);
  if (!geradas) {
    throw new RuleViolationError("Não há mais confrontos possíveis sem repetir adversário ou bye");
  }
  return geradas;
}

export async function generateRodada(actor: Actor, torneioId: string): Promise<number[]> {
  return prisma.$transaction(async (tx) => {
    await travarTorneio(tx, torneioId);
    const torneio = await tx.torneio.findUnique({
      where: { id: torneioId },
      select: {
        criadorId: true,
        finalizado: true,
        formato: true,
        participantes: { select: { id: true } },
        partidas: {
          select: {
            rodada: true,
            mesa: true,
            whiteId: true,
            blackId: true,
            resultado: true,
            vencedorDesempateId: true,
          },
        },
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

    const geradas = proximasPartidas(torneio);
    const mesas = new Map<number, number>();
    await tx.partida.createMany({
      data: geradas.map((partida) => {
        const mesa = (mesas.get(partida.rodada) ?? 0) + 1;
        mesas.set(partida.rodada, mesa);
        return {
          torneioId,
          rodada: partida.rodada,
          mesa,
          whiteId: partida.whiteId,
          blackId: partida.blackId,
          resultado: partida.blackId ? null : ResultadoPartida.WHITE_WIN,
        };
      }),
    });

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
  });
}

export async function updateResultado(
  actor: Actor,
  torneioId: string,
  partidaId: string,
  resultado: ResultadoPartida,
  vencedorDesempateId: string | null = null,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await travarTorneio(tx, torneioId);
    const partida = await tx.partida.findUnique({
      where: { id: partidaId },
      select: {
        torneioId: true,
        rodada: true,
        whiteId: true,
        blackId: true,
        torneio: { select: { criadorId: true, finalizado: true, formato: true } },
      },
    });
    if (!partida || partida.torneioId !== torneioId) throw new NotFoundError("Partida não encontrada");
    if (partida.torneio.criadorId !== actor.userId) {
      throw new ForbiddenError("Somente o criador pode registrar resultados");
    }
    if (partida.torneio.finalizado) {
      throw new ConflictError("Torneio finalizado: não é possível alterar resultados");
    }

    const eliminatoria = partida.torneio.formato === "ELIMINATORIA";
    if (eliminatoria) {
      const seguinte = await tx.partida.count({ where: { torneioId, rodada: { gt: partida.rodada } } });
      if (seguinte > 0) {
        throw new ConflictError("Na eliminatória, o resultado só muda antes de gerar a rodada seguinte");
      }
    }
    const desempate = eliminatoria && resultado === ResultadoPartida.DRAW;
    if (desempate && vencedorDesempateId !== partida.whiteId && vencedorDesempateId !== partida.blackId) {
      throw new RuleViolationError("Informe quem avançou no desempate");
    }

    await tx.partida.update({
      where: { id: partidaId },
      data: { resultado, vencedorDesempateId: desempate ? vencedorDesempateId : null },
    });
  });
}

export async function removeParticipante(actor: Actor, torneioId: string, participanteId: string): Promise<void> {
  const torneio = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { criadorId: true, finalizado: true, formato: true, _count: { select: { partidas: true } } },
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
  if (torneio.formato === "ELIMINATORIA" && torneio._count.partidas > 0 && !torneio.finalizado) {
    throw new RuleViolationError("Na eliminatória, não é possível remover participante com confrontos gerados");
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
  input: NovoTorneioInput,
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
        formato: input.formato,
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
