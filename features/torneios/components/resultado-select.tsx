"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PartidaDTO } from "../types";
import { chamarApiLegada } from "./api-legada";

type ResultadoSelectProps = {
  torneioId: string;
  partida: PartidaDTO;
  disabled: boolean;
};

export function ResultadoSelect({ torneioId, partida, disabled }: ResultadoSelectProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function salvar(resultado: string) {
    startTransition(async () => {
      const result = await chamarApiLegada(
        `/api/torneios/${torneioId}/partidas/${partida.id}`,
        "PATCH",
        { resultado },
      );
      if (!result.ok) {
        toast.error(result.error ?? "Falha ao salvar resultado");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Select value={partida.resultado ?? ""} onValueChange={salvar} disabled={pending || disabled}>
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
        <SelectItem value="DRAW">Empate</SelectItem>
      </SelectContent>
    </Select>
  );
}
