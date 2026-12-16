import { describe, expect, it } from "vitest";
import { ResultadoPartida } from "@/app/generated/prisma2/enums";
import {
  compareTournamentRanking,
  pontosDaPartida,
  rankTournament,
  type RankingPartida,
} from "./classificacao";

const { WHITE_WIN, BLACK_WIN, DRAW } = ResultadoPartida;

const jogadores = (...ids: string[]) => ids.map((id) => ({ id }));

const partida = (
  whiteId: string,
  blackId: string | null,
  resultado: ResultadoPartida | null,
): RankingPartida => ({ rodada: 1, whiteId, blackId, resultado, vencedorDesempateId: null });

const ids = (classificados: readonly { id: string }[]) => classificados.map((c) => c.id);
const posicoes = (classificados: readonly { posicao: number }[]) => classificados.map((c) => c.posicao);

describe("pontosDaPartida", () => {
  it.each([
    [WHITE_WIN, 1, 0],
    [BLACK_WIN, 0, 1],
    [DRAW, 0.5, 0.5],
  ] as const)("%s vale %s para as brancas e %s para as pretas", (resultado, brancas, pretas) => {
    expect(pontosDaPartida(resultado, "WHITE")).toBe(brancas);
    expect(pontosDaPartida(resultado, "BLACK")).toBe(pretas);
  });
});

describe("rankTournament", () => {
  it("calcula o placar de cada jogador a partir das partidas", () => {
    const ranking = rankTournament(jogadores("A", "B"), [partida("A", "B", WHITE_WIN), partida("B", "A", DRAW)]);

    expect(ranking.map(({ id, pontos, vitorias, derrotas, empates, partidas }) => ({
      id,
      pontos,
      vitorias,
      derrotas,
      empates,
      partidas,
    }))).toEqual([
      { id: "A", pontos: 1.5, vitorias: 1, derrotas: 0, empates: 1, partidas: 2 },
      { id: "B", pontos: 0.5, vitorias: 0, derrotas: 1, empates: 1, partidas: 2 },
    ]);
  });

  it("o bye vale uma vitória, e partida sem resultado não conta", () => {
    const ranking = rankTournament(jogadores("A", "B"), [partida("A", null, WHITE_WIN), partida("A", "B", null)]);

    expect(ranking[0]).toMatchObject({ id: "A", pontos: 1, vitorias: 1, partidas: 1, buchholz: 0, sonnebornBerger: 0 });
    expect(ranking[1]).toMatchObject({ id: "B", pontos: 0, partidas: 0, buchholz: 0, sonnebornBerger: 0 });
  });

  it("calcula Buchholz e Sonneborn-Berger e usa o SB no empate de pontos e Buchholz", () => {
    const ranking = rankTournament(jogadores("A", "B", "C", "D"), [
      partida("A", "B", WHITE_WIN),
      partida("C", "D", DRAW),
      partida("C", "A", DRAW),
      partida("D", "B", BLACK_WIN),
    ]);

    expect(ranking.map(({ id, pontos, buchholz, sonnebornBerger }) => [id, pontos, buchholz, sonnebornBerger])).toEqual([
      ["A", 1.5, 2, 1.5],
      ["C", 1, 2, 1],
      ["B", 1, 2, 0.5],
      ["D", 0.5, 2, 0.5],
    ]);
  });

  it("empate total divide a posição e pula as seguintes", () => {
    const ranking = rankTournament(jogadores("A", "B", "C", "D"), [
      partida("A", "B", WHITE_WIN),
      partida("C", "D", WHITE_WIN),
    ]);

    expect(ids(ranking)).toEqual(["A", "C", "B", "D"]);
    expect(posicoes(ranking)).toEqual([1, 1, 3, 3]);
  });

  it("sem partidas, todos dividem o 1º lugar", () => {
    expect(posicoes(rankTournament(jogadores("A", "B", "C"), []))).toEqual([1, 1, 1]);
  });

  it("ignora partidas de quem não está na lista", () => {
    const ranking = rankTournament(jogadores("A"), [partida("A", "X", WHITE_WIN)]);

    expect(ranking[0]).toMatchObject({ pontos: 1, vitorias: 1, partidas: 1, buchholz: 0 });
  });

  it("não altera a lista original e mantém os demais campos", () => {
    const lista = [
      { id: "A", nome: "Ana" },
      { id: "B", nome: "Bia" },
    ];
    const copia = structuredClone(lista);

    const ranking = rankTournament(lista, [partida("B", "A", WHITE_WIN)]);

    expect(lista).toEqual(copia);
    expect(ranking[0]).toEqual({
      id: "B",
      nome: "Bia",
      pontos: 1,
      vitorias: 1,
      derrotas: 0,
      empates: 0,
      partidas: 1,
      buchholz: 0,
      sonnebornBerger: 0,
      posicao: 1,
    });
  });

  it("lista vazia devolve lista vazia", () => {
    expect(rankTournament([], [])).toEqual([]);
  });

  it("no todos contra todos, desempata pelo SB sem olhar o Buchholz", () => {
    const participantes = jogadores("P", "Q", "R", "S", "T", "X");
    const partidas = [
      partida("R", "P", WHITE_WIN),
      partida("R", "X", WHITE_WIN),
      partida("R", "T", WHITE_WIN),
      partida("Q", "R", WHITE_WIN),
      partida("P", "S", WHITE_WIN),
      partida("T", "Q", WHITE_WIN),
      partida("S", "X", WHITE_WIN),
      partida("S", "T", WHITE_WIN),
    ];
    const resumo = (ranking: ReturnType<typeof rankTournament<{ id: string }>>, id: string) => {
      const { pontos, buchholz, sonnebornBerger } = ranking.find((c) => c.id === id)!;
      return { pontos, buchholz, sonnebornBerger };
    };

    const suico = rankTournament(participantes, partidas);
    const todosContraTodos = rankTournament(participantes, partidas, "TODOS_CONTRA_TODOS");

    expect(resumo(suico, "P")).toEqual({ pontos: 1, buchholz: 5, sonnebornBerger: 2 });
    expect(resumo(suico, "Q")).toEqual({ pontos: 1, buchholz: 4, sonnebornBerger: 3 });
    expect(ids(suico).indexOf("P")).toBeLessThan(ids(suico).indexOf("Q"));
    expect(ids(todosContraTodos).indexOf("Q")).toBeLessThan(ids(todosContraTodos).indexOf("P"));
  });
});

describe("compareTournamentRanking", () => {
  const desempate = (pontos: number, buchholz: number, sonnebornBerger: number, vitorias: number) => ({
    pontos,
    vitorias,
    buchholz,
    sonnebornBerger,
  });

  it("ordena por pontos, depois Buchholz, depois SB e por fim vitórias", () => {
    const ordem = [
      desempate(1, 3, 0, 0),
      desempate(2, 0, 0, 0),
      desempate(1, 2, 2, 0),
      desempate(1, 2, 1, 1),
      desempate(1, 2, 1, 0),
    ].sort(compareTournamentRanking);

    expect(ordem).toEqual([
      desempate(2, 0, 0, 0),
      desempate(1, 3, 0, 0),
      desempate(1, 2, 2, 0),
      desempate(1, 2, 1, 1),
      desempate(1, 2, 1, 0),
    ]);
  });

  it("no todos contra todos, ordena por pontos, depois SB e por fim vitórias", () => {
    const ordem = [
      desempate(1, 3, 0, 1),
      desempate(1, 0, 2, 0),
      desempate(2, 0, 0, 0),
      desempate(1, 9, 0, 0),
    ].sort((a, b) => compareTournamentRanking(a, b, "TODOS_CONTRA_TODOS"));

    expect(ordem).toEqual([
      desempate(2, 0, 0, 0),
      desempate(1, 0, 2, 0),
      desempate(1, 3, 0, 1),
      desempate(1, 9, 0, 0),
    ]);
    expect(compareTournamentRanking(desempate(1, 3, 1, 1), desempate(1, 0, 1, 1), "TODOS_CONTRA_TODOS")).toBe(0);
  });

  it("zero em empate total", () => {
    expect(compareTournamentRanking(desempate(2, 3, 1, 1), desempate(2, 3, 1, 1))).toBe(0);
  });
});
