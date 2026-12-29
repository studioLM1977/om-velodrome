"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, MapPin, Radio } from "lucide-react";
import { motion } from "framer-motion";
import { Countdown } from "./Countdown";
import { ShareMatchButton } from "./ShareMatchButton";
import { Badge, TeamCrest } from "@/components/ui/primitives";
import { formatDateInTimeZone } from "@/lib/football/dates";
import type { MatchSummary } from "@/lib/football/types";

export function MatchHero({
  match,
  timeZone,
}: {
  match: MatchSummary;
  timeZone: string;
}) {
  const dt = formatDateInTimeZone(match.dateUtc, timeZone);
  const isLive = match.status.isLive;
  const isFinished = match.status.code === "FINISHED";
  const hasScore = match.score.home !== null && match.score.away !== null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="relative overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-gradient-to-br from-[#0A1D36] via-[#071427] to-[#050C18] p-5 text-white shadow-xl sm:p-7 lg:p-8"
    >
      {/* Subtle architectural light accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-[#009FE3]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-[#009FE3]/10 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-6">
        {/* Top meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={isLive ? "live" : "azure"}
              className={
                isLive
                  ? "border-red-400/40 bg-red-500/20 text-red-200"
                  : "border-[#2FAEE0]/35 bg-[#009FE3]/15 text-[#7DD3FC]"
              }
            >
              {isLive && <Radio className="h-3 w-3 animate-pulse" />}
              {isLive
                ? match.status.label
                : isFinished
                  ? "Dernier match"
                  : "Prochain match"}
            </Badge>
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
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          <div className="flex flex-col items-center gap-2.5 text-center sm:flex-row sm:justify-end sm:gap-4 sm:text-right">
            <div className="order-2 min-w-0 sm:order-1">
              <p className="font-display text-base font-bold tracking-tight text-white sm:text-xl lg:text-2xl">
                {match.homeTeam.name}
              </p>
              <p className="text-xs text-slate-400">Domicile</p>
            </div>
            <TeamCrest
              team={match.homeTeam}
              size={58}
              className="order-1 sm:order-2 sm:h-16 sm:w-16"
            />
          </div>

          <div className="flex flex-col items-center px-1 text-center sm:px-4">
            {hasScore ? (
              <div className="font-display text-3xl font-extrabold tabular-nums tracking-tight text-white sm:text-5xl">
                {match.score.home}
                <span className="mx-1.5 text-[#2FAEE0]">-</span>
                {match.score.away}
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <span className="font-display text-2xl font-bold tracking-tight text-[#2FAEE0] sm:text-3xl">
                  {dt.time}
                </span>
                <span className="mt-0.5 text-[11px] font-medium text-slate-300">
                  {dt.dateShort}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-2.5 text-center sm:flex-row sm:justify-start sm:gap-4 sm:text-left">
            <TeamCrest
              team={match.awayTeam}
              size={58}
              className="sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <p className="font-display text-base font-bold tracking-tight text-white sm:text-xl lg:text-2xl">
                {match.awayTeam.name}
              </p>
              <p className="text-xs text-slate-400">Extérieur</p>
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
