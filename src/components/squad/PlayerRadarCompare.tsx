"use client";

import React, { useMemo, useState } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { PlayerSummary } from "@/lib/football/types";

function per90(val: number, minutes: number): number {
  if (minutes <= 0) return 0;
  return Number(((val / minutes) * 90).toFixed(2));
}

function perMatch(val: number, appearances: number): number {
  if (appearances <= 0) return 0;
  return Number((val / appearances).toFixed(2));
}

function clamp100(val: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.round((val / max) * 100));
}

export function PlayerRadarCompare({
  player,
  peers,
}: {
  player: PlayerSummary;
  peers: PlayerSummary[];
}) {
  const defaultPeer = useMemo(() => {
    const hasActivity = (p: PlayerSummary) =>
      p.totals.minutes > 0 || p.totals.appearances > 0 || p.totals.goals > 0;
    const samePosActive = peers.find(
      (p) => p.position === player.position && hasActivity(p),
    );
    const anyActive = peers.find(hasActivity);
    return samePosActive ?? anyActive ?? peers[0] ?? null;
  }, [peers, player.position]);

  const [compareId, setCompareId] = useState<number>(defaultPeer?.id ?? 0);
  const opponent = peers.find((p) => p.id === compareId) ?? defaultPeer;

  const hasMinutes =
    player.totals.minutes > 0 || (opponent?.totals.minutes ?? 0) > 0;

  const { radarData, rawRows } = useMemo(() => {
    if (hasMinutes) {
      const calc = (p: PlayerSummary) => {
        const m = p.totals.minutes;
        const goals90 = per90(p.totals.goals, m);
        const assists90 = per90(p.totals.assists, m);
        const shots90 = per90(p.totals.shots, m);
        const cards90 = per90(p.totals.yellowCards + p.totals.redCards * 2, m);
        const disciplineScore = Math.max(10, Math.round(100 - cards90 * 110));
        const minutesShare = Math.min(100, Math.round((m / 1980) * 100));
        return { goals90, assists90, shots90, disciplineScore, minutesShare };
      };

      const a = calc(player);
      const b = opponent ? calc(opponent) : null;

      return {
        radarData: [
          {
            metric: "Buts/90",
            A: clamp100(a.goals90, 0.85),
            B: b ? clamp100(b.goals90, 0.85) : 0,
          },
          {
            metric: "Passes/90",
            A: clamp100(a.assists90, 0.55),
            B: b ? clamp100(b.assists90, 0.55) : 0,
          },
          {
            metric: "Tirs/90",
            A: clamp100(a.shots90, 4.2),
            B: b ? clamp100(b.shots90, 4.2) : 0,
          },
          {
            metric: "Discipline",
            A: a.disciplineScore,
            B: b ? b.disciplineScore : 0,
          },
          {
            metric: "Temps de jeu",
            A: a.minutesShare,
            B: b ? b.minutesShare : 0,
          },
        ],
        rawRows: [
          {
            label: "Buts / 90 min",
            a: a.goals90.toFixed(2),
            b: b ? b.goals90.toFixed(2) : "—",
          },
          {
            label: "Passes / 90 min",
            a: a.assists90.toFixed(2),
            b: b ? b.assists90.toFixed(2) : "—",
          },
          {
            label: "Tirs / 90 min",
            a: a.shots90.toFixed(2),
            b: b ? b.shots90.toFixed(2) : "—",
          },
          {
            label: "Discipline (indice)",
            a: `${a.disciplineScore}/100`,
            b: b ? `${b.disciplineScore}/100` : "—",
          },
          {
            label: "Minutes jouées",
            a: `${player.totals.minutes}'`,
            b: opponent ? `${opponent.totals.minutes}'` : "—",
          },
        ],
      };
    }

    const calcPerMatch = (p: PlayerSummary) => {
      const mj = p.totals.appearances;
      const g = p.totals.goals;
      const as = p.totals.assists;
      const ga = g + as;
      return {
        mj,
        ga,
        goalsPm: perMatch(g, mj),
        assistsPm: perMatch(as, mj),
        gaPm: perMatch(ga, mj),
      };
    };

    const a = calcPerMatch(player);
    const b = opponent ? calcPerMatch(opponent) : null;

    return {
      radarData: [
        {
          metric: "Buts / match",
          A: clamp100(a.goalsPm, 0.85),
          B: b ? clamp100(b.goalsPm, 0.85) : 0,
        },
        {
          metric: "Passes / match",
          A: clamp100(a.assistsPm, 0.55),
          B: b ? clamp100(b.assistsPm, 0.55) : 0,
        },
        {
          metric: "Décisif / match",
          A: clamp100(a.gaPm, 1.1),
          B: b ? clamp100(b.gaPm, 1.1) : 0,
        },
        {
          metric: "Contributions",
          A: clamp100(a.ga, 18),
          B: b ? clamp100(b.ga, 18) : 0,
        },
        {
          metric: "Matchs joués",
          A: clamp100(a.mj, 20),
          B: b ? clamp100(b.mj, 20) : 0,
        },
      ],
      rawRows: [
        {
          label: "Buts / match",
          a: a.goalsPm.toFixed(2),
          b: b ? b.goalsPm.toFixed(2) : "—",
        },
        {
          label: "Passes / match",
          a: a.assistsPm.toFixed(2),
          b: b ? b.assistsPm.toFixed(2) : "—",
        },
        {
          label: "Décisif / match",
          a: a.gaPm.toFixed(2),
          b: b ? b.gaPm.toFixed(2) : "—",
        },
        {
          label: "Buts + Passes",
          a: String(a.ga),
          b: b ? String(b.ga) : "—",
        },
        {
          label: "Matchs joués",
          a: String(a.mj),
          b: b ? String(b.mj) : "—",
        },
      ],
    };
  }, [player, opponent, hasMinutes]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            Comparateur radar
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {hasMinutes
              ? "Comparez les profils normalisés sur 90 minutes."
              : "Comparez les profils par match joué (minutes détaillées non fournies par la source)."}
          </p>
        </div>

        <select
          aria-label="Choisir un second joueur à comparer"
          value={opponent?.id ?? ""}
          onChange={(e) => setCompareId(Number.parseInt(e.target.value, 10))}
          className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none sm:w-64"
        >
          {peers.map((p) => (
            <option key={p.id} value={p.id} className="bg-[var(--surface)] text-[var(--text)]">
              #{p.number} {p.name} ({p.positionLabel})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="h-[310px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
              <PolarGrid stroke="rgba(148,163,184,0.28)" />
              <PolarAngleAxis
                dataKey="metric"
                tick={{ fill: "var(--text-muted)", fontSize: 12 }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                tick={false}
                axisLine={false}
              />
              <Radar
                name={player.shortName}
                dataKey="A"
                stroke="#009FE3"
                fill="#009FE3"
                fillOpacity={0.34}
                strokeWidth={2}
                isAnimationActive={false}
              />
              {opponent && (
                <Radar
                  name={opponent.shortName}
                  dataKey="B"
                  stroke="#D4AF37"
                  fill="#D4AF37"
                  fillOpacity={0.22}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              )}
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border-strong)",
                  borderRadius: "12px",
                  color: "var(--text)",
                  fontSize: "12px",
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between px-3 pb-1 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#2FAEE0]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#009FE3]" />
              {player.shortName}
            </span>
            {opponent && (
              <span className="inline-flex items-center gap-1.5 text-[var(--gold)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" />
                {opponent.shortName}
              </span>
            )}
          </div>
          {rawRows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 py-2.5 text-xs"
            >
              <span className="font-semibold tabular-nums text-[var(--text)]">
                {row.a}
              </span>
              <span className="text-center text-[var(--text-muted)]">
                {row.label}
              </span>
              <span className="text-right font-semibold tabular-nums text-[var(--text)]">
                {row.b}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
