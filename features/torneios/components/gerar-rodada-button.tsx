"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateRodadaAction } from "../actions";
import type { EstadoDaGeracao } from "../domain/rodadas";

type GerarRodadaButtonProps = EstadoDaGeracao & {
  torneioId: string;
};

export function GerarRodadaButton({ torneioId, rotulo, bloqueio }: GerarRodadaButtonProps) {
  const [pending, startTransition] = useTransition();

  function gerar() {
    startTransition(async () => {
      const result = await generateRodadaAction(torneioId);
      if (result?.ok) toast.success(result.message ?? "Rodada gerada");
      else toast.error(result?.error ?? "Não foi possível gerar a rodada");
    });
  }

  return (
    <Button
      onClick={gerar}
      disabled={pending || bloqueio !== null}
      className="h-auto flex-1 rounded-lg border border-success-500 bg-success-400 px-6 py-3 font-semibold whitespace-normal text-white hover:bg-success-500"
    >
      {bloqueio ?? (pending ? "Gerando..." : rotulo)}
    </Button>
  );
}
