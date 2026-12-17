"use server";

import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { requireActor } from "@/lib/session";
import { toActionError, toFieldErrors, type ActionState } from "@/lib/actions";
import { confirmAccountDeletion, deleteAccount, requestAccountDeletion } from "./dal";
import { deleteAccountSchema, exclusaoTokenSchema } from "./schemas";

const CONTA_EXCLUIDA_MENSAGEM = "Sua conta foi excluída.";

async function clearSessionCookies() {
  const { authCookies } = await auth.$context;
  const store = await cookies();
  for (const { name, attributes } of Object.values(authCookies)) {
    store.set(name, "", {
      path: attributes.path,
      domain: attributes.domain,
      secure: attributes.secure,
      httpOnly: attributes.httpOnly,
      sameSite: attributes.sameSite?.toLowerCase() as "lax" | "strict" | "none" | undefined,
      maxAge: 0,
    });
  }
}

export async function deleteAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = deleteAccountSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return toFieldErrors(parsed.error);
  try {
    await deleteAccount(actor, parsed.data.password);
  } catch (error) {
    return toActionError(error);
  }
  await clearSessionCookies();
  return { ok: true, message: CONTA_EXCLUIDA_MENSAGEM };
}

export async function requestAccountDeletionAction(): Promise<ActionState> {
  const actor = await requireActor();
  try {
    await requestAccountDeletion(actor);
  } catch (error) {
    return toActionError(error);
  }
  return {
    ok: true,
    message: "Enviamos um link de confirmação para o seu e-mail. Ele vale por 1 hora.",
  };
}

export async function confirmAccountDeletionAction(token: string): Promise<ActionState> {
  const actor = await requireActor();
  const parsed = exclusaoTokenSchema.safeParse(token);
  if (!parsed.success) return { ok: false, error: "Link de exclusão inválido ou expirado. Peça um novo." };
  try {
    await confirmAccountDeletion(actor, parsed.data);
  } catch (error) {
    return toActionError(error);
  }
  await clearSessionCookies();
  return { ok: true, message: CONTA_EXCLUIDA_MENSAGEM };
}
