"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function copiarComExecCommand(texto: string) {
  const textarea = document.createElement("textarea");
  textarea.value = texto;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  const copiado = document.execCommand("copy");
  document.body.removeChild(textarea);
  return copiado;
}

async function copiar(texto: string) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    const copiado = await navigator.clipboard.writeText(texto).then(
      () => true,
      () => false,
    );
    if (copiado) return true;
  }
  return copiarComExecCommand(texto);
}

export function CompartilharConviteDialog({ torneioId }: { torneioId: string }) {
  const [link, setLink] = useState("");

  function abrir(open: boolean) {
    if (open) setLink(`${window.location.origin}/torneios/${torneioId}/convite`);
  }

  async function copiarLink() {
    if (await copiar(link)) toast.success("Link copiado para a área de transferência!");
    else toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
  }

  return (
    <Dialog onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button className="rounded-lg border border-brand-500 bg-brand-400 px-4 py-2 font-semibold text-white hover:bg-brand-500">
          Compartilhar
        </Button>
      </DialogTrigger>
      <DialogContent className="border-white/10 bg-slate-900 text-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Link de convite</DialogTitle>
          <DialogDescription className="text-white/70">
            Compartilhe este link para convidar jogadores:
          </DialogDescription>
        </DialogHeader>
        <Input
          readOnly
          value={link}
          aria-label="Link de convite"
          onFocus={(event) => event.currentTarget.select()}
          className="border-white/10 bg-slate-800 text-white"
        />
        <Button
          onClick={copiarLink}
          className="self-start rounded-lg border border-brand-500 bg-brand-400 text-sm font-semibold text-white hover:bg-brand-500"
        >
          Copiar link
        </Button>
      </DialogContent>
    </Dialog>
  );
}
