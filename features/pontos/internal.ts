import "server-only";
import { withTransaction, type Db } from "@/lib/prisma";
import { rankTournament } from "@/features/torneios/domain/classificacao";
import { puzzlePrize, tournamentPrize } from "./domain/rules";
import type { CompletePuzzleResult, PuzzleType, TournamentAward } from "./types";

export async function awardTournamentPoints(
  torneioId: string,
  tx?: Db,
): Promise<TournamentAward[]> {
  return withTransaction(tx, async (db) => {
    const { formato } = await db.torneio.findUniqueOrThrow({
      where: { id: torneioId },
      select: { formato: true },
    });
    const classificacao = rankTournament(
      await db.participante.findMany({ where: { torneioId } }),
      await db.partida.findMany({
        where: { torneioId },
        select: { rodada: true, whiteId: true, blackId: true, resultado: true, vencedorDesempateId: true },
      }),
      formato,
    );

    const anonimizados = await db.user.findMany({
      where: { id: { in: classificacao.map((p) => p.userId) }, anonimizadoEm: { not: null } },
      select: { id: true },
    });
    const semPremio = new Set(anonimizados.map((user) => user.id));

    const awards = classificacao
      .filter((p) => !semPremio.has(p.userId))
      .map((p) => ({
        userId: p.userId,
        position: p.posicao,
        ...tournamentPrize(p.posicao),
      }));

    for (const { userId, points, reason } of awards) {
      await db.user.update({
        where: { id: userId },
        data: { points: { increment: points } },
      });
      await db.pointsHistory.create({
        data: { userId, points, reason, referenceId: torneioId },
      });
    }

    return awards.map(({ userId, position, points }) => ({ userId, position, points }));
  });
}

export async function completePuzzle(
  userId: string,
  puzzleId: string,
  type: PuzzleType,
  tx?: Db,
): Promise<CompletePuzzleResult> {
  return withTransaction(tx, async (db) => {
    const existing = await db.puzzleCompletion.findUnique({
      where: { userId_puzzleId_type: { userId, puzzleId, type } },
    });
    if (existing) {
      return {
        success: false,
        message: "Puzzle já completado anteriormente",
        alreadyCompleted: true,
      };
    }

    const { points, reason } = puzzlePrize(type);
    await db.puzzleCompletion.create({
      data: { userId, puzzleId, type, pointsAwarded: points },
    });
    await db.user.update({
      where: { id: userId },
      data: { points: { increment: points } },
    });
    await db.pointsHistory.create({
      data: { userId, points, reason, referenceId: puzzleId },
    });

    return { success: true, message: `Parabéns! Você ganhou ${points} pontos!`, points };
  });
}
