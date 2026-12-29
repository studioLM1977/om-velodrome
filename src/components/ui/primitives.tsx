"use client";

import React, { useState } from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TeamRef } from "@/lib/football/types";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("velodrome-card rounded-2xl transition-colors", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-5 pt-5 pb-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h2
      className={cn(
        "font-display text-base font-semibold tracking-tight text-[var(--text)]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function Badge({
  variant = "default",
  className,
  children,
}: {
  variant?: "default" | "azure" | "gold" | "win" | "draw" | "loss" | "live";
  className?: string;
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    default:
      "bg-[var(--surface-elevated)] text-[var(--text-muted)] border border-[var(--border)]",
    azure:
      "bg-[var(--accent-soft)] text-[var(--accent-bright)] border border-[var(--accent)]/25",
    gold: "bg-[var(--gold-soft)] text-[var(--gold)] border border-[var(--gold)]/30",
    win: "bg-[var(--win-soft)] text-[var(--win)] border border-[var(--win)]/25",
    draw: "bg-[var(--draw-soft)] text-[var(--draw)] border border-[var(--draw)]/25",
    loss: "bg-[var(--loss-soft)] text-[var(--loss)] border border-[var(--loss)]/25",
    live: "bg-red-500/15 text-red-500 border border-red-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "icon";
}) {
  const variants = {
    primary:
      "bg-[var(--accent)] text-white hover:bg-[var(--accent-bright)] shadow-sm",
    secondary:
      "bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--border-strong)]",
    ghost:
      "bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg",
    md: "h-9 px-3.5 text-sm rounded-xl",
    icon: "h-9 w-9 rounded-xl justify-center",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center gap-2 font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer sm:gap-1.5 sm:px-3 sm:text-sm",
              active
                ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text)]",
            )}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span className="tabular-nums text-[11px] opacity-70">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-[var(--surface-elevated)]",
        className,
      )}
    />
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--text-muted)]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="font-display text-base font-semibold text-[var(--text)]">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/5 px-6 py-10 text-center">
      <AlertCircle className="mb-3 h-7 w-7 text-red-500" />
      <h3 className="font-display text-base font-semibold text-[var(--text)]">
        Impossible de charger les données
      </h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" />
          Réessayer
        </Button>
      )}
    </div>
  );
}

export function TeamCrest({
  team,
  size = 36,
  className,
}: {
  team: TeamRef;
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (team.isOm && !imgFailed) {
    return (
      <img
        src="/icons/om-logo-2026.svg"
        alt={team.name}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={cn("shrink-0 object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  if (team.logo && !imgFailed) {
    return (
      <img
        src={team.logo}
        alt={team.name}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={cn("shrink-0 object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  if (team.isOm) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        aria-label={team.name}
        className={cn("shrink-0", className)}
      >
        <defs>
          <linearGradient id="om-crest-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0E2240" />
            <stop offset="100%" stopColor="#060D1A" />
          </linearGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="30"
          fill="url(#om-crest-bg)"
          stroke="#009FE3"
          strokeWidth="2"
        />
        <polygon
          points="32,7 33.7,12 39,12 34.7,15.1 36.3,20 32,17 27.7,20 29.3,15.1 25,12 30.3,12"
          fill="#D4AF37"
        />
        <circle
          cx="32"
          cy="36"
          r="12"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="4.2"
        />
        <path
          d="M21 48 L21 27 L32 39 L43 27 L43 48"
          fill="none"
          stroke="#009FE3"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  const label = team.shortName.slice(0, 4).toUpperCase();
  const isLight =
    team.primaryColor.toLowerCase() === "#f8fafc" ||
    team.primaryColor.toLowerCase() === "#fde100" ||
    team.primaryColor.toLowerCase() === "#eab308";

  return (
    <div
      aria-label={team.name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 font-display font-bold shadow-sm select-none",
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: team.primaryColor,
        color: isLight ? "#060D1A" : "#FFFFFF",
        fontSize: Math.max(
          7,
          Math.round(size * (label.length >= 4 ? 0.22 : label.length === 3 ? 0.27 : 0.34)),
        ),
      }}
    >
      {label}
    </div>
  );
}

export function OmOutcomePill({
  outcome,
  className,
}: {
  outcome: "W" | "D" | "L";
  className?: string;
}) {
  const map = {
    W: { label: "V", cls: "bg-[var(--win)] text-white dark:text-slate-950" },
    D: { label: "N", cls: "bg-[var(--draw)] text-white dark:text-slate-950" },
    L: { label: "D", cls: "bg-[var(--loss)] text-white dark:text-slate-950" },
  };
  const cfg = map[outcome];
  return (
    <span
      className={cn(
        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold",
        cfg.cls,
        className,
      )}
    >
      {cfg.label}
    </span>
  );
}

export function PlayerAvatar({
  name,
  number,
  photo,
  size = 56,
}: {
  name: string;
  number: number;
  photo?: string | null;
  size?: number;
}) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const loaded = Boolean(photo && photo === loadedUrl);

  return (
    <div
      className="relative flex shrink-0 overflow-hidden flex-col items-center justify-center rounded-2xl border border-[var(--accent)]/25 bg-gradient-to-br from-[#0D213D] to-[#071224] text-white"
      style={{ width: size, height: size }}
    >
      <span aria-hidden={loaded}
        className="font-display font-bold tabular-nums leading-none text-[#2FAEE0]"
        style={{ fontSize: Math.round(size * 0.36) }}
      >
        {number > 0 ? number : "•"}
      </span>
      <span aria-hidden={loaded}
        className="mt-0.5 font-medium tracking-wider text-white/70 uppercase"
        style={{ fontSize: Math.max(8, Math.round(size * 0.14)) }}
      >
        {name
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)}
      </span>
      {photo && (
        <img
          key={photo}
          src={photo}
          alt={name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadedUrl(photo)}
          onError={() => setLoadedUrl(null)}
          className={cn(
            "absolute inset-0 size-full bg-[var(--surface-elevated)] object-cover object-top motion-safe:transition-opacity",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
