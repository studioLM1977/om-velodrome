"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Star, EyeOff } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import type { MatchSummary, PlayerSummary } from "@/lib/football/types";

type Favorite = Pick<PlayerSummary, "id" | "name" | "number" | "photo" | "positionLabel">;
type PickScore = { id: number; home: number; away: number; label: string; date: string };
export type AlertKind = "kickoff" | "goals" | "lineup";
type Preferences = {
  push?: boolean;
  hidden: boolean;
  alerts: Record<AlertKind, boolean>;
  favorites: Record<string, Favorite>;
  predictions: Record<string, PickScore>;
};

const initial: Preferences = {
  hidden: false, alerts: { kickoff: false, goals: false, lineup: false },
  favorites: {}, predictions: {},
};
const key = "om-fan-v1";
const FanContext = createContext<{
  prefs: Preferences;
  save: (prefs: Preferences) => void;
  ready: boolean;
  persistent: boolean;
} | null>(null);

export function FanProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(initial);
  const [ready, setReady] = useState(false);
  const [persistent, setPersistent] = useState(true);
  useEffect(() => {
    const read = () => {
      try {
        const stored = JSON.parse(localStorage.getItem(key) ?? "null");
        setPrefs(stored?.alerts && stored.favorites && stored.predictions ? stored : initial);
      } catch {
        setPersistent(false);
      }
      setReady(true);
    };
    read();
    const sync = (event: StorageEvent) => { if (event.key === key) read(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(next: Preferences) {
    setPrefs(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setPersistent(false); }
  }
  return <FanContext.Provider value={{ prefs, save, ready, persistent }}>{children}</FanContext.Provider>;
}

export function useFan() {
  const ctx = useContext(FanContext)!;
  const { season, source } = useAppContext();
  return { ...ctx, scope: `${source}:${season}:` };
}

export function FavoriteButton({ player }: { player: PlayerSummary }) {
  const { prefs, scope, save } = useFan();
  const id = scope + player.id;
  const active = Boolean(prefs.favorites[id]);
  function toggle() {
    const favorites = { ...prefs.favorites };
    const { id: playerId, name, number, photo, positionLabel } = player;
    if (active) delete favorites[id];
    else favorites[id] = { id: playerId, name, number, photo, positionLabel };
    save({ ...prefs, favorites });
  }
  return (
    <button className="grid size-11 shrink-0 place-items-center rounded-full border border-white/25 bg-slate-950/60 text-white transition hover:bg-slate-800 aria-pressed:text-amber-300"
      onClick={toggle} aria-pressed={active} aria-label={`Favori · ${player.name}`} title={active ? "Retirer des favoris" : "Ajouter aux favoris"}>
      <Star size={19} fill={active ? "currentColor" : "none"} />
    </button>
  );
}

export function SpoilerGate({ children, label = "Afficher cette page" }: { children: ReactNode; label?: string }) {
  const { prefs, ready } = useFan();
  const [revealed, setRevealed] = useState(false);
  if (!ready) return null;
  if (!prefs.hidden || revealed) return children;
  return (
    <section className="velodrome-card flex flex-col items-center gap-4 rounded-2xl p-8 text-center">
      <EyeOff className="text-[var(--accent-bright)]" />
      <h1 className="sport text-3xl">Mode sans spoiler</h1>
      <p className="text-sm text-[var(--text-muted)]">Cette page peut révéler le résultat. Les autres pages resteront masquées.</p>
      <button onClick={() => setRevealed(true)} className="fan-action">{label}</button>
    </section>
  );
}

export function Prediction({ match }: { match: MatchSummary }) {
  const { prefs, save, scope } = useFan();
  const id = scope + match.id;
  const previous = prefs.predictions[id];
  const [editing, setEditing] = useState(false);
  const [home, setHome] = useState(previous?.home ?? 0);
  const [away, setAway] = useState(previous?.away ?? 0);
  const [closed, setClosed] = useState(false);
  const kickoff = Date.parse(match.dateUtc);
  useEffect(() => {
    const check = () => setClosed(Date.now() >= kickoff);
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [kickoff]);
  const locked = closed || match.status.code !== "UPCOMING" || match.status.shortApiCode === "TBD";
  if (locked && !previous) return null;
  const label = `${match.homeTeam.shortName} – ${match.awayTeam.shortName}`;
  function submit() {
    if (Date.now() >= kickoff || locked) return setClosed(true);
    save({ ...prefs, predictions: { ...prefs.predictions,
      [id]: { id: match.id, home, away, label, date: match.dateUtc },
    } });
    setEditing(false);
  }
  return (
    <section className="velodrome-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <div>
        <h2 className="sport text-xl">Mon pronostic</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{label} {previous && <b className="ml-1 text-[var(--accent-bright)]">{previous.home} – {previous.away}</b>}</p>
      </div>
      {!locked && (editing ? (
        <div className="flex flex-wrap items-center gap-2">
          {[match.homeTeam, match.awayTeam].map((team, i) => (
            <label key={team.id} className="text-xs font-semibold">{team.shortName}
              <select aria-label={`Buts de ${team.name}`} className="ml-1 h-11 rounded-lg bg-[var(--surface-elevated)] px-2"
                value={i ? away : home} onChange={e => (i ? setAway : setHome)(Number(e.target.value))}>
                {Array.from({ length: 16 }, (_, n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          ))}
          <button className="fan-action" onClick={submit}>Valider</button>
          <button className="p-2 text-xs" onClick={() => setEditing(false)}>Annuler</button>
        </div>
      ) : <button className="fan-action" onClick={() => {
        setHome(previous?.home ?? 0);
        setAway(previous?.away ?? 0);
        setEditing(true);
      }}>{previous ? "Modifier" : "Pronostiquer"}</button>)}
    </section>
  );
}
