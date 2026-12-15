"use server";

import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/session";
import { toActionError, toFieldErrors, type ActionState } from "@/lib/actions";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import { acceptConvite, updateTorneio } from "./dal";
import { acceptConviteSchema, updateTorneioSchema } from "./schemas";
import type { AcceptConviteState } from "./types";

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
