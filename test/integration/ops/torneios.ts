import type { FormatoTorneio, ResultadoPartida } from "@/app/generated/prisma2/client";
import {
  acceptConvite,
  createTorneio,
  finalizeTorneio,
  generateRodada,
  updateResultado,
} from "@/features/torneios/dal";
import { createUser, createUsers, type TestUser } from "../users";

export async function criarTorneio(
  user: TestUser,
  nome = "Torneio de teste",
  formato: FormatoTorneio = "SUICO",
) {
  return createTorneio(
    { userId: user.id },
    { nome, data: new Date(2099, 0, 1), modo: "Blitz", formato, descricao: null },
  );
}

export async function aceitarConvite(user: TestUser, torneioId: string) {
  return acceptConvite({ userId: user.id }, torneioId);
}

export async function gerarRodada(user: TestUser, torneioId: string) {
  return generateRodada({ userId: user.id }, torneioId);
}

export async function lancarResultado(
  user: TestUser,
  torneioId: string,
  partidaId: string,
  resultado: ResultadoPartida,
  vencedorDesempateId: string | null = null,
) {
  return updateResultado({ userId: user.id }, torneioId, partidaId, resultado, vencedorDesempateId);
}

export async function finalizar(user: TestUser, torneioId: string) {
  return finalizeTorneio({ userId: user.id }, torneioId);
}

export async function seedTorneio(jogadores: number, formato: FormatoTorneio = "SUICO") {
  const criador = await createUser("Criador");
  const { id: torneioId } = await criarTorneio(criador, "Torneio de teste", formato);
  const convidados = await createUsers(jogadores - 1, "Convidado");
  for (const convidado of convidados) {
    await aceitarConvite(convidado, torneioId);
  }
  return { criador, convidados, torneioId };
}
