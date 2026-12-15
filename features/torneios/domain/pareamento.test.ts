import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { embaralhar, gerarRodadasSuicas, type JogadorSuico, type PartidaGerada } from "./pareamento";

const jogadores = (quantidade: number): JogadorSuico[] =>
  Array.from({ length: quantidade }, (_, i) => ({ id: `J${i + 1}`, pontos: 0 }));

const daRodada = (partidas: PartidaGerada[], rodada: number) => partidas.filter((p) => p.rodada === rodada);

const confronto = (p: { whiteId: string; blackId: string | null }) => [p.whiteId, p.blackId].sort().join("-");

function aleatorioComSemente(semente: number) {
  let estado = semente;
  return () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return estado / 4294967296;
  };
}

describe("gerarRodadasSuicas", () => {
  beforeEach(() => {
    vi.spyOn(Math, "random").mockImplementation(aleatorioComSemente(42));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("cada jogador aparece uma vez por rodada", () => {
    const partidas = gerarRodadasSuicas(jogadores(6), [], 3);

    for (const rodada of [1, 2, 3]) {
      const ids = daRodada(partidas, rodada).flatMap((p) => [p.whiteId, p.blackId]);
      expect(ids.sort()).toEqual(["J1", "J2", "J3", "J4", "J5", "J6"]);
    }
  });

  it("não repete confronto entre as rodadas geradas juntas", () => {
    const partidas = gerarRodadasSuicas(jogadores(6), [], 5);

    const confrontos = partidas.map(confronto);
    expect(new Set(confrontos).size).toBe(confrontos.length);
  });

  it("com número ímpar, dá um bye por rodada", () => {
    const partidas = gerarRodadasSuicas(jogadores(5), [], 3);

    for (const rodada of [1, 2, 3]) {
      expect(daRodada(partidas, rodada).filter((p) => p.blackId === null)).toHaveLength(1);
    }
  });

  it("continua a numeração e evita os confrontos e byes que já existem", () => {
    const existentes = [
      { rodada: 1, whiteId: "J1", blackId: "J2" },
      { rodada: 1, whiteId: "J3", blackId: null },
    ];

    const partidas = gerarRodadasSuicas(jogadores(3), existentes, 1);

    expect(partidas.every((p) => p.rodada === 2)).toBe(true);
    expect(partidas.map(confronto)).not.toContain("J1-J2");
    expect(partidas.find((p) => p.blackId === null)?.whiteId).not.toBe("J3");
  });

  it("gera no máximo 10 rodadas por vez e arredonda para baixo", () => {
    expect(new Set(gerarRodadasSuicas(jogadores(20), [], 15).map((p) => p.rodada)).size).toBe(10);
    expect(new Set(gerarRodadasSuicas(jogadores(4), [], 2.7).map((p) => p.rodada)).size).toBe(2);
  });

  it("para quando não há mais confrontos possíveis", () => {
    expect(gerarRodadasSuicas(jogadores(2), [], 3)).toEqual([expect.objectContaining({ rodada: 1 })]);
    expect(new Set(gerarRodadasSuicas(jogadores(4), [], 6).map((p) => p.rodada))).toEqual(new Set([1, 2, 3]));
  });

  it("só embaralha a primeira rodada", () => {
    const fixo = () => 0;
    const primeira = gerarRodadasSuicas(jogadores(4), [], 1, fixo);
    const segunda = gerarRodadasSuicas(
      jogadores(4),
      primeira.map((p) => ({ ...p })),
      1,
      () => {
        throw new Error("não deveria embaralhar");
      },
    );

    expect(segunda).toHaveLength(2);
    expect(segunda.every((p) => p.rodada === 2)).toBe(true);
  });
});

describe("embaralhar", () => {
  it("devolve os mesmos itens sem mudar a lista original", () => {
    const lista = [1, 2, 3, 4, 5];

    const embaralhada = embaralhar(lista, () => 0.3);

    expect(lista).toEqual([1, 2, 3, 4, 5]);
    expect([...embaralhada].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
