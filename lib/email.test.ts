import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "./email";

describe("sendEmail", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("envia via API do Resend quando RESEND_API_KEY está configurada", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "Xeque-Mate <no-reply@xequemate.com.br>";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail({
      to: "ana@teste.com",
      subject: "Verifique seu e-mail",
      text: "Link: https://xequemate.com.br/verify",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer re_test_key",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      from: "Xeque-Mate <no-reply@xequemate.com.br>",
      to: ["ana@teste.com"],
      subject: "Verifique seu e-mail",
      text: "Link: https://xequemate.com.br/verify",
    });
  });

  it("lança erro quando o Resend responde com status de erro", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("invalid api key", { status: 403 })));

    await expect(
      sendEmail({ to: "ana@teste.com", subject: "Teste", text: "Corpo" }),
    ).rejects.toThrow("403");
  });

  it("registra no console em desenvolvimento/teste quando RESEND_API_KEY está vazia", async () => {
    delete process.env.RESEND_API_KEY;
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendEmail({ to: "ana@teste.com", subject: "Assunto", text: "Corpo" });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(String(infoSpy.mock.calls[0]?.[0])).toContain("ana@teste.com");
  });

  it("falha em produção quando RESEND_API_KEY não está configurada", async () => {
    delete process.env.RESEND_API_KEY;
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      sendEmail({ to: "ana@teste.com", subject: "Assunto", text: "Corpo" }),
    ).rejects.toThrow("RESEND_API_KEY");
  });
});
