"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/layout/AppProvider";
import {
  GoalTimingChart,
  RankEvolutionChart,
  VenueComparisonChart,
} from "@/components/stats/StatsCharts";
import {
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PlayerAvatar,
  Skeleton,
  Tabs,
} from "@/components/ui/primitives";
import type { CompetitionKey, DataEnvelope, StatsAnalytics } from "@/lib/football/types";

export default function StatsPage() {
  const { season, refreshTick, reportMeta } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<StatsAnalytics> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedComp, setSelectedComp] = useState<CompetitionKey | "all">("all");

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const res = await fetch(
          `/api/om/stats?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<StatsAnalytics>;
        setEnvelope(json);
        reportMeta({
          updatedAt: json.updatedAt,
          source: json.source,
          season: json.season,
          availableSeasons: json.availableSeasons,
          hasLiveMatch: json.hasLiveMatch,
          notice: json.notice ?? null,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erreur inconnue");
      } finally {
        setLoading(false);
      }
    },
    [season, reportMeta],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData(refreshTick > 0);
    }, 0);
    return () => window.clearTimeout(id);
  }, [season, refreshTick, loadData]);

  if (loading && !envelope) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (error && !envelope) {
    return <ErrorState message={error} onRetry={() => loadData(true)} />;
  }

  const data = envelope?.data;
  if (!data) {
    return (
      <EmptyState
        title="Statistiques indisponibles"
        description="Aucune donnée statistique pour cette saison."
      />
    );
  }

  const activeRecord =
    data.records.find((r) => r.competitionKey === selectedComp) ?? data.records[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            Statistiques &amp; Analytiques
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Saison {season}-{season + 1} · Performance globale et tendances
          </p>
        </div>

        <Tabs<CompetitionKey | "all">
          value={selectedComp}
          onChange={setSelectedComp}
          items={data.records.map((r) => ({
            value: r.competitionKey,
            label:
              r.competitionKey === "all"
                ? "Global"
                : r.competitionKey === "ligue1"
                  ? "Ligue 1"
                  : r.competitionKey === "europe"
                    ? "Europe"
                    : "CdF",
          }))}
        />
      </div>

      {/* KPI Row */}
      {activeRecord && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              label: "Bilan (V-N-D)",
              value: `${activeRecord.won}-${activeRecord.drawn}-${activeRecord.lost}`,
              sub: `${activeRecord.played} matchs joués`,
            },
            {
              label: "% Victoires",
              value: `${activeRecord.winRate}%`,
              sub: `${activeRecord.competitionName}`,
            },
            {
              label: "Clean sheets",
              value: String(activeRecord.cleanSheets),
              sub: `${activeRecord.concededPerMatch} encaissé / m`,
            },
            {
              label: "Buts / match",
              value: String(activeRecord.goalsPerMatch),
              sub: `${activeRecord.goalsFor} marqués · ${activeRecord.goalsAgainst} enc.`,
            },
          ].map((kpi) => (
            <Card key={kpi.label} className="p-4 sm:p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {kpi.label}
              </p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--text)] sm:text-3xl">
                {kpi.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-[var(--text-subtle)]">
                {kpi.sub}
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="min-w-0 p-5">
          <h2 className="mb-1 font-display text-base font-semibold text-[var(--text)]">
            CEPAC Vélodrome vs Extérieur
          </h2>
          <p className="mb-4 text-xs text-[var(--text-muted)]">
            Comparatif buts marqués et encaissés toutes compétitions confondues.
          </p>
          <VenueComparisonChart data={data.venueSplit} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            {data.venueSplit.map((v) => (
              <div
                key={v.venueKey}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 text-xs"
              >
                <p className="font-semibold text-[var(--text)]">{v.label}</p>
                <p className="mt-1 tabular-nums text-[var(--text-muted)]">
                  {v.won}V · {v.drawn}N · {v.lost}D ({v.winRate}%)
                </p>
                <p className="mt-0.5 tabular-nums text-[var(--accent-bright)]">
                  {v.pointsPerMatch} pts / match · {v.cleanSheets} clean sheets
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="min-w-0 p-5">
          {(() => {
            const isHalvesMode = data.goalTimingMode === "halves";
            const totalScored = data.goalTiming.reduce((acc, b) => acc + b.scored, 0);
            const hasTimingData = data.goalTiming.some(
              (b) => b.scored > 0 || b.conceded > 0,
            );
            return (
              <>
                <h2 className="mb-1 font-display text-base font-semibold text-[var(--text)]">
                  {isHalvesMode
                    ? "Répartition des buts par mi-temps"
                    : "Répartition des buts par 15 minutes"}
                </h2>
                <p className="mb-4 text-xs text-[var(--text-muted)]">
                  {isHalvesMode
                    ? "Comparatif 1re mi-temps (0-45') vs 2e mi-temps (46-90') toutes compétitions."
                    : "Moments forts offensifs et périodes de vigilance défensive."}
                </p>
                {hasTimingData ? (
                  <>
                    <GoalTimingChart data={data.goalTiming} />
                    {isHalvesMode && (
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        {data.goalTiming.map((b) => {
                          const share =
                            totalScored > 0
                              ? Math.round((b.scored / totalScored) * 100)
                              : 0;
                          return (
                            <div
                              key={b.bucket}
                              className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 text-xs"
                            >
                              <p className="font-semibold text-[var(--text)]">
                                {b.bucket}
                              </p>
                              <p className="mt-1 tabular-nums text-[var(--text-muted)]">
                                {b.scored} marqués · {b.conceded} encaissés
                              </p>
                              <p className="mt-0.5 tabular-nums text-[var(--accent-bright)]">
                                {share}% des buts de l&apos;OM
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <EmptyState
                    title="Détail minute par minute indisponible"
                    description="La source de données active ne fournit pas le minutage détaillé des buts sur son plan actuel."
                  />
                )}
              </>
            );
          })()}
        </Card>
      </div>

      {/* Rank Evolution */}
      {data.rankEvolution.length > 0 && (
        <Card className="min-w-0 p-5">
          <h2 className="mb-1 font-display text-base font-semibold text-[var(--text)]">
            Évolution du classement en Ligue 1
          </h2>
          <p className="mb-4 text-xs text-[var(--text-muted)]">
            Position de l&apos;OM journée par journée (1er en haut).
          </p>
          <RankEvolutionChart data={data.rankEvolution} />
        </Card>
      )}

      {/* Player Leaderboards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {[
          { title: "Meilleurs buteurs", items: data.topScorers, metric: (p: (typeof data.topScorers)[number]) => `${p.totals.goals}` },
          { title: "Meilleurs passeurs", items: data.topAssists, metric: (p: (typeof data.topAssists)[number]) => `${p.totals.assists}` },
          {
            title: "Les plus utilisés",
            items: data.mostPlayed,
            metric: (p: (typeof data.mostPlayed)[number]) =>
              p.totals.minutes > 0 ? `${p.totals.minutes}'` : `${p.totals.appearances} MJ`,
          },
        ].map((board) => (
          <Card key={board.title} className="min-w-0">
            <CardHeader>
              <CardTitle>{board.title}</CardTitle>
            </CardHeader>
            <div className="space-y-2 px-5 pb-5">
              {board.items.map((p, idx) => (
                <Link
                  key={p.id}
                  href={`/effectif/${p.id}`}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-2.5 transition-colors hover:border-[var(--accent)]/40"
                >
                  <span className="w-4 text-center text-xs font-bold tabular-nums text-[var(--text-subtle)]">
                    {idx + 1}
                  </span>
                  <PlayerAvatar
                    name={p.name}
                    number={p.number}
                    photo={p.photo}
                    size={34}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--text)]">
                      {p.name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {p.positionLabel}
                    </p>
                  </div>
                  <span className="font-display text-base font-bold tabular-nums text-[var(--accent-bright)]">
                    {board.metric(p)}
                  </span>
                </Link>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
