"use client";

import { useActionState, useState } from "react";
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
import type { ActionState } from "@/lib/actions";
import { generateRodadasAction } from "../actions";

type GerarConfrontosDialogProps = {
  torneioId: string;
  finalizado: boolean;
  temConfrontos: boolean;
};

export function GerarConfrontosDialog({ torneioId, finalizado, temConfrontos }: GerarConfrontosDialogProps) {
  const [open, setOpen] = useState(false);
  const [rodadas, setRodadas] = useState("1");
  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await generateRodadasAction(prev, formData);
      if (result?.ok) {
        toast.success(result.message ?? "Confrontos gerados com sucesso");
        setOpen(false);
      } else if (result) {
        const erroGeral = result.error ?? result.fieldErrors?.torneioId?.[0];
        if (erroGeral) toast.error(erroGeral);
      }
      return result;
    },
    null,
  );
  const rodadasErrors = state?.ok === false ? state.fieldErrors?.rodadas : undefined;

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
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="torneioId" value={torneioId} />
          <div className="space-y-2">
            <Label htmlFor="rodadas" className="text-white">
              Quantas rodadas deseja gerar?
            </Label>
            <Input
              id="rodadas"
              name="rodadas"
              type="number"
              min={1}
              inputMode="numeric"
              value={rodadas}
              onChange={(event) => setRodadas(event.target.value)}
              aria-invalid={rodadasErrors ? true : undefined}
              aria-describedby={rodadasErrors ? "rodadas-error" : undefined}
              className="bg-white/90 text-gray-900"
            />
            {rodadasErrors ? (
              <p id="rodadas-error" className="text-xs text-red-300">
                {rodadasErrors[0]}
              </p>
            ) : null}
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
