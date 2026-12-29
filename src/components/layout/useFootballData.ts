"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DataEnvelope } from "@/lib/football/types";
import { useAppContext } from "./AppProvider";

interface Result<T> {
  url: string;
  envelope?: DataEnvelope<T>;
  error?: string;
}

export function useFootballData<T>(path: string) {
  const { season, timeZone, reportMeta, refreshTick } = useAppContext();
  const url = `/api/om/${path}?season=${season}`;
  const [result, setResult] = useState<Result<T>>();
  const request = useRef<AbortController | null>(null);
  const lastRefresh = useRef(refreshTick);
  const current = result?.url === url ? result : undefined;

  const loadData = useCallback(async (force = false) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    try {
      const response = await fetch(force ? `${url}&refresh=1` : url, { signal });
      if (!response.ok) throw new Error(`Données indisponibles (${response.status})`);
      const envelope = await response.json() as DataEnvelope<T>;
      if (signal.aborted) return;
      setResult({ url, envelope });
      reportMeta({
        updatedAt: envelope.updatedAt,
        source: envelope.source,
        season: envelope.season,
        availableSeasons: envelope.availableSeasons,
        hasLiveMatch: envelope.hasLiveMatch,
        notice: envelope.notice ?? (envelope.stale ? "Dernières données disponibles, actualisation en attente." : null),
      });
    } catch (err) {
      if (signal.aborted) return;
      const error = err instanceof Error ? err.message : "Connexion impossible";
      setResult(previous => ({
        url,
        error,
        envelope: previous?.url === url ? previous.envelope : undefined,
      }));
    }
  }, [reportMeta, url]);

  useEffect(() => {
    const force = lastRefresh.current !== refreshTick;
    lastRefresh.current = refreshTick;
    void loadData(force);
    const reconnect = () => void loadData();
    window.addEventListener("online", reconnect);
    return () => {
      request.current?.abort();
      window.removeEventListener("online", reconnect);
    };
  }, [loadData, refreshTick]);

  const live = current?.envelope?.hasLiveMatch;
  useEffect(() => {
    let lastCheck = Date.now();
    const update = () => {
      if (!navigator.onLine || document.hidden || Date.now() - lastCheck < 55_000) return;
      lastCheck = Date.now();
      void loadData();
    };
    const timer = window.setInterval(update, live ? 60_000 : 300_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [live, loadData]);

  return {
    season, timeZone, loadData,
    envelope: current?.envelope,
    loading: !current,
    error: current?.error,
  };
}
