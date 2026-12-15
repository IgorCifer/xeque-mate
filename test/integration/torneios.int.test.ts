import { describe, expect, it } from "vitest";
import prisma from "@/lib/prisma";
import { finalizar, seedTorneio } from "./ops/torneios";

describe("finalização", () => {
  it("concede os pontos uma vez só, mesmo com pedidos simultâneos", async () => {
    const { criador, torneioId } = await seedTorneio(3);

    const respostas = await Promise.all(
      Array.from({ length: 5 }, () => finalizar(criador, torneioId)),
    );

    expect(respostas.filter((r) => r.status === 200)).toHaveLength(1);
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

    await finalizar(convidados[0], torneioId);

    const torneio = await prisma.torneio.findUniqueOrThrow({ where: { id: torneioId } });
    expect(torneio.finalizado).toBe(false);
    expect(await prisma.pointsHistory.count({ where: { referenceId: torneioId } })).toBe(0);
  });
});
