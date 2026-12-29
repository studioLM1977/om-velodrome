"use client";

import Link from "next/link";
import { ArrowRight, CalendarPlus, MapPin } from "lucide-react";
import { useFan } from "@/components/fan/FanProvider";
import { Countdown } from "./Countdown";
import { ShareMatchButton } from "./ShareMatchButton";
import { TeamCrest } from "@/components/ui/primitives";
import { matchDate, formatDateInTimeZone } from "@/lib/football/dates";
import type { HeroMatchContext, HeroMatchTeamContext, MatchSummary, TeamRef } from "@/lib/football/types";

function Club({ team, info }: { team: TeamRef; info?: HeroMatchTeamContext }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div className="emblem flex h-16 items-center sm:h-24">
        <TeamCrest team={team} size={90} />
      </div>
      <p className="sport text-xl text-balance sm:text-[32px]">
        {team.isOm ? "Marseille" : team.name}
      </p>
      {info && info.rank !== null && (
        <p className="text-xs font-medium text-slate-200 sm:text-sm">
          {info.rank}{info.rank === 1 ? "er" : "e"}
          {info.points !== null && ` · ${info.points} pts`}
        </p>
      )}
      {!!info?.form.length && (
        <div className="hidden gap-1 sm:flex" aria-label="Forme récente">
          {info.form.map((outcome, i) => (
            <span key={i} className={`grid size-5 place-items-center rounded text-[11px] font-bold text-slate-950 ${outcome === "W" ? "bg-emerald-300" : outcome === "D" ? "bg-slate-300" : "bg-rose-300"}`}>
              {{ W: "V", D: "N", L: "D" }[outcome]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MatchHero({ match, timeZone, context }: {
  match: MatchSummary;
  timeZone: string;
  context?: HeroMatchContext | null;
}) {
  const { prefs } = useFan();
  const dt = matchDate(match, timeZone);
  const { status, score } = match;
  const scheduled = status.code === "UPCOMING" && status.shortApiCode !== "TBD";
  const today = formatDateInTimeZone(new Date().toISOString(), timeZone).isoDateLocal === dt.isoDateLocal;
  const label = scheduled ? (today ? "Jour de match" : "Prochain match") : status.code === "FINISHED" ? "Dernier match" : status.label;
  const hasScore = score.home !== null && score.away !== null && !scheduled;

  return (
    <section data-live={status.isLive} className="fixture overflow-hidden rounded-[22px] border border-white/10 bg-[#07182c] text-center text-white">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-7 sm:pt-5">
        <h1 className="flex items-center gap-2 text-[11px] font-bold tracking-[.13em] uppercase sm:text-xs">
          <span className={`size-2 rounded-full ${status.isLive ? "bg-red-400" : "bg-sky-300"}`} />
          {label}
        </h1>
        {prefs.hidden ? <Link className="p-2 text-xs font-semibold text-sky-200" href="/mon-om">Sans spoiler</Link> :
          <ShareMatchButton match={match} timeZone={timeZone} variant="hero" />}
      </div>
      <p className="mt-1 text-xs font-semibold tracking-wide text-sky-100 sm:-mt-7 sm:mx-auto sm:w-1/2 sm:text-sm">
        {match.competition.name} · {match.round}
      </p>
      <div className="mx-auto my-6 grid max-w-4xl grid-cols-[1fr_auto_1fr] items-start gap-1 px-2 sm:my-8 sm:grid-cols-3 sm:items-center">
        <Club team={match.homeTeam} info={prefs.hidden ? undefined : context?.home} />
        <div className="flex flex-col items-center justify-center gap-1 sm:gap-2">
          <time dateTime={match.dateUtc} className="text-xs font-semibold capitalize sm:text-base">
            <span className="sm:hidden">{dt.weekday} {dt.dateShort}</span>
            <span className="hidden sm:inline">{dt.dateFull}</span>
          </time>
          <div className="sport text-[clamp(2rem,10vw,5rem)] leading-none tabular-nums" aria-live="polite">
            {prefs.hidden && !scheduled ? "VS" : hasScore ? <>{score.home} <span className="text-sky-300">–</span> {score.away}</> :
              scheduled || status.isLive ? dt.time : "–"}
          </div>
          {scheduled && <Countdown key={match.dateUtc} targetIsoUtc={match.dateUtc} />}
          {!prefs.hidden && hasScore && !status.isLive && <span className="text-sm">{status.label}</span>}
        </div>
        <Club team={match.awayTeam} info={prefs.hidden ? undefined : context?.away} />
      </div>
      <div className="flex flex-col items-center justify-between gap-3 border-t border-white/15 bg-[#041326]/75 px-3 py-4 backdrop-blur-md sm:px-7 md:flex-row">
        <p className="flex items-center gap-1.5 text-xs text-slate-100 sm:text-sm">
          <MapPin size={16} className="shrink-0 text-sky-300" />
          {match.venue}{match.city && `, ${match.city}`}
        </p>
        <div className="flex items-center gap-2">
          {scheduled && (
            <a href={`/api/om/matches/${match.id}/ics?season=${match.season}`}
              aria-label="Ajouter à mon agenda" title="Ajouter à mon agenda (.ics)"
              className="flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-3 text-sm font-medium hover:bg-white/15">
              <CalendarPlus size={18} />
              <span className="hidden min-[380px]:inline">Agenda</span>
            </a>
          )}
          <Link href={`/matchs/${match.id}${status.isLive ? "#tribune" : ""}`} className="flex h-11 items-center gap-3 rounded-xl bg-sky-300 px-4 text-sm font-bold text-slate-950 transition hover:bg-sky-200">
            {status.isLive ? "Suivre le direct" : "Feuille de match"} <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}
