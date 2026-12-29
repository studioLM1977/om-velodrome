"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, ChevronLeft, ChevronRight, Maximize, Pause, Play, Radio, X } from "lucide-react";
import type { MatchDetail, MatchEvent } from "@/lib/football/types";
import { highlights } from "@/lib/football/matchday";
import { formatDateInTimeZone, getCountdownParts } from "@/lib/football/dates";
import { TeamCrest } from "@/components/ui/primitives";

const labels: Record<MatchEvent["type"], string> = {
  goal: "But", penalty: "Penalty marqué", own_goal: "Contre son camp", missed_penalty: "Penalty manqué",
  yellow_card: "Carton jaune", red_card: "Carton rouge", second_yellow: "Deuxième jaune",
  substitution: "Changement", var: "Arbitrage vidéo",
};

function Kickoff({ date }: { date: string }) {
  const [parts, setParts] = useState(() => getCountdownParts(date));
  useEffect(() => {
    const tick = setInterval(() => setParts(getCountdownParts(date)), 1000);
    return () => clearInterval(tick);
  }, [date]);
  if (parts.isPast) return <p className="font-bold">En attente du coup d’envoi</p>;
  return <div role="timer" className="flex justify-center gap-2 sm:gap-4">
    {[parts.days, parts.hours, parts.minutes, parts.seconds].map((n, i) =>
      <div key={i} className="min-w-12 rounded-xl border border-sky-200/10 bg-sky-100/5 px-2 py-3 sm:w-24">
        <p className="sport text-3xl tabular-nums sm:text-5xl">{String(n).padStart(2, "0")}</p>
        <p className="mt-1 text-[11px] font-medium text-sky-200">{["j", "h", "min", "s"][i]}</p>
      </div>)}
  </div>;
}

type Props = { match: MatchDetail; timeZone: string; updatedAt: string; demo: boolean; stale: boolean };
function Scoreboard({ match, timeZone, updatedAt, demo, stale }: Props) {
  const { moments, complete } = highlights(match);
  const { status, homeTeam, awayTeam } = match;
  const finished = status.code === "FINISHED";
  const upcoming = status.code === "UPCOMING";
  const replay = finished && moments.length > 0;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const index = replay ? Math.min(step, moments.length - 1) : moments.length - 1;
  const moment = moments[index];
  const event = moment?.event;
  const score = replay && moment && complete ? moment : match.score;
  const dt = formatDateInTimeZone(match.dateUtc, timeZone);
  const end = Math.max(90, status.minute ?? 0, moments.at(-1)?.event.minute ?? 0);
  const now = replay ? event?.minute : status.minute;
  const last = index === moments.length - 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (last) setPlaying(false);
      else setStep(s => s + 1);
    }, 3500);
    return () => clearTimeout(timer);
  }, [playing, last, step]);
  const pick = (n: number) => { setPlaying(false); setStep(n); };

  return <div className="mx-auto w-full max-w-4xl pb-8 text-center">
    <p className="mb-3 text-xs font-medium text-sky-100">{match.competition.shortName} · {match.round}</p>
    <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/60 px-4 py-2 text-xs font-bold tracking-wider uppercase">
      <span className={status.isLive ? "size-2 rounded-full bg-rose-400 motion-safe:animate-pulse" : "size-2 rounded-full bg-sky-300"} />
      {replay ? "Temps forts" : upcoming ? dt.dateFull : status.label}
    </div>
    <div className="my-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:my-12">
      {[homeTeam, awayTeam].map((team,i) => <div key={team.id} className={`min-w-0 ${i ? "order-3" : "order-1"}`}>
        <div className="mx-auto flex size-16 items-center justify-center sm:size-28"><TeamCrest team={team} size={104} className="max-h-full max-w-full" /></div>
        <p className="sport mt-3 text-xl sm:text-4xl"><span className="sm:hidden">{team.shortName}</span><span className="hidden sm:inline">{team.name}</span></p>
      </div>)}
      <div className="order-2">
        <p aria-live="polite" key={score.home + "-" + score.away} className="score-in sport text-[clamp(2.6rem,13vw,7.5rem)] leading-none tabular-nums">
          {upcoming ? dt.time : <>{score.home ?? "–"} <span className="text-sky-300">–</span> {score.away ?? "–"}</>}
        </p>
        {replay && !complete && <p className="mt-2 text-xs text-sky-100">Score final</p>}
        {finished && last && match.score.penaltiesHome != null && <p className="mt-2 text-xs">Tirs au but · {match.score.penaltiesHome} – {match.score.penaltiesAway}</p>}
      </div>
    </div>
    <p className="mb-6 text-sm text-sky-100">{match.venue}</p>
    <div className="mx-auto max-w-2xl rounded-3xl border border-white/15 bg-[#06162be8] p-5 shadow-2xl sm:p-8">
      {upcoming ? <>
        <h3 className="mb-4 text-xs font-bold tracking-[.15em] text-sky-200 uppercase">Coup d’envoi dans</h3>
        <Kickoff date={match.dateUtc} />
        {match.channels?.length ? <p className="mt-5 text-sm">{match.channels.join(" · ")}</p> : null}
      </> : <>
        {(now != null || moments.length > 0) && <div className="mb-6">
          <div className="relative my-2 h-1.5 rounded-full bg-white/15">
            <div className="h-full rounded-full bg-sky-300 motion-safe:transition-all" style={{ width: (now ?? 0) / end * 100 + "%" }} />
            {moments.map((m, i) => <span key={m.event.id} className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${i === index ? "bg-white ring-4 ring-sky-400/40" : m.goal ? "bg-amber-300" : "bg-slate-400"}`} style={{ left: m.event.minute / end * 100 + "%" }} />)}
          </div>
          <div className="flex justify-between text-[11px] text-slate-300"><span>0′</span><span>{end}′</span></div>
        </div>}
        {event ? <div key={event.id} className="score-in" aria-live="polite">
          <p className="text-sm font-bold text-sky-300">{event.minute}{event.extraMinute ? "+" + event.extraMinute : ""}′ · {labels[event.type]} · {event.teamId === homeTeam.id ? homeTeam.shortName : awayTeam.shortName}</p>
          <h3 className="sport mt-2 text-3xl sm:text-5xl">{event.playerName}</h3>
          {event.assistOrOutName && <p className="mt-2 text-sm text-slate-300">{event.type === "substitution" ? "Sortie" : "Passe"} · {event.assistOrOutName}</p>}
        </div> : <p className="font-semibold">{finished ? "Score final" : "Suivi du score en direct"}</p>}
        {replay && <div className="mt-6 flex items-center justify-center gap-4">
          <button aria-label="Action précédente" disabled={!index} onClick={() => pick(index - 1)} className="grid size-11 place-items-center rounded-full bg-white/10 disabled:opacity-30"><ChevronLeft /></button>
          <button aria-label={playing ? "Pause" : "Lire les temps forts"} onClick={() => {
            if (last && !playing) setStep(0);
            setPlaying(!playing);
          }} className="grid size-14 place-items-center rounded-full bg-sky-300 text-slate-950">{playing ? <Pause /> : <Play fill="currentColor" />}</button>
          <button aria-label="Action suivante" disabled={last} onClick={() => pick(index + 1)} className="grid size-11 place-items-center rounded-full bg-white/10 disabled:opacity-30"><ChevronRight /></button>
        </div>}
        {replay && <p className="mt-3 text-xs text-slate-300">{index + 1} / {moments.length}</p>}
      </>}
    </div>
    <p className="mt-5 text-xs text-slate-300">{demo && "Démonstration · "}{stale ? "Dernières données disponibles" : finished ? dt.dateFull : "Actualisé à " + new Date(updatedAt).toLocaleTimeString("fr-FR", { timeZone })}</p>
  </div>;
}

export function Tribune(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { match } = props;
  const replay = match.status.code === "FINISHED" && match.events.length > 0;
  const available = match.status.isLive || replay || (match.status.code === "UPCOMING" && match.status.shortApiCode !== "TBD");
  function show() {
    dialog.current?.showModal();
    setOpen(true);
  }
  useEffect(() => {
    if (available && location.hash === "#tribune") {
      const timer = setTimeout(show, 0);
      return () => clearTimeout(timer);
    }
  }, [available]);
  if (!available) return null;
  return <>
    <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/15 pt-4">
      <button onClick={show} className="fan-action flex items-center gap-2">
        {replay ? <Play size={16} fill="currentColor"/> : <Maximize size={16}/>}
        {replay ? "Revoir les temps forts" : "Mode tribune"}
      </button>
      {!replay && <Link href="/mon-om#alertes" className="flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-bold"><Bell size={16}/> Alertes</Link>}
    </div>
    <dialog ref={dialog} aria-label="Mode tribune"
      onClose={() => {
        setOpen(false);
        if (location.hash === "#tribune") history.replaceState(history.state, "", location.pathname + location.search);
      }} className="tribune fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-auto text-white">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-between px-3 sm:px-8">
        <div className="mb-5 flex items-center justify-between pt-4">
          <h2 className="sport flex items-center gap-2 text-2xl"><Radio size={22} className="text-sky-300"/> Mode tribune</h2>
          <button onClick={() => dialog.current?.close()} aria-label="Quitter le mode tribune" className="grid size-11 place-items-center rounded-full border border-white/20 bg-slate-900"><X /></button>
        </div>
        {open && <Scoreboard {...props} />}
        <div />
      </div>
    </dialog>
  </>;
}
