"use client";

import React, { useState } from "react";
import type { LineupPlayer, TeamLineup } from "@/lib/football/types";
import { cn } from "@/lib/utils";
import { TeamCrest } from "@/components/ui/primitives";

function computePlayerCoordinates(
  players: LineupPlayer[],
  side: "home" | "away",
): Array<{ player: LineupPlayer; x: number; y: number }> {
  // Group players by row from grid "row:col"
  const rowsMap = new Map<number, Array<{ player: LineupPlayer; col: number }>>();

  players.forEach((player, idx) => {
    let row = 1;
    let col = idx + 1;
    if (player.grid && player.grid.includes(":")) {
      const [rStr, cStr] = player.grid.split(":");
      const r = Number.parseInt(rStr ?? "1", 10);
      const c = Number.parseInt(cStr ?? "1", 10);
      if (!Number.isNaN(r) && !Number.isNaN(c)) {
        row = r;
        col = c;
      }
    } else {
      if (player.position === "Goalkeeper") row = 1;
      else if (player.position === "Defender") row = 2;
      else if (player.position === "Midfielder") row = 3;
      else row = 4;
    }
    const list = rowsMap.get(row) ?? [];
    list.push({ player, col });
    rowsMap.set(row, list);
  });

  const sortedRows = [...rowsMap.keys()].sort((a, b) => a - b);
  const rowCount = Math.max(1, sortedRows.length);
  const result: Array<{ player: LineupPlayer; x: number; y: number }> = [];

  sortedRows.forEach((rowKey, rowIdx) => {
    const group = (rowsMap.get(rowKey) ?? []).sort((a, b) => a.col - b.col);
    const ratioX = rowCount === 1 ? 0.5 : rowIdx / (rowCount - 1);

    // Horizontal half-pitch: home occupies left (8% -> 45%), away occupies right (92% -> 55%)
    const x = side === "home" ? 8 + ratioX * 37 : 92 - ratioX * 37;

    group.forEach((item, idx) => {
      const count = group.length;
      const y = count === 1 ? 50 : 14 + (idx / (count - 1)) * 72;
      result.push({ player: item.player, x, y });
    });
  });

  return result;
}

export function Pitch2D({
  home,
  away,
}: {
  home: TeamLineup | null;
  away: TeamLineup | null;
}) {
  const [focus, setFocus] = useState<"both" | "home" | "away">("both");

  if (!home && !away) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
        Compositions non communiquées pour cette rencontre.
      </div>
    );
  }

  const homeNodes = home ? computePlayerCoordinates(home.startXI, "home") : [];
  const awayNodes = away ? computePlayerCoordinates(away.startXI, "away") : [];

  const renderMarkers = (
    nodes: Array<{ player: LineupPlayer; x: number; y: number }>,
    isOm: boolean,
    teamColor: string,
  ) =>
    nodes.map(({ player, x, y }) => {
      const fill = isOm ? "#009FE3" : teamColor === "#F8FAFC" ? "#1E293B" : teamColor;
      const lastWord = player.name.split(" ").slice(-1)[0] ?? player.name;
      const short =
        lastWord.length <= 2 || player.name.length <= 10
          ? player.name
          : lastWord;
      return (
        <g key={`${isOm ? "om" : "opp"}-${player.id}`} transform={`translate(${x * 10}, ${y * 6})`}>
          <circle
            r="17"
            fill={fill}
            stroke="#F8FAFC"
            strokeWidth="2.5"
            style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))" }}
          />
          <text
            y="5"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#FFFFFF"
            fontFamily="var(--font-outfit), sans-serif"
          >
            {player.number}
          </text>
          {player.isCaptain && (
            <circle cx="14" cy="-12" r="6" fill="#D4AF37" stroke="#060D1A" strokeWidth="1" />
          )}
          {player.events?.includes("goal") && (
            <circle cx="-14" cy="-12" r="5" fill="#22C55E" stroke="#060D1A" strokeWidth="1" />
          )}
          {player.events?.includes("yellow") && (
            <rect x="10" y="7" width="6" height="8" rx="1" fill="#FACC15" stroke="#060D1A" strokeWidth="0.8" />
          )}
          <rect
            x="-36"
            y="20"
            width="72"
            height="17"
            rx="5"
            fill="rgba(6,13,26,0.82)"
          />
          <text
            y="32"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="#F8FAFC"
            fontFamily="var(--font-inter), sans-serif"
          >
            {short.slice(0, 11)}
          </text>
        </g>
      );
    });

  return (
    <div className="space-y-5">
      {/* Header Formations */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {home && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5">
              <TeamCrest team={home.team} size={22} />
              <span className="text-xs font-semibold text-[var(--text)]">
                {home.team.shortName}
              </span>
              <span className="tabular-nums text-xs text-[var(--accent-bright)]">
                {home.formation}
              </span>
            </div>
          )}
          {away && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5">
              <TeamCrest team={away.team} size={22} />
              <span className="text-xs font-semibold text-[var(--text)]">
                {away.team.shortName}
              </span>
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                {away.formation}
              </span>
            </div>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 text-xs">
          {(
            [
              { k: "both", label: "Les 2 XI" },
              { k: "home", label: home?.team.shortName ?? "Dom." },
              { k: "away", label: away?.team.shortName ?? "Ext." },
            ] as const
          ).map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => setFocus(item.k)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer",
                focus === item.k
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-muted)]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2D SVG Pitch */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-strong)] bg-[#0A2F1F] shadow-inner">
        <svg
          viewBox="0 0 1000 600"
          className="h-auto w-full min-w-[600px]"
          role="img"
          aria-label="Terrain de football 2D avec les compositions de départ"
        >
          <defs>
            <linearGradient id="pitch-grass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0C3826" />
              <stop offset="50%" stopColor="#0F442E" />
              <stop offset="100%" stopColor="#0C3826" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="1000" height="600" fill="url(#pitch-grass)" />
          {/* Subtle grass mowing stripes */}
          {Array.from({ length: 10 }).map((_, i) => (
            <rect
              key={i}
              x={i * 100}
              y="0"
              width="50"
              height="600"
              fill="rgba(255,255,255,0.03)"
            />
          ))}

          {/* Field markings */}
          <g stroke="rgba(255,255,255,0.38)" strokeWidth="2.5" fill="none">
            <rect x="24" y="24" width="952" height="552" rx="4" />
            <line x1="500" y1="24" x2="500" y2="576" />
            <circle cx="500" cy="300" r="76" />
            <circle cx="500" cy="300" r="4" fill="rgba(255,255,255,0.6)" />

            {/* Left penalty box */}
            <rect x="24" y="138" width="142" height="324" />
            <rect x="24" y="218" width="52" height="164" />
            <path d="M166 250 A66 66 0 0 1 166 350" />

            {/* Right penalty box */}
            <rect x="834" y="138" width="142" height="324" />
            <rect x="924" y="218" width="52" height="164" />
            <path d="M834 250 A66 66 0 0 0 834 350" />
          </g>

          {/* Players */}
          {(focus === "both" || focus === "home") &&
            home &&
            renderMarkers(homeNodes, Boolean(home.team.isOm), home.team.primaryColor)}
          {(focus === "both" || focus === "away") &&
            away &&
            renderMarkers(awayNodes, Boolean(away.team.isOm), away.team.primaryColor)}
        </svg>
      </div>

      {/* Substitutes & Coaches */}
      <div className="grid gap-4 md:grid-cols-2">
        {[home, away].map(
          (lineup, idx) =>
            lineup && (
              <div
                key={`${lineup.team.id}-${idx}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <TeamCrest team={lineup.team} size={22} />
                    <h3 className="font-display whitespace-nowrap text-sm font-semibold text-[var(--text)]">
                      Remplaçants · {lineup.team.shortName}
                    </h3>
                  </div>
                  <span className="truncate text-xs text-[var(--text-muted)]">
                    Coach : {lineup.coach}
                  </span>
                </div>

                <ul className="divide-y divide-[var(--border)]/60">
                  {lineup.substitutes.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--surface)] font-bold tabular-nums text-[var(--accent-bright)]">
                          {sub.number}
                        </span>
                        <span className="font-medium text-[var(--text)]">
                          {sub.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {sub.position === "Goalkeeper"
                          ? "GB"
                          : sub.position === "Defender"
                            ? "DEF"
                            : sub.position === "Midfielder"
                              ? "MIL"
                              : "ATT"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ),
        )}
      </div>
    </div>
  );
}
