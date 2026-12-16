"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireActor } from "@/lib/session";
import { toActionError, toFieldErrors, type ActionState } from "@/lib/actions";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import {
  acceptConvite,
  createTorneio,
  deleteRodadas,
  deleteTorneio,
  finalizeTorneio,
  generateRodada,
  removeParticipante,
  updateResultado,
  updateTorneio,
} from "./dal";
import {
  acceptConviteSchema,
  createTorneioSchema,
  deleteRodadasSchema,
  deleteTorneioSchema,
  finalizeTorneioSchema,
  generateRodadaSchema,
  removeParticipanteSchema,
  updateResultadoSchema,
  updateTorneioSchema,
} from "./schemas";
import type { AcceptConviteState, ConquistasState } from "./types";

export async function acceptConviteAction(
  _prev: AcceptConviteState,
  formData: FormData,
): Promise<AcceptConviteState> {
  const actor = await requireActor();
  const parsed = acceptConviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error);
  let achievements: UnlockedAchievement[];
  try {
    achievements = await acceptConvite(actor, parsed.data.torneioId);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/torneios");
  return { ok: true, message: "Você entrou no torneio!", achievements };
}

export async function updateTorneioAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = updateTorneioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error);
  const { torneioId, ...input } = parsed.data;
  try {
    await updateTorneio(actor, torneioId, input);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/torneios");
  revalidatePath(`/torneios/${torneioId}`);
  return { ok: true, message: "Torneio atualizado" };
}

function revalidateTorneio(torneioId: string) {
  revalidatePath("/torneios");
  revalidatePath(`/torneios/${torneioId}`);
}

function primeiroErro(error: z.ZodError) {
  return { ok: false as const, error: error.issues[0]?.message };
}

export async function generateRodadaAction(torneioId: string): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = generateRodadaSchema.safeParse({ torneioId });
  if (!parsed.success) return primeiroErro(parsed.error);
  let rodadas: number[];
  try {
    rodadas = await generateRodada(actor, parsed.data.torneioId);
  } catch (error) {
    return toActionError(error);
  }
  revalidateTorneio(parsed.data.torneioId);
  const message =
    rodadas.length === 1 ? `Rodada ${rodadas[0]} gerada` : `Rodadas ${rodadas[0]} a ${rodadas.at(-1)} geradas`;
  return { ok: true, message };
}

export async function deleteRodadasAction(torneioId: string): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = deleteRodadasSchema.safeParse({ torneioId });
  if (!parsed.success) return primeiroErro(parsed.error);
  try {
    await deleteRodadas(actor, parsed.data.torneioId);
  } catch (error) {
    return toActionError(error);
  }
  revalidateTorneio(parsed.data.torneioId);
  return { ok: true, message: "Confrontos excluídos e pontuações reiniciadas" };
}

export async function updateResultadoAction(
  torneioId: string,
  partidaId: string,
  resultado: string,
  vencedorDesempateId: string | null = null,
): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = updateResultadoSchema.safeParse({ torneioId, partidaId, resultado, vencedorDesempateId });
  if (!parsed.success) return primeiroErro(parsed.error);
  try {
    await updateResultado(
      actor,
      parsed.data.torneioId,
      parsed.data.partidaId,
      parsed.data.resultado,
      parsed.data.vencedorDesempateId,
    );
  } catch (error) {
    return toActionError(error);
  }
  revalidateTorneio(parsed.data.torneioId);
  return { ok: true };
}

export async function removeParticipanteAction(
  torneioId: string,
  participanteId: string,
): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = removeParticipanteSchema.safeParse({ torneioId, participanteId });
  if (!parsed.success) return primeiroErro(parsed.error);
  try {
    await removeParticipante(actor, parsed.data.torneioId, parsed.data.participanteId);
  } catch (error) {
    return toActionError(error);
  }
  revalidateTorneio(parsed.data.torneioId);
  return { ok: true };
}

export async function finalizeTorneioAction(torneioId: string): Promise<ConquistasState> {
  const actor = await requireActor();
  const parsed = finalizeTorneioSchema.safeParse({ torneioId });
  if (!parsed.success) return primeiroErro(parsed.error);
  let achievements: UnlockedAchievement[];
  try {
    achievements = await finalizeTorneio(actor, parsed.data.torneioId);
  } catch (error) {
    return toActionError(error);
  }
  revalidateTorneio(parsed.data.torneioId);
  revalidatePath("/profile");
  revalidatePath("/ranking");
  return { ok: true, message: "Torneio finalizado", achievements };
}

export async function createTorneioAction(
  _prev: ConquistasState,
  formData: FormData,
): Promise<ConquistasState> {
  const actor = await requireActor();
  const parsed = createTorneioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error);
  let achievements: UnlockedAchievement[];
  try {
    ({ achievements } = await createTorneio(actor, parsed.data));
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/torneios");
  return { ok: true, message: "Torneio criado", achievements };
}

export async function deleteTorneioAction(torneioId: string): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = deleteTorneioSchema.safeParse({ torneioId });
  if (!parsed.success) return primeiroErro(parsed.error);
  try {
    await deleteTorneio(actor, parsed.data.torneioId);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/torneios");
  return { ok: true, message: "Torneio excluído" };
}
