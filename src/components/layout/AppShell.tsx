"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Home,
  Info,
  Moon,
  RefreshCw,
  Search,
  Shield,
  Sun,
  Trophy,
  Users,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { CommandSearch } from "./CommandSearch";
import { InstallPwaPrompt } from "./InstallPwaPrompt";
import { TeamCrest } from "@/components/ui/primitives";
import { formatSeasonLabel } from "@/lib/football/config";
import { formatRelativeUpdated } from "@/lib/football/dates";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Accueil", icon: Home, matchExact: true },
  { href: "/matchs", label: "Matchs", icon: CalendarDays },
  { href: "/classements", label: "Classements", icon: Trophy },
  { href: "/effectif", label: "Effectif", icon: Users },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/club", label: "Club", icon: Shield },
];

const MOBILE_NAV = NAV_ITEMS.slice(0, 5);

const OM_BRAND_TEAM = {
  id: 81,
  name: "Olympique de Marseille",
  shortName: "OM",
  logo: "/icons/om-logo-2026.svg",
  primaryColor: "#009FE3",
  isOm: true,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    theme,
    toggleTheme,
    season,
    setSeason,
    availableSeasons,
    updatedAt,
    source,
    hasLiveMatch,
    notice,
    isRefreshing,
    triggerRefresh,
    setSearchOpen,
  } = useAppContext();

  const [relativeLabel, setRelativeLabel] = useState("Initialisation...");

  useEffect(() => {
    const update = () => {
      if (!updatedAt) {
        setRelativeLabel("Synchronisé");
        return;
      }
      setRelativeLabel(formatRelativeUpdated(updatedAt));
    };
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [updatedAt]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]/92 lg:backdrop-blur-xl">
        <div className="flex h-16 items-center gap-3 border-b border-[var(--border)] px-5">
          <TeamCrest team={OM_BRAND_TEAM} size={36} />
          <div className="min-w-0">
            <p className="font-display truncate text-sm font-bold tracking-tight text-[var(--text)]">
              OM Vélodrome
            </p>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              Droit au But
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.matchExact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-[var(--border)] p-4">
          <InstallPwaPrompt layout="sidebar" />
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text)]">
                {source === "football-data"
                  ? "football-data.org"
                  : source === "api-football"
                    ? "API-Football"
                    : "Mode démo"}
              </span>
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  hasLiveMatch
                    ? "animate-pulse bg-red-500"
                    : source === "demo"
                      ? "bg-[var(--gold)]"
                      : "bg-[var(--win)]",
                )}
              />
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              {relativeLabel}
            </p>
            {hasLiveMatch && (
              <p className="mt-1 text-[11px] font-medium text-red-500">
                Match en direct · polling 60s actif
              </p>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Header */}
        <header className="velodrome-glass sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 lg:gap-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 lg:hidden">
              <TeamCrest team={OM_BRAND_TEAM} size={30} />
              <span className="font-display text-sm font-bold text-[var(--text)]">
                OM
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher un match ou un joueur"
              className="flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer sm:w-64 sm:justify-start sm:px-3 lg:w-72"
            >
              <Search className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="hidden truncate sm:inline">
                Rechercher match, joueur...
              </span>
              <kbd className="ml-auto hidden rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-subtle)] sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Freshness indicator (desktop) */}
            <span className="hidden text-xs text-[var(--text-muted)] xl:inline">
              {relativeLabel}
            </span>

            {/* Season selector */}
            <select
              aria-label="Sélectionner la saison"
              value={season}
              onChange={(e) => setSeason(Number.parseInt(e.target.value, 10))}
              className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none sm:px-2.5"
            >
              {availableSeasons.map((s) => (
                <option key={s} value={s} className="bg-[var(--surface)] text-[var(--text)]">
                  {formatSeasonLabel(s)}
                </option>
              ))}
            </select>

            {/* Manual refresh */}
            <button
              type="button"
              onClick={triggerRefresh}
              aria-label="Rafraîchir les données"
              title="Rafraîchir les données"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer"
            >
              <RefreshCw
                className={cn("h-4 w-4", isRefreshing && "animate-spin text-[var(--accent)]")}
              />
            </button>

            {/* Club link on mobile */}
            <Link
              href="/club"
              aria-label="Club et palmarès"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] lg:hidden"
            >
              <Shield className="h-4 w-4" />
            </Link>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre"
              }
              title={
                theme === "dark" ? "Blanc & Azur" : "Nocturne Vélodrome"
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Discreet Demo Banner */}
        {(source === "demo" || notice) && (
          <div className="border-b border-[var(--border)] bg-[var(--gold-soft)]/60 px-4 py-1.5 sm:px-6">
            <p className="mx-auto flex max-w-7xl items-center gap-2 text-xs text-[var(--text)]">
              <Info className="h-3.5 w-3.5 shrink-0 text-[var(--gold)]" />
              <span className="truncate sm:whitespace-normal">
                {notice
                  ? notice
                  : "Mode démo — ajoutez votre clé API dans .env.local pour le direct"}
              </span>
            </p>
          </div>
        )}

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-6 lg:py-7 lg:pb-10">
          <InstallPwaPrompt layout="banner" />
          {children}
        </main>
      </div>

      {/* Bottom Mobile Nav */}
      <nav
        aria-label="Navigation mobile"
        className="velodrome-glass pb-safe fixed inset-x-0 bottom-0 z-30 border-t lg:hidden"
      >
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.matchExact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-colors",
                  active
                    ? "text-[var(--accent-bright)]"
                    : "text-[var(--text-muted)]",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CommandSearch />
    </div>
  );
}
