"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toFieldErrors, type ActionState } from "@/lib/actions";
import { authRequest } from "../auth-request";
import { forgotPasswordSchema } from "../schemas";
import { TextField } from "./fields";

const REQUEST_ERROR = "Não foi possível enviar o link. Tente novamente.";
const TOO_MANY_REQUESTS = "Muitas tentativas. Aguarde um minuto e tente novamente.";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (_prev: ActionState, formData: FormData): Promise<ActionState> => {
      const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
      if (!parsed.success) return toFieldErrors(parsed.error);
      const failure = await authRequest(
        () =>
          authClient.requestPasswordReset({
            email: parsed.data.email,
            redirectTo: "/redefinir-senha",
          }),
        REQUEST_ERROR,
      );
      if (failure) {
        const message = failure.status === 429 ? TOO_MANY_REQUESTS : REQUEST_ERROR;
        toast.error(message);
        return { ok: false, error: message };
      }
      setSent(true);
      return { ok: true };
    },
    null,
  );
  const errors = state?.ok === false ? state.fieldErrors : undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setEmail(event.target.value);
  }

  if (sent) {
    return (
      <div className="space-y-6 text-center text-white">
        <p className="text-sm">
          Se o e-mail estiver cadastrado, enviamos um link para redefinir sua senha.
        </p>
        <Button
          asChild
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <TextField
        name="email"
        type="email"
        label="E-mail"
        placeholder="Digite seu e-mail"
        autoComplete="email"
        value={email}
        onChange={handleChange}
        disabled={pending}
        errors={errors?.email}
      />
      <div className="mt-8 space-y-4">
        <Button
          type="submit"
          disabled={pending}
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          {pending ? "Enviando..." : "Enviar link"}
        </Button>
        <Button
          asChild
          className="h-auto w-full rounded-sm border-b-4 border-info-600 bg-info-400 p-3 text-xs font-bold text-white transition hover:bg-info-500"
        >
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </div>
    </form>
  );
}
