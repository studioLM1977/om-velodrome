"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "om-pwa-install-dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPwaPrompt({
  layout = "banner",
}: {
  layout?: "sidebar" | "banner";
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
      } catch {
        // ignore storage errors
      }

      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (isStandalone) return;

      const ua = navigator.userAgent;
      const isIos = /iPhone|iPad|iPod/i.test(ua);
      const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
      if (isIos && isSafari) {
        setShowIosHint(true);
        setDismissed(false);
      }
    }, 0);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      try {
        if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
      } catch {
        // ignore
      }
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowIosHint(false);
      setDismissed(false);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.clearTimeout(id);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div
      className={cn(
        "relative rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/70 p-3 text-xs text-[var(--text)]",
        layout === "banner" && "mt-6 flex flex-wrap items-center justify-between gap-3",
      )}
    >
      <div className={cn("min-w-0", layout === "sidebar" && "pr-5")}>
        <p className="font-display font-semibold text-[var(--text)]">
          Installer l&apos;app OM
        </p>
        {showIosHint ? (
          <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
            Appuyez sur{" "}
            <span className="inline-flex items-center gap-0.5 font-medium text-[var(--text)]">
              <Share className="h-3 w-3" /> Partager
            </span>{" "}
            puis « Sur l&apos;écran d&apos;accueil ».
          </p>
        ) : (
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Accès rapide et mode hors connexion.
          </p>
        )}
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={() => void handleInstall()}
          className={cn(
            "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--accent-bright)] cursor-pointer",
            layout === "sidebar" && "mt-2.5 w-full",
          )}
        >
          <Download className="h-3.5 w-3.5" />
          Installer
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Masquer l'invitation d'installation"
        className={cn(
          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] cursor-pointer",
          layout === "sidebar" && "absolute top-2 right-2",
        )}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
