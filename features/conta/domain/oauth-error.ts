const CANCELLED = "Login com Google cancelado.";
const NOT_LINKED =
  "Já existe uma conta com este e-mail, ainda sem verificação. Entre com e-mail e senha e confirme o e-mail para usar o Google.";
export const GOOGLE_AUTH_ERROR = "Não foi possível entrar com o Google. Tente de novo.";

const MESSAGES: Record<string, string> = {
  access_denied: CANCELLED,
  account_not_linked: NOT_LINKED,
  unable_to_link_account: NOT_LINKED,
};

export function oauthErrorMessage(code: unknown): string | null {
  if (typeof code !== "string" || !code) return null;
  return MESSAGES[code] ?? GOOGLE_AUTH_ERROR;
}
