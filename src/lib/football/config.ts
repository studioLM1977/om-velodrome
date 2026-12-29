export const OM_TEAM_ID = Number(process.env.OM_TEAM_ID || 81);
export const OM_FOOTBALL_DATA_TEAM_ID = Number(
  process.env.OM_FOOTBALL_DATA_TEAM_ID || 516,
);
export const LIGUE1_LEAGUE_ID = 61;
export const COUPE_DE_FRANCE_ID = 66;
export const EUROPEAN_LEAGUE_IDS = [2, 3, 848] as const;

export const DEFAULT_API_BASE_URL =
  process.env.FOOTBALL_API_BASE_URL?.trim() ||
  "https://v3.football.api-sports.io";

export const FOOTBALL_DATA_BASE_URL =
  process.env.FOOTBALL_DATA_BASE_URL?.trim() ||
  "https://api.football-data.org/v4";

export const DEFAULT_TIMEZONE =
  process.env.OM_DEFAULT_TIMEZONE?.trim() || "Europe/Paris";

/**
 * Returns the starting year of a European football season (e.g. Dec 2026 -> 2026 for "2026-2027").
 */
export function getCurrentFootballSeason(now: Date = new Date()): number {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-indexed (0=Jan, 6=Jul)
  return month >= 6 ? year : year - 1;
}

export function formatSeasonLabel(season: number): string {
  return `${season}-${season + 1}`;
}

export function parseSeasonParam(
  raw: string | null | undefined,
  fallback: number = getCurrentFootballSeason(),
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 2010 || parsed > 2040) {
    return fallback;
  }
  return parsed;
}

export function getApiFootballKey(): string | null {
  const key = process.env.FOOTBALL_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getFootballDataApiKey(): string | null {
  const key = process.env.FOOTBALL_DATA_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function resolveActiveProvider(): "football-data" | "api-football" | "demo" {
  const explicit = process.env.FOOTBALL_PROVIDER?.trim().toLowerCase();
  if (explicit === "football-data" && getFootballDataApiKey()) {
    return "football-data";
  }
  if (explicit === "api-football" && getApiFootballKey()) {
    return "api-football";
  }
  if (explicit === "demo") {
    return "demo";
  }

  if (getFootballDataApiKey()) return "football-data";
  if (getApiFootballKey()) return "api-football";
  return "demo";
}

export function isDemoMode(): boolean {
  return resolveActiveProvider() === "demo";
}
