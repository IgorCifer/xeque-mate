"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { GOOGLE_AUTH_CHANNEL, GOOGLE_POPUP_NAME, type GoogleAuthResult } from "../google-popup";

export function GoogleAuthDone({ error }: { error: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (window.name !== GOOGLE_POPUP_NAME) {
      router.replace(error ? `/login?error=${encodeURIComponent(error)}` : "/home");
      return;
    }
    const channel = new BroadcastChannel(GOOGLE_AUTH_CHANNEL);
    const result: GoogleAuthResult = { error };
    channel.postMessage(result);
    channel.close();
    window.close();
  }, [error, router]);

  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center text-sm text-white">
      Pronto. Você já pode fechar esta janela.
    </div>
  );
}
