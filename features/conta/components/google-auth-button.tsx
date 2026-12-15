"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { authRequest } from "../auth-request";

export function GoogleAuthButton({
  callbackURL,
  disabled,
}: {
  callbackURL: string;
  disabled?: boolean;
}) {
  const [loading, setLoading] = useState(false);

  async function handleGoogle() {
    setLoading(true);
    const failure = await authRequest(
      () => authClient.signIn.social({ provider: "google", callbackURL }),
      "Não foi possível entrar com o Google.",
    );
    if (failure) {
      setLoading(false);
      toast.error(failure.message);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled || loading}
      onClick={handleGoogle}
      className="h-auto w-full rounded-sm border-neutral-300 bg-surface p-3 text-xs font-bold text-black transition hover:bg-neutral-200"
    >
      {loading ? "Redirecionando..." : "Entrar com Google"}
    </Button>
  );
}
