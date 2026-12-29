"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Home,
  WifiOff,
  Star,
  EyeOff,
  Moon,
  RefreshCw,
  Search,
  Shield,
  Sun,
  Trophy,
  Users,
} from "lucide-react";
import { SpoilerGate, useFan } from "@/components/fan/FanProvider";
import { useAppContext } from "./AppProvider";
import { CommandSearch } from "./CommandSearch";
import { InstallPwaPrompt } from "./InstallPwaPrompt";
import { TeamCrest } from "@/components/ui/primitives";
import { formatSeasonLabel, getCurrentFootballSeason } from "@/lib/football/config";
import { formatRelativeUpdated } from "@/lib/football/dates";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/matchs", label: "Matchs", icon: CalendarDays },
  { href: "/classements", label: "Classement", icon: Trophy },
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
  const { prefs, ready } = useFan();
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

  const [relativeLabel, setRelativeLabel] = useState("");
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    const update = () => setRelativeLabel(updatedAt ? formatRelativeUpdated(updatedAt) : "");
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [updatedAt]);

  function navigation(mobile: boolean) {
    return (mobile ? MOBILE_NAV : NAV_ITEMS).map(({ href, label, icon: Icon }) => {
      const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
      return (
        <Link key={href} href={href} aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex items-center justify-center font-semibold transition-colors hover:text-[var(--text)]",
            mobile ? "flex-col gap-1 py-2 text-[10px]" : "h-full px-3 text-sm xl:px-4",
            active ? "text-[var(--accent-bright)]" : "text-[var(--text-muted)]",
          )}>
          {mobile && <Icon size={21} />}
          {label}
          {active && <span className={cn("absolute inset-x-3 h-[3px] rounded-full bg-[var(--accent-bright)]", mobile ? "top-0" : "bottom-0")} />}
        </Link>
      );
    });
  }

  const control = "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]";
  const demo = updatedAt && source === "demo";

  return (
    <div className="min-h-screen">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-[var(--surface)] focus:p-3">Aller au contenu</a>
      <header className="velodrome-glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-[1248px] items-center justify-between px-2 sm:px-6 lg:h-[76px]">
          <Link href="/" aria-label="OM Vélodrome · Accueil" className="flex items-center gap-2">
            <TeamCrest team={OM_BRAND_TEAM} size={40} />
            <span className="sport hidden text-[26px] min-[510px]:block">OM <span className="text-[var(--accent-bright)]">Vélodrome</span></span>
          </Link>
          <nav aria-label="Navigation principale" className="hidden h-full lg:flex">{navigation(false)}</nav>
          <div className="flex items-center sm:gap-1">
            <button type="button" className={control} onClick={() => setSearchOpen(true)}
              title="Recherche (Ctrl ou ⌘ K)" aria-label="Rechercher un match ou un joueur">
              <Search size={20} />
            </button>
            <select aria-label="Sélectionner la saison" value={season}
              onChange={(e) => setSeason(Number(e.target.value))}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-1 text-xs font-semibold tabular-nums sm:px-2">
              {availableSeasons.map(s => <option key={s} value={s}>{formatSeasonLabel(s)}</option>)}
            </select>
            <button type="button" onClick={triggerRefresh} disabled={isRefreshing || offline}
              className={control} aria-label="Rafraîchir les données" title={`Rafraîchir · ${relativeLabel}`}>
              <RefreshCw size={17} className={cn(isRefreshing && "animate-spin text-[var(--accent)]")} />
            </button>
            <Link href="/club" aria-label="Club et palmarès" aria-current={pathname === "/club" ? "page" : undefined}
              className={cn(control, "lg:hidden", pathname === "/club" && "text-[var(--accent-bright)]")}><Shield size={19} /></Link>
            <button type="button" className={control} onClick={toggleTheme}
              aria-label={theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre"}>
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </div>
      </header>

      <main id="contenu" className="mx-auto w-full max-w-[1248px] px-3 pb-28 sm:px-6 lg:pb-10">
        <div role="status" className="flex min-h-10 flex-wrap items-center justify-between gap-1 py-2 text-xs text-[var(--text-muted)] sm:min-h-12">
          <span className="flex items-center gap-2">
            {offline ? <><WifiOff size={15} /> Hors connexion · données enregistrées</> :
              updatedAt && <>
                <span className={cn("size-1.5 rounded-full", demo ? "bg-[var(--gold)]" : hasLiveMatch ? "bg-red-400" : "bg-[var(--win)]")} />
                {demo ? "Données de démonstration" : hasLiveMatch ? "Match en direct" : source === "om-official" ? "OM.fr" : source === "football-data" ? "OM.fr · football-data.org" : "OM.fr · API-Football"}
              </>}
          </span>
          {offline && demo && <span>Démo</span>}
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">{relativeLabel}</span>
            <Link href="/mon-om" aria-current={pathname === "/mon-om" ? "page" : undefined} className="inline-flex items-center gap-1.5 py-1 font-semibold text-[var(--accent-bright)]">
              {prefs.hidden ? <EyeOff size={15} /> : <Star size={15} />} Mon OM
            </Link>
          </div>
        </div>
        {season !== getCurrentFootballSeason() && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--accent-soft)] p-3 text-sm">
            <span>Archives · {formatSeasonLabel(season)}</span>
            <button type="button" className="font-semibold underline" onClick={() => setSeason(getCurrentFootballSeason())}>
              Revenir à la saison en cours
            </button>
          </div>
        )}
        {notice && <p className="mb-4 rounded-lg bg-[var(--gold-soft)] p-3 text-sm">
          {demo ? "Le service de scores est indisponible. Les résultats affichés sont fictifs." : notice}
        </p>}
        {ready && (["/classements", "/stats", "/club"].includes(pathname) || pathname.startsWith("/effectif") ?
          <SpoilerGate key={pathname}>{children}</SpoilerGate> : children)}
        <InstallPwaPrompt />
      </main>
      <nav aria-label="Navigation mobile" className="velodrome-glass pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t lg:hidden">
        {navigation(true)}
      </nav>
      <CommandSearch />
    </div>
  );
}
