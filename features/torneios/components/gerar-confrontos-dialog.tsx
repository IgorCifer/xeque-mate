"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chamarApiLegada } from "./api-legada";

type GerarConfrontosDialogProps = {
  torneioId: string;
  finalizado: boolean;
  temConfrontos: boolean;
};

export function GerarConfrontosDialog({ torneioId, finalizado, temConfrontos }: GerarConfrontosDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rodadas, setRodadas] = useState("1");
  const [pending, startTransition] = useTransition();

  function gerar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rounds = Number(rodadas);
    if (!Number.isFinite(rounds) || rounds < 1) {
      toast.error("Número de rodadas inválido");
      return;
    }
    startTransition(async () => {
      const result = await chamarApiLegada(`/api/torneios/${torneioId}/rodadas`, "POST", { rounds });
      if (!result.ok) {
        toast.error(result.error ?? "Não foi possível gerar confrontos");
        return;
      }
      toast.success("Confrontos gerados com sucesso");
      setOpen(false);
      router.refresh();
    });
  }

  const label = finalizado
    ? "Finalizado"
    : temConfrontos
      ? "Exclua confrontos para gerar"
      : pending
        ? "Gerando..."
        : "Gerar Confrontos";

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button
          disabled={pending || finalizado || temConfrontos}
          className="h-auto flex-1 rounded-lg border border-success-500 bg-success-400 px-6 py-3 font-semibold text-white hover:bg-success-500"
        >
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="border-white/10 bg-slate-900 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gerar confrontos</DialogTitle>
          <DialogDescription className="text-white/70">
            Os confrontos são gerados pelo sistema suíço.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={gerar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rodadas" className="text-white">
              Quantas rodadas deseja gerar?
            </Label>
            <Input
              id="rodadas"
              type="number"
              min={1}
              inputMode="numeric"
              value={rodadas}
              onChange={(event) => setRodadas(event.target.value)}
              className="bg-white/90 text-gray-900"
            />
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={pending}
              className="border border-success-500 bg-success-400 font-semibold text-white hover:bg-success-500"
            >
              {pending ? "Gerando..." : "Gerar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
