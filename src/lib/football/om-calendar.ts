import { readClubField } from "./om-feed";
import { clubId, clubName } from "./teams";
import { computeOmOutcome } from "./analytics";
import { getOrSetCache } from "./cache";
import { normalizeApiStatus } from "./dates";
import { scheduleUrl } from "./broadcast";
import snapshot from "./calendar-2026.json";
import type { CompetitionMeta, MatchSummary, TeamRef } from "./types";

export const snapshotDate = "2026-12-29T22:51:00Z";
type Club = { name: string; shortName?: string | null; logo?: string | null };
interface Entry {
  id: string; season: string; teamKey: string; date: string; dayName?: string | null;
  name?: string; venueName?: string | null; homeClub: Club; awayClub: Club;
  homeTeamScore: number | null; awayTeamScore: number | null;
  competition: { name: string } | string; diffusers?: { name: string }[];
  attributes?: { is_live?: boolean; isLive?: boolean; team_1_scorer?: string; team_2_scorer?: string };
}

export function readMen(html: string): Entry[] {
  const data = readClubField(html, '"allMatches":') as { men?: Entry[] } | null;
  return Array.isArray(data?.men) ? data.men : [];
}

function competition(row: Entry): CompetitionMeta | null {
  const text = [typeof row.competition === "object" ? row.competition?.name : "", row.dayName, row.name].join(" ");
  if (/amical|friendly/i.test(text)) return null;
  if (/ligue 1|\bLI1\b/i.test(text)) return { key: "ligue1", name: "Ligue 1", shortName: "Ligue 1", type: "league", id: 2015 };
  if (/coupe de france|\bCDF\b/i.test(text)) return { key: "coupe_de_france", name: "Coupe de France", shortName: "CdF", type: "cup", id: 66 };
  if (/Europa League|\bUEL\b/i.test(text)) return { key: "europe", name: "Ligue Europa", shortName: "Ligue Europa", type: "europe_league_phase", id: 3 };
  if (/Champions League|\bUCL\b/i.test(text)) return { key: "europe", name: "Ligue des champions", shortName: "LDC", type: "europe_league_phase", id: 2 };
  return null;
}

function team(club: Club): TeamRef {
  const isOm = club.shortName === "OM" || club.name === "Marseille";
  return { id: clubId(club.name), isOm, name: isOm ? "Olympique de Marseille" : club.name,
    shortName: isOm ? "OM" : (club.shortName || club.name), primaryColor: isOm ? "#009FE3" : "#334155",
    logo: club.logo?.startsWith("https://") ? club.logo : null };
}

export function officialMatches(rows: Entry[], season: number): MatchSummary[] {
  const matches = new Map<number, MatchSummary>();
  for (const row of rows) {
    if (row?.teamKey !== "men" || row.season !== season + "/" + (season+1) ||
      !row.homeClub?.name || !row.awayClub?.name || !row.date || !row.id) continue;
    const comp = competition(row);
    const date = new Date(row.date.replace(/^\$D/, ""));
    const id = 10000000000 + parseInt(row.id.replaceAll("-", "").slice(0, 12), 16);
    if (!comp || !Number.isFinite(date.getTime()) || !Number.isSafeInteger(id)) continue;
    const homeTeam = team(row.homeClub), awayTeam = team(row.awayClub);
    if (homeTeam.isOm === awayTeam.isOm) continue;
    const venue = row.venueName || "Stade à confirmer";
    const tentative = /non définitif|à confirmer/i.test(venue) || date.toISOString().includes("T00:00:00.");
    const live = row.attributes?.is_live || row.attributes?.isLive;
    const scored = Number.isInteger(row.homeTeamScore) && Number.isInteger(row.awayTeamScore);
    const status = normalizeApiStatus(live ? "1H" : scored ? "FT" : tentative ? "TBD" : "NS");
    const roundNumber = Number(row.dayName?.match(/\bJ(\d+)/)?.[1]) || null;
    const game: MatchSummary = {
      id, dateUtc: date.toISOString(), season, homeTeam, awayTeam, isHome: !!homeTeam.isOm,
      venue: venue.replace(/\s*\([^)]*(non définitif|à confirmer).*?\)/i,"").replace("VELODROME","Vélodrome"),
      competition: comp, roundNumber, round: roundNumber ? "Journée " + roundNumber : row.dayName || comp.name,
      status, score: { home: row.homeTeamScore ?? null, away: row.awayTeamScore ?? null },
      channels: row.diffusers?.map(d => d.name).filter(Boolean) ?? [],
      scorers: [row.attributes?.team_1_scorer, row.attributes?.team_2_scorer].flatMap((raw, side) =>
        typeof raw === "string" ? raw.split(/[,\n]+/).flatMap(line => {
          const m = line.trim().match(/^(.+?)\s+(\d+)(?:\+(\d+))?['’′]/);
          return m ? [{ playerName: m[1]!, minute: Number(m[2]), extraMinute: Number(m[3]) || null,
            teamId: side ? awayTeam.id : homeTeam.id, type: "goal" as const }] : [];
        }) : []).sort((a,b) => a.minute - b.minute),
    };
    game.omOutcome = computeOmOutcome(game);
    matches.set(id, game);
  }
  return [...matches.values()].sort((a,b) => Date.parse(a.dateUtc) - Date.parse(b.dateUtc));
}

const retryAt = new Map<number, number>();
export async function schedule(season: number, forceRefresh: boolean) {
  const fallback = () => ({ games: officialMatches(snapshot, season), updatedAt: snapshotDate, stale: true });
  if (!forceRefresh && Date.now() < (retryAt.get(season) ?? 0)) return fallback();
  try {
    const cached = await getOrSetCache("om:calendar:" + season, async () => {
      const res = await fetch(scheduleUrl, { cache: "no-store", signal: AbortSignal.timeout(4500) });
      if (!res.ok) throw new Error("Calendrier indisponible");
      const games = officialMatches(readMen(await res.text()), season);
      if (!games.length) throw new Error("Saison absente");
      return games;
    }, { ttlMs: games => games.some(g => g.status.isLive || Math.abs(Date.parse(g.dateUtc)-Date.now()) < 4*3600000) ? 60000 : 900000, forceRefresh });
    retryAt.delete(season);
    return { games: cached.value, updatedAt: new Date(cached.updatedAt).toISOString(), stale: !!cached.stale };
  } catch {
    retryAt.set(season, Date.now() + 60000);
    return fallback();
  }
}

export function mergeSchedule(provider: MatchSummary[], official: MatchSummary[], stale = false) {
  if (!official.length) return [...provider];
  const result: MatchSummary[] = [];
  const used = new Set<number>();
  const opponent = (m: MatchSummary) => clubId((m.isHome ? m.awayTeam : m.homeTeam).name);
  for (const game of official) {
    const idx = provider.findIndex(p => !used.has(p.id) && p.season === game.season &&
      p.isHome === game.isHome && opponent(p) === opponent(game) &&
      p.competition.key === game.competition.key && (game.competition.key === "ligue1" && game.roundNumber && p.roundNumber
        ? p.roundNumber === game.roundNumber
        : Math.abs(Date.parse(p.dateUtc) - Date.parse(game.dateUtc)) < 36 * 3600000));
    const base = provider[idx];
    if (!base) {
      // A stale local snapshot must not turn an old fixture into the next match.
      if (stale && game.status.code === "UPCOMING" && Date.parse(game.dateUtc) < Date.now() - 4*3600000) continue;
      result.push(game);
      continue;
    }
    used.add(base.id);
    // Preserve provider IDs, the live clock, postponements and half-time/penalty scores.
    const retain = base.status.isLive || ["POSTPONED","CANCELLED","FINISHED"].includes(base.status.code) || stale;
    const scorers = game.scorers?.map(s => ({ ...s, teamId: s.teamId === game.homeTeam.id ? base.homeTeam.id : base.awayTeam.id }));
    const sameDate = Date.parse(base.dateUtc) === Date.parse(game.dateUtc);
    const mergeTeam = (providerTeam: TeamRef, officialTeam: TeamRef) => ({
      ...providerTeam, shortName: officialTeam.shortName, logo: officialTeam.logo || providerTeam.logo,
      name: officialTeam.isOm ? officialTeam.name : clubName(officialTeam.name),
    });
    result.push({ ...base, venue: !stale || sameDate ? game.venue : base.venue,
      homeTeam: mergeTeam(base.homeTeam, game.homeTeam), awayTeam: mergeTeam(base.awayTeam, game.awayTeam),
      dateUtc: retain ? base.dateUtc : game.dateUtc,
      status: retain && !(base.status.code === "UPCOMING" && base.dateUtc.includes("T00:00:00.") && game.status.shortApiCode === "TBD") ? base.status : game.status, score: retain ? base.score : game.score,
      omOutcome: retain ? base.omOutcome : game.omOutcome,
      scorers: base.scorers?.length ? base.scorers : scorers,
      channels: !retain || sameDate ? game.channels : [] });
  }
  for (const extra of provider) {
    if (used.has(extra.id)) continue;
    const conflict = official.some(game => game.season === extra.season && game.competition.key === extra.competition.key &&
      ((game.competition.key === "ligue1" && game.roundNumber && game.roundNumber === extra.roundNumber)
      || Math.abs(Date.parse(game.dateUtc) - Date.parse(extra.dateUtc)) < 36 * 3600000));
    if (!conflict) result.push(extra);
  }
  return result.sort((a,b) => Date.parse(a.dateUtc)-Date.parse(b.dateUtc));
}
