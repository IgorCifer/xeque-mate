"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateRodadaAction } from "../actions";
import type { Formato } from "../domain/formatos";

type GerarRodadaButtonProps = {
  torneioId: string;
  formato: Formato;
  finalizado: boolean;
  rodadaAtual: number;
  resultadosPendentes: boolean;
};

export function GerarRodadaButton({
  torneioId,
  formato,
  finalizado,
  rodadaAtual,
  resultadosPendentes,
}: GerarRodadaButtonProps) {
  const [pending, startTransition] = useTransition();

  function gerar() {
    startTransition(async () => {
      const result = await generateRodadaAction(torneioId);
      if (result?.ok) toast.success(result.message ?? "Rodada gerada");
      else toast.error(result?.error ?? "Não foi possível gerar a rodada");
    });
  }

  const todasGeradas = formato === "TODOS_CONTRA_TODOS" && rodadaAtual > 0;
  const label = finalizado
    ? "Finalizado"
    : todasGeradas
      ? "Todas as rodadas geradas"
      : resultadosPendentes
        ? `Lance os resultados da rodada ${rodadaAtual}`
        : pending
          ? "Gerando..."
          : rodadaAtual === 0
            ? "Gerar Confrontos"
            : `Gerar rodada ${rodadaAtual + 1}`;

  return (
    <Button
      onClick={gerar}
      disabled={pending || finalizado || todasGeradas || resultadosPendentes}
      className="h-auto flex-1 rounded-lg border border-success-500 bg-success-400 px-6 py-3 font-semibold whitespace-normal text-white hover:bg-success-500"
    >
      {label}
    </Button>
  );
}
