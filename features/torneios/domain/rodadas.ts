import { rodadasDaEliminatoria } from "./eliminatoria";
import type { Formato } from "./formatos";

type NomeDaRodada = { nome: string; comArtigo: string };

const FASES_FINAIS: NomeDaRodada[] = [
  { nome: "Final", comArtigo: "da final" },
  { nome: "Semifinal", comArtigo: "da semifinal" },
  { nome: "Quartas de final", comArtigo: "das quartas de final" },
  { nome: "Oitavas de final", comArtigo: "das oitavas de final" },
];

export function totalDeFases(participantes: number, ultimaRodada: number): number {
  return Math.max(rodadasDaEliminatoria(participantes), ultimaRodada);
}

export function nomeDaRodada(formato: Formato, rodada: number, totalFases: number): NomeDaRodada {
  const fase = formato === "ELIMINATORIA" ? FASES_FINAIS[totalFases - rodada] : undefined;
  return fase ?? { nome: `Rodada ${rodada}`, comArtigo: `da rodada ${rodada}` };
}

export type EstadoDaGeracao = { rotulo: string; bloqueio: string | null };

export function estadoDaGeracao({
  formato,
  finalizado,
  rodadaAtual,
  resultadosPendentes,
  totalFases,
}: {
  formato: Formato;
  finalizado: boolean;
  rodadaAtual: number;
  resultadosPendentes: boolean;
  totalFases: number;
}): EstadoDaGeracao {
  const proxima = nomeDaRodada(formato, rodadaAtual + 1, totalFases).nome.toLowerCase();
  const rotulo = rodadaAtual === 0 ? "Gerar Confrontos" : `Gerar ${proxima}`;
  const bloqueio = (() => {
    if (finalizado) return "Finalizado";
    if (formato === "TODOS_CONTRA_TODOS" && rodadaAtual > 0) return "Todas as rodadas geradas";
    if (resultadosPendentes) {
      return `Lance os resultados ${nomeDaRodada(formato, rodadaAtual, totalFases).comArtigo}`;
    }
    if (formato === "ELIMINATORIA" && rodadaAtual > 0 && rodadaAtual >= totalFases) {
      return "Eliminatória concluída";
    }
    return null;
  })();
  return { rotulo, bloqueio };
}
