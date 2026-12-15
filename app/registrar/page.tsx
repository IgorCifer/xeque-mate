import { isGoogleAuthEnabled } from "@/lib/auth";
import { safeNextPath } from "@/lib/next-path";
import { redirectIfAuthenticated } from "@/lib/session";
import { AuthScreen } from "@/features/conta/components/auth-screen";
import { RegisterForm } from "@/features/conta/components/register-form";

export default async function RegisterPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await props.searchParams;
  const nextPath = safeNextPath(next);
  await redirectIfAuthenticated(nextPath ?? "/home");

  return (
    <AuthScreen title="Cadastro de Usuário">
      <RegisterForm next={nextPath} googleEnabled={isGoogleAuthEnabled} />
    </AuthScreen>
  );
}
