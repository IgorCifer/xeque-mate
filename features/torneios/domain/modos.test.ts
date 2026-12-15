import { describe, expect, it } from "vitest";
import { imagemDoModo, normalizarModo } from "./modos";

describe("normalizarModo", () => {
  it.each(["Classic", "Bullet", "Blitz", "Rapid"])("mantém %s", (modo) => {
    expect(normalizarModo(modo)).toBe(modo);
  });

  it("traduz os nomes antigos em português", () => {
    expect(normalizarModo("Clássico")).toBe("Classic");
    expect(normalizarModo("Rápido")).toBe("Rapid");
  });

  it("devolve null para um modo desconhecido", () => {
    expect(normalizarModo("Armageddon")).toBeNull();
  });
});

describe("imagemDoModo", () => {
  it("usa a peça do modo, inclusive pelo nome antigo", () => {
    expect(imagemDoModo("Blitz")).toBe("/black-bishop.png");
    expect(imagemDoModo("Rápido")).toBe("/black-rook.png");
  });

  it("usa a imagem genérica para um modo desconhecido", () => {
    expect(imagemDoModo("Armageddon")).toBe("/chess.png");
  });
});
