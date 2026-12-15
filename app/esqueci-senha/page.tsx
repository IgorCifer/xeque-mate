import { redirectIfAuthenticated } from "@/lib/session";
import { AuthScreen } from "@/features/conta/components/auth-screen";
import { ForgotPasswordForm } from "@/features/conta/components/forgot-password-form";

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated();

  return (
    <AuthScreen title="Esqueci minha senha">
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
