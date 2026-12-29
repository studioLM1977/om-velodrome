"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { DataSource } from "@/lib/football/types";

export type ThemeMode = "dark" | "light";

interface AppContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  season: number;
  setSeason: (season: number) => void;
  availableSeasons: number[];
  setAvailableSeasons: (seasons: number[]) => void;
  updatedAt: string | null;
  source: DataSource;
  hasLiveMatch: boolean;
  notice: string | null;
  refreshTick: number;
  isRefreshing: boolean;
  triggerRefresh: () => void;
  reportMeta: (meta: {
    updatedAt?: string;
    source?: DataSource;
    season?: number;
    availableSeasons?: number[];
    hasLiveMatch?: boolean;
    notice?: string | null;
  }) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  timeZone: string;
}

const AppContext = createContext<AppContextValue | null>(null);

function getDefaultSeason(): number {
  const now = new Date();
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [season, setSeasonState] = useState<number>(getDefaultSeason);
  const [availableSeasons, setAvailableSeasons] = useState<number[]>(() => {
    const cur = getDefaultSeason();
    return [cur, cur - 1];
  });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [source, setSource] = useState<DataSource>("demo");
  const [hasLiveMatch, setHasLiveMatch] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [timeZone, setTimeZone] = useState<string>("Europe/Paris");

  useEffect(() => {
    // Sync initial theme and timezone asynchronously
    const id = window.setTimeout(() => {
      const isDark = document.documentElement.classList.contains("dark");
      setTheme(isDark ? "dark" : "light");

      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) setTimeZone(tz);
      } catch {
        setTimeZone("Europe/Paris");
      }

      // Archives are a temporary selection. Never reopen an old season on a fresh launch.
      try { window.localStorage.removeItem("om-season"); } catch { /* private browsing */ }
    }, 0);

    // Register service worker for lightweight offline support
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
    }

    const initialSeason = getDefaultSeason();
    const onResume = () => {
      if (!document.hidden && getDefaultSeason() !== initialSeason) setSeasonState(getDefaultSeason());
    };
    document.addEventListener("visibilitychange", onResume);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", onResume);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      const root = document.documentElement;
      if (next === "dark") {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
      try {
        window.localStorage.setItem("om-theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setSeason = useCallback((nextSeason: number) => {
    setSeasonState(nextSeason);
  }, []);

  const triggerRefresh = useCallback(() => {
    setIsRefreshing(true);
    setRefreshTick((t) => t + 1);
    window.setTimeout(() => setIsRefreshing(false), 750);
  }, []);

  const reportMeta = useCallback(
    (meta: {
      updatedAt?: string;
      source?: DataSource;
      season?: number;
      availableSeasons?: number[];
      hasLiveMatch?: boolean;
      notice?: string | null;
    }) => {
      if (meta.updatedAt) setUpdatedAt(meta.updatedAt);
      if (meta.source) setSource(meta.source);
      if (meta.availableSeasons && meta.availableSeasons.length > 0) {
        setAvailableSeasons(meta.availableSeasons);
        if (typeof meta.season === "number") {
          setSeasonState((current) =>
            meta.availableSeasons!.includes(current) ? current : meta.season!,
          );
        }
      }
      if (typeof meta.hasLiveMatch === "boolean") {
        setHasLiveMatch(meta.hasLiveMatch);
      }
      if (meta.notice !== undefined) {
        setNotice(meta.notice);
      }
    },
    [],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      toggleTheme,
      season,
      setSeason,
      availableSeasons,
      setAvailableSeasons,
      updatedAt,
      source,
      hasLiveMatch,
      notice,
      refreshTick,
      isRefreshing,
      triggerRefresh,
      reportMeta,
      searchOpen,
      setSearchOpen,
      timeZone,
    }),
    [
      theme,
      toggleTheme,
      season,
      setSeason,
      availableSeasons,
      updatedAt,
      source,
      hasLiveMatch,
      notice,
      refreshTick,
      isRefreshing,
      triggerRefresh,
      reportMeta,
      searchOpen,
      timeZone,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext doit être utilisé à l'intérieur de AppProvider");
  }
  return ctx;
}
