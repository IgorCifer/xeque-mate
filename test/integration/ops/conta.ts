import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { DomainError } from "@/lib/errors";
import { confirmAccountDeletion, deleteAccount, requestAccountDeletion } from "@/features/conta/dal";
import type { TestUser } from "../users";

type AuthRouteOptions = {
  user?: TestUser;
  body?: unknown;
  ip?: string;
};

type AuthRouteResult = {
  ok: boolean;
  status: number;
  message: string | null;
  json: Record<string, unknown> | null;
  headers: Headers;
};

async function callAuthPost(path: string, { user, body, ip }: AuthRouteOptions = {}): Promise<AuthRouteResult> {
  const headers = new Headers({
    "content-type": "application/json",
    origin: "http://localhost:3000",
  });
  if (user) headers.set("cookie", user.cookie);
  if (ip) headers.set("x-forwarded-for", ip);
  const req = new Request(`http://localhost:3000/api/auth${path}`, {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await authPost(req);
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return {
    ok: res.ok,
    status: res.status,
    message: typeof json?.message === "string" ? json.message : null,
    json,
    headers: res.headers,
  };
}

export async function chamarAuthGet(
  urlOrPath: string,
  { cookie, ip }: { cookie?: string; ip?: string } = {},
): Promise<AuthRouteResult> {
  const url = urlOrPath.startsWith("http")
    ? urlOrPath
    : `http://localhost:3000/api/auth${urlOrPath}`;
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  if (ip) headers.set("x-forwarded-for", ip);
  const req = new Request(url, { method: "GET", headers });
  const res = await authGet(req);
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return {
    ok: res.ok,
    status: res.status,
    message: typeof json?.message === "string" ? json.message : null,
    json,
    headers: res.headers,
  };
}

export function extrairUrlDoTexto(text: string): string {
  const match = text.match(/https?:\/\/\S+/);
  if (!match) throw new Error(`Nenhuma URL encontrada no texto: ${text}`);
  return match[0];
}

async function resultado(operacao: () => Promise<void>) {
  try {
    await operacao();
    return { ok: true as const };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false as const, error };
    throw error;
  }
}

export function excluirConta(user: TestUser, password = "") {
  return resultado(() => deleteAccount({ userId: user.id }, password));
}

export function pedirLinkDeExclusao(user: TestUser) {
  return resultado(() => requestAccountDeletion({ userId: user.id }));
}

export function confirmarExclusao(user: TestUser, token: string) {
  return resultado(() => confirmAccountDeletion({ userId: user.id }, token));
}

export function alterarEmail(user: TestUser, newEmail: string, password?: string, ip?: string) {
  return callAuthPost("/change-email", {
    user,
    body:
      password === undefined
        ? { newEmail, callbackURL: "/userSettings" }
        : { newEmail, password, callbackURL: "/userSettings" },
    ip,
  });
}

export function atualizarUsuario(user: TestUser, body: Record<string, unknown>, ip?: string) {
  return callAuthPost("/update-user", { user, body, ip });
}

export function cadastrarUsuario(
  body: { name: unknown; email: string; password: string },
  ip?: string,
) {
  return callAuthPost("/sign-up/email", { body, ip });
}

export function entrarComEmail(email: string, password: string, ip?: string) {
  return callAuthPost("/sign-in/email", { body: { email, password }, ip });
}

export function solicitarResetSenha(
  email: string,
  redirectTo = "/redefinir-senha",
  ip?: string,
) {
  return callAuthPost("/request-password-reset", { body: { email, redirectTo }, ip });
}

export function redefinirSenha(token: string, newPassword: string, ip?: string) {
  return callAuthPost("/reset-password", { body: { token, newPassword }, ip });
}

export async function iniciarLoginGoogle(errorCallbackURL: string) {
  const res = await callAuthPost("/sign-in/social", {
    body: { provider: "google", callbackURL: "/home", errorCallbackURL },
  });
  const url = new URL(String(res.json?.url));
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { status: res.status, url, state: url.searchParams.get("state") ?? "", cookie };
}
