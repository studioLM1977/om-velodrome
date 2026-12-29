"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { FavoriteButton, useFan } from "@/components/fan/FanProvider";
import { useFootballData } from "@/components/layout/useFootballData";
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
  const { envelope, loading, error, loadData, season } = useFootballData<PlayerSummary[]>("squad");

  const { prefs, scope } = useFan();
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [competition, setCompetition] = useState<CompetitionKey | "all">("all");
  const [sortBy, setSortBy] = useState<SortKey>("minutes");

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
            Saison {season}-{season + 1} · Fiches, favoris et comparateur
          </p>
        </div>

        <Badge variant="azure" className="w-fit tabular-nums">
          {envelope?.data.length ?? 0} joueurs
        </Badge>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <button className="mb-3 rounded-xl bg-[var(--accent-soft)] p-2 text-sm aria-pressed:text-[var(--gold)]" onClick={() => setFavoritesOnly(!favoritesOnly)} aria-pressed={favoritesOnly}>★ Mes favoris</button>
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
          {favoritesOnly && !enrichedPlayers.some(({player}) => prefs.favorites[scope + player.id]) && (
            <p className="text-sm text-[var(--text-muted)]">Aucun favori pour cette saison. Sélectionnez une étoile dans l’effectif.</p>
          )}
          {POSITION_GROUPS.map((group) => {
            const list = enrichedPlayers
              .filter(({player}) => player.position === group.key && (!favoritesOnly || prefs.favorites[scope + player.id]))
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
                    <article key={player.id} className="player-card relative overflow-hidden rounded-2xl border border-[var(--border)]">
                      <Link href={`/effectif/${player.id}`} className="block rounded-2xl focus-visible:outline-offset-[-3px]">
                        <div className="flex items-center gap-4 p-4 pr-14 text-white">
                          <PlayerAvatar name={player.name} number={player.number} photo={player.photo} size={86} />
                          <div className="min-w-0">
                            <p className="sport text-lg text-sky-300">{player.number > 0 && `N° ${player.number}`} {stat.rating !== null && <span className="ml-1 text-amber-200">· {stat.rating.toFixed(1)}</span>}</p>
                            <h3 className="sport my-1 text-[25px] [overflow-wrap:anywhere]">{player.name}</h3>
                            <p className="text-xs text-slate-200">{player.positionLabel} · {player.nationality}</p>
                          </div>
                        </div>
                        <dl className="grid grid-cols-4 divide-x divide-[var(--border)] bg-[var(--surface)] py-3 text-center">
                          {[
                            ["Minutes", stat.minutes],
                            [player.position === "Goalkeeper" ? "Invinc." : "Buts", player.position === "Goalkeeper" ? stat.cleanSheets ?? "—" : stat.goals],
                            ["Passes", stat.assists],
                            ["Jaunes", stat.yellowCards],
                          ].map(([label, amount]) => (
                            <div key={label} className="flex flex-col-reverse">
                              <dt className="text-[11px] text-[var(--text-muted)]">{label}</dt>
                              <dd className="font-bold tabular-nums">{player.statisticsUnavailable || (competition !== "all" && !player.byCompetition.some(c => c.competitionKey === competition)) ? "—" : amount}</dd>
                            </div>
                          ))}
                        </dl>
                      </Link>
                      <div className="absolute top-2 right-2"><FavoriteButton player={player} /></div>
                    </article>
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
