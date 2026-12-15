"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { removeParticipanteAction } from "../actions";
import type { ParticipacaoDTO } from "../types";

export function SairTorneioButton({ torneio }: { torneio: ParticipacaoDTO }) {
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function sair() {
    const confirmed = await confirm({
      title: "Confirmação",
      description: torneio.finalizado
        ? "Tem certeza que deseja excluir este torneio da sua lista?"
        : "Tem certeza que deseja sair deste torneio?",
      confirmLabel: torneio.finalizado ? "Excluir" : "Sair",
      destructive: true,
    });
    if (!confirmed) return;
    startTransition(async () => {
      const result = await removeParticipanteAction(torneio.id, torneio.participanteId);
      if (result?.ok) toast.success(torneio.finalizado ? "Torneio removido da sua lista" : "Você saiu do torneio");
      else toast.error(result?.error ?? "Erro ao sair do torneio");
    });
  }

  return (
    <Button
      onClick={sair}
      disabled={pending || (torneio.temConfrontos && !torneio.finalizado)}
      className="h-auto w-full rounded-lg border border-danger-600 bg-danger-400 px-4 py-2 text-sm font-semibold text-white hover:bg-danger-600 sm:w-auto"
    >
      {torneio.finalizado ? "Excluir torneio" : "Sair"}
    </Button>
  );
}
