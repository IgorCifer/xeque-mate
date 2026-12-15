"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toFieldErrors, type ActionState } from "@/lib/actions";
import { authPagePath } from "@/lib/next-path";
import { authRequest } from "../auth-request";
import { registerSchema } from "../schemas";
import { AuthSwitchLink } from "./auth-switch-link";
import { PasswordField, TextField } from "./fields";
import { GoogleAuthSection } from "./google-auth-button";

const REGISTER_ERROR = "Não foi possível cadastrar. Tente novamente.";
const TOO_MANY_REQUESTS = "Muitas tentativas. Aguarde um minuto e tente novamente.";

export function RegisterForm({
  next,
  googleEnabled = false,
  oauthError = null,
}: {
  next: string | null;
  googleEnabled?: boolean;
  oauthError?: string | null;
}) {
  const destination = next ?? "/home";
  const [sent, setSent] = useState(false);
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    repeatPassword: "",
  });
  const [state, formAction, pending] = useActionState(
    async (_prev: ActionState, formData: FormData): Promise<ActionState> => {
      const parsed = registerSchema.safeParse(Object.fromEntries(formData));
      if (!parsed.success) return toFieldErrors(parsed.error);
      const { name, email, password } = parsed.data;
      const failure = await authRequest(
        () => authClient.signUp.email({ name, email, password, callbackURL: destination }),
        REGISTER_ERROR,
      );
      if (failure) {
        const message = failure.status === 429 ? TOO_MANY_REQUESTS : REGISTER_ERROR;
        toast.error(message);
        return { ok: false, error: message };
      }
      setSent(true);
      toast.success("Cadastro realizado! Verifique seu e-mail para entrar.");
      return { ok: true };
    },
    null,
  );
  const errors = state?.ok === false ? state.fieldErrors : undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  if (sent) {
    return (
      <div className="space-y-6 text-center text-white">
        <p className="text-sm">
          Enviamos um link de verificação para o seu e-mail. Abra o link para ativar sua conta e entrar.
        </p>
        <Button
          asChild
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-xs font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <Link href={authPagePath("/login", next)}>Ir para o login</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      {googleEnabled && (
        <GoogleAuthSection
          callbackURL={destination}
          errorCallbackURL={authPagePath("/registrar", next)}
          error={oauthError}
          disabled={pending}
        />
      )}
      <form action={formAction} className="space-y-5">
        <TextField
          name="name"
          label="Nome"
          placeholder="Seu nome"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          disabled={pending}
          errors={errors?.name}
        />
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
        <PasswordField
          name="password"
          label="Senha"
          placeholder="Pelo menos 8 caracteres"
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          disabled={pending}
          errors={errors?.password}
        />
        <PasswordField
          name="repeatPassword"
          label="Repetir senha"
          placeholder="Repita a senha"
          autoComplete="new-password"
          value={values.repeatPassword}
          onChange={handleChange}
          disabled={pending}
          errors={errors?.repeatPassword}
        />
        <Button
          type="submit"
          disabled={pending}
          className="h-auto w-full rounded-sm border-b-4 border-brand-500 bg-brand-400 p-3 text-sm font-bold text-white transition hover:border-brand-900 hover:bg-brand-600"
        >
          <UserPlus />
          {pending ? "Cadastrando..." : "Criar conta"}
        </Button>
      </form>
      <AuthSwitchLink
        href={authPagePath("/login", next)}
        icon={<LogIn />}
        question="Já tem uma conta?"
        action="Entrar"
      />
    </div>
  );
}
