"use client";

import { useEffect, useRef, useState } from "react";

interface TurnstileRenderOptions {
  sitekey: string;
  action: "comment" | "forgot_password";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions,
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  siteKey: string | undefined;
  action: "comment" | "forgot_password";
  resetKey: number;
  onTokenChange: (token: string | null) => void;
}

const scriptId = "cloudflare-turnstile-api";
const scriptUrl =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export function TurnstileWidget({
  siteKey,
  action,
  resetKey,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [scriptReady, setScriptReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile),
  );
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey) {
      return;
    }

    if (window.turnstile) {
      return;
    }

    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    const handleLoad = () => {
      if (window.turnstile) {
        setScriptReady(true);
      } else {
        setScriptFailed(true);
      }
    };
    const handleError = () => setScriptFailed(true);

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = scriptUrl;
      script.async = true;
      script.defer = true;
    }

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    if (!script.isConnected) {
      document.head.appendChild(script);
    }

    return () => {
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, [siteKey]);

  useEffect(() => {
    const container = containerRef.current;
    const turnstile = window.turnstile;

    if (!siteKey || !scriptReady || !container || !turnstile) {
      return;
    }

    widgetIdRef.current = turnstile.render(container, {
      sitekey: siteKey,
      action,
      callback: (token) => onTokenChangeRef.current(token),
      "expired-callback": () => onTokenChangeRef.current(null),
      "error-callback": () => {
        onTokenChangeRef.current(null);
        setScriptFailed(true);
      },
    });

    return () => {
      if (widgetIdRef.current) {
        turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [action, scriptReady, siteKey]);

  useEffect(() => {
    if (resetKey === 0 || !widgetIdRef.current || !window.turnstile) {
      return;
    }

    onTokenChangeRef.current(null);
    window.turnstile.reset(widgetIdRef.current);
  }, [resetKey]);

  if (!siteKey) {
    return (
      <p className="text-sm text-destructive">
        Verifikasi keamanan belum dikonfigurasi.
      </p>
    );
  }

  return (
    <div>
      <div ref={containerRef} />
      {scriptFailed && (
        <p className="mt-2 text-sm text-destructive">
          Verifikasi keamanan gagal dimuat. Muat ulang halaman dan coba lagi.
        </p>
      )}
    </div>
  );
}
