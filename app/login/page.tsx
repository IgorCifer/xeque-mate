import { isGoogleAuthEnabled } from "@/lib/auth";
import { safeNextPath } from "@/lib/next-path";
import { redirectIfAuthenticated } from "@/lib/session";
import { AuthScreen } from "@/features/conta/components/auth-screen";
import { LoginForm } from "@/features/conta/components/login-form";

export default async function LoginPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await props.searchParams;
  const nextPath = safeNextPath(next);
  await redirectIfAuthenticated(nextPath ?? "/home");

  return (
    <AuthScreen title="Login">
      <LoginForm next={nextPath} googleEnabled={isGoogleAuthEnabled} />
    </AuthScreen>
  );
}
