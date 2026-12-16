import { describe, expect, it } from "vitest";
import { estadoDaGeracao, nomeDaRodada, totalDeFases } from "./rodadas";

describe("nomeDaRodada", () => {
  it("na eliminatória, nomeia as fases finais", () => {
    expect([1, 2, 3, 4, 5].map((rodada) => nomeDaRodada("ELIMINATORIA", rodada, 5).nome)).toEqual([
      "Rodada 1",
      "Oitavas de final",
      "Quartas de final",
      "Semifinal",
      "Final",
    ]);
    expect(nomeDaRodada("ELIMINATORIA", 2, 4).comArtigo).toBe("das quartas de final");
  });

  it("nos outros formatos, é só o número", () => {
    expect(nomeDaRodada("SUICO", 3, 3)).toEqual({ nome: "Rodada 3", comArtigo: "da rodada 3" });
    expect(nomeDaRodada("TODOS_CONTRA_TODOS", 3, 3).nome).toBe("Rodada 3");
  });
});

describe("totalDeFases", () => {
  it("vem do número de jogadores, ou das rodadas já geradas se forem mais", () => {
    expect(totalDeFases(5, 0)).toBe(3);
    expect(totalDeFases(2, 2)).toBe(2);
  });
});

describe("estadoDaGeracao", () => {
  const base = { finalizado: false, rodadaAtual: 0, resultadosPendentes: false, totalFases: 3 };

  it("começa gerando os confrontos em qualquer formato", () => {
    for (const formato of ["SUICO", "TODOS_CONTRA_TODOS", "ELIMINATORIA"] as const) {
      expect(estadoDaGeracao({ ...base, formato })).toEqual({ rotulo: "Gerar Confrontos", bloqueio: null });
    }
  });

  it("no suíço, gera a próxima rodada depois dos resultados", () => {
    expect(estadoDaGeracao({ ...base, formato: "SUICO", rodadaAtual: 2 })).toEqual({
      rotulo: "Gerar rodada 3",
      bloqueio: null,
    });
    expect(estadoDaGeracao({ ...base, formato: "SUICO", rodadaAtual: 2, resultadosPendentes: true }).bloqueio).toBe(
      "Lance os resultados da rodada 2",
    );
  });

  it("no todos contra todos, bloqueia depois de gerar", () => {
    expect(estadoDaGeracao({ ...base, formato: "TODOS_CONTRA_TODOS", rodadaAtual: 1 }).bloqueio).toBe(
      "Todas as rodadas geradas",
    );
  });

  it("na eliminatória, nomeia a próxima fase e bloqueia depois da final", () => {
    expect(estadoDaGeracao({ ...base, formato: "ELIMINATORIA", rodadaAtual: 2 })).toEqual({
      rotulo: "Gerar final",
      bloqueio: null,
    });
    expect(estadoDaGeracao({ ...base, formato: "ELIMINATORIA", rodadaAtual: 1, resultadosPendentes: true }).bloqueio).toBe(
      "Lance os resultados das quartas de final",
    );
    expect(estadoDaGeracao({ ...base, formato: "ELIMINATORIA", rodadaAtual: 2, resultadosPendentes: true }).bloqueio).toBe(
      "Lance os resultados da semifinal",
    );
    expect(estadoDaGeracao({ ...base, formato: "ELIMINATORIA", rodadaAtual: 3 }).bloqueio).toBe(
      "Eliminatória concluída",
    );
  });

  it("finalizado vem antes de tudo", () => {
    expect(estadoDaGeracao({ ...base, formato: "ELIMINATORIA", finalizado: true, rodadaAtual: 1 }).bloqueio).toBe(
      "Finalizado",
    );
  });
});
