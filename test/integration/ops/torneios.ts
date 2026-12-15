import type { ResultadoPartida } from "@/app/generated/prisma2/client";
import {
  acceptConvite,
  createTorneio,
  finalizeTorneio,
  generateRodadas,
  updateResultado,
} from "@/features/torneios/dal";
import { createUser, createUsers, type TestUser } from "../users";

export async function criarTorneio(user: TestUser, nome = "Torneio de teste") {
  return createTorneio(
    { userId: user.id },
    { nome, data: new Date(2099, 0, 1), modo: "Blitz", descricao: null },
  );
}

export async function aceitarConvite(user: TestUser, torneioId: string) {
  return acceptConvite({ userId: user.id }, torneioId);
}

export async function gerarRodadas(user: TestUser, torneioId: string, rounds = 1) {
  return generateRodadas({ userId: user.id }, torneioId, rounds);
}

export async function lancarResultado(
  user: TestUser,
  torneioId: string,
  partidaId: string,
  resultado: ResultadoPartida,
) {
  return updateResultado({ userId: user.id }, torneioId, partidaId, resultado);
}

export async function finalizar(user: TestUser, torneioId: string) {
  return finalizeTorneio({ userId: user.id }, torneioId);
}

export async function seedTorneio(jogadores: number) {
  const criador = await createUser("Criador");
  const { id: torneioId } = await criarTorneio(criador);
  const convidados = await createUsers(jogadores - 1, "Convidado");
  for (const convidado of convidados) {
    await aceitarConvite(convidado, torneioId);
  }
  return { criador, convidados, torneioId };
}
