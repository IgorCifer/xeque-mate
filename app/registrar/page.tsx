import { isGoogleAuthEnabled } from "@/lib/auth";
import { safeNextPath } from "@/lib/next-path";
import { oauthErrorMessage } from "@/features/conta/domain/oauth-error";
import { redirectIfAuthenticated } from "@/lib/session";
import { AuthScreen } from "@/features/conta/components/auth-screen";
import { RegisterForm } from "@/features/conta/components/register-form";

export default async function RegisterPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next, error } = await props.searchParams;
  const nextPath = safeNextPath(next);
  await redirectIfAuthenticated(nextPath ?? "/home");

  return (
    <AuthScreen title="Crie sua conta">
      <RegisterForm
        next={nextPath}
        googleEnabled={isGoogleAuthEnabled}
        oauthError={oauthErrorMessage(error)}
      />
    </AuthScreen>
  );
}
