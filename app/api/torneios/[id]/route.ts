import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { awardTournamentPoints } from "@/features/pontos/internal";
import { recordTournamentFinished } from "@/features/conquistas/internal";

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const session = await auth.api.getSession({ headers: req.headers });

    if (!session) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const torneio = await prisma.torneio.findUnique({
      where: { id }
    });

    if (!torneio || torneio.criadorId !== session.user.id) {
      return NextResponse.json(
        { error: "Torneio não encontrado ou sem permissão" },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (body?.finalizado !== true) {
      return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
    }

    const awards = await prisma.$transaction(async (tx) => {
      const { count } = await tx.torneio.updateMany({
        where: { id, finalizado: false },
        data: { finalizado: true },
      });
      if (count !== 1) return null;

      const awards = await awardTournamentPoints(id, tx);
      console.log(`Pontos distribuídos no torneio ${id}:`, awards);
      return awards ?? [];
    });

    if (!awards) {
      return NextResponse.json(
        { error: "Torneio já finalizado" },
        { status: 409 }
      );
    }

    const desbloqueadas = await Promise.all(
      awards.map(async ({ userId }) => ({
        userId,
        unlocked: await recordTournamentFinished(userId),
      }))
    );
    const unlockedAchievements =
      desbloqueadas.find((d) => d.userId === session.user.id)?.unlocked ?? [];

    const updated = await prisma.torneio.findUnique({ where: { id } });
    return NextResponse.json({ ...updated, unlockedAchievements });
  } catch (error) {
    console.error("Erro PUT /torneios/[id]:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const session = await auth.api.getSession({ headers: req.headers });

    if (!session) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const torneio = await prisma.torneio.findUnique({
      where: { id }
    });

    if (!torneio || torneio.criadorId !== session.user.id) {
      return NextResponse.json(
        { error: "Torneio não encontrado ou sem permissão" },
        { status: 404 }
      );
    }

    await prisma.torneio.delete({
      where: { id }
    });

    return NextResponse.json({ message: "Torneio deletado", id });
  } catch (error) {
    console.error("Erro DELETE /torneios/[id]:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}