import { describe, expect, it } from "vitest";
import { oauthErrorMessage } from "./oauth-error";

describe("oauthErrorMessage", () => {
  it("não mostra nada sem erro", () => {
    expect(oauthErrorMessage(undefined)).toBeNull();
    expect(oauthErrorMessage("")).toBeNull();
    expect(oauthErrorMessage(["access_denied"])).toBeNull();
  });

  it("avisa quando a pessoa cancela no Google", () => {
    expect(oauthErrorMessage("access_denied")).toBe("Login com Google cancelado.");
  });

  it("explica a conta com o mesmo e-mail ainda sem verificação", () => {
    expect(oauthErrorMessage("account_not_linked")).toContain("confirme o e-mail");
    expect(oauthErrorMessage("unable_to_link_account")).toContain("confirme o e-mail");
  });

  it("usa a mensagem genérica para os outros códigos", () => {
    expect(oauthErrorMessage("state_mismatch")).toBe(
      "Não foi possível entrar com o Google. Tente de novo.",
    );
  });
});
