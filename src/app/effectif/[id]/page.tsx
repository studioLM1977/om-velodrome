"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { PlayerRadarCompare } from "@/components/squad/PlayerRadarCompare";
import {
  Badge,
  Card,
  ErrorState,
  PlayerAvatar,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { DataEnvelope, PlayerDetail } from "@/lib/football/types";

export default function PlayerDetailPage() {
  const params = useParams<{ id: string }>();
  const playerId = params.id;
  const { season, refreshTick, reportMeta, timeZone } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<PlayerDetail | null> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      if (!playerId) return;
      try {
        setError(null);
        const res = await fetch(
          `/api/om/squad/${playerId}?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Joueur introuvable (${res.status})`);
        const json = (await res.json()) as DataEnvelope<PlayerDetail | null>;
        setEnvelope(json);
        reportMeta({
          updatedAt: json.updatedAt,
          source: json.source,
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
    [playerId, season, reportMeta],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData(refreshTick > 0);
    }, 0);
    return () => window.clearTimeout(id);
  }, [playerId, season, refreshTick, loadData]);

  if (loading && !envelope) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-44 w-full rounded-3xl" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !envelope?.data) {
    return (
      <ErrorState
        message={error ?? "Fiche joueur introuvable."}
        onRetry={() => loadData(true)}
      />
    );
  }

  const { player, peers, recentHighlights } = envelope.data;

  return (
    <div className="space-y-6">
      <Link
        href="/effectif"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à l&apos;effectif
      </Link>

      {/* Player Header */}
      <Card className="bg-gradient-to-br from-[#0A1D36] via-[#071427] to-[#050C18] p-5 text-white sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <PlayerAvatar
            name={player.name}
            number={player.number}
            photo={player.photo}
            size={84}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="azure"
                className="border-[#2FAEE0]/35 bg-[#009FE3]/15 text-[#7DD3FC]"
              >
                {player.positionLabel}
              </Badge>
              <span className="text-xs text-slate-300">
                {player.number > 0 ? `#${player.number} · ` : ""}
                {player.nationality}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {player.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              {player.age > 0 && <span>{player.age} ans</span>}
              {player.height && <span>{player.height}</span>}
              {player.weight && <span>{player.weight}</span>}
              {player.preferredFoot && <span>Pied : {player.preferredFoot}</span>}
              {player.placeOfBirth && <span>Né à {player.placeOfBirth}</span>}
            </div>
            {player.omUrl && (
              <a
                href={player.omUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] transition-colors hover:text-white"
              >
                Fiche officielle OM.fr
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: "Matchs", value: player.totals.appearances },
              { label: "Buts", value: player.totals.goals },
              { label: "Passes", value: player.totals.assists },
              {
                label: "Note",
                value: player.totals.rating ? player.totals.rating.toFixed(1) : "—",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center"
              >
                <p className="font-display text-xl font-bold tabular-nums text-white">
                  {kpi.value}
                </p>
                <p className="text-[10px] text-slate-400">{kpi.label}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Stats by competition */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Détail par compétition
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-elevated)]/65 text-[11px] text-[var(--text-subtle)] uppercase">
                <th className="py-2.5 pl-5">Compétition</th>
                <th className="py-2.5 text-center">MJ</th>
                <th className="py-2.5 text-center">Min</th>
                <th className="py-2.5 text-center">Buts</th>
                <th className="py-2.5 text-center">Passes</th>
                <th className="py-2.5 text-center">Tirs</th>
                <th className="py-2.5 text-center">J / R</th>
                <th className="py-2.5 pr-5 text-right">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]/60">
              {player.byCompetition.map((c) => (
                <tr key={c.competitionKey}>
                  <td className="py-3 pl-5 font-medium text-[var(--text)]">
                    {c.competitionName}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {c.appearances}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {c.minutes > 0 ? `${c.minutes}'` : "—"}
                  </td>
                  <td className="py-3 text-center font-semibold tabular-nums text-[var(--text)]">
                    {c.goals}
                  </td>
                  <td className="py-3 text-center font-semibold tabular-nums text-[var(--text)]">
                    {c.assists}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {c.shots}
                  </td>
                  <td className="py-3 text-center tabular-nums text-[var(--text-muted)]">
                    {c.yellowCards} / {c.redCards}
                  </td>
                  <td className="py-3 pr-5 text-right font-semibold tabular-nums text-[var(--accent-bright)]">
                    {c.rating !== null ? c.rating.toFixed(1) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Radar Comparator */}
      <Card className="p-5 sm:p-6">
        <PlayerRadarCompare player={player} peers={peers} />
      </Card>

      {/* Recent appearances */}
      {recentHighlights.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-[var(--border)] px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Dernières apparitions
            </h2>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recentHighlights.map((h) => {
              const dt = formatDateInTimeZone(h.dateUtc, timeZone);
              return (
                <Link
                  key={h.matchId}
                  href={`/matchs/${h.matchId}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs transition-colors hover:bg-[var(--surface-elevated)]/55 sm:text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-16 shrink-0 tabular-nums text-[var(--text-subtle)]">
                      {dt.dateShort}
                    </span>
                    <span className="truncate font-medium text-[var(--text)]">
                      {h.opponentName}
                    </span>
                    <Badge>{h.competitionShort}</Badge>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-semibold text-[var(--text)]">{h.result}</span>
                    <span className="text-[var(--text-muted)]">{h.minutes}&apos;</span>
                    {h.rating !== null && (
                      <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-xs font-bold text-[var(--accent-bright)]">
                        {h.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
