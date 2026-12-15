"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import type { ParticipanteDTO } from "../types";
import { chamarApiLegada } from "./api-legada";

type RemoverParticipanteButtonProps = {
  torneioId: string;
  participante: ParticipanteDTO;
  disabled: boolean;
};

export function RemoverParticipanteButton({ torneioId, participante, disabled }: RemoverParticipanteButtonProps) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function remover() {
    const confirmed = await confirm({
      title: "Confirmar remoção",
      description: `Tem certeza que deseja remover ${participante.nome}? A pessoa sai do torneio.`,
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (!confirmed) return;
    startTransition(async () => {
      const result = await chamarApiLegada(
        `/api/torneios/${torneioId}/participantes/${participante.id}`,
        "DELETE",
      );
      if (!result.ok) {
        toast.error(result.error ?? "Erro ao remover participante");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Button
      size="sm"
      onClick={remover}
      disabled={pending || disabled}
      className="h-auto rounded border border-danger-600 bg-danger-400 px-2 py-1 text-xs text-white hover:bg-danger-600"
    >
      {pending ? "Excluindo..." : "Excluir"}
    </Button>
  );
}
