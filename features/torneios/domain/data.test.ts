import { describe, expect, it } from "vitest";
import { dataNoPassado, formatDataInput, parseDataTorneio } from "./data";

describe("parseDataTorneio", () => {
  it("lê o dia à meia-noite do fuso do servidor", () => {
    expect(parseDataTorneio("2026-12-20")).toEqual(new Date(2026, 11, 20));
  });
});

describe("formatDataInput", () => {
  it("formata o dia no fuso do servidor, com zeros à esquerda", () => {
    expect(formatDataInput(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });

  it("devolve o mesmo dia que parseDataTorneio leu", () => {
    expect(formatDataInput(parseDataTorneio("2026-03-09"))).toBe("2026-03-09");
  });
});

describe("dataNoPassado", () => {
  const agora = new Date(2026, 5, 15, 14, 0);

  it("aceita hoje e os próximos dias", () => {
    expect(dataNoPassado(new Date(2026, 5, 15), agora)).toBe(false);
    expect(dataNoPassado(new Date(2026, 5, 16), agora)).toBe(false);
  });

  it("recusa ontem", () => {
    expect(dataNoPassado(new Date(2026, 5, 14), agora)).toBe(true);
  });
});
