"use client";

import { useEffect, useRef, useState } from "react";
import type { MatchDetail, MatchSummary } from "@/lib/football/types";
import { useFan } from "./FanProvider";
import { matchChanges } from "@/lib/football/matchday";

export function MatchAlerts({ match, loadData }: {
  match: MatchSummary | MatchDetail;
  loadData: (force?: boolean) => Promise<void>;
}) {
  const { prefs, scope } = useFan();
  const previous = useRef(match);
  const [message, setMessage] = useState("");
  const wantsLineup = scope.startsWith("api-football:") && !prefs.hidden && "lineups" in match && prefs.alerts.lineup && !match.lineups[match.isHome ? "home" : "away"]?.startXI.length;
  const { dateUtc, status } = match;

  useEffect(() => {
    if (status.code !== "UPCOMING" || status.shortApiCode === "TBD" || scope.startsWith("demo:")) return;
    let timer: number;
    const poll = () => {
      const remaining = Date.parse(dateUtc) - Date.now();
      if (remaining < -3 * 3600000 || !Number.isFinite(remaining)) return;
      const untilLineups = remaining - 75 * 60_000;
      const preMatch = wantsLineup && untilLineups <= 0;
      const next = remaining <= 0 ? 60_000
        : wantsLineup && !preMatch ? Math.min(untilLineups, 3600000)
        : Math.min(remaining, 3600000);
      if ((remaining <= 0 || preMatch) && !document.hidden && navigator.onLine) void loadData(true);
      timer = window.setTimeout(poll, preMatch ? Math.min(next, 300_000) : next);
    };
    const resume = () => {
      if (document.hidden) return;
      clearTimeout(timer);
      poll();
    };
    poll();
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [dateUtc, loadData, status.code, status.shortApiCode, scope, wantsLineup]);

  useEffect(() => {
    const changes = matchChanges(previous.current, match);
    previous.current = match;
    if (prefs.hidden) return;
    const alerts = changes.filter(change => prefs.alerts[change.kind]);
    if (!alerts.length) return;
    const text = alerts.map(a => a.text).join(" · ");
    const id = setTimeout(() => setMessage(text), 0);
    if (!prefs.push && "Notification" in window && Notification.permission === "granted" && navigator.serviceWorker?.controller) {
      void navigator.serviceWorker.ready.then(worker => worker.showNotification(
        `${match.homeTeam.shortName} – ${match.awayTeam.shortName}`,
        { body: text, tag: `om-${match.id}`, icon: "/icons/icon-192.png", data: { id: match.id } },
      )).catch(() => undefined);
    }
    return () => clearTimeout(id);
  }, [match, prefs.alerts, prefs.hidden, prefs.push]);

  useEffect(() => {
    if (!message) return;
    const clear = setTimeout(() => setMessage(""), 12000);
    return () => clearTimeout(clear);
  }, [message]);

  return message && !prefs.hidden ? (
    <button role="status" onClick={() => setMessage("")} className="fixed top-20 left-1/2 z-40 w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-sky-200 p-4 text-sm font-bold text-slate-950 shadow-xl">
      {message} ×
    </button>
  ) : null;
}
