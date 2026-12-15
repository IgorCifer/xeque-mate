type RespostaLegada =
  | { ok: true; json: Record<string, unknown> }
  | { ok: false; error: string | null };

export async function chamarApiLegada(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<RespostaLegada> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || typeof json.error === "string") {
      return { ok: false, error: typeof json.error === "string" ? json.error : null };
    }
    return { ok: true, json };
  } catch {
    return { ok: false, error: null };
  }
}
