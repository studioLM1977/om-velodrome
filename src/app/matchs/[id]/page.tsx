"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarPlus,
  MapPin,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Tv,
} from "lucide-react";
import { useFootballData } from "@/components/layout/useFootballData";
import { MatchAlerts } from "@/components/fan/MatchAlerts";
import { Prediction, SpoilerGate, useFan } from "@/components/fan/FanProvider";
import { Tribune } from "@/components/match/Tribune";
import { Pitch2D } from "@/components/match/Pitch2D";
import { ShareMatchButton } from "@/components/match/ShareMatchButton";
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
import { matchDate, formatDateInTimeZone } from "@/lib/football/dates";
import type { MatchDetail, MatchEvent } from "@/lib/football/types";
import { cn } from "@/lib/utils";

type DetailTab = "timeline" | "lineups" | "stats" | "h2h";

function EventIcon({ type }: { type: MatchEvent["type"] }) {
  switch (type) {
    case "goal":
    case "penalty":
      return (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--win-soft)] text-xs font-bold text-[var(--win)]">
          ⚽
        </span>
      );
    case "own_goal":
      return (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--loss-soft)] text-xs font-bold text-[var(--loss)]">
          CSC
        </span>
      );
    case "yellow_card":
      return (
        <span className="inline-block h-4 w-3 rounded-[2px] bg-amber-400 shadow-sm" />
      );
    case "second_yellow":
    case "red_card":
      return (
        <span className="inline-block h-4 w-3 rounded-[2px] bg-red-500 shadow-sm" />
      );
    case "substitution":
      return <ArrowLeftRight className="h-4 w-4 text-[var(--accent-bright)]" />;
    case "var":
    default:
      return <ShieldAlert className="h-4 w-4 text-[var(--gold)]" />;
  }
}

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { envelope, loading, error, loadData, timeZone } = useFootballData<MatchDetail | null>(`matches/${matchId}`);
  const { scope } = useFan();
  const [newest, setNewest] = useState(true);
  const [tab, setTab] = useState<DetailTab>("timeline");

  if (loading && !envelope) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <Skeleton className="h-12 w-80" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!envelope?.data) {
    return (
      <ErrorState
        message={error ?? "Ce match n'est pas disponible."}
        onRetry={() => loadData(true)}
      />
    );
  }

  const match = envelope.data;
  const dt = matchDate(match, timeZone);
  const hasScore = match.score.home !== null && match.score.away !== null;

  return (
    <SpoilerGate key={scope + match.id} label={match.status.code === "UPCOMING" ? "Consulter l’avant-match" : "Révéler le score"}>
    <div className="space-y-5">
      <MatchAlerts key={"alerts:" + scope + match.id} match={match} loadData={loadData} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/matchs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Retour au calendrier</span><span className="sm:hidden">Matchs</span>
        </Link>
        <div className="flex items-center gap-2">
          <ShareMatchButton match={match} timeZone={timeZone} variant="surface" />
          {!dt.tentative && <a
            href={`/api/om/matches/${match.id}/ics?season=${match.season}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            <CalendarPlus className="h-4 w-4 text-[var(--accent-bright)]" />
            Agenda
          </a>}
        </div>
      </div>

      {/* Scoreboard Hero */}
      <Card className="fixture overflow-hidden border-[var(--border-strong)] p-4 text-white sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={match.status.isLive ? "live" : "azure"}
              className="border-[#2FAEE0]/35 bg-[#009FE3]/15 text-[#7DD3FC]"
            >
              {match.status.label}
            </Badge>
            <span>
              {match.competition.name} · {match.round}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#2FAEE0]" />
            {match.venue}
            {match.city ? `, ${match.city}` : ""}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:gap-6">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:gap-4 sm:text-right">
            <p className="order-2 sport text-xl [overflow-wrap:anywhere] sm:order-1 sm:text-3xl">
              {match.homeTeam.name}
            </p>
            <TeamCrest team={match.homeTeam} size={52} className="order-1 sm:order-2" />
          </div>

          <div className="text-center">
            {hasScore ? (
              <>
                <p className="sport text-4xl tabular-nums sm:text-5xl">
                  {match.score.home}
                  <span className="mx-1.5 text-[#2FAEE0]">-</span>
                  {match.score.away}
                </p>
                {match.score.halftimeHome !== null &&
                  match.score.halftimeHome !== undefined && (
                    <p className="mt-1 text-xs tabular-nums text-slate-400">
                      MT : {match.score.halftimeHome} - {match.score.halftimeAway}
                    </p>
                  )}
              </>
            ) : (
              <div>
                <p className="sport max-w-24 text-xl tabular-nums text-sky-200 sm:text-3xl">
                  {dt.time}
                </p>
                <p className="text-xs text-slate-400">{dt.dateShort}</p>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:gap-4 sm:text-left">
            <TeamCrest team={match.awayTeam} size={52} />
            <p className="sport text-xl [overflow-wrap:anywhere] sm:text-3xl">
              {match.awayTeam.name}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-white/10 pt-3.5 text-xs text-slate-400">
          <span>
            {dt.dateFull} · {dt.time}{!dt.tentative && " (" + dt.timeZone + ")"}
          </span>
          {match.referee && (
            <span className="inline-flex items-center gap-1">
              <UserCheck className="h-3.5 w-3.5 text-[#2FAEE0]" />
              Arbitre : {match.referee}
            </span>
          )}
        </div>
        <div className="mt-4 empty:hidden">
          <Tribune key={scope + match.id} match={match} timeZone={timeZone} updatedAt={envelope.updatedAt}
            demo={envelope.source === "demo"} stale={!!error || !!envelope.stale} />
        </div>
      </Card>
      {error && <ErrorState message={error} onRetry={() => loadData(true)} />}

      {match.notes && match.notes.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gold)]" />
          <div className="space-y-0.5">
            {match.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
        </div>
      )}

      {match.status.code === "UPCOMING" && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Prediction key={scope + match.id} match={match} />
          <a className="velodrome-card flex items-center gap-3 rounded-2xl p-4 hover:border-[var(--accent)]" href="https://www.om.fr/fr/equipe/hommes/calendrier" target="_blank" rel="noopener noreferrer">
            <Tv className="text-[var(--accent-bright)]" size={22} />
            <div className="flex-1">
              <h2 className="sport text-xl">Diffusion en France</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{match.channels?.join(" · ") || "Chaîne à confirmer"} · {dt.time}{!dt.tentative && " (" + timeZone + ")"}</p>
            </div>
            <span className="text-xs font-medium text-[var(--accent-bright)]">OM.fr ↗</span>
          </a>
        </div>
      )}

      {/* Tabs */}
      <Tabs<DetailTab>
        value={tab}
        onChange={setTab}
        items={[
          { value: "timeline", label: match.status.isLive ? "Direct" : "Résumé", count: match.events.length || undefined },
          { value: "lineups", label: "Compos" },
          { value: "stats", label: "Stats" },
          { value: "h2h", label: "Duels", count: match.h2h.matches.length || undefined },
        ]}
      />

      {/* Tab Content */}
      {tab === "timeline" && (
        <Card className="p-5">
          {match.events.length > 0 && <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display">Fil du match</h2>
            <button type="button" className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-bright)]" onClick={() => setNewest(!newest)}>
              {newest ? "Plus récents d’abord" : "Ordre chronologique"} ↕
            </button>
          </div>}
          {match.events.length === 0 ? (
            <EmptyState
              title="Aucun fait de jeu enregistré"
              description={
                match.status.code === "UPCOMING"
                  ? "Le fil du match s'affichera automatiquement dès le coup d'envoi."
                  : "Les événements détaillés ne sont pas disponibles pour cette rencontre."
              }
            />
          ) : (
            <ol aria-live="polite" className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[26px] before:w-px before:bg-[var(--border-strong)]">
              {[...match.events].sort((a,b) => ((a.minute - b.minute) || ((a.extraMinute ?? 0) - (b.extraMinute ?? 0))) * (newest ? -1 : 1)).map((ev) => (
                <li key={ev.id} className="relative flex items-start gap-4">
                  <div className="relative z-10 flex h-10 w-[54px] shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-bold tabular-nums text-[var(--text)]">
                    {ev.minute}
                    {ev.extraMinute ? `+${ev.extraMinute}` : ""}&apos;
                  </div>

                  <div className="flex flex-1 items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-3">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                      <EventIcon type={ev.type} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text)]">
                          {ev.playerName}
                        </span>
                        <Badge variant={ev.isOm ? "azure" : "default"}>
                          {ev.isOm ? "OM" : (match.isHome ? match.awayTeam : match.homeTeam).shortName}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {ev.detail}
                        {ev.assistOrOutName
                          ? ev.type === "substitution"
                            ? ` · Sort : ${ev.assistOrOutName}`
                            : ` · Passe : ${ev.assistOrOutName}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {tab === "lineups" && (
        <Card className="p-4 sm:p-6">
          <Pitch2D home={match.lineups.home} away={match.lineups.away} />
        </Card>
      )}

      {tab === "stats" && (
        <Card className="p-5">
          {match.statistics.length === 0 ? (
            <EmptyState
              title="Statistiques indisponibles"
              description="Les statistiques comparatives apparaîtront une fois la rencontre disputée."
            />
          ) : (
            <div className="space-y-4">
              <div className="mb-2 flex items-center justify-between border-b border-[var(--border)] pb-3 text-xs font-semibold">
                <span className="flex items-center gap-2 text-[var(--text)]">
                  <TeamCrest team={match.homeTeam} size={22} />
                  {match.homeTeam.shortName}
                </span>
                <span className="text-[var(--text-subtle)] uppercase">
                  Comparatif
                </span>
                <span className="flex items-center gap-2 text-[var(--text)]">
                  {match.awayTeam.shortName}
                  <TeamCrest team={match.awayTeam} size={22} />
                </span>
              </div>

              {match.statistics.map((stat) => {
                if (stat.isUnavailable) {
                  return (
                    <div
                      key={stat.key}
                      className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border)] px-3.5 py-2.5 text-xs text-[var(--text-subtle)]"
                    >
                      <span>{stat.label}</span>
                      <span>Indisponible sur cette compétition</span>
                    </div>
                  );
                }

                const hNum = typeof stat.homeValue === "number" ? stat.homeValue : Number.parseFloat(String(stat.homeValue ?? 0)) || 0;
                const aNum = typeof stat.awayValue === "number" ? stat.awayValue : Number.parseFloat(String(stat.awayValue ?? 0)) || 0;
                const total = hNum + aNum;
                const hPct = total > 0 ? Math.round((hNum / total) * 100) : 50;
                const aPct = total > 0 ? 100 - hPct : 50;

                const fmt = (v: number | string | null) => {
                  if (v === null || v === undefined) return "—";
                  if (stat.unit === "%") return `${v}%`;
                  if (stat.unit === "xg" && typeof v === "number") return v.toFixed(2);
                  return String(v);
                };

                return (
                  <div key={stat.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                        {fmt(stat.homeValue)}
                      </span>
                      <span className="text-[var(--text-muted)]">{stat.label}</span>
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                        {fmt(stat.awayValue)}
                      </span>
                    </div>
                    <div className="stat-track flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                      <div
                        className={cn(
                          "h-full transition-all",
                          match.homeTeam.isOm ? "bg-[var(--accent)]" : "bg-slate-400",
                        )}
                        style={{ width: `${hPct}%` }}
                      />
                      <div
                        className={cn(
                          "h-full transition-all",
                          match.awayTeam.isOm ? "bg-[var(--accent)]" : "bg-slate-500/70",
                        )}
                        style={{ width: `${aPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === "h2h" && (
        <Card className="p-5">
          <div className="mb-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--win-soft)] p-3">
              <p className="font-display text-2xl font-bold tabular-nums text-[var(--win)]">
                {match.h2h.omWins}
              </p>
              <p className="text-xs text-[var(--text-muted)]">Victoires OM</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--draw-soft)] p-3">
              <p className="font-display text-2xl font-bold tabular-nums text-[var(--draw)]">
                {match.h2h.draws}
              </p>
              <p className="text-xs text-[var(--text-muted)]">Nuls</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--loss-soft)] p-3">
              <p className="font-display text-2xl font-bold tabular-nums text-[var(--loss)]">
                {match.h2h.opponentWins}
              </p>
              <p className="text-xs text-[var(--text-muted)]">Défaites OM</p>
            </div>
          </div>

          {match.h2h.matches.length === 0 ? (
            <EmptyState
              title="Aucun historique disponible"
              description="Les confrontations récentes ne sont pas encore enregistrées."
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {match.h2h.matches.map((h) => {
                const hdt = formatDateInTimeZone(h.dateUtc, timeZone);
                return (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs sm:text-sm"
                  >
                    <span className="w-24 shrink-0 tabular-nums text-[var(--text-muted)]">
                      {hdt.dateShort} {hdt.isoDateLocal.slice(0, 4)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-[var(--text)]">
                      {h.homeTeam.shortName}{" "}
                      <span className="mx-1.5 font-display font-bold tabular-nums">
                        {h.score.home ?? "-"} - {h.score.away ?? "-"}
                      </span>{" "}
                      {h.awayTeam.shortName}
                    </span>
                    {h.omOutcome && <OmOutcomePill outcome={h.omOutcome} />}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
    </SpoilerGate>
  );
}
