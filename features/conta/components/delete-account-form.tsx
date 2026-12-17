"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import type { ActionState } from "@/lib/actions";
import { deleteAccountAction } from "../actions";
import { EXCLUSAO_CONFIRM, excluirButtonClassName } from "./exclusao-conta-info";
import { PasswordField } from "./fields";

export function DeleteAccountForm() {
  const router = useRouter();
  const confirm = useConfirm();
  const [password, setPassword] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData): Promise<ActionState> => {
      if (!(await confirm(EXCLUSAO_CONFIRM))) return prev;
      const result = await deleteAccountAction(prev, formData);
      if (result?.ok) {
        toast.success(result.message);
        router.replace("/login");
      } else if (result?.error) {
        toast.error(result.error);
      }
      return result;
    },
    null,
  );
  const errors = state?.ok === false ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-4">
      <PasswordField
        name="password"
        label="Senha"
        placeholder="Digite sua senha para confirmar"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={pending}
        errors={errors?.password}
      />
      <Button type="submit" disabled={pending} className={excluirButtonClassName}>
        {pending ? "Excluindo..." : "Excluir conta"}
      </Button>
    </form>
  );
}
