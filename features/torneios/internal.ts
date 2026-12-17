import "server-only";
import { withTransaction, type Db } from "@/lib/prisma";

export async function travarTorneio(tx: Db, torneioId: string) {
  await tx.$queryRaw`SELECT 1 FROM "torneio" WHERE "id" = ${torneioId} FOR UPDATE`;
}

export async function leaveTorneiosSemConfrontos(userId: string, tx?: Db): Promise<void> {
  await withTransaction(tx, async (db) => {
    const participacoes = await db.participante.findMany({
      where: { userId, torneio: { finalizado: false, criadorId: { not: userId } } },
      select: { id: true, torneioId: true },
      orderBy: { torneioId: "asc" },
    });

    for (const { id, torneioId } of participacoes) {
      await travarTorneio(db, torneioId);
      const torneio = await db.torneio.findUniqueOrThrow({
        where: { id: torneioId },
        select: { finalizado: true, _count: { select: { partidas: true } } },
      });
      if (torneio.finalizado || torneio._count.partidas > 0) continue;
      await db.participante.delete({ where: { id } });
    }
  });
}
