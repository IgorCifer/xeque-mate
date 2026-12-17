"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { confirmAccountDeletionAction } from "../actions";
import { EXCLUSAO_CONFIRM, excluirButtonClassName } from "./exclusao-conta-info";

export function ConfirmAccountDeletionButton({ token }: { token: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function handleClick() {
    if (!(await confirm(EXCLUSAO_CONFIRM))) return;
    startTransition(async () => {
      const result = await confirmAccountDeletionAction(token);
      if (result?.ok) {
        toast.success(result.message);
        router.replace("/login");
      } else {
        toast.error(result?.error ?? "Não foi possível excluir a conta.");
      }
    });
  }

  return (
    <Button type="button" disabled={pending} onClick={handleClick} className={excluirButtonClassName}>
      {pending ? "Excluindo..." : "Excluir conta definitivamente"}
    </Button>
  );
}
