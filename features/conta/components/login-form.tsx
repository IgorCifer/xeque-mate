"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toFieldErrors, type ActionState } from "@/lib/actions";
import { authPagePath } from "@/lib/next-path";
import { authRequest } from "../auth-request";
import { loginSchema } from "../schemas";
import { AuthSwitchLink } from "./auth-switch-link";
import { PasswordField, TextField } from "./fields";
import { GoogleAuthSection } from "./google-auth-button";

const INVALID_CREDENTIALS = "E-mail ou senha inválidos.";
const EMAIL_NOT_VERIFIED =
  "E-mail não verificado. Enviamos um novo link de verificação para o seu e-mail.";
const TOO_MANY_REQUESTS = "Muitas tentativas. Aguarde um minuto e tente novamente.";

export function LoginForm({
  next,
  googleEnabled = false,
  oauthError = null,
}: {
  next: string | null;
  googleEnabled?: boolean;
  oauthError?: string | null;
}) {
  const router = useRouter();
  const destination = next ?? "/home";
  const [values, setValues] = useState({ email: "", password: "" });
  const [state, formAction, pending] = useActionState(
    async (_prev: ActionState, formData: FormData): Promise<ActionState> => {
      const parsed = loginSchema.safeParse(Object.fromEntries(formData));
      if (!parsed.success) return toFieldErrors(parsed.error);
      const failure = await authRequest(
        () => authClient.signIn.email({ ...parsed.data, callbackURL: destination }),
        INVALID_CREDENTIALS,
      );
      if (failure) {
        const message =
          failure.status === 429
            ? TOO_MANY_REQUESTS
            : failure.code === "EMAIL_NOT_VERIFIED"
              ? EMAIL_NOT_VERIFIED
              : INVALID_CREDENTIALS;
        toast.error(message);
        return { ok: false, error: message };
      }
      router.push(destination);
      return { ok: true };
    },
    null,
  );
  const errors = state?.ok === false ? state.fieldErrors : undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="mt-6 space-y-6">
      {googleEnabled && (
        <GoogleAuthSection
          callbackURL={destination}
          errorCallbackURL={authPagePath("/login", next)}
          error={oauthError}
          disabled={pending}
        />
      )}
      <form action={formAction} className="space-y-5">
        <TextField
          name="email"
          type="email"
          label="E-mail"
          placeholder="Seu e-mail"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          disabled={pending}
          errors={errors?.email}
        />
        <div className="space-y-2">
          <PasswordField
            name="password"
            label="Senha"
            placeholder="Sua senha"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            disabled={pending}
            errors={errors?.password}
          />
          <Link
            href="/esqueci-senha"
            className="inline-block text-xs font-semibold text-brand-400 hover:underline hover:underline-offset-4"
          >
            Esqueci minha senha
          </Link>
        </div>
        <Button
          type="submit"
          disabled={pending}
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-sm font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <LogIn />
          {pending ? "Entrando..." : "Entrar"}
        </Button>
      </form>
      <AuthSwitchLink
        href={authPagePath("/registrar", next)}
        icon={<UserPlus />}
        question="Não tem uma conta?"
        action="Crie sua conta"
      />
    </div>
  );
}
