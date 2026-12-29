"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { matchDate } from "@/lib/football/dates";
import type { MatchSummary } from "@/lib/football/types";
import { cn } from "@/lib/utils";
import { useFan } from "@/components/fan/FanProvider";
import { TeamCrest } from "@/components/ui/primitives";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function MonthCalendar({
  matches,
  timeZone,
}: {
  matches: MatchSummary[];
  timeZone: string;
}) {
  const { prefs } = useFan();
  const initialMonth = useMemo(() => {
    const upcoming = matches.find(m => m.status.isLive) ?? matches.find((m) => m.status.code === "UPCOMING");
    const ref = upcoming ?? matches[matches.length - 1];
    if (!ref) return { year: 2027, month: 0 };
    const local = matchDate(ref, timeZone).isoDateLocal;
    const [y, mo] = local.split("-").map((v) => Number.parseInt(v, 10));
    return { year: y || 2027, month: (mo || 1) - 1 };
  }, [matches, timeZone]);

  const [selected, setCursor] = useState<typeof initialMonth | null>(null);
  const cursor = selected ?? initialMonth;

  const monthMatchesMap = useMemo(() => {
    const map = new Map<string, MatchSummary[]>();
    for (const m of matches) {
      const key = matchDate(m, timeZone).isoDateLocal;
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return map;
  }, [matches, timeZone]);

  const firstDay = new Date(Date.UTC(cursor.year, cursor.month, 1));
  const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
  const startWeekday = (firstDay.getUTCDay() + 6) % 7; // Monday = 0

  const cells: Array<{ day: number | null; iso: string }> = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push({ day: null, iso: `empty-pre-${i}` });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, iso });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, iso: `empty-post-${cells.length}` });
  }

  const label = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(firstDay);

  const go = (delta: number) => {
    setCursor((chosen) => {
      const prev = chosen ?? initialMonth;
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  return (
    <div className="velodrome-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Mois précédent"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="font-display text-base font-semibold capitalize text-[var(--text)]">
          {label}
        </h2>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Mois suivant"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-x-auto">
        <div className="w-full">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-elevated)]/60">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="py-2 text-center text-[11px] font-semibold uppercase text-[var(--text-subtle)]"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell, idx) => {
              const dayMatches = cell.day ? (monthMatchesMap.get(cell.iso) ?? []) : [];
              return (
                <div
                  key={cell.iso}
                  className={cn(
                    "min-h-20 sm:min-h-24 border-r border-b border-[var(--border)] p-0.5 sm:p-1.5 last:border-r-0",
                    idx % 7 === 6 && "border-r-0",
                    !cell.day && "bg-[var(--surface-elevated)]/25",
                  )}
                >
                  {cell.day && (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums text-[var(--text-muted)]">
                      {cell.day}
                    </span>
                  )}
                  <div className="mt-1 space-y-1">
                    {dayMatches.map((m) => {
                      const opp = m.isHome ? m.awayTeam : m.homeTeam;
                      const dt = matchDate(m, timeZone);
                      const bg = prefs.hidden ? "border-[var(--border)] bg-[var(--accent-soft)]" :
                        m.omOutcome === "W"
                          ? "border-[var(--win)]/35 bg-[var(--win-soft)]"
                          : m.omOutcome === "D"
                            ? "border-[var(--draw)]/35 bg-[var(--draw-soft)]"
                            : m.omOutcome === "L"
                              ? "border-[var(--loss)]/35 bg-[var(--loss-soft)]"
                              : "border-[var(--accent)]/35 bg-[var(--accent-soft)]";
                      return (
                        <Link
                          key={m.id}
                          aria-label={`${m.homeTeam.name} – ${m.awayTeam.name}, ${dt.dateFull}, ${dt.time}`}
                          href={`/matchs/${m.id}`}
                          className={cn(
                            "block rounded-lg border px-0 py-1 lg:px-1.5 text-[10px] transition-opacity hover:opacity-85",
                            bg,
                          )}
                        >
                          <div className="flex flex-col items-center justify-between gap-1 lg:flex-row">
                            <span className="flex min-w-0 max-w-full items-center gap-1.5 font-semibold text-[var(--text)]">
                              <TeamCrest team={opp} size={14} className="hidden shrink-0 lg:block" />
                              <span className="truncate">{opp.shortName}</span>
                            </span>
                            <span className="shrink-0 tabular-nums text-[var(--text-muted)]">
                              {m.score.home !== null && m.score.away !== null
                                ? prefs.hidden ? "••" : `${m.score.home}-${m.score.away}`
                                : dt.tentative ? "À conf." : dt.time}
                            </span>
                          </div>
                          <p className="mt-0.5 hidden truncate text-[9px] lg:block text-[var(--text-muted)]">
                            {m.competition.shortName} · {m.isHome ? "DOM" : "EXT"}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
