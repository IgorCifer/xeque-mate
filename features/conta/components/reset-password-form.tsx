"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toFieldErrors, type ActionState } from "@/lib/actions";
import { authRequest } from "../auth-request";
import { resetPasswordSchema } from "../schemas";
import { PasswordField } from "./fields";

const RESET_ERROR = "Link inválido ou expirado. Solicite um novo link.";
const TOO_MANY_REQUESTS = "Muitas tentativas. Aguarde um minuto e tente novamente.";

export function ResetPasswordForm({
  token,
  urlError,
}: {
  token?: string;
  urlError?: string;
}) {
  const [values, setValues] = useState({ newPassword: "", confirmPassword: "" });
  const [done, setDone] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (_prev: ActionState, formData: FormData): Promise<ActionState> => {
      if (!token) return { ok: false, error: RESET_ERROR };
      const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
      if (!parsed.success) return toFieldErrors(parsed.error);
      const failure = await authRequest(
        () =>
          authClient.resetPassword({
            newPassword: parsed.data.newPassword,
            token,
          }),
        RESET_ERROR,
      );
      if (failure) {
        const message = failure.status === 429 ? TOO_MANY_REQUESTS : RESET_ERROR;
        toast.error(message);
        return { ok: false, error: message };
      }
      setDone(true);
      toast.success("Senha redefinida com sucesso!");
      return { ok: true };
    },
    null,
  );
  const errors = state?.ok === false ? state.fieldErrors : undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  if (urlError || !token) {
    return (
      <div className="space-y-6 text-center text-white">
        <p className="text-sm">
          O link de redefinição de senha é inválido ou expirou. Solicite um novo link.
        </p>
        <Button
          asChild
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <Link href="/esqueci-senha">Solicitar novo link</Link>
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-6 text-center text-white">
        <p className="text-sm">Sua senha foi redefinida com sucesso. Você já pode fazer login.</p>
        <Button
          asChild
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <Link href="/login">Ir para o login</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <PasswordField
        name="newPassword"
        label="Nova senha"
        placeholder="Digite sua nova senha"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={handleChange}
        disabled={pending}
        errors={errors?.newPassword}
      />
      <PasswordField
        name="confirmPassword"
        label="Confirmar nova senha"
        placeholder="Confirme sua nova senha"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={handleChange}
        disabled={pending}
        errors={errors?.confirmPassword}
      />
      <div className="mt-8 space-y-4">
        <Button
          type="submit"
          disabled={pending}
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          {pending ? "Salvando..." : "Redefinir senha"}
        </Button>
      </div>
    </form>
  );
}
