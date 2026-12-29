"use client";

import { useState } from "react";
import Link from "next/link";
import type { LineupPlayer, TeamLineup } from "@/lib/football/types";
import { TeamCrest } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const positions = { Goalkeeper: "Gardien", Defender: "Défenseur", Midfielder: "Milieu", Attacker: "Attaquant" };

function rowsFor(players: LineupPlayer[]) {
  const rows = new Map<number, LineupPlayer[]>();
  for (const player of players) {
    const row = Number(player.grid?.split(":")[0]) || Object.keys(positions).indexOf(player.position) + 1;
    const line = rows.get(row) ?? [];
    line.push(player);
    rows.set(row, line);
  }
  return [...rows.entries()].sort(([a],[b]) => b - a).map(([, row]) =>
    row.sort((a,b) => Number(a.grid?.split(":")[1] ?? 0) - Number(b.grid?.split(":")[1] ?? 0))
  );
}

function Formation({ lineup }: { lineup: TeamLineup }) {
  const { team, startXI, substitutes, coach } = lineup;
  const [picked, setPicked] = useState<number>();
  const selected = [...startXI, ...substitutes].find(p => p.id === picked);
  const rows = rowsFor(startXI);
  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <TeamCrest team={team} size={28} /> {team.name}
        </h3>
        <span className="sport shrink-0 text-xl text-[var(--accent-bright)]">{lineup.formation}</span>
      </div>
      {rows.length ? (
        <div className="pitch relative isolate overflow-hidden rounded-2xl p-1.5">
          <svg aria-hidden className="absolute inset-0 -z-10 size-full" viewBox="0 0 360 460" preserveAspectRatio="none" fill="none" stroke="#dcfff785" strokeWidth="1.5">
            <path d="M9 10H351V450H9ZM9 230H351M81 10V81H279V10M134 10V37H226V10M81 450V379H279V450M134 450V423H226V450M150 81Q180 116 210 81M150 379Q180 344 210 379"/>
            <circle cx="180" cy="230" r="44"/><circle cx="180" cy="230" r="2" fill="white"/>
          </svg>
          <div className="flex min-h-[410px] flex-col justify-around gap-3 py-4 sm:min-h-[490px]">
            {rows.map((row,i) => (
              <div key={i} className="flex flex-wrap justify-around gap-y-2">
                {row.map(player => (
                  <button key={player.id} type="button" aria-pressed={picked === player.id}
                    aria-label={`${player.name}, numéro ${player.number}`} onClick={() => setPicked(player.id)}
                    style={{ width: `${100 / Math.min(5,row.length)}%` }}
                    className="group flex min-w-0 flex-col items-center gap-1">
                    <span className={cn("relative grid size-9 place-items-center rounded-full border-2 border-white/80 text-sm font-extrabold shadow-md transition group-hover:scale-110 group-aria-pressed:ring-4 group-aria-pressed:ring-amber-300 sm:size-11 sm:text-base",
                      team.isOm ? "bg-white text-sky-800" : "bg-slate-950 text-white")}>
                      {player.number || "–"}
                      {player.isCaptain && <span className="absolute -top-1 -right-2 grid size-4 place-items-center rounded-full bg-amber-300 text-[10px] text-slate-950">C</span>}
                    </span>
                    <span className="max-w-full truncate rounded bg-[#04162ce0] px-1 py-0.5 text-[10px] font-semibold text-white sm:px-2 sm:text-xs">
                      {player.name.replace(/^\S+\. /,"")}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : <p className="text-sm">Onze non communiqué.</p>}
      <div aria-live="polite" className="my-3 flex min-h-16 flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs">
        {selected ? <>
          <div><b className="text-sm">{selected.number} · {selected.name}</b>
            <p className="mt-1 text-[var(--text-muted)]">{positions[selected.position]}{selected.isCaptain && " · Capitaine"}{selected.rating != null && ` · Note ${selected.rating.toFixed(1)}`}</p>
          </div>
          {team.isOm && selected.id > 0 && <Link className="py-2 font-semibold text-[var(--accent-bright)]" href={`/effectif/${selected.id}`}>Voir la fiche →</Link>}
        </> : <span>Sélectionnez un joueur sur le terrain ou le banc.</span>}
      </div>
      <details>
        <summary className="cursor-pointer py-3 text-sm font-bold">Banc ({substitutes.length}) {coach && <span className="ml-1 text-xs font-medium text-[var(--text-muted)]">· {coach}</span>}</summary>
        {substitutes.map(p => <button key={p.id} onClick={() => setPicked(p.id)} aria-pressed={picked === p.id}
          className="flex min-h-11 w-full items-center justify-between border-t border-[var(--border)] px-2 text-sm aria-pressed:bg-[var(--accent-soft)]">
          {p.number} · {p.name}<span className="text-xs text-[var(--text-muted)]">{positions[p.position]}</span>
        </button>)}
      </details>
    </section>
  );
}

export function Pitch2D({ home, away }: { home: TeamLineup | null; away: TeamLineup | null }) {
  const teams = [home, away].filter((team): team is TeamLineup => !!team);
  const [focus, setFocus] = useState<number>();
  if (!teams.length) return <p className="py-6 text-center text-sm">Compositions non communiquées pour cette rencontre.</p>;
  const active = focus ?? teams.find(t => t.team.isOm)?.team.id ?? teams[0]?.team.id;
  return (
    <div>
      {teams.length > 1 && <div className="mb-4 flex gap-2 md:hidden">
        {teams.map(({team}) => <button key={team.id} onClick={() => setFocus(team.id)}
          aria-pressed={active === team.id}
          className="min-h-11 flex-1 rounded-xl bg-[var(--surface-elevated)] text-sm font-semibold aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent-bright)]">
          {team.shortName}
        </button>)}
      </div>}
      <div className="grid gap-6 md:grid-cols-2">
        {teams.map(t => <div key={t.team.id} className={cn("min-w-0",active !== t.team.id && "hidden md:block")}>
          <Formation lineup={t} />
        </div>)}
      </div>
    </div>
  );
}
