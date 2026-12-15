"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { deleteTorneioAction } from "../actions";
import type { TorneioResumoDTO } from "../types";

export function ExcluirTorneioButton({ torneio }: { torneio: TorneioResumoDTO }) {
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const label = torneio.finalizado ? "Excluir torneio" : "Excluir";

  async function excluir() {
    const confirmed = await confirm({
      title: "Confirmação",
      description: torneio.finalizado
        ? "Tem certeza que deseja excluir este torneio finalizado?"
        : "Tem certeza que deseja excluir este torneio?",
      confirmLabel: label,
      destructive: true,
    });
    if (!confirmed) return;
    startTransition(async () => {
      const result = await deleteTorneioAction(torneio.id);
      if (result?.ok) toast.success(result.message ?? "Torneio excluído");
      else toast.error(result?.error ?? "Erro ao excluir torneio");
    });
  }

  return (
    <Button
      onClick={excluir}
      disabled={pending}
      className="h-auto w-full rounded-lg border border-danger-600 bg-danger-400 px-4 py-2 text-sm font-semibold text-white hover:bg-danger-600 sm:w-auto"
    >
      {pending ? "Excluindo..." : label}
    </Button>
  );
}
