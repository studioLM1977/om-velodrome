"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, MapPin, Radio, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Countdown } from "./Countdown";
import { ShareMatchButton } from "./ShareMatchButton";
import { Badge, TeamCrest } from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type {
  HeroMatchContext,
  HeroMatchTeamContext,
  MatchSummary,
} from "@/lib/football/types";
import { cn } from "@/lib/utils";

function TeamContextStrip({
  info,
  align,
}: {
  info?: HeroMatchTeamContext;
  align: "home" | "away";
}) {
  if (!info || (info.rank === null && info.form.length === 0)) return null;

  const outcomeMap = {
    W: { label: "V", cls: "bg-[var(--win)] text-white" },
    D: { label: "N", cls: "bg-[var(--draw)] text-white" },
    L: { label: "D", cls: "bg-[var(--loss)] text-white" },
  };

  return (
    <div
      className={cn(
        "mt-1.5 flex flex-col items-center gap-1.5",
        align === "home" ? "sm:items-end" : "sm:items-start",
      )}
    >
      {info.rank !== null && (
        <span className="text-[11px] font-medium tabular-nums text-slate-300">
          {info.rank}
          {info.rank === 1 ? "er" : "e"}
          {info.points !== null ? ` · ${info.points} pts` : ""}
        </span>
      )}
      {info.form.length > 0 && (
        <div
          className="flex items-center gap-1"
          aria-label="Forme sur les 5 derniers matchs"
        >
          {info.form.slice(-5).map((outcome, idx) => {
            const cfg = outcomeMap[outcome];
            return (
              <span
                key={`${align}-${idx}-${outcome}`}
                className={cn(
                  "inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold leading-none",
                  cfg.cls,
                )}
              >
                {cfg.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MatchHero({
  match,
  timeZone,
  context,
}: {
  match: MatchSummary;
  timeZone: string;
  context?: HeroMatchContext | null;
}) {
  const dt = formatDateInTimeZone(match.dateUtc, timeZone);
  const isLive = match.status.isLive;
  const isFinished = match.status.code === "FINISHED";
  const hasScore = match.score.home !== null && match.score.away !== null;

  const [isMatchday, setIsMatchday] = useState(false);

  useEffect(() => {
    if (isLive || isFinished) {
      const clearId = window.setTimeout(() => setIsMatchday(false), 0);
      return () => window.clearTimeout(clearId);
    }

    const compute = () => {
      const diffMs = new Date(match.dateUtc).getTime() - Date.now();
      setIsMatchday(diffMs > 0 && diffMs <= 24 * 60 * 60 * 1000);
    };

    const startId = window.setTimeout(compute, 0);
    const intervalId = window.setInterval(compute, 60_000);
    return () => {
      window.clearTimeout(startId);
      window.clearInterval(intervalId);
    };
  }, [match.dateUtc, isLive, isFinished]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className={cn(
        "relative overflow-hidden rounded-3xl border bg-gradient-to-br from-[#0A1D36] via-[#071427] to-[#050C18] p-5 text-white shadow-xl sm:p-7 lg:p-8",
        isLive
          ? "border-red-500/40"
          : isMatchday
            ? "border-[#D4AF37]/45"
            : "border-[var(--border-strong)]",
      )}
    >
      {/* Subtle architectural stadium lights */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full blur-3xl",
          isLive
            ? "bg-red-500/20"
            : isMatchday
              ? "bg-[#D4AF37]/20"
              : "bg-[#009FE3]/20",
        )}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-[#009FE3]/15 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-6">
        {/* Top meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={isLive ? "live" : isMatchday ? "gold" : "azure"}
              className={
                isLive
                  ? "border-red-400/40 bg-red-500/20 text-red-200"
                  : isMatchday
                    ? "border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F3D778]"
                    : "border-[#2FAEE0]/35 bg-[#009FE3]/15 text-[#7DD3FC]"
              }
            >
              {isLive && <Radio className="h-3 w-3 animate-pulse" />}
              {!isLive && isMatchday && <Sparkles className="h-3 w-3" />}
              {isLive
                ? match.status.label
                : isFinished
                  ? "Dernier match"
                  : isMatchday
                    ? "Jour de match"
                    : "Prochain match"}
            </Badge>
            {isLive && (
              <span className="rounded-full border border-red-400/25 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-200">
                Auto 60s
              </span>
            )}
            <span className="text-xs font-medium text-slate-300">
              {match.competition.name} · {match.round}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-[#2FAEE0]" />
            {match.venue}
            {match.city ? `, ${match.city}` : ""}
          </span>
        </div>

        {/* Teams & Score / VS */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:gap-4 sm:text-right">
            <div className="order-2 min-w-0 sm:order-1">
              <p className="font-display text-sm font-bold leading-tight tracking-tight text-white sm:text-xl lg:text-2xl">
                {match.homeTeam.name}
              </p>
              <p className="text-[11px] text-slate-400 sm:text-xs">Domicile</p>
              <TeamContextStrip info={context?.home} align="home" />
            </div>
            <TeamCrest
              team={match.homeTeam}
              size={52}
              className="order-1 sm:order-2 sm:h-16 sm:w-16"
            />
          </div>

          <div className="flex flex-col items-center px-1 text-center sm:px-4">
            {hasScore ? (
              <motion.div
                key={`${match.score.home}-${match.score.away}`}
                initial={{ scale: 0.92, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="font-display text-3xl font-extrabold tabular-nums tracking-tight text-white sm:text-5xl"
              >
                {match.score.home}
                <span className="mx-1.5 text-[#2FAEE0]">-</span>
                {match.score.away}
              </motion.div>
            ) : (
              <div className="flex flex-col items-center">
                <span className="font-display text-xl font-bold tracking-tight text-[#2FAEE0] sm:text-3xl">
                  {dt.time}
                </span>
                <span className="mt-0.5 text-[11px] font-medium text-slate-300">
                  {dt.dateShort}
                </span>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:gap-4 sm:text-left">
            <TeamCrest
              team={match.awayTeam}
              size={52}
              className="sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight tracking-tight text-white sm:text-xl lg:text-2xl">
                {match.awayTeam.name}
              </p>
              <p className="text-[11px] text-slate-400 sm:text-xs">Extérieur</p>
              <TeamContextStrip info={context?.away} align="away" />
            </div>
          </div>
        </div>

        {/* Bottom row: countdown or date + actions */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-5 md:flex-row">
          <div className="flex flex-col items-center gap-2 md:items-start">
            {!isLive && !isFinished ? (
              <Countdown targetIsoUtc={match.dateUtc} />
            ) : (
              <p className="text-sm text-slate-300">
                {dt.dateFull} · {dt.time}
              </p>
            )}
            {!isLive && !isFinished && (
              <p className="text-xs text-slate-400">
                {dt.dateFull} · {dt.time} ({dt.timeZone})
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ShareMatchButton match={match} timeZone={timeZone} variant="hero" />
            <a
              href={`/api/om/matches/${match.id}/ics?season=${match.season}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            >
              <CalendarPlus className="h-4 w-4 text-[#2FAEE0]" />
              Ajouter (.ics)
            </a>
            <Link
              href={`/matchs/${match.id}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#009FE3] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#2FAEE0]"
            >
              Feuille de match
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
