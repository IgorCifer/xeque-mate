export const NOME_ANONIMIZADO = "Jogador removido";

export const EXCLUSAO_LINK_VALIDADE_MS = 60 * 60 * 1000;

export const EXCLUSAO_IDENTIFIER_PREFIX = "excluir-conta:";

export function emailAnonimizado(userId: string): string {
  return `removido-${userId}@xeque-mate.invalid`;
}

export function exclusaoIdentifier(token: string): string {
  return `${EXCLUSAO_IDENTIFIER_PREFIX}${token}`;
}

export function exclusaoUrl(baseUrl: string, token: string): string {
  const url = new URL("/userSettings/account-delete/confirmar", baseUrl);
  url.searchParams.set("token", token);
  return url.toString();
}
