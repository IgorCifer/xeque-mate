import { describe, expect, it } from "vitest";
import {
  embaralhar,
  gerarTodosContraTodos,
  parearProximaRodada,
  type PartidaExistente,
  type PartidaGerada,
} from "./pareamento";

const semSorteio = () => 0.999999;

const confronto = (p: { whiteId: string; blackId: string | null }) => [p.whiteId, p.blackId].sort().join("-");

const partidas = (rodada: number, ...pares: [string, string | null][]): PartidaExistente[] =>
  pares.map(([whiteId, blackId]) => ({ rodada, whiteId, blackId }));

function pareia(classificacao: string[], existentes: PartidaExistente[]): PartidaGerada[] {
  const rodada = parearProximaRodada(classificacao, existentes, semSorteio);
  expect(rodada).not.toBeNull();
  return rodada!;
}

describe("parearProximaRodada", () => {
  it("na primeira rodada, sorteia a ordem e põe todo mundo para jogar", () => {
    const rodada = pareia(["A", "B", "C", "D", "E", "F"], []);

    expect(rodada.every((p) => p.rodada === 1)).toBe(true);
    expect(rodada.flatMap((p) => [p.whiteId, p.blackId]).sort()).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("o sorteio muda os confrontos da primeira rodada", () => {
    const jogadores = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const sorteios = new Set(
      [0.1, 0.4, 0.7, 0.95].map((valor) =>
        parearProximaRodada(jogadores, [], () => valor)!
          .map(confronto)
          .sort()
          .join(" "),
      ),
    );

    expect(sorteios.size).toBeGreaterThan(1);
  });

  it("a partir da segunda rodada, pareia pela classificação: 1º contra 2º, 3º contra 4º", () => {
    const rodada = pareia(["A", "C", "B", "D"], partidas(1, ["A", "B"], ["C", "D"]));

    expect(rodada.map(confronto)).toEqual(["A-C", "B-D"]);
    expect(rodada.every((p) => p.rodada === 2)).toBe(true);
  });

  it("não repete confronto, mesmo que precise descer na classificação", () => {
    const rodada = pareia(["A", "B", "C", "D"], partidas(1, ["A", "B"], ["C", "D"]));

    expect(rodada.map(confronto)).toEqual(["A-C", "B-D"]);
  });

  it("volta atrás quando a escolha mais próxima deixaria alguém sem adversário", () => {
    const existentes = [...partidas(1, ["A", "B"], ["C", "D"]), ...partidas(2, ["A", "C"], ["B", "D"])];

    const rodada = pareia(["A", "B", "C", "D"], existentes);

    expect(rodada.map(confronto)).toEqual(["A-D", "B-C"]);
  });

  it("dá o bye ao pior classificado que ainda não teve bye", () => {
    const existentes = partidas(1, ["A", "B"], ["C", null]);

    const rodada = pareia(["A", "C", "B"], existentes);

    expect(rodada.find((p) => p.blackId === null)?.whiteId).toBe("B");
    expect(rodada.map(confronto)).toContain("A-C");
  });

  it("nunca repete bye: com três jogadores, cada um tem um bye em três rodadas", () => {
    let existentes: PartidaExistente[] = [];
    for (let i = 0; i < 3; i += 1) existentes = [...existentes, ...pareia(["A", "B", "C"], existentes)];

    const byes = existentes.filter((p) => p.blackId === null).map((p) => p.whiteId);
    expect(byes.sort()).toEqual(["A", "B", "C"]);
    const confrontos = existentes.filter((p) => p.blackId).map(confronto);
    expect(new Set(confrontos).size).toBe(confrontos.length);
  });

  it("devolve null quando não há rodada possível sem repetir confronto ou bye", () => {
    expect(parearProximaRodada(["A", "B"], partidas(1, ["A", "B"]))).toBeNull();
    expect(
      parearProximaRodada(["A", "B", "C"], [
        ...partidas(1, ["A", "B"], ["C", null]),
        ...partidas(2, ["A", "C"], ["B", null]),
        ...partidas(3, ["B", "C"], ["A", null]),
      ]),
    ).toBeNull();
  });

  it("devolve null com menos de dois jogadores", () => {
    expect(parearProximaRodada(["A"], [])).toBeNull();
    expect(parearProximaRodada([], [])).toBeNull();
  });

  it("dá as brancas a quem jogou menos vezes de brancas", () => {
    const rodada = pareia(["A", "C", "B", "D"], partidas(1, ["A", "B"], ["D", "C"]));

    expect(rodada).toEqual([
      { rodada: 2, whiteId: "C", blackId: "A" },
      { rodada: 2, whiteId: "B", blackId: "D" },
    ]);
  });

  it("em seis rodadas com oito jogadores, nunca repete confronto", () => {
    const jogadores = ["A", "B", "C", "D", "E", "F", "G", "H"];
    let existentes: PartidaExistente[] = [];
    for (let i = 0; i < 6; i += 1) {
      const rodada = parearProximaRodada(embaralhar(jogadores, () => 0.37), existentes, () => 0.37);
      expect(rodada).not.toBeNull();
      existentes = [...existentes, ...rodada!];
    }

    const confrontos = existentes.map(confronto);
    expect(new Set(confrontos).size).toBe(confrontos.length);
  });
});

describe("gerarTodosContraTodos", () => {
  const nomes = (quantidade: number) => Array.from({ length: quantidade }, (_, i) => `J${i + 1}`);

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])("com %i jogadores, cada um enfrenta todos os outros uma vez", (quantidade) => {
    const jogadores = nomes(quantidade);
    const partidas = gerarTodosContraTodos(jogadores, () => 0.42);
    const rodadas = quantidade % 2 === 0 ? quantidade - 1 : quantidade;

    const confrontos = partidas.filter((p) => p.blackId).map(confronto);
    expect(confrontos).toHaveLength((quantidade * (quantidade - 1)) / 2);
    expect(new Set(confrontos).size).toBe(confrontos.length);
    expect([...new Set(partidas.map((p) => p.rodada))]).toEqual(Array.from({ length: rodadas }, (_, i) => i + 1));
    for (let rodada = 1; rodada <= rodadas; rodada += 1) {
      const naRodada = partidas.filter((p) => p.rodada === rodada).flatMap((p) => [p.whiteId, p.blackId]);
      expect(naRodada.filter(Boolean).sort()).toEqual([...jogadores].sort());
    }
  });

  it("com número ímpar, cada um folga exatamente uma rodada, sempre no fim da rodada", () => {
    const partidas = gerarTodosContraTodos(nomes(7), () => 0.42);

    const byes = partidas.filter((p) => p.blackId === null);
    expect(byes.map((p) => p.whiteId).sort()).toEqual(nomes(7).sort());
    for (const bye of byes) {
      expect(partidas.filter((p) => p.rodada === bye.rodada).at(-1)).toBe(bye);
    }
  });

  it("equilibra as cores: diferença de no máximo uma e nunca três vezes seguidas a mesma", () => {
    for (const quantidade of [4, 5, 8, 9, 12]) {
      const partidas = gerarTodosContraTodos(nomes(quantidade), () => 0.42);
      for (const jogador of nomes(quantidade)) {
        const cores = partidas
          .filter((p) => p.blackId && (p.whiteId === jogador || p.blackId === jogador))
          .map((p) => (p.whiteId === jogador ? "B" : "P"))
          .join("");
        const brancas = cores.split("").filter((c) => c === "B").length;
        expect(Math.abs(brancas * 2 - cores.length)).toBeLessThanOrEqual(1);
        expect(cores).not.toMatch(/BBB|PPP/);
      }
    }
  });

  it("o sorteio muda os confrontos da primeira rodada", () => {
    const primeiraRodada = (valor: number) =>
      gerarTodosContraTodos(nomes(8), () => valor)
        .filter((p) => p.rodada === 1)
        .map(confronto)
        .sort()
        .join(" ");

    expect(new Set([0.1, 0.4, 0.7, 0.95].map(primeiraRodada)).size).toBeGreaterThan(1);
  });

  it("sem pelo menos dois jogadores, não gera partidas", () => {
    expect(gerarTodosContraTodos(["A"])).toEqual([]);
    expect(gerarTodosContraTodos([])).toEqual([]);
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
