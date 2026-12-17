"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { requestAccountDeletionAction } from "../actions";
import { excluirButtonClassName } from "./exclusao-conta-info";

export function RequestAccountDeletionButton() {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await requestAccountDeletionAction();
      if (result?.ok) toast.success(result.message);
      else toast.error(result?.error ?? "Não foi possível enviar o link.");
    });
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-white/80">
        Sua conta entra pelo Google e não tem senha. Para confirmar que é você, enviaremos um link
        para o seu e-mail; a conta só é excluída quando você abrir o link e confirmar.
      </p>
      <Button type="button" disabled={pending} onClick={handleClick} className={excluirButtonClassName}>
        {pending ? "Enviando..." : "Enviar link de confirmação"}
      </Button>
    </div>
  );
}
