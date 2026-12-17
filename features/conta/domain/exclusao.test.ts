import { describe, expect, it } from "vitest";
import { EXCLUSAO_IDENTIFIER_PREFIX, emailAnonimizado, exclusaoIdentifier, exclusaoUrl } from "./exclusao";

describe("emailAnonimizado", () => {
  it("gera um endereço único por usuário num domínio que não recebe e-mail", () => {
    expect(emailAnonimizado("abc")).toBe("removido-abc@xeque-mate.invalid");
    expect(emailAnonimizado("abc")).not.toBe(emailAnonimizado("def"));
  });
});

describe("exclusaoIdentifier", () => {
  it("prefixa o token para não misturar com os tokens do better-auth", () => {
    expect(exclusaoIdentifier("tok")).toBe(`${EXCLUSAO_IDENTIFIER_PREFIX}tok`);
    expect(exclusaoIdentifier("tok").startsWith("reset-password:")).toBe(false);
  });
});

describe("exclusaoUrl", () => {
  it("aponta para a página de confirmação com o token na query", () => {
    expect(exclusaoUrl("http://localhost:3000", "a b")).toBe(
      "http://localhost:3000/userSettings/account-delete/confirmar?token=a+b",
    );
  });
});
