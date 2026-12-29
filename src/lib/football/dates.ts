import { DEFAULT_TIMEZONE } from "./config";
import type { MatchStatusCode } from "./types";

export interface NormalizedStatus {
  code: MatchStatusCode;
  label: string;
  shortApiCode: string;
  isLive: boolean;
  minute: number | null;
}

export function normalizeApiStatus(
  shortCode: string,
  elapsed?: number | null,
): NormalizedStatus {
  const upper = (shortCode || "NS").toUpperCase();
  const minute = typeof elapsed === "number" && Number.isFinite(elapsed) ? elapsed : null;

  switch (upper) {
    case "1H":
    case "2H":
      return {
        code: "LIVE",
        label: minute !== null ? `En direct · ${minute}'` : "En direct",
        shortApiCode: upper,
        isLive: true,
        minute,
      };
    case "HT":
      return {
        code: "HALFTIME",
        label: "Mi-temps",
        shortApiCode: upper,
        isLive: true,
        minute: 45,
      };
    case "ET":
    case "BT":
      return {
        code: "EXTRA_TIME",
        label: minute !== null ? `Prolongations · ${minute}'` : "Prolongations",
        shortApiCode: upper,
        isLive: true,
        minute,
      };
    case "P":
      return {
        code: "PENALTIES",
        label: "Tirs au but",
        shortApiCode: upper,
        isLive: true,
        minute: 120,
      };
    case "FT":
      return {
        code: "FINISHED",
        label: "Terminé",
        shortApiCode: upper,
        isLive: false,
        minute: 90,
      };
    case "AET":
      return {
        code: "FINISHED",
        label: "Terminé (a.p.)",
        shortApiCode: upper,
        isLive: false,
        minute: 120,
      };
    case "PEN":
      return {
        code: "FINISHED",
        label: "Terminé (T.A.B.)",
        shortApiCode: upper,
        isLive: false,
        minute: 120,
      };
    case "PST":
      return {
        code: "POSTPONED",
        label: "Reporté",
        shortApiCode: upper,
        isLive: false,
        minute: null,
      };
    case "CANC":
    case "ABD":
      return {
        code: "CANCELLED",
        label: "Annulé",
        shortApiCode: upper,
        isLive: false,
        minute: null,
      };
    case "SUSP":
    case "INT":
      return {
        code: "POSTPONED",
        label: "Interrompu",
        shortApiCode: upper,
        isLive: false,
        minute,
      };
    case "TBD":
      return {
        code: "UPCOMING",
        label: "À confirmer",
        shortApiCode: upper,
        isLive: false,
        minute: null,
      };
    case "NS":
    default:
      return {
        code: "UPCOMING",
        label: "À venir",
        shortApiCode: upper,
        isLive: false,
        minute: null,
      };
  }
}

export interface FormattedMatchDate {
  dateFull: string;
  dateShort: string;
  weekday: string;
  time: string;
  monthKey: string;
  monthLabel: string;
  dayNumber: string;
  isoDateLocal: string;
  timeZone: string;
}

export function resolveSafeTimeZone(timeZone?: string): string {
  const candidate = timeZone?.trim();
  if (!candidate) return DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat("fr-FR", { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function formatDateInTimeZone(
  isoUtc: string,
  timeZone: string = DEFAULT_TIMEZONE,
): FormattedMatchDate {
  const tz = resolveSafeTimeZone(timeZone);
  const date = new Date(isoUtc);

  const dateFull = new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

  const dateShort = new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
  }).format(date);

  const weekday = new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    weekday: "short",
  }).format(date);

  const time = new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(":", "h");

  const monthLabelRaw = new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    month: "long",
    year: "numeric",
  }).format(date);
  const monthLabel =
    monthLabelRaw.charAt(0).toUpperCase() + monthLabelRaw.slice(1);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";

  return {
    dateFull: dateFull.charAt(0).toUpperCase() + dateFull.slice(1),
    dateShort,
    weekday,
    time,
    monthKey: `${year}-${month}`,
    monthLabel,
    dayNumber: day,
    isoDateLocal: `${year}-${month}-${day}`,
    timeZone: tz,
  };
}

export function formatRelativeUpdated(
  isoUtc: string,
  now: Date = new Date(),
): string {
  const diffMs = Math.max(0, now.getTime() - new Date(isoUtc).getTime());
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Mis à jour à l'instant";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Mis à jour il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Mis à jour il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Mis à jour il y a ${diffDays} j`;
}

export function getCountdownParts(
  targetIsoUtc: string,
  nowMs: number = Date.now(),
): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
} {
  const diff = new Date(targetIsoUtc).getTime() - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

// Provisional dates are calendar days in France, never a midnight kick-off.
export function matchDate(match: { dateUtc: string; status: { shortApiCode: string; code: MatchStatusCode } }, timeZone: string) {
  const tentative = match.status.shortApiCode === "TBD" || match.status.code === "POSTPONED";
  const dt = formatDateInTimeZone(match.dateUtc, tentative ? "Europe/Paris" : timeZone);
  return { ...dt, time: tentative ? "À confirmer" : dt.time, tentative };
}
