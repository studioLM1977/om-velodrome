"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Flame,
  Trophy,
} from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { MatchHero } from "@/components/match/MatchHero";
import { OmNewsWidget } from "@/components/news/OmNewsWidget";
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  OmOutcomePill,
  PlayerAvatar,
  Skeleton,
  TeamCrest,
} from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { CompetitionKey, DataEnvelope, OverviewData } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const { season, refreshTick, reportMeta, timeZone } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<OverviewData> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formLimit, setFormLimit] = useState<5 | 10>(5);
  const [formComp, setFormComp] = useState<CompetitionKey | "all">("all");
  const [scorerMode, setScorerMode] = useState<"goals" | "assists">("goals");

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const res = await fetch(
          `/api/om/overview?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<OverviewData>;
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

  // Adaptive polling: ONLY active when a match is LIVE
  useEffect(() => {
    if (!envelope?.hasLiveMatch) return;
    const timer = window.setInterval(() => {
      loadData(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [envelope?.hasLiveMatch, loadData]);

  const filteredForm = useMemo(() => {
    const all = envelope?.data.recentForm ?? [];
    const subset =
      formComp === "all"
        ? all
        : all.filter((m) => m.competition.key === formComp);
    return subset.slice(-formLimit);
  }, [envelope, formComp, formLimit]);

  if (loading && !envelope) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[290px] w-full rounded-3xl" />
        <div className="grid gap-5 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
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
        title="Aucune donnée disponible"
        description="Impossible d'afficher le tableau Matchday pour cette saison."
      />
    );
  }

  const leaders = scorerMode === "goals" ? data.topScorers : data.topAssists;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            Matchday OM
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Saison {season}-{season + 1} · Toutes compétitions
          </p>
        </div>
        {data.omRankLigue1 && (
          <Badge variant="azure" className="tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            {data.omRankLigue1}
            {data.omRankLigue1 === 1 ? "er" : "e"} en Ligue 1
          </Badge>
        )}
      </div>

      {/* Hero Next / Live Match */}
      {data.heroMatch ? (
        <MatchHero
          match={data.heroMatch}
          timeZone={timeZone}
          context={data.heroMatchContext}
        />
      ) : (
        <EmptyState
          title="Aucun match programmé"
          description="Aucun match en direct ni à venir pour cette saison."
        />
      )}

      {/* Last Result & Recent Form */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Dernier résultat */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Dernier résultat</CardTitle>
            {data.lastResult && (
              <Link
                href={`/matchs/${data.lastResult.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
              >
                Résumé
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </CardHeader>
          <div className="flex flex-1 flex-col justify-between px-5 pb-5">
            {data.lastResult ? (
              <>
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>
                      {data.lastResult.competition.shortName} ·{" "}
                      {data.lastResult.round}
                    </span>
                    <span>
                      {
                        formatDateInTimeZone(data.lastResult.dateUtc, timeZone)
                          .dateShort
                      }
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/70 p-4">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCrest team={data.lastResult.homeTeam} size={32} />
                      <span className="truncate text-sm font-semibold text-[var(--text)]">
                        {data.lastResult.homeTeam.shortName}
                      </span>
                    </div>
                    <div className="font-display text-2xl font-bold tabular-nums text-[var(--text)]">
                      {data.lastResult.score.home ?? "-"} :{" "}
                      {data.lastResult.score.away ?? "-"}
                    </div>
                    <div className="flex min-w-0 items-center justify-end gap-2.5">
                      <span className="truncate text-sm font-semibold text-[var(--text)]">
                        {data.lastResult.awayTeam.shortName}
                      </span>
                      <TeamCrest team={data.lastResult.awayTeam} size={32} />
                    </div>
                  </div>
                </div>

                {data.lastResult.scorers && data.lastResult.scorers.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {data.lastResult.scorers.map((s, idx) => (
                      <span
                        key={`${s.playerName}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1 text-[11px] text-[var(--text-muted)] tabular-nums"
                      >
                        <span className="font-semibold text-[var(--text)]">
                          {s.minute}&apos;
                        </span>
                        {s.playerName}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="py-6 text-sm text-[var(--text-muted)]">
                Aucun résultat enregistré pour le moment.
              </p>
            )}
          </div>
        </Card>

        {/* Forme récente */}
        <Card className="flex flex-col">
          <CardHeader className="flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--accent-bright)]" />
              Forme récente
            </CardTitle>
            <div className="flex items-center gap-1.5">
              {([5, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFormLimit(n)}
                  className={cn(
                    "rounded-lg px-2 py-1 text-[11px] font-medium tabular-nums transition-colors cursor-pointer",
                    formLimit === n
                      ? "bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]",
                  )}
                >
                  {n} derniers
                </button>
              ))}
            </div>
          </CardHeader>

          <div className="flex flex-1 flex-col justify-between gap-4 px-5 pb-5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { k: "all", label: "Toutes" },
                  { k: "ligue1", label: "Ligue 1" },
                  { k: "europe", label: "Europe" },
                  { k: "coupe_de_france", label: "CdF" },
                ] as const
              ).map((c) => (
                <button
                  key={c.k}
                  type="button"
                  onClick={() => setFormComp(c.k)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                    formComp === c.k
                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {filteredForm.length === 0 ? (
              <p className="py-4 text-sm text-[var(--text-muted)]">
                Aucun match terminé pour ce filtre.
              </p>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {filteredForm.map((m) => {
                  const opp = m.isHome ? m.awayTeam : m.homeTeam;
                  const outcome = m.omOutcome ?? "D";
                  return (
                    <Link
                      key={m.id}
                      href={`/matchs/${m.id}`}
                      title={`${m.homeTeam.shortName} ${m.score.home}-${m.score.away} ${m.awayTeam.shortName} (${m.competition.shortName})`}
                      className="group flex flex-col items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/65 p-2 transition-all hover:border-[var(--accent)]/40"
                    >
                      <OmOutcomePill outcome={outcome} />
                      <span className="truncate text-[10px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text)]">
                        {opp.shortName}
                      </span>
                      <span className="tabular-nums text-[10px] font-semibold text-[var(--text)]">
                        {m.score.home}-{m.score.away}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 3 Mini actionable widgets */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Mini Classement Ligue 1 */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Classement Ligue 1</CardTitle>
            <Link
              href="/classements"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
            >
              Complet
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <div className="overflow-x-auto px-3 pb-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] text-[var(--text-subtle)]">
                  <th className="py-2 pl-2 font-medium">#</th>
                  <th className="py-2 font-medium">Club</th>
                  <th className="py-2 text-center font-medium">J</th>
                  <th className="py-2 text-center font-medium">Diff</th>
                  <th className="py-2 pr-2 text-right font-medium">Pts</th>
                </tr>
              </thead>
              <tbody>
                {data.ligue1Snippet.map((row) => (
                  <tr
                    key={row.team.id}
                    className={cn(
                      "border-b border-[var(--border)]/60 last:border-none",
                      row.team.isOm && "bg-[var(--accent-soft)]/70 font-semibold",
                    )}
                  >
                    <td className="py-2.5 pl-2 tabular-nums text-[var(--text-muted)]">
                      {row.rank}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <TeamCrest team={row.team} size={20} />
                        <span className="max-w-[130px] truncate text-[var(--text)]">
                          {row.team.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 text-center tabular-nums text-[var(--text-muted)]">
                      {row.played}
                    </td>
                    <td className="py-2.5 text-center tabular-nums text-[var(--text-muted)]">
                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-bold tabular-nums text-[var(--text)]">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Top 3 Buteurs / Passeurs */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Leaders</CardTitle>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setScorerMode("goals")}
                className={cn(
                  "rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer",
                  scorerMode === "goals"
                    ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                    : "text-[var(--text-muted)]",
                )}
              >
                Buteurs
              </button>
              <button
                type="button"
                onClick={() => setScorerMode("assists")}
                className={cn(
                  "rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer",
                  scorerMode === "assists"
                    ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                    : "text-[var(--text-muted)]",
                )}
              >
                Passeurs
              </button>
            </div>
          </CardHeader>
          <div className="space-y-2.5 px-5 pb-5">
            {leaders.map((p, idx) => (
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
                  size={40}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--text)]">
                    {p.name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {p.positionLabel} · {p.totals.appearances} matchs
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold tabular-nums text-[var(--accent-bright)]">
                    {scorerMode === "goals" ? p.totals.goals : p.totals.assists}
                  </p>
                  <p className="text-[10px] text-[var(--text-subtle)]">
                    {scorerMode === "goals" ? "buts" : "passes"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* 3 Prochaines échéances */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[var(--accent-bright)]" />
              À suivre
            </CardTitle>
            <Link
              href="/matchs"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
            >
              Calendrier
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <div className="space-y-2.5 px-5 pb-5">
            {data.upcomingMatches.length === 0 ? (
              <p className="py-6 text-sm text-[var(--text-muted)]">
                Aucune autre rencontre à venir.
              </p>
            ) : (
              data.upcomingMatches.map((m) => {
                const dt = formatDateInTimeZone(m.dateUtc, timeZone);
                const opp = m.isHome ? m.awayTeam : m.homeTeam;
                return (
                  <Link
                    key={m.id}
                    href={`/matchs/${m.id}`}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-3 transition-colors hover:border-[var(--accent)]/40"
                  >
                    <TeamCrest team={opp} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text)]">
                        {m.isHome ? "OM vs " : ""}
                        {opp.name}
                        {!m.isHome ? " vs OM" : ""}
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {m.competition.shortName} ·{" "}
                        {m.isHome ? "CEPAC Vélodrome" : "Extérieur"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold tabular-nums text-[var(--text)]">
                        {dt.dateShort}
                      </p>
                      <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        {dt.time}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Official OM.fr News */}
      <OmNewsWidget />
    </div>
  );
}
