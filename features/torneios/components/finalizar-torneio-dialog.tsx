"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { showAchievement } from "@/components/achievement-toast";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import { chamarApiLegada } from "./api-legada";

type FinalizarTorneioDialogProps = {
  torneioId: string;
  finalizado: boolean;
  temConfrontos: boolean;
  children: ReactNode;
};

export function FinalizarTorneioDialog({ torneioId, finalizado, temConfrontos, children }: FinalizarTorneioDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function finalizar() {
    startTransition(async () => {
      const result = await chamarApiLegada(`/api/torneios/${torneioId}`, "PUT", { finalizado: true });
      if (!result.ok) {
        toast.error(result.error ?? "Falha ao finalizar torneio");
        return;
      }
      const conquistas = result.json.unlockedAchievements;
      if (Array.isArray(conquistas)) (conquistas as UnlockedAchievement[]).forEach(showAchievement);
      toast.success("Torneio finalizado");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button
          disabled={finalizado || !temConfrontos}
          className="h-auto flex-1 rounded-lg bg-amber-500 px-6 py-3 font-semibold text-white hover:bg-amber-400"
        >
          {finalizado ? "Torneio Finalizado" : "Finalizar Torneio"}
        </Button>
      </DialogTrigger>
      <DialogContent className="border-white/10 bg-slate-900 text-white sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Confirmar Finalização</DialogTitle>
          <DialogDescription className="text-white/70">
            Depois de finalizado, o torneio não volta atrás: os resultados ficam travados e os pontos são
            distribuídos pela classificação abaixo.
          </DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button
              variant="outline"
              disabled={pending}
              className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              Cancelar
            </Button>
          </DialogClose>
          <Button
            onClick={finalizar}
            disabled={pending}
            className="bg-amber-500 font-semibold text-white hover:bg-amber-400"
          >
            {pending ? "Finalizando..." : "Confirmar Finalização"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
