"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Flame,
  Trophy,
} from "lucide-react";
import { useFootballData } from "@/components/layout/useFootballData";
import { useFan, Prediction } from "@/components/fan/FanProvider";
import { MatchAlerts } from "@/components/fan/MatchAlerts";
import { MatchHero } from "@/components/match/MatchHero";
import { OmNewsWidget } from "@/components/news/OmNewsWidget";
import {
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
import { matchDate, formatDateInTimeZone } from "@/lib/football/dates";
import type { CompetitionKey, OverviewData } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const { envelope, loading, error, loadData, timeZone } = useFootballData<OverviewData>("overview");
  const { prefs, scope } = useFan();
  const [formLimit, setFormLimit] = useState<5 | 10>(5);
  const [formComp, setFormComp] = useState<CompetitionKey | "all">("all");
  const [scorerMode, setScorerMode] = useState<"goals" | "assists">("goals");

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
      <div className="space-y-4 sm:space-y-5">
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
    return (
      <div className="space-y-5">
        <ErrorState message={error} onRetry={() => loadData(true)} />
        {!prefs.hidden && <OmNewsWidget />}
      </div>
    );
  }

  const data = envelope?.data;
  if (!data) {
    return (
      <EmptyState
        title="Aucune donnée disponible"
        description="Les données de cette saison sont indisponibles."
      />
    );
  }

  const previous = data.heroMatch?.status.code === "FINISHED";
  const result = previous ? data.recentForm.at(-2) : data.lastResult;
  const leaders = scorerMode === "goals" ? data.topScorers : data.topAssists;

  return (
    <div className="space-y-4 sm:space-y-5">
      {error && <p role="alert" className="text-sm text-[var(--text-muted)]">Actualisation impossible. Les dernières données restent affichées.</p>}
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

      {data.heroMatch && <>
        <MatchAlerts key={"alerts:" + scope + data.heroMatch.id} match={data.heroMatch} loadData={loadData} />
        {data.heroMatch.status.code === "UPCOMING" && <Prediction key={scope + data.heroMatch.id} match={data.heroMatch} />}
      </>}

      {prefs.hidden ? (
        <Card className="space-y-4 p-5">
          <CardTitle>Résultats masqués</CardTitle>
          <p className="text-sm text-[var(--text-muted)]">Choisissez une rencontre pour en révéler le score.</p>
          {data.recentForm.slice(-5).reverse().map(m => <Link key={m.id} href={`/matchs/${m.id}`} className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-sm">
            {m.homeTeam.shortName} – {m.awayTeam.shortName}
            <span>{matchDate(m, timeZone).dateShort} →</span>
          </Link>)}
          <Link className="block text-sm text-[var(--accent-bright)]" href="/matchs">Tous les matchs →</Link>
        </Card>
      ) : <>
      {/* Last Result & Recent Form */}
      <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
        {/* Dernier résultat */}
        <Card className="flex min-w-0 flex-col">
          <CardHeader>
            <CardTitle>{previous ? "Match précédent" : "Dernier résultat"}</CardTitle>
            {result && (
              <Link
                href={`/matchs/${result.id}${result.scorers?.length ? "#tribune" : ""}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
              >
                {result.scorers?.length ? "Temps forts" : "Résumé"}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </CardHeader>
          <div className="flex flex-1 flex-col justify-between gap-2 px-5 pb-5">
            {result ? (
              <>
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>
                      {result.competition.shortName} ·{" "}
                      {result.round}
                    </span>
                    <span>
                      {
                        formatDateInTimeZone(result.dateUtc, timeZone)
                          .dateShort
                      }
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/70 px-2 py-4 sm:gap-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-1 min-[370px]:gap-2.5">
                      <TeamCrest team={result.homeTeam} size={32} />
                      <span className="truncate text-sm font-semibold text-[var(--text)]">
                        {result.homeTeam.shortName}
                      </span>
                    </div>
                    <div className="sport text-3xl tabular-nums sm:text-4xl text-[var(--text)]">
                      {result.score.home ?? "-"} –{" "}
                      {result.score.away ?? "-"}
                    </div>
                    <div className="flex min-w-0 items-center justify-end gap-1 min-[370px]:gap-2.5">
                      <span className="truncate text-sm font-semibold text-[var(--text)]">
                        {result.awayTeam.shortName}
                      </span>
                      <TeamCrest team={result.awayTeam} size={32} />
                    </div>
                  </div>
                </div>

                {result.scorers && result.scorers.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {result.scorers.map((s, idx) => (
                      <span
                        key={`${s.playerName}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-2 text-xs text-[var(--text-muted)] tabular-nums"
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
        <Card className="flex min-w-0 flex-col">
          <CardHeader className="flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--accent-bright)]" />
              Forme récente
            </CardTitle>
            <div className="flex items-center gap-1">
              {([5, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} derniers matchs`}
                  aria-pressed={formLimit === n}
                  onClick={() => setFormLimit(n)}
                  className={cn(
                    "rounded-lg min-w-9 px-2 py-2 text-xs font-medium tabular-nums transition-colors cursor-pointer",
                    formLimit === n
                      ? "bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]",
                  )}
                >
                  {n}<span className="hidden sm:inline"> derniers</span>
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
                  aria-pressed={formComp === c.k}
                  onClick={() => setFormComp(c.k)}
                  className={cn(
                    "rounded-full border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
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
                      className="group flex min-w-0 flex-col items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/65 px-0 py-2 transition-all hover:border-[var(--accent)]/40"
                    >
                      <OmOutcomePill outcome={outcome} />
                      <span className="max-w-full truncate text-xs font-medium text-[var(--text-muted)] group-hover:text-[var(--text)]">
                        {opp.shortName}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-[var(--text)]">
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

      <OmNewsWidget />

      {/* 3 Mini actionable widgets */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Mini Classement Ligue 1 */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Trophy size={17} className="text-[var(--accent-bright)]" /> Ligue 1</CardTitle>
            <Link
              href="/classements"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
            >
              Classement
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <div className="overflow-x-auto px-3 pb-4">
            {!data.ligue1Snippet.length && <p className="p-3 text-sm text-[var(--text-muted)]">Classement indisponible.</p>}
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
                          {row.team.isOm ? "Marseille" : row.team.name}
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
          <CardHeader className="flex-wrap">
            <CardTitle>Joueurs clés</CardTitle>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 text-[11px]">
              <button
                type="button"
                aria-pressed={scorerMode === "goals"}
                onClick={() => setScorerMode("goals")}
                className={cn(
                  "rounded-md px-2 py-2 font-medium transition-colors cursor-pointer",
                  scorerMode === "goals"
                    ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                    : "text-[var(--text-muted)]",
                )}
              >
                Buteurs
              </button>
              <button
                type="button"
                aria-pressed={scorerMode === "assists"}
                onClick={() => setScorerMode("assists")}
                className={cn(
                  "rounded-md px-2 py-2 font-medium transition-colors cursor-pointer",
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
            {!leaders.length && <p className="py-4 text-sm text-[var(--text-muted)]">Statistiques individuelles indisponibles.</p>}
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
                  <p className="text-xs text-[var(--text-subtle)]">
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
              Au programme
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
                const dt = matchDate(m, timeZone);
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

      </>}
    </div>
  );
}
