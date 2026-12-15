import { APIError } from "better-auth/api";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { auth } from "@/lib/auth";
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

export async function excluirConta(user: TestUser, password?: string) {
  try {
    await auth.api.deleteUser({
      body: password === undefined ? {} : { password },
      headers: new Headers({ cookie: user.cookie }),
    });
    return { ok: true as const };
  } catch (error) {
    if (error instanceof APIError) return { ok: false as const, message: error.message };
    throw error;
  }
}

export function excluirContaHttp(user: TestUser, password?: string, ip?: string) {
  return callAuthPost("/delete-user", {
    user,
    body: password === undefined ? {} : { password },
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
