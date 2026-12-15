"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import type { ParticipanteDTO } from "../types";
import { removeParticipanteAction } from "../actions";

type RemoverParticipanteButtonProps = {
  torneioId: string;
  participante: ParticipanteDTO;
  disabled: boolean;
};

export function RemoverParticipanteButton({ torneioId, participante, disabled }: RemoverParticipanteButtonProps) {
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
      const result = await removeParticipanteAction(torneioId, participante.id);
      if (!result?.ok) toast.error(result?.error ?? "Erro ao remover participante");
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
