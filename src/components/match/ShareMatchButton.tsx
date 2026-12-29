"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { MatchSummary } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export function ShareMatchButton({
  match,
  timeZone,
  variant = "surface",
  className,
}: {
  match: MatchSummary;
  timeZone: string;
  variant?: "hero" | "surface";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const dt = formatDateInTimeZone(match.dateUtc, timeZone);
    const hasScore = match.score.home !== null && match.score.away !== null;
    const title = `${match.homeTeam.name} vs ${match.awayTeam.name}`;
    const text = hasScore
      ? `${title} — ${match.score.home}-${match.score.away} (${match.status.label}, ${match.competition.shortName})`
      : `${title} — ${dt.dateShort} à ${dt.time} (${match.venue}, ${match.competition.shortName})`;
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/matchs/${match.id}`
        : `https://om-velodrome.vercel.app/matchs/${match.id}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${text} — ${url}`);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      aria-label="Partager le match"
      className={cn(
        "inline-flex items-center gap-2 font-medium transition-colors cursor-pointer",
        variant === "hero"
          ? "h-10 rounded-xl border border-white/15 bg-white/10 px-4 text-sm text-white backdrop-blur-sm hover:bg-white/15"
          : "h-9 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--text)] hover:border-[var(--border-strong)]",
        className,
      )}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4 text-[var(--win)]" />
          Copié
        </>
      ) : (
        <>
          <Share2
            className={cn(
              "h-4 w-4",
              variant === "hero" ? "text-[#2FAEE0]" : "text-[var(--accent-bright)]",
            )}
          />
          Partager
        </>
      )}
    </button>
  );
}
