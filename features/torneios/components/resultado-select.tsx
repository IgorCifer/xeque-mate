"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PartidaDTO } from "../types";
import { updateResultadoAction } from "../actions";

type ResultadoSelectProps = {
  torneioId: string;
  partida: PartidaDTO;
  eliminatoria: boolean;
  disabled: boolean;
};

const SEPARADOR = ":";

function valorAtual(partida: PartidaDTO) {
  if (partida.resultado === "DRAW" && partida.vencedorDesempateId) {
    return `DRAW${SEPARADOR}${partida.vencedorDesempateId}`;
  }
  return partida.resultado ?? "";
}

export function ResultadoSelect({ torneioId, partida, eliminatoria, disabled }: ResultadoSelectProps) {
  const [pending, startTransition] = useTransition();

  function salvar(valor: string) {
    const [resultado, vencedorDesempateId = null] = valor.split(SEPARADOR);
    startTransition(async () => {
      const result = await updateResultadoAction(torneioId, partida.id, resultado, vencedorDesempateId);
      if (!result?.ok) toast.error(result?.error ?? "Falha ao salvar resultado");
    });
  }

  return (
    <Select value={valorAtual(partida)} onValueChange={salvar} disabled={pending || disabled}>
      <SelectTrigger
        size="sm"
        aria-label={`Resultado de ${partida.white.nome} contra ${partida.black?.nome ?? "Pretas"}`}
        className="border-white/30 bg-slate-800 text-white data-[placeholder]:text-white/70"
      >
        <SelectValue placeholder="Definir resultado" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="WHITE_WIN">Vitória: {partida.white.nome}</SelectItem>
        <SelectItem value="BLACK_WIN">Vitória: {partida.black?.nome ?? "Pretas"}</SelectItem>
        {eliminatoria && partida.black ? (
          <>
            <SelectItem value={`DRAW${SEPARADOR}${partida.white.id}`}>
              Empate, avança {partida.white.nome} no desempate
            </SelectItem>
            <SelectItem value={`DRAW${SEPARADOR}${partida.black.id}`}>
              Empate, avança {partida.black.nome} no desempate
            </SelectItem>
          </>
        ) : (
          <SelectItem value="DRAW">Empate</SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
