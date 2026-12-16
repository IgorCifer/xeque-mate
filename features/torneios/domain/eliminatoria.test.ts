import { describe, expect, it } from "vitest";
import type { ResultadoPartida } from "@/app/generated/prisma2/enums";
import {
  gerarPrimeiraFase,
  gerarProximaFase,
  posicoesNaEliminatoria,
  rodadasDaEliminatoria,
  vencedorDaPartida,
  type PartidaDaChave,
} from "./eliminatoria";
import type { PartidaGerada } from "./pareamento";

const nomes = (quantidade: number) => Array.from({ length: quantidade }, (_, i) => `J${i + 1}`);

const naChave = (geradas: PartidaGerada[]): PartidaDaChave[] =>
  geradas.map((partida, i) => ({
    ...partida,
    mesa: i + 1,
    resultado: partida.blackId ? null : "WHITE_WIN",
    vencedorDesempateId: null,
  }));

const comResultado = (
  partidas: PartidaDaChave[],
  decidir: (partida: PartidaDaChave) => Pick<PartidaDaChave, "resultado" | "vencedorDesempateId">,
) => partidas.map((partida) => (partida.blackId && !partida.resultado ? { ...partida, ...decidir(partida) } : partida));

const brancasVencem = () => ({ resultado: "WHITE_WIN" as ResultadoPartida, vencedorDesempateId: null });

function jogarAteOFim(quantidade: number) {
  let partidas = comResultado(naChave(gerarPrimeiraFase(nomes(quantidade), () => 0.42)), brancasVencem);
  for (;;) {
    const proxima = gerarProximaFase(partidas);
    if (!proxima) return partidas;
    partidas = [...partidas, ...comResultado(naChave(proxima), brancasVencem)];
  }
}

describe("rodadasDaEliminatoria", () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [16, 4],
  ])("com %i jogadores, são %i rodadas", (jogadores, rodadas) => {
    expect(rodadasDaEliminatoria(jogadores)).toBe(rodadas);
  });
});

describe("vencedorDaPartida", () => {
  const partida = (resultado: ResultadoPartida | null, vencedorDesempateId: string | null = null) => ({
    whiteId: "A",
    blackId: "B",
    resultado,
    vencedorDesempateId,
  });

  it("é quem venceu, ou quem avançou no desempate quando empatou", () => {
    expect(vencedorDaPartida(partida("WHITE_WIN"))).toBe("A");
    expect(vencedorDaPartida(partida("BLACK_WIN"))).toBe("B");
    expect(vencedorDaPartida(partida("DRAW", "B"))).toBe("B");
  });

  it("não existe sem resultado ou em empate sem desempate", () => {
    expect(vencedorDaPartida(partida(null))).toBeNull();
    expect(vencedorDaPartida(partida("DRAW"))).toBeNull();
  });

  it("no bye, é quem folgou", () => {
    expect(vencedorDaPartida({ whiteId: "A", blackId: null, resultado: "WHITE_WIN", vencedorDesempateId: null })).toBe("A");
  });
});

describe("gerarPrimeiraFase", () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 12, 16, 17])(
    "com %i jogadores, completa a chave com byes até a potência de 2",
    (quantidade) => {
      const fase = gerarPrimeiraFase(nomes(quantidade), () => 0.42);
      const chave = 2 ** rodadasDaEliminatoria(quantidade);

      expect(fase).toHaveLength(chave / 2);
      expect(fase.every((p) => p.rodada === 1)).toBe(true);
      expect(fase.filter((p) => p.blackId === null)).toHaveLength(chave - quantidade);
      expect(fase.flatMap((p) => [p.whiteId, p.blackId]).filter(Boolean).sort()).toEqual(nomes(quantidade).sort());
    },
  );

  it("espalha os byes para que dois byes não se cruzem na fase seguinte enquanto der", () => {
    for (const quantidade of [5, 6, 9, 10, 11, 12]) {
      const fase = gerarPrimeiraFase(nomes(quantidade), () => 0.42);
      const byes = fase.filter((p) => p.blackId === null).length;
      if (byes > fase.length / 2) continue;
      for (let i = 0; i < fase.length; i += 2) {
        expect(fase[i].blackId === null && fase[i + 1].blackId === null).toBe(false);
      }
    }
  });

  it("o sorteio muda os confrontos", () => {
    const sorteios = new Set(
      [0.1, 0.4, 0.7, 0.95].map((valor) =>
        gerarPrimeiraFase(nomes(8), () => valor)
          .map((p) => [p.whiteId, p.blackId].sort().join("-"))
          .sort()
          .join(" "),
      ),
    );
    expect(sorteios.size).toBeGreaterThan(1);
  });

  it("sem pelo menos dois jogadores, não gera partidas", () => {
    expect(gerarPrimeiraFase(["A"])).toEqual([]);
  });
});

describe("gerarProximaFase", () => {
  const partida = (
    mesa: number,
    whiteId: string,
    blackId: string | null,
    resultado: ResultadoPartida | null,
    vencedorDesempateId: string | null = null,
  ): PartidaDaChave => ({ rodada: 1, mesa, whiteId, blackId, resultado, vencedorDesempateId });

  it("cruza o vencedor de cada mesa com o da mesa seguinte, inclusive quem avançou no desempate", () => {
    const proxima = gerarProximaFase([
      partida(3, "E", "F", "DRAW", "F"),
      partida(1, "A", "B", "WHITE_WIN"),
      partida(2, "C", null, "WHITE_WIN"),
      partida(4, "G", "H", "BLACK_WIN"),
    ]);

    expect(proxima?.map((p) => [p.whiteId, p.blackId].sort().join("-"))).toEqual(["A-C", "F-H"]);
    expect(proxima?.every((p) => p.rodada === 2)).toBe(true);
  });

  it("dá as brancas a quem jogou menos de brancas", () => {
    const proxima = gerarProximaFase([partida(1, "A", "B", "WHITE_WIN"), partida(2, "C", "D", "BLACK_WIN")]);

    expect(proxima).toEqual([{ rodada: 2, whiteId: "D", blackId: "A" }]);
  });

  it("depois da final, não há próxima fase", () => {
    expect(gerarProximaFase([partida(1, "A", "B", "WHITE_WIN")])).toBeNull();
    expect(gerarProximaFase([])).toBeNull();
  });

  it.each([2, 3, 5, 8, 11])("com %i jogadores, a chave termina num campeão só", (quantidade) => {
    const partidas = jogarAteOFim(quantidade);

    expect(Math.max(...partidas.map((p) => p.rodada))).toBe(rodadasDaEliminatoria(quantidade));
    const eliminados = partidas.filter((p) => p.blackId).map((p) => (vencedorDaPartida(p) === p.whiteId ? p.blackId : p.whiteId));
    expect(new Set(eliminados).size).toBe(quantidade - 1);
  });
});

describe("posicoesNaEliminatoria", () => {
  it("campeão 1º, vice 2º, semifinalistas 3º e quem caiu antes divide a posição da fase", () => {
    const partidas = jogarAteOFim(6);

    const posicoes = [...posicoesNaEliminatoria(nomes(6), partidas).values()].sort((a, b) => a - b);

    expect(posicoes).toEqual([1, 2, 3, 3, 5, 5]);
  });

  it("finalizada antes da final, quem segue vivo divide o 1º lugar", () => {
    const primeiraFase = comResultado(naChave(gerarPrimeiraFase(nomes(4), () => 0.42)), brancasVencem);

    const posicoes = [...posicoesNaEliminatoria(nomes(4), primeiraFase).values()].sort((a, b) => a - b);

    expect(posicoes).toEqual([1, 1, 3, 3]);
  });

  it("sem partidas, todos dividem o 1º lugar", () => {
    expect([...posicoesNaEliminatoria(nomes(3), []).values()]).toEqual([1, 1, 1]);
  });
});
