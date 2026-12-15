import { POST as createTorneioRoute } from "@/app/api/torneios/route";
import { PUT as updateTorneioRoute } from "@/app/api/torneios/[id]/route";
import type { ResultadoPartida } from "@/app/generated/prisma2/client";
import { acceptConvite, generateRodadas, updateResultado } from "@/features/torneios/dal";
import { callRoute } from "../http";
import { createUser, createUsers, type TestUser } from "../users";

export async function criarTorneio(user: TestUser, nome = "Torneio de teste") {
  return callRoute(createTorneioRoute, {
    method: "POST",
    path: "/api/torneios",
    user,
    body: { nome, data: "2099-01-01", modo: "Blitz" },
  });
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
  return callRoute(updateTorneioRoute, {
    method: "PUT",
    path: `/api/torneios/${torneioId}`,
    user,
    body: { finalizado: true },
    params: { id: torneioId },
  });
}

export async function seedTorneio(jogadores: number) {
  const criador = await createUser("Criador");
  const criado = await criarTorneio(criador);
  if (criado.status !== 201 || typeof criado.json?.id !== "string") {
    throw new Error(`Falha ao criar torneio: ${criado.status} ${JSON.stringify(criado.json)}`);
  }
  const torneioId = criado.json.id;
  const convidados = await createUsers(jogadores - 1, "Convidado");
  for (const convidado of convidados) {
    await aceitarConvite(convidado, torneioId);
  }
  return { criador, convidados, torneioId };
}
