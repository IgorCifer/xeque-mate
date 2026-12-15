"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { chamarApiLegada } from "./api-legada";

export function ExcluirConfrontosButton({ torneioId, disabled }: { torneioId: string; disabled: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function excluir() {
    const confirmed = await confirm({
      title: "Excluir os confrontos?",
      description: "Todas as partidas e resultados deste torneio serão apagados e as pontuações voltam a zero.",
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (!confirmed) return;
    startTransition(async () => {
      const result = await chamarApiLegada(`/api/torneios/${torneioId}/rodadas`, "DELETE");
      if (!result.ok) {
        toast.error(result.error ?? "Falha ao excluir confrontos");
        return;
      }
      toast.success("Confrontos excluídos e pontuações reiniciadas");
      router.refresh();
    });
  }

  return (
    <Button
      onClick={excluir}
      disabled={pending || disabled}
      className="h-auto flex-1 rounded-lg border border-danger-600 bg-danger-400 px-6 py-3 font-semibold text-white hover:bg-danger-600"
    >
      {pending ? "Excluindo..." : "Excluir Confrontos"}
    </Button>
  );
}
