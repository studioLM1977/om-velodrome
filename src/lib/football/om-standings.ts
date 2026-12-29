import { getOrSetCache } from "./cache";
import { mapStandingZone } from "./football-data";
import { readClubField } from "./om-feed";
import snapshot from "./standings-2026.json";
import { clubId, clubName } from "./teams";
import type { MatchSummary, StandingRow, StandingsBundle } from "./types";

export const verifiedAt = Date.parse("2026-12-29T23:10:32Z");
type Competition = typeof snapshot[number];

export function readTables(html: string, season: number) {
  const data = readClubField(html, '"standings":{"season":') as {
    season: string;
    teams: {teamKey: string; competitions: Competition[]}[];
  } | null;
  if (data?.season !== season + "/" + (season + 1)) return [];
  const competitions = data.teams?.find(t => t.teamKey === "men")?.competitions ?? [];
  return competitions.filter(c => {
    const size = c.competitionCode === "LI1" ? 18 : ["UEL", "UCL"].includes(c.competitionCode) ? 36 : 0;
    return size && c.standings.length === size &&
      c.standings.some(r => r.contestantCode === "OM") &&
      c.standings.every((r,i) => r.rank === i+1 && Number.isInteger(r.points) && r.contestantName);
  });
}

export async function officialTables(season: number, forceRefresh: boolean) {
  try {
    return await getOrSetCache("om:standings:" + season, async () => {
      const res = await fetch("https://www.om.fr/fr/equipe/hommes/classement",
        { cache: "no-store", signal: AbortSignal.timeout(5000) });
      const tables = res.ok ? readTables(await res.text(), season) : [];
      if (!tables.length) throw new Error("Classements indisponibles");
      return tables;
    }, { ttlMs: 300000, forceRefresh });
  } catch {
    return { value: season === 2026 ? snapshot : [], updatedAt: verifiedAt, stale: true };
  }
}

export function combineTables(base: StandingsBundle, matches: MatchSummary[], tables: Competition[], stale: boolean) {
  const bundle = { ...base };
  const teams = new Map(matches.flatMap(m => [m.homeTeam, m.awayTeam]).map(t => [clubId(t.name), t]));
  for (const table of tables) {
    const key = table.competitionCode === "LI1" ? "ligue1" : "europe";
    const competition = matches.find(m => m.competition.key === key)?.competition;
    if (!competition) continue;
    const previous = (key === "ligue1" ? base.ligue1?.split.all : base.europe?.table) ?? [];
    const rows: StandingRow[] = table.standings.map(r => {
      const id = clubId(r.contestantName);
      const old = previous.find(row => clubId(row.team.name) === id);
      const team = teams.get(id) ?? {
        id, name: clubName(r.contestantName), shortName: r.contestantShortName,
        logo: r.logo, isOm: r.contestantCode === "OM", primaryColor: "#334155",
      };
      return { team, rank: r.rank, played: r.matchesPlayed, won: r.matchesWon, drawn: r.matchesDrawn,
        lost: r.matchesLost, goalsFor: r.goalsFor, goalsAgainst: r.goalsAgainst, goalDiff: r.goalDifference,
        points: r.points, zone: mapStandingZone(key, r.rank), form: old?.played === r.matchesPlayed ? old.form : [] };
    });
    const played = (list: StandingRow[]) => list.reduce((sum,row) => sum + row.played, 0);
    if (stale && played(previous) > played(rows)) continue;
    if (key === "ligue1") {
      const split = base.ligue1?.split;
      const valid = (list: StandingRow[] = []) => list.length === rows.length &&
        list.every(r => teams.has(clubId(r.team.name))) && played(previous) === played(rows) ?
        list.map(r => ({ ...r, team: teams.get(clubId(r.team.name))! })) : [];
      bundle.ligue1 = { competition, split: { all: rows, home: valid(split?.home), away: valid(split?.away) }};
    } else {
      bundle.europe = { competition, format: "league_phase", table: rows,
        knockoutRounds: base.europe?.knockoutRounds ?? [] };
    }
  }
  const cup = matches.filter(m => m.competition.key === "coupe_de_france");
  if (cup[0]) {
    bundle.coupeDeFrance = {
      competition: cup[0].competition, knockoutRounds: base.coupeDeFrance?.knockoutRounds ?? [],
      omPath: cup.map(m => ({
        round: m.round, matchId: m.id, dateUtc: m.dateUtc, isHome: m.isHome,
        opponent: m.isHome ? m.awayTeam : m.homeTeam, status: m.status.code, outcome: m.omOutcome,
        scoreText: m.score.home == null || m.score.away == null ? "À venir" : m.score.home + " – " + m.score.away,
      })),
    };
  }
  return bundle;
}
