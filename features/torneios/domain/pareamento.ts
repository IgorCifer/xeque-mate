import { Swiss } from "tournament-pairings";
import type { Player } from "tournament-pairings/interfaces";

export const MAX_RODADAS_POR_VEZ = 10;

export type JogadorSuico = {
  id: string;
  pontos: number;
};

export type PartidaExistente = {
  rodada: number;
  whiteId: string;
  blackId: string | null;
};

export type PartidaGerada = {
  rodada: number;
  whiteId: string;
  blackId: string | null;
};

type EstadoJogador = {
  id: string;
  score: number;
  avoid: Set<string>;
  receivedBye: boolean;
};

export function embaralhar<T>(itens: T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function paraSuico(estados: Map<string, EstadoJogador>): Player[] {
  return Array.from(estados.values()).map((estado) => ({
    id: estado.id,
    score: estado.score,
    avoid: Array.from(estado.avoid),
    receivedBye: estado.receivedBye,
  }));
}

function parear(jogadores: Player[], rodada: number) {
  try {
    return Swiss(jogadores, rodada);
  } catch {
    return [];
  }
}

function idDoJogador(jogador: unknown): string | null {
  return typeof jogador === "string" || typeof jogador === "number" ? String(jogador) : null;
}

export function gerarRodadasSuicas(
  jogadores: readonly JogadorSuico[],
  partidas: readonly PartidaExistente[],
  quantidade: number,
  aleatorio: () => number = Math.random,
): PartidaGerada[] {
  const estados = new Map<string, EstadoJogador>(
    jogadores.map((j) => [j.id, { id: j.id, score: j.pontos, avoid: new Set(), receivedBye: false }]),
  );

  for (const partida of partidas) {
    const white = estados.get(partida.whiteId);
    if (partida.blackId) {
      const black = estados.get(partida.blackId);
      white?.avoid.add(partida.blackId);
      black?.avoid.add(partida.whiteId);
    } else if (white) {
      white.receivedBye = true;
    }
  }

  const rodadaAtual = partidas.reduce((max, partida) => Math.max(max, partida.rodada), 0);
  const total = Math.min(Math.floor(quantidade), MAX_RODADAS_POR_VEZ);
  const geradas: PartidaGerada[] = [];

  for (let rodada = rodadaAtual + 1; rodada <= rodadaAtual + total; rodada += 1) {
    const jogadoresSuicos = paraSuico(estados);
    const confrontos = parear(rodada === 1 ? embaralhar(jogadoresSuicos, aleatorio) : jogadoresSuicos, rodada);
    if (!confrontos.length) break;

    for (const confronto of confrontos) {
      const whiteId = idDoJogador(confronto.player1);
      const blackId = idDoJogador(confronto.player2);
      if (!whiteId) throw new Error(`Parâmetros inválidos para o pareamento da rodada ${rodada}`);
      geradas.push({ rodada, whiteId, blackId });

      const white = estados.get(whiteId);
      if (!white) continue;
      if (blackId) {
        const black = estados.get(blackId);
        if (!black) continue;
        white.avoid.add(blackId);
        black.avoid.add(whiteId);
      } else {
        white.receivedBye = true;
        white.score += 1;
      }
    }
  }

  return geradas;
}
