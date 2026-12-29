"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, EyeOff, Star, Target } from "lucide-react";
import { useFan, Prediction, type AlertKind } from "@/components/fan/FanProvider";
import { useFootballData } from "@/components/layout/useFootballData";
import { Card, CardTitle, PlayerAvatar, ErrorState } from "@/components/ui/primitives";
import type { MatchSummary } from "@/lib/football/types";
import { formatDateInTimeZone } from "@/lib/football/dates";

const options: Array<[AlertKind, string]> = [
  ["kickoff", "Coup d’envoi"], ["lineup", "Composition de l’OM"], ["goals", "Buts"],
];

export default function MyOM() {
  const { prefs, scope, save, persistent } = useFan();
  const { envelope, error, loadData, timeZone, season } = useFootballData<MatchSummary[]>("matches");
  const [info, setInfo] = useState("");
  const favorites = Object.entries(prefs.favorites).filter(([key]) => key.startsWith(scope));
  const picks = Object.entries(prefs.predictions).filter(([key]) => key.startsWith(scope))
    .sort(([, a], [, b]) => Date.parse(b.date) - Date.parse(a.date));
  const next = envelope?.data.find(m => m.status.code === "UPCOMING" && m.status.shortApiCode !== "TBD");

  async function enable() {
    try {
      if ("Notification" in window && navigator.serviceWorker?.controller) {
        const permission = await Notification.requestPermission();
        if (permission === "granted") return setInfo("Notifications autorisées sur cet appareil.");
      }
    } catch { /* The in-app banner remains available. */ }
    setInfo("Notifications système indisponibles. Les alertes restent visibles dans l’application.");
  }

  return (
    <div className="space-y-5">
      <div className="player-card rounded-2xl p-6 text-white">
        <h1 className="font-display">Mon OM</h1>
        <p className="mt-2 text-sm text-sky-100">Saison {season}–{season + 1} · {persistent ? "Enregistré sur cet appareil" : "Stockage bloqué, préférences temporaires"}</p>
      </div>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-5">
          <Card className="p-5">
            <CardTitle className="flex items-center gap-2"><Star size={18} /> Mes favoris</CardTitle>
            {favorites.map(([key, p]) => (
              <div key={key} className="mt-4 flex items-center justify-between gap-2">
                <Link className="flex items-center gap-3 text-sm font-semibold" href={`/effectif/${p.id}`}>
                  <PlayerAvatar name={p.name} number={p.number} photo={p.photo} size={44} /><span>{p.name}</span>
                </Link>
                <button aria-label={`Retirer ${p.name}`} className="p-3 text-[var(--gold)]" onClick={() => {
                  const updated = { ...prefs.favorites };
                  delete updated[key];
                  save({ ...prefs, favorites: updated });
                }}><Star fill="currentColor" size={18} /></button>
              </div>
            ))}
            {!favorites.length && <p className="mt-3 text-sm text-[var(--text-muted)]">Touchez l’étoile d’une carte joueur pour le retrouver ici.</p>}
            <Link href="/effectif" className="mt-4 inline-block text-sm font-semibold text-[var(--accent-bright)]">Voir l’effectif →</Link>
          </Card>
          {error && <ErrorState message={error} onRetry={() => loadData(true)} />}
          {next && <Prediction key={scope + next.id} match={next} />}
          {picks.length > 0 && <Card className="space-y-4 p-5">
            <CardTitle className="flex items-center gap-2"><Target size={18} /> Mes pronostics</CardTitle>
            {picks.map(([key, pick]) => {
              const result = envelope?.data.find(m => m.id === pick.id && m.status.code === "FINISHED");
              const exact = result && result.score.home === pick.home && result.score.away === pick.away;
              return <div key={key} className="flex items-center justify-between gap-2 text-sm">
                <Link href={`/matchs/${pick.id}`} className="flex-1">
                  {pick.label} · {formatDateInTimeZone(pick.date,timeZone).dateShort}
                  {!prefs.hidden && result && <p className="text-xs text-[var(--text-muted)]">Résultat {result.score.home} – {result.score.away} {exact && "· Bravo, score exact !"}</p>}
                </Link>
                <strong>{pick.home} – {pick.away}</strong>
                <button className="p-2 text-xs" aria-label={`Effacer le pronostic ${pick.label}`} onClick={() => {
                  const predictions = { ...prefs.predictions };
                  delete predictions[key];
                  save({ ...prefs, predictions });
                }}>Effacer</button>
              </div>;
            })}
          </Card>}
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="sport flex items-center gap-2 text-2xl"><EyeOff size={19} /> Mode sans spoiler</span>
              <input type="checkbox" className="size-5 accent-sky-500" checked={prefs.hidden}
                onChange={() => save({ ...prefs, hidden: !prefs.hidden })} />
            </label>
            <p className="mt-3 text-sm text-[var(--text-muted)]">Masque les scores et les indices sur les résultats. Ouvrez la fiche d’un match pour révéler son score.</p>
          </Card>
          <Card className="p-5">
            <CardTitle className="flex items-center gap-2"><Bell size={18} /> Alertes de match</CardTitle>
            <p className="my-3 text-sm text-[var(--text-muted)]">Sur l’accueil ou la fiche ouverte au premier plan. Pour les compositions, gardez la fiche ouverte dans les 75 minutes avant le match.</p>
            {prefs.hidden && <p className="mb-2 text-sm text-[var(--gold)]">Alertes suspendues en mode sans spoiler.</p>}
            {options.map(([kind, label]) => <label key={kind} className="flex min-h-12 cursor-pointer items-center justify-between border-t border-[var(--border)] text-sm">
              {label}
              <input type="checkbox" className="size-5 accent-sky-500" disabled={prefs.hidden} checked={prefs.alerts[kind]}
                onChange={() => save({ ...prefs, alerts: { ...prefs.alerts, [kind]: !prefs.alerts[kind] } })} />
            </label>)}
            {!prefs.hidden && Object.values(prefs.alerts).some(Boolean) && <button className="fan-action mt-3" onClick={enable}>Autoriser les notifications système</button>}
            <p role="status" className="mt-3 text-xs text-[var(--text-muted)]">{info}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
