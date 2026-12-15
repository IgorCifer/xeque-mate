import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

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