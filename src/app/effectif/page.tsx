"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/layout/AppProvider";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  PlayerAvatar,
  Skeleton,
} from "@/components/ui/primitives";
import type {
  CompetitionKey,
  DataEnvelope,
  PlayerPositionGroup,
  PlayerSummary,
} from "@/lib/football/types";
import { cn } from "@/lib/utils";

type SortKey = "goals" | "assists" | "minutes" | "rating" | "cards";

const POSITION_GROUPS: Array<{ key: PlayerPositionGroup; label: string }> = [
  { key: "Goalkeeper", label: "Gardiens" },
  { key: "Defender", label: "Défenseurs" },
  { key: "Midfielder", label: "Milieux" },
  { key: "Attacker", label: "Attaquants" },
];

export default function EffectifPage() {
  const { season, refreshTick, reportMeta } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<PlayerSummary[]> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [competition, setCompetition] = useState<CompetitionKey | "all">("all");
  const [sortBy, setSortBy] = useState<SortKey>("minutes");

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const res = await fetch(
          `/api/om/squad?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<PlayerSummary[]>;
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

  const enrichedPlayers = useMemo(() => {
    const raw = envelope?.data ?? [];
    return raw.map((p) => {
      if (competition === "all") {
        return {
          player: p,
          stat: {
            appearances: p.totals.appearances,
            minutes: p.totals.minutes,
            goals: p.totals.goals,
            assists: p.totals.assists,
            yellowCards: p.totals.yellowCards,
            redCards: p.totals.redCards,
            rating: p.totals.rating,
            cleanSheets: p.totals.cleanSheets ?? null,
          },
        };
      }
      const c = p.byCompetition.find((x) => x.competitionKey === competition);
      return {
        player: p,
        stat: {
          appearances: c?.appearances ?? 0,
          minutes: c?.minutes ?? 0,
          goals: c?.goals ?? 0,
          assists: c?.assists ?? 0,
          yellowCards: c?.yellowCards ?? 0,
          redCards: c?.redCards ?? 0,
          rating: c?.rating ?? null,
          cleanSheets: c?.cleanSheets ?? null,
        },
      };
    });
  }, [envelope, competition]);

  const sortFn = useCallback(
    (
      a: (typeof enrichedPlayers)[number],
      b: (typeof enrichedPlayers)[number],
    ) => {
      switch (sortBy) {
        case "goals":
          return b.stat.goals - a.stat.goals || b.stat.minutes - a.stat.minutes;
        case "assists":
          return b.stat.assists - a.stat.assists || b.stat.minutes - a.stat.minutes;
        case "rating":
          return (b.stat.rating ?? 0) - (a.stat.rating ?? 0);
        case "cards":
          return (
            b.stat.yellowCards +
            b.stat.redCards * 2 -
            (a.stat.yellowCards + a.stat.redCards * 2)
          );
        case "minutes":
        default:
          return (
            b.stat.minutes - a.stat.minutes ||
            b.stat.goals - a.stat.goals ||
            b.stat.assists - a.stat.assists ||
            b.stat.appearances - a.stat.appearances ||
            a.player.name.localeCompare(b.player.name, "fr")
          );
      }
    },
    [sortBy],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            Effectif &amp; Joueurs
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Saison {season}-{season + 1} · Cliquez sur un joueur pour ouvrir sa fiche et le comparateur radar
          </p>
        </div>

        <Badge variant="azure" className="w-fit tabular-nums">
          {envelope?.data.length ?? 0} joueurs
        </Badge>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { k: "all", label: "Toutes compétitions" },
                { k: "ligue1", label: "Ligue 1" },
                { k: "europe", label: "Coupe d'Europe" },
                { k: "coupe_de_france", label: "Coupe de France" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setCompetition(opt.k)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  competition === opt.k
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-bright)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-subtle)]">Trier par :</span>
            <select
              aria-label="Trier l'effectif"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)] focus:outline-none"
            >
              <option value="minutes">Minutes jouées</option>
              <option value="goals">Buts</option>
              <option value="assists">Passes décisives</option>
              <option value="rating">Note moyenne</option>
              <option value="cards">Cartons</option>
            </select>
          </div>
        </div>
      </Card>

      {loading && !envelope ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : error && !envelope ? (
        <ErrorState message={error} onRetry={() => loadData(true)} />
      ) : enrichedPlayers.length === 0 ? (
        <EmptyState
          title="Aucun joueur disponible"
          description="L'effectif n'est pas encore chargé pour cette saison."
        />
      ) : (
        <div className="space-y-8">
          {POSITION_GROUPS.map((group) => {
            const list = enrichedPlayers
              .filter((item) => item.player.position === group.key)
              .sort(sortFn);
            if (list.length === 0) return null;

            return (
              <section key={group.key} className="space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                    {group.label}
                  </h2>
                  <span className="text-xs tabular-nums text-[var(--text-subtle)]">
                    {list.length}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map(({ player, stat }) => (
                    <Link key={player.id} href={`/effectif/${player.id}`}>
                      <Card className="group h-full p-4 transition-all hover:border-[var(--accent)]/45">
                        <div className="flex items-start gap-3.5">
                          <PlayerAvatar
                            name={player.name}
                            number={player.number}
                            photo={player.photo}
                            size={56}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-display text-base font-semibold text-[var(--text)] group-hover:text-[var(--accent-bright)]">
                                  {player.name}
                                </p>
                                <p className="truncate text-xs text-[var(--text-muted)]">
                                  {player.positionLabel} · {player.nationality}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {player.number > 0 && (
                                  <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 py-0.5 font-display text-[11px] font-bold tabular-nums text-[var(--accent-bright)]">
                                    #{player.number}
                                  </span>
                                )}
                                {stat.rating !== null && (
                                  <span className="rounded-lg bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-bold tabular-nums text-[var(--accent-bright)]">
                                    {stat.rating.toFixed(1)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[var(--border)] pt-2.5 text-center">
                              <div>
                                <p className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                                  {stat.minutes > 0 ? `${stat.minutes}'` : stat.appearances}
                                </p>
                                <p className="text-[10px] text-[var(--text-subtle)]">
                                  {stat.minutes > 0 ? "Min" : "MJ"}
                                </p>
                              </div>
                              <div>
                                <p className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                                  {player.position === "Goalkeeper"
                                    ? (stat.cleanSheets ?? 0)
                                    : stat.goals}
                                </p>
                                <p className="text-[10px] text-[var(--text-subtle)]">
                                  {player.position === "Goalkeeper" ? "CS" : "Buts"}
                                </p>
                              </div>
                              <div>
                                <p className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                                  {stat.assists}
                                </p>
                                <p className="text-[10px] text-[var(--text-subtle)]">Passes</p>
                              </div>
                              <div>
                                <p className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                                  {stat.yellowCards}/{stat.redCards}
                                </p>
                                <p className="text-[10px] text-[var(--text-subtle)]">J/R</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
