"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { oauthErrorMessage } from "../domain/oauth-error";
import {
  GOOGLE_AUTH_CHANNEL,
  GOOGLE_POPUP_NAME,
  GOOGLE_POPUP_PATH,
  type GoogleAuthResult,
} from "../google-popup";

const GOOGLE_ERROR = "Não foi possível entrar com o Google. Tente de novo.";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function openPopup() {
  const width = 500;
  const height = 620;
  const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
  const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
  return window.open(
    "",
    GOOGLE_POPUP_NAME,
    `popup,width=${width},height=${height},left=${left},top=${top}`,
  );
}

export function GoogleAuthButton({
  callbackURL,
  errorCallbackURL,
  disabled,
}: {
  callbackURL: string;
  errorCallbackURL: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const popupRef = useRef<Window | null>(null);

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setLoading(false);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    if (!loading) return;
    const channel = new BroadcastChannel(GOOGLE_AUTH_CHANNEL);
    channel.onmessage = (event: MessageEvent<GoogleAuthResult>) => {
      popupRef.current?.close();
      popupRef.current = null;
      const { error } = event.data;
      if (!error) {
        router.replace(callbackURL);
        return;
      }
      setLoading(false);
      if (error !== "access_denied") toast.error(oauthErrorMessage(error) ?? GOOGLE_ERROR);
    };
    const timer = window.setInterval(() => {
      if (popupRef.current?.closed) {
        popupRef.current = null;
        setLoading(false);
      }
    }, 500);
    return () => {
      channel.close();
      window.clearInterval(timer);
    };
  }, [loading, callbackURL, router]);

  async function redirectToGoogle() {
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL,
      errorCallbackURL,
    });
    if (error) {
      setLoading(false);
      toast.error(GOOGLE_ERROR);
    }
  }

  async function handleGoogle() {
    const popup = openPopup();
    setLoading(true);
    if (!popup) {
      await redirectToGoogle();
      return;
    }
    popupRef.current = popup;
    try {
      const { data, error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: GOOGLE_POPUP_PATH,
        errorCallbackURL: GOOGLE_POPUP_PATH,
        disableRedirect: true,
      });
      if (error || !data?.url) throw new Error(error?.message);
      popup.location.href = data.url;
    } catch {
      popup.close();
      popupRef.current = null;
      setLoading(false);
      toast.error(GOOGLE_ERROR);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled || loading}
      onClick={handleGoogle}
      className="h-11 w-full gap-3 rounded-sm border-white/15 bg-white/10 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 hover:text-white"
    >
      <GoogleIcon />
      {loading ? "Aguardando o Google..." : "Continuar com Google"}
    </Button>
  );
}

export function GoogleAuthSection({
  callbackURL,
  errorCallbackURL,
  error,
  disabled,
}: {
  callbackURL: string;
  errorCallbackURL: string;
  error: string | null;
  disabled?: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!error) return;
    toast.error(error, { id: "google-auth-error" });
    const url = new URL(window.location.href);
    url.searchParams.delete("error");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }, [error, router]);

  return (
    <div className="space-y-5">
      <GoogleAuthButton
        callbackURL={callbackURL}
        errorCallbackURL={errorCallbackURL}
        disabled={disabled}
      />
      <div className="flex items-center gap-3 text-xs text-white/60">
        <span className="h-px flex-1 bg-white/15" />
        ou
        <span className="h-px flex-1 bg-white/15" />
      </div>
    </div>
  );
}
