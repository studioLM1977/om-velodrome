"use client";

import React from "react";
import { OmOutcomePill, TeamCrest } from "@/components/ui/primitives";
import type { StandingRow, StandingZone } from "@/lib/football/types";
import { cn } from "@/lib/utils";

function zoneIndicatorColor(zone: StandingZone): string {
  switch (zone) {
    case "ucl":
    case "direct_r16":
      return "bg-[#009FE3]";
    case "ucl_playoff":
    case "knockout_playoff":
      return "bg-emerald-500";
    case "uel":
      return "bg-amber-500";
    case "uecl":
      return "bg-sky-400";
    case "relegation_playoff":
      return "bg-orange-500";
    case "relegation":
    case "eliminated":
      return "bg-red-500";
    default:
      return "bg-transparent";
  }
}

export function StandingsTable({
  rows,
  mode,
}: {
  rows: StandingRow[];
  mode: "ligue1" | "europe";
}) {
  const [expanded, setExpanded] = React.useState(false);
  const legend =
    mode === "ligue1"
      ? [
          { color: "bg-[#009FE3]", label: "Ligue des Champions (1–3)" },
          { color: "bg-emerald-500", label: "Barrages LDC (4)" },
          { color: "bg-amber-500", label: "Ligue Europa (5)" },
          { color: "bg-sky-400", label: "Conference League (6)" },
          { color: "bg-orange-500", label: "Barrage maintien (16)" },
          { color: "bg-red-500", label: "Relégation (17–18)" },
        ]
      : [
          { color: "bg-[#009FE3]", label: "Qualification directe 1/8 (1–8)" },
          { color: "bg-emerald-500", label: "Barrages éliminatoires (9–24)" },
          { color: "bg-red-500", label: "Éliminés (25–36)" },
        ];

  return (
    <div className="space-y-4">
      <button type="button" className="rounded-lg bg-[var(--accent-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--accent-bright)] md:hidden"
        aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Vue compacte" : "Voir toutes les colonnes"}
      </button>
      <div className="velodrome-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className={cn("w-full text-left text-xs sm:text-sm", expanded ? "min-w-[700px]" : "compact-table md:min-w-[700px]")}>
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-elevated)]/65 text-[11px] font-semibold tracking-wider text-[var(--text-subtle)] uppercase">
                <th className="w-16 py-3 pr-2 pl-4">Rang</th>
                <th className="py-3 pl-2">Équipe</th>
                <th className="w-10 py-3 text-center">J</th>
                <th className="w-10 py-3 text-center">G</th>
                <th className="w-10 py-3 text-center">N</th>
                <th className="w-10 py-3 text-center">P</th>
                <th className="w-11 py-3 text-center">BP</th>
                <th className="w-11 py-3 text-center">BC</th>
                <th className="w-12 py-3 text-center">Diff</th>
                <th className="w-12 py-3 text-center">Pts</th>
                <th className="w-36 py-3 pr-4 text-right">Forme (5)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]/60">
              {rows.map((row) => (
                <tr
                  key={row.team.id}
                  className={cn(
                    "transition-colors hover:bg-[var(--surface-elevated)]/45",
                    row.team.isOm && "bg-[var(--accent-soft)]/75 font-semibold",
                  )}
                >
                  <td className="relative py-3 pl-4 tabular-nums">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-y-1.5 left-0 w-1 rounded-r-full",
                        zoneIndicatorColor(row.zone),
                      )}
                    />
                    <span
                      className={cn(
                        row.team.isOm
                          ? "font-bold text-[var(--accent-bright)]"
                          : "text-[var(--text-muted)]",
                      )}
                    >
                      {row.rank}
                    </span>
                  </td>
                  <td className="py-3 pl-2">
                    <div className="flex items-center gap-2.5">
                      <TeamCrest team={row.team} size={24} />
                      <span className="truncate text-[var(--text)]" title={row.team.name}>
                        {row.team.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.played}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.won}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.drawn}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.lost}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.goalsFor}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {row.goalsAgainst}
                  </td>
                  <td
                    className={cn(
                      "py-3 text-center tabular-nums font-medium",
                      row.goalDiff > 0
                        ? "text-[var(--win)]"
                        : row.goalDiff < 0
                          ? "text-[var(--loss)]"
                          : "text-[var(--text-muted)]",
                    )}
                  >
                    {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  </td>
                  <td className="py-3 text-center font-display text-sm font-bold tabular-nums text-[var(--text)]">
                    {row.points}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center justify-end gap-1">
                      {row.form.slice(-5).map((f, idx) => (
                        <OmOutcomePill
                          key={`${row.team.id}-f-${idx}`}
                          outcome={f}
                          className="h-5 w-5 rounded text-[10px]"
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 px-1 text-xs text-[var(--text-muted)]">
        {legend.map((item) => (
          <div key={item.label} className="inline-flex items-center gap-2">
            <span className={cn("h-2.5 w-2.5 rounded-full", item.color)} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
