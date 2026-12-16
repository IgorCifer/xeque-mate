import type { ResultadoPartida } from "@/app/generated/prisma2/enums";
import { posicoesNaEliminatoria } from "./eliminatoria";
import type { Formato } from "./formatos";

export type RankingParticipante = {
  id: string;
};

export type RankingPartida = {
  rodada: number;
  whiteId: string;
  blackId: string | null;
  resultado: ResultadoPartida | null;
  vencedorDesempateId: string | null;
};

export type Papel = "WHITE" | "BLACK";

export type Placar = {
  pontos: number;
  vitorias: number;
  derrotas: number;
  empates: number;
  partidas: number;
};

export type Desempate = {
  buchholz: number;
  sonnebornBerger: number;
};

export type Classificado<T> = T & Placar & Desempate & { posicao: number };

type Ordenavel = Pick<Placar, "pontos" | "vitorias"> & Desempate;

export function pontosDaPartida(resultado: ResultadoPartida, papel: Papel): number {
  if (resultado === "DRAW") return 0.5;
  return (resultado === "WHITE_WIN") === (papel === "WHITE") ? 1 : 0;
}

export function compareTournamentRanking(a: Ordenavel, b: Ordenavel, formato: Formato = "SUICO"): number {
  if (b.pontos !== a.pontos) return b.pontos - a.pontos;
  if (formato === "SUICO" && b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
  if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
  return b.vitorias - a.vitorias;
}

function placarZerado(): Placar {
  return { pontos: 0, vitorias: 0, derrotas: 0, empates: 0, partidas: 0 };
}

function registrar(placar: Placar | undefined, pontos: number) {
  if (!placar) return;
  placar.partidas += 1;
  placar.pontos += pontos;
  if (pontos === 1) placar.vitorias += 1;
  else if (pontos === 0) placar.derrotas += 1;
  else placar.empates += 1;
}

export function rankTournament<T extends RankingParticipante>(
  participantes: readonly T[],
  partidas: readonly RankingPartida[],
  formato: Formato = "SUICO",
): Classificado<T>[] {
  const placares = new Map(participantes.map((p) => [p.id, placarZerado()]));
  for (const partida of partidas) {
    if (!partida.resultado) continue;
    registrar(placares.get(partida.whiteId), pontosDaPartida(partida.resultado, "WHITE"));
    if (partida.blackId) registrar(placares.get(partida.blackId), pontosDaPartida(partida.resultado, "BLACK"));
  }

  const desempates = new Map<string, Desempate>(
    participantes.map((p) => [p.id, { buchholz: 0, sonnebornBerger: 0 }]),
  );
  const somar = (jogadorId: string, adversarioId: string, pontosNaPartida: number) => {
    const desempate = desempates.get(jogadorId);
    const pontosAdversario = placares.get(adversarioId)?.pontos;
    if (!desempate || pontosAdversario === undefined) return;
    desempate.buchholz += pontosAdversario;
    desempate.sonnebornBerger += pontosNaPartida * pontosAdversario;
  };
  for (const partida of partidas) {
    if (!partida.blackId || !partida.resultado) continue;
    somar(partida.whiteId, partida.blackId, pontosDaPartida(partida.resultado, "WHITE"));
    somar(partida.blackId, partida.whiteId, pontosDaPartida(partida.resultado, "BLACK"));
  }

  const classificados = participantes.map((p) => ({
    ...p,
    ...(placares.get(p.id) ?? placarZerado()),
    ...(desempates.get(p.id) ?? { buchholz: 0, sonnebornBerger: 0 }),
  }));

  if (formato === "ELIMINATORIA") {
    const posicoes = posicoesNaEliminatoria(
      participantes.map((p) => p.id),
      partidas,
    );
    return classificados
      .map((p) => ({ ...p, posicao: posicoes.get(p.id) ?? 1 }))
      .sort((a, b) => a.posicao - b.posicao || b.vitorias - a.vitorias);
  }

  const ordenados = classificados.sort((a, b) => compareTournamentRanking(a, b, formato));

  let posicao = 0;
  return ordenados.map((p, i) => {
    if (i === 0 || compareTournamentRanking(ordenados[i - 1], p, formato) !== 0) posicao = i + 1;
    return { ...p, posicao };
  });
}
