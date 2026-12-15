import { AuthScreen } from "@/features/conta/components/auth-screen";
import { ResetPasswordForm } from "@/features/conta/components/reset-password-form";

export default async function ResetPasswordPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, error } = await props.searchParams;
  const tokenValue = typeof token === "string" ? token : undefined;
  const errorValue = typeof error === "string" ? error : undefined;

  return (
    <AuthScreen title="Redefinir senha">
      <ResetPasswordForm token={tokenValue} urlError={errorValue} />
    </AuthScreen>
  );
}
