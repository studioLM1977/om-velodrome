"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { KnockoutBracket } from "@/components/standings/KnockoutBracket";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  OmOutcomePill,
  Skeleton,
  Tabs,
  TeamCrest,
} from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { DataEnvelope, StandingsBundle } from "@/lib/football/types";

type StandingsTab = "ligue1" | "europe" | "cdf";

export default function ClassementsPage() {
  const { season, refreshTick, reportMeta, timeZone } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<StandingsBundle> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<StandingsTab>("ligue1");
  const [l1Split, setL1Split] = useState<"all" | "home" | "away">("all");
  const [euView, setEuView] = useState<"league" | "bracket">("league");

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const res = await fetch(
          `/api/om/standings?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<StandingsBundle>;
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            Classements &amp; Tableaux
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Saison {season}-{season + 1} · Ligue 1, Coupe d&apos;Europe &amp; Coupe de France
          </p>
        </div>

        <Tabs<StandingsTab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "ligue1", label: "Ligue 1" },
            { value: "europe", label: "Coupe d'Europe" },
            { value: "cdf", label: "Coupe de France" },
          ]}
        />
      </div>

      {loading && !envelope ? (
        <Skeleton className="h-[520px] w-full" />
      ) : error && !envelope ? (
        <ErrorState message={error} onRetry={() => loadData(true)} />
      ) : !envelope ? null : (
        <>
          {/* Ligue 1 */}
          {tab === "ligue1" &&
            (envelope.data.ligue1 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium text-[var(--text)]">
                    {envelope.data.ligue1.competition.name} · 18 équipes
                  </p>
                  <Tabs<"all" | "home" | "away">
                    value={l1Split}
                    onChange={setL1Split}
                    items={[
                      { value: "all", label: "Général" },
                      { value: "home", label: "Domicile" },
                      { value: "away", label: "Extérieur" },
                    ]}
                  />
                </div>
                <StandingsTable
                  rows={envelope.data.ligue1.split[l1Split]}
                  mode="ligue1"
                />
              </div>
            ) : (
              <EmptyState
                title="Classement Ligue 1 indisponible"
                description="Aucune donnée de classement n'a été retournée pour cette saison."
              />
            ))}

          {/* Europe */}
          {tab === "europe" &&
            (envelope.data.europe ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[var(--text)]">
                      {envelope.data.europe.competition.name}
                    </p>
                    <Badge variant="azure">
                      {envelope.data.europe.table.length} équipes
                    </Badge>
                  </div>
                  <Tabs<"league" | "bracket">
                    value={euView}
                    onChange={setEuView}
                    items={[
                      { value: "league", label: "Phase de ligue" },
                      { value: "bracket", label: "Tableau final" },
                    ]}
                  />
                </div>

                {euView === "league" ? (
                  <StandingsTable
                    rows={envelope.data.europe.table}
                    mode="europe"
                  />
                ) : (
                  <KnockoutBracket rounds={envelope.data.europe.knockoutRounds} />
                )}
              </div>
            ) : (
              <EmptyState
                title="Aucune compétition européenne"
                description="Aucune donnée européenne trouvée pour l'OM sur cette saison."
              />
            ))}

          {/* Coupe de France */}
          {tab === "cdf" &&
            (envelope.data.coupeDeFrance ? (
              <div className="space-y-6">
                <section className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--text)]">
                    Parcours de l&apos;OM — {envelope.data.coupeDeFrance.competition.name}
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {envelope.data.coupeDeFrance.omPath.map((step, i) => {
                      const dt = formatDateInTimeZone(step.dateUtc, timeZone);
                      const content = (
                        <Card className="flex items-center gap-3 p-4 transition-colors hover:border-[var(--accent)]/40">
                          <TeamCrest team={step.opponent} size={36} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[var(--accent-bright)]">
                              {step.round}
                            </p>
                            <p className="truncate text-sm font-semibold text-[var(--text)]">
                              {step.isHome ? "OM vs " : ""}
                              {step.opponent.name}
                              {!step.isHome ? " vs OM" : ""}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {dt.dateShort} · {step.note ?? (step.isHome ? "Domicile" : "Extérieur")}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                              {step.scoreText}
                            </span>
                            {step.outcome && <OmOutcomePill outcome={step.outcome} />}
                            {step.matchId && (
                              <ChevronRight className="h-4 w-4 text-[var(--text-subtle)]" />
                            )}
                          </div>
                        </Card>
                      );

                      return step.matchId ? (
                        <Link key={`${step.round}-${i}`} href={`/matchs/${step.matchId}`}>
                          {content}
                        </Link>
                      ) : (
                        <div key={`${step.round}-${i}`}>{content}</div>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--text)]">
                    Arbre des phases finales
                  </h2>
                  <KnockoutBracket
                    rounds={envelope.data.coupeDeFrance.knockoutRounds}
                  />
                </section>
              </div>
            ) : (
              <EmptyState
                title="Coupe de France indisponible"
                description="Aucun parcours Coupe de France trouvé pour cette saison."
              />
            ))}
        </>
      )}
    </div>
  );
}
