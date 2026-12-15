"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { showAchievement } from "@/components/achievement-toast";
import { finalizeTorneioAction } from "../actions";

type FinalizarTorneioButtonProps = {
  torneioId: string;
  finalizado: boolean;
  temConfrontos: boolean;
};

export function FinalizarTorneioButton({ torneioId, finalizado, temConfrontos }: FinalizarTorneioButtonProps) {
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function finalizar() {
    const confirmed = await confirm({
      title: "Finalizar o torneio?",
      description:
        "Depois de finalizado, o torneio não volta atrás: os resultados ficam travados e os pontos são distribuídos pela classificação atual.",
      confirmLabel: "Finalizar",
    });
    if (!confirmed) return;
    startTransition(async () => {
      const result = await finalizeTorneioAction(torneioId);
      if (result?.ok) {
        result.achievements?.forEach(showAchievement);
        toast.success(result.message ?? "Torneio finalizado");
      } else {
        toast.error(result?.error ?? "Falha ao finalizar torneio");
      }
    });
  }

  return (
    <Button
      onClick={finalizar}
      disabled={pending || finalizado || !temConfrontos}
      className="h-auto flex-1 rounded-lg bg-amber-500 px-6 py-3 font-semibold text-white hover:bg-amber-400"
    >
      {finalizado ? "Torneio Finalizado" : pending ? "Finalizando..." : "Finalizar Torneio"}
    </Button>
  );
}
