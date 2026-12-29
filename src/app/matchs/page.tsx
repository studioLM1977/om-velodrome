"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, CalendarPlus, List, MapPin } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { MonthCalendar } from "@/components/match/MonthCalendar";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  OmOutcomePill,
  Skeleton,
  TeamCrest,
} from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { CompetitionKey, DataEnvelope, MatchSummary } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export default function MatchsPage() {
  const { season, refreshTick, reportMeta, timeZone } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<MatchSummary[]> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [competition, setCompetition] = useState<CompetitionKey | "all">("all");
  const [venue, setVenue] = useState<"all" | "home" | "away">("all");
  const [status, setStatus] = useState<"all" | "upcoming" | "finished">("all");

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const params = new URLSearchParams({
          season: String(season),
          competition,
          venue,
          status,
        });
        if (forceRefresh) params.set("refresh", "1");
        const res = await fetch(`/api/om/matches?${params.toString()}`);
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<MatchSummary[]>;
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
    [season, competition, venue, status, reportMeta],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData(refreshTick > 0);
    }, 0);
    return () => window.clearTimeout(id);
  }, [season, competition, venue, status, refreshTick, loadData]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, { label: string; matches: MatchSummary[] }>();
    for (const m of envelope?.data ?? []) {
      const dt = formatDateInTimeZone(m.dateUtc, timeZone);
      const group = map.get(dt.monthKey) ?? { label: dt.monthLabel, matches: [] };
      group.matches.push(m);
      map.set(dt.monthKey, group);
    }
    return [...map.entries()].map(([key, val]) => ({ key, ...val }));
  }, [envelope, timeZone]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            Calendrier &amp; Matchs
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Saison {season}-{season + 1} · Horaires affichés en{" "}
            <span className="font-medium text-[var(--text)]">{timeZone}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/om/calendar.ics?season=${season}&competition=${competition}`}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
          >
            <CalendarPlus className="h-4 w-4 text-[var(--accent-bright)]" />
            Exporter tout (.ics)
          </a>

          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                viewMode === "list"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-muted)]",
              )}
            >
              <List className="h-3.5 w-3.5" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                viewMode === "calendar"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-muted)]",
              )}
            >
              <Calendar className="h-3.5 w-3.5" />
              Mensuel
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "all", label: "Toutes" },
                { value: "ligue1", label: "Ligue 1" },
                { value: "europe", label: "Coupe d'Europe" },
                { value: "coupe_de_france", label: "Coupe de France" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCompetition(opt.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  competition === opt.value
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <select
              aria-label="Filtrer par lieu"
              value={venue}
              onChange={(e) => setVenue(e.target.value as "all" | "home" | "away")}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)] focus:outline-none"
            >
              <option value="all">Tous les stades</option>
              <option value="home">CEPAC Vélodrome</option>
              <option value="away">Extérieur</option>
            </select>

            <select
              aria-label="Filtrer par statut"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "all" | "upcoming" | "finished")
              }
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)] focus:outline-none"
            >
              <option value="all">Tous statuts</option>
              <option value="upcoming">À venir</option>
              <option value="finished">Terminés</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Body */}
      {loading && !envelope ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : error && !envelope ? (
        <ErrorState message={error} onRetry={() => loadData(true)} />
      ) : (envelope?.data.length ?? 0) === 0 ? (
        <EmptyState
          title="Aucun match trouvé"
          description="Modifiez vos filtres de compétition, lieu ou statut pour afficher les rencontres."
        />
      ) : viewMode === "calendar" ? (
        <MonthCalendar matches={envelope?.data ?? []} timeZone={timeZone} />
      ) : (
        <div className="space-y-6">
          {groupedByMonth.map((group) => (
            <section key={group.key} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-sm font-semibold tracking-wide text-[var(--text-muted)] uppercase">
                  {group.label}
                </h2>
                <span className="text-xs tabular-nums text-[var(--text-subtle)]">
                  {group.matches.length} match{group.matches.length > 1 ? "s" : ""}
                </span>
              </div>

              <Card className="divide-y divide-[var(--border)] overflow-hidden">
                {group.matches.map((m) => {
                  const dt = formatDateInTimeZone(m.dateUtc, timeZone);
                  const hasScore = m.score.home !== null && m.score.away !== null;
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--surface-elevated)]/55 sm:flex-row sm:items-center sm:px-5"
                    >
                      <Link
                        href={`/matchs/${m.id}`}
                        className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
                      >
                        {/* Date & Comp */}
                        <div className="flex items-center justify-between sm:w-36 sm:shrink-0 sm:flex-col sm:items-start sm:gap-0.5">
                          <span className="text-xs font-semibold tabular-nums text-[var(--text)]">
                            {dt.weekday} {dt.dateShort} · {dt.time}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {m.competition.shortName} · {m.round}
                          </span>
                        </div>

                        {/* Teams & Score */}
                        <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
                          <div className="flex min-w-0 items-center justify-end gap-2">
                            <span
                              className={cn(
                                "truncate text-right text-sm",
                                m.homeTeam.isOm
                                  ? "font-bold text-[var(--text)]"
                                  : "font-medium text-[var(--text-muted)]",
                              )}
                            >
                              {m.homeTeam.name}
                            </span>
                            <TeamCrest team={m.homeTeam} size={26} />
                          </div>

                          <div className="min-w-[68px] text-center">
                            {hasScore ? (
                              <span className="font-display inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-sm font-bold tabular-nums text-[var(--text)]">
                                {m.score.home} - {m.score.away}
                              </span>
                            ) : (
                              <Badge variant={m.status.isLive ? "live" : "default"}>
                                {m.status.isLive ? m.status.label : dt.time}
                              </Badge>
                            )}
                          </div>

                          <div className="flex min-w-0 items-center justify-start gap-2">
                            <TeamCrest team={m.awayTeam} size={26} />
                            <span
                              className={cn(
                                "truncate text-left text-sm",
                                m.awayTeam.isOm
                                  ? "font-bold text-[var(--text)]"
                                  : "font-medium text-[var(--text-muted)]",
                              )}
                            >
                              {m.awayTeam.name}
                            </span>
                          </div>
                        </div>
                      </Link>

                      {/* Venue + outcome + .ics */}
                      <div className="flex items-center justify-between gap-2 sm:w-36 sm:shrink-0 sm:justify-end">
                        <span className="inline-flex items-center gap-1 truncate text-[11px] text-[var(--text-subtle)] sm:hidden">
                          <MapPin className="h-3 w-3" />
                          {m.venue}
                        </span>
                        <div className="flex items-center gap-2">
                          {m.omOutcome && <OmOutcomePill outcome={m.omOutcome} />}
                          <a
                            href={`/api/om/matches/${m.id}/ics?season=${m.season}`}
                            title="Ajouter au calendrier (.ics)"
                            aria-label={`Exporter ${m.homeTeam.shortName} vs ${m.awayTeam.shortName} en .ics`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--accent-bright)]"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
