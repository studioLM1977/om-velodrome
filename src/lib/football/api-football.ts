import {
  COUPE_DE_FRANCE_ID,
  DEFAULT_API_BASE_URL,
  EUROPEAN_LEAGUE_IDS,
  LIGUE1_LEAGUE_ID,
  OM_TEAM_ID,
  getApiFootballKey,
  getCurrentFootballSeason,
} from "./config";
import {
  computeCompetitionRecords,
  computeForm,
  computeGoalTimingBuckets,
  computeOmOutcome,
  computeVenueSplit,
  getHeroAndSurroundingMatches,
  sortStandings,
} from "./analytics";
import { normalizeApiStatus } from "./dates";
import { getDemoClubInfo } from "./mock-provider";
import type {
  ClubInfo,
  CompetitionKey,
  CompetitionMeta,
  CupRoundItem,
  KnockoutRound,
  KnockoutTie,
  LineupPlayer,
  MatchDetail,
  MatchEvent,
  MatchEventType,
  MatchOutcome,
  MatchStatItem,
  MatchSummary,
  OverviewData,
  PlayerCompetitionStats,
  PlayerDetail,
  PlayerPositionGroup,
  PlayerSummary,
  StandingRow,
  StandingZone,
  StandingsBundle,
  StatsAnalytics,
  TeamLineup,
  TeamRef,
} from "./types";

interface ApiFootballResponse<T> {
  response: T;
  errors?: Record<string, string> | string[];
  paging?: { current: number; total: number };
}

interface ApiLeagueEntry {
  league: { id: number; name: string; type: string; logo?: string | null };
  country: { name: string };
  seasons: Array<{ year: number; current?: boolean }>;
}

interface ApiFixtureEntry {
  fixture: {
    id: number;
    referee?: string | null;
    date: string;
    venue?: { name?: string | null; city?: string | null };
    status: { short: string; elapsed?: number | null };
  };
  league: {
    id: number;
    name: string;
    country?: string;
    logo?: string | null;
    season: number;
    round: string;
  };
  teams: {
    home: { id: number; name: string; logo?: string | null };
    away: { id: number; name: string; logo?: string | null };
  };
  goals: { home: number | null; away: number | null };
  score: {
    halftime?: { home: number | null; away: number | null };
    penalty?: { home: number | null; away: number | null };
  };
  events?: Array<{
    time: { elapsed: number; extra?: number | null };
    team: { id: number; name: string };
    player: { name?: string | null };
    assist?: { name?: string | null };
    type: string;
    detail?: string | null;
  }>;
  lineups?: Array<{
    team: { id: number; name: string; logo?: string | null };
    formation?: string | null;
    coach?: { name?: string | null };
    startXI?: Array<{
      player: {
        id: number;
        name: string;
        number: number;
        pos?: string | null;
        grid?: string | null;
      };
    }>;
    substitutes?: Array<{
      player: {
        id: number;
        name: string;
        number: number;
        pos?: string | null;
        grid?: string | null;
      };
    }>;
  }>;
  statistics?: Array<{
    team: { id: number; name: string };
    statistics: Array<{ type: string; value: number | string | null }>;
  }>;
}

interface ApiStandingEntry {
  league: {
    id: number;
    name: string;
    logo?: string | null;
    season: number;
    standings: Array<
      Array<{
        rank: number;
        team: { id: number; name: string; logo?: string | null };
        points: number;
        goalsDiff: number;
        form?: string | null;
        description?: string | null;
        all: {
          played: number;
          win: number;
          draw: number;
          lose: number;
          goals: { for: number; against: number };
        };
        home?: {
          played: number;
          win: number;
          draw: number;
          lose: number;
          goals: { for: number; against: number };
        };
        away?: {
          played: number;
          win: number;
          draw: number;
          lose: number;
          goals: { for: number; against: number };
        };
      }>
    >;
  };
}

interface ApiPlayerEntry {
  player: {
    id: number;
    name: string;
    firstname?: string;
    lastname?: string;
    age?: number | null;
    nationality?: string | null;
    height?: string | null;
    photo?: string | null;
  };
  statistics: Array<{
    team: { id: number };
    league: { id: number; name: string };
    games: {
      appearences?: number | null;
      lineups?: number | null;
      minutes?: number | null;
      number?: number | null;
      position?: string | null;
      rating?: string | null;
    };
    shots?: { total?: number | null; on?: number | null };
    goals?: {
      total?: number | null;
      assists?: number | null;
      saves?: number | null;
    };
    passes?: { key?: number | null };
    cards?: { yellow?: number | null; red?: number | null };
  }>;
}

interface ApiSquadEntry {
  players: Array<{
    id: number;
    name: string;
    age: number;
    number: number | null;
    position: string;
    photo?: string | null;
  }>;
}

interface ApiTeamInfoEntry {
  team: {
    id: number;
    name: string;
    founded?: number | null;
    country?: string | null;
    logo?: string | null;
  };
  venue: {
    name?: string | null;
    address?: string | null;
    city?: string | null;
    capacity?: number | null;
    surface?: string | null;
  };
}

interface ApiCoachEntry {
  name: string;
  nationality?: string | null;
  career?: Array<{
    team: { id: number; name: string };
    start?: string | null;
    end?: string | null;
  }>;
}

async function apiFetch<T>(
  endpoint: string,
  params: Record<string, string | number>,
): Promise<ApiFootballResponse<T>> {
  const apiKey = getApiFootballKey();
  if (!apiKey) {
    throw new Error("FOOTBALL_API_KEY non configurée.");
  }

  const url = new URL(endpoint, DEFAULT_API_BASE_URL);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const res = await fetch(url.toString(), {
    headers: {
      "x-apisports-key": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`API-Football HTTP ${res.status}`);
  }

  const json = (await res.json()) as ApiFootballResponse<T>;
  const hasErrors =
    json.errors &&
    (Array.isArray(json.errors)
      ? json.errors.length > 0
      : Object.keys(json.errors).length > 0);
  if (hasErrors) {
    const message = Array.isArray(json.errors)
      ? json.errors.join("; ")
      : Object.values(json.errors ?? {}).join("; ");
    throw new Error(`API-Football: ${message}`);
  }

  return json;
}

export interface PlanSeasonRange {
  min: number;
  max: number;
}

export function parsePlanSeasonRange(message: string): PlanSeasonRange | null {
  const match = message.match(/from\s+(\d{4})\s+to\s+(\d{4})/i);
  if (!match) return null;
  const min = Number.parseInt(match[1] ?? "", 10);
  const max = Number.parseInt(match[2] ?? "", 10);
  if (Number.isNaN(min) || Number.isNaN(max) || min > max) return null;
  return { min, max };
}

function makeShortName(name: string): string {
  const clean = name
    .replace(/^Olympique\s+(de\s+|d')?/i, "")
    .replace(/^AS\s+|^RC\s+|^FC\s+|^SC\s+|^OGC\s+|^Stade\s+/i, "")
    .trim();
  if (name.toLowerCase().includes("marseille")) return "OM";
  if (name.toLowerCase().includes("paris saint")) return "PSG";
  if (name.toLowerCase().includes("lyon")) return "OL";
  if (clean.length <= 3) return clean.toUpperCase();
  return clean.slice(0, 3).toUpperCase();
}

function toTeamRef(team: { id: number; name: string; logo?: string | null }): TeamRef {
  const isOm = team.id === OM_TEAM_ID;
  return {
    id: team.id,
    name: team.name,
    shortName: isOm ? "OM" : makeShortName(team.name),
    logo: team.logo ?? null,
    primaryColor: isOm ? "#009FE3" : "#475569",
    secondaryColor: isOm ? "#F8FAFC" : "#1E293B",
    isOm,
  };
}

function classifyCompetitionKey(leagueId: number): CompetitionKey {
  if (leagueId === LIGUE1_LEAGUE_ID) return "ligue1";
  if (leagueId === COUPE_DE_FRANCE_ID) return "coupe_de_france";
  if ((EUROPEAN_LEAGUE_IDS as readonly number[]).includes(leagueId)) {
    return "europe";
  }
  return "other";
}

function toCompetitionMeta(league: {
  id: number;
  name: string;
  logo?: string | null;
  country?: string;
}): CompetitionMeta {
  const key = classifyCompetitionKey(league.id);
  const shortName =
    key === "ligue1"
      ? "Ligue 1"
      : key === "coupe_de_france"
        ? "Coupe de France"
        : league.id === 2
          ? "LDC"
          : league.id === 3
            ? "Europa"
            : league.id === 848
              ? "Conference"
              : league.name;
  return {
    id: league.id,
    key,
    name: league.name,
    shortName,
    logo: league.logo ?? null,
    country: league.country,
    type:
      key === "ligue1"
        ? "league"
        : key === "europe"
          ? "europe_league_phase"
          : "cup",
  };
}

function mapPositionGroup(pos?: string | null): PlayerPositionGroup {
  const p = (pos ?? "").toLowerCase();
  if (p.startsWith("g")) return "Goalkeeper";
  if (p.startsWith("d")) return "Defender";
  if (p.startsWith("m")) return "Midfielder";
  return "Attacker";
}

function mapPositionLabel(pos: PlayerPositionGroup): string {
  switch (pos) {
    case "Goalkeeper":
      return "Gardien";
    case "Defender":
      return "Défenseur";
    case "Midfielder":
      return "Milieu";
    case "Attacker":
      return "Attaquant";
  }
}

function mapEventType(type: string, detail?: string | null): MatchEventType {
  const t = type.toLowerCase();
  const d = (detail ?? "").toLowerCase();
  if (t === "goal") {
    if (d.includes("own")) return "own_goal";
    if (d.includes("missed")) return "missed_penalty";
    if (d.includes("penalty")) return "penalty";
    return "goal";
  }
  if (t === "card") {
    if (d.includes("red")) return "red_card";
    if (d.includes("second yellow")) return "second_yellow";
    return "yellow_card";
  }
  if (t === "subst") return "substitution";
  return "var";
}

function mapFixtureToSummary(entry: ApiFixtureEntry): MatchSummary {
  const isHome = entry.teams.home.id === OM_TEAM_ID;
  const status = normalizeApiStatus(
    entry.fixture.status.short,
    entry.fixture.status.elapsed,
  );
  const summary: MatchSummary = {
    id: entry.fixture.id,
    dateUtc: entry.fixture.date,
    season: entry.league.season,
    competition: toCompetitionMeta(entry.league),
    round: entry.league.round,
    venue: entry.fixture.venue?.name || (isHome ? "CEPAC Vélodrome" : "Stade adverse"),
    city: entry.fixture.venue?.city ?? null,
    referee: entry.fixture.referee ?? null,
    isHome,
    homeTeam: toTeamRef(entry.teams.home),
    awayTeam: toTeamRef(entry.teams.away),
    score: {
      home: entry.goals.home,
      away: entry.goals.away,
      halftimeHome: entry.score.halftime?.home ?? null,
      halftimeAway: entry.score.halftime?.away ?? null,
      penaltiesHome: entry.score.penalty?.home ?? null,
      penaltiesAway: entry.score.penalty?.away ?? null,
    },
    status,
  };
  summary.omOutcome = computeOmOutcome(summary);
  return summary;
}

function mapStandingZone(
  key: CompetitionKey,
  rank: number,
  description?: string | null,
): StandingZone {
  const d = (description ?? "").toLowerCase();
  if (key === "europe") {
    if (rank <= 8 || d.includes("1/8")) return "direct_r16";
    if (rank <= 24 || d.includes("play-off")) return "knockout_playoff";
    return "eliminated";
  }
  if (key === "ligue1") {
    if (rank <= 3) return "ucl";
    if (rank === 4) return "ucl_playoff";
    if (rank === 5) return "uel";
    if (rank === 6) return "uecl";
    if (rank === 16) return "relegation_playoff";
    if (rank >= 17) return "relegation";
  }
  return "none";
}

function parseFormString(form?: string | null): MatchOutcome[] {
  if (!form) return [];
  return form
    .toUpperCase()
    .split("")
    .filter((c): c is MatchOutcome => c === "W" || c === "D" || c === "L")
    .slice(-5);
}

function mapLineup(raw?: NonNullable<ApiFixtureEntry["lineups"]>[number]): TeamLineup | null {
  if (!raw) return null;
  const toPlayer = (p: {
    id: number;
    name: string;
    number: number;
    pos?: string | null;
    grid?: string | null;
  }): LineupPlayer => ({
    id: p.id,
    name: p.name,
    number: p.number,
    position: mapPositionGroup(p.pos),
    grid: p.grid ?? null,
  });

  return {
    team: toTeamRef(raw.team),
    formation: raw.formation || "4-3-3",
    coach: raw.coach?.name || "Non communiqué",
    startXI: (raw.startXI ?? []).map((x) => toPlayer(x.player)),
    substitutes: (raw.substitutes ?? []).map((x) => toPlayer(x.player)),
  };
}

function mapStatistics(
  stats: ApiFixtureEntry["statistics"],
  homeId: number,
  awayId: number,
): MatchStatItem[] {
  if (!stats || stats.length < 2) return [];
  const homeStats = stats.find((s) => s.team.id === homeId)?.statistics ?? [];
  const awayStats = stats.find((s) => s.team.id === awayId)?.statistics ?? [];

  const mappings: Array<{ apiType: string; key: string; label: string; unit?: "%" | "xg" | "" }> = [
    { apiType: "Ball Possession", key: "possession", label: "Possession", unit: "%" },
    { apiType: "expected_goals", key: "xg", label: "Expected Goals (xG)", unit: "xg" },
    { apiType: "Total Shots", key: "shots", label: "Tirs totaux" },
    { apiType: "Shots on Goal", key: "shots_on_target", label: "Tirs cadrés" },
    { apiType: "Corner Kicks", key: "corners", label: "Corners" },
    { apiType: "Fouls", key: "fouls", label: "Fautes" },
    { apiType: "Yellow Cards", key: "yellow_cards", label: "Cartons jaunes" },
    { apiType: "Red Cards", key: "red_cards", label: "Cartons rouges" },
    { apiType: "Total passes", key: "passes", label: "Passes totales" },
    { apiType: "Passes %", key: "passes_pct", label: "Précision de passes", unit: "%" },
  ];

  const items: MatchStatItem[] = [];
  for (const m of mappings) {
    const hVal = homeStats.find((x) => x.type === m.apiType)?.value ?? null;
    const aVal = awayStats.find((x) => x.type === m.apiType)?.value ?? null;
    const unavailable = hVal === null && aVal === null;
    const cleanVal = (v: number | string | null): number | string | null => {
      if (typeof v === "string" && v.endsWith("%")) {
        const parsed = Number.parseFloat(v.replace("%", ""));
        return Number.isNaN(parsed) ? v : parsed;
      }
      return v;
    };
    items.push({
      key: m.key,
      label: m.label,
      homeValue: cleanVal(hVal),
      awayValue: cleanVal(aVal),
      unit: m.unit ?? "",
      isUnavailable: unavailable,
    });
  }
  return items;
}

export async function fetchApiCompetitions(season: number): Promise<{
  competitions: CompetitionMeta[];
  availableSeasons: number[];
}> {
  const res = await apiFetch<ApiLeagueEntry[]>("/leagues", {
    team: OM_TEAM_ID,
    season,
  });

  const seasonSet = new Set<number>([season, getCurrentFootballSeason()]);
  const comps: CompetitionMeta[] = [];

  for (const entry of res.response) {
    for (const s of entry.seasons ?? []) {
      seasonSet.add(s.year);
    }
    const key = classifyCompetitionKey(entry.league.id);
    if (key !== "other") {
      comps.push(
        toCompetitionMeta({
          id: entry.league.id,
          name: entry.league.name,
          logo: entry.league.logo,
          country: entry.country?.name,
        }),
      );
    }
  }

  const order: CompetitionKey[] = ["ligue1", "europe", "coupe_de_france", "other"];
  comps.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

  return {
    competitions: comps,
    availableSeasons: [...seasonSet].sort((a, b) => b - a).slice(0, 4),
  };
}

export async function fetchApiMatches(season: number): Promise<MatchSummary[]> {
  const res = await apiFetch<ApiFixtureEntry[]>("/fixtures", {
    team: OM_TEAM_ID,
    season,
  });

  return res.response
    .map(mapFixtureToSummary)
    .sort((a, b) => new Date(a.dateUtc).getTime() - new Date(b.dateUtc).getTime());
}

export async function fetchApiMatchDetail(matchId: number): Promise<MatchDetail | null> {
  const res = await apiFetch<ApiFixtureEntry[]>("/fixtures", { id: matchId });
  const entry = res.response[0];
  if (!entry) return null;

  const summary = mapFixtureToSummary(entry);
  const events: MatchEvent[] = (entry.events ?? []).map((e, idx) => ({
    id: `ev-${matchId}-${idx}`,
    minute: e.time.elapsed,
    extraMinute: e.time.extra ?? null,
    type: mapEventType(e.type, e.detail),
    teamId: e.team.id,
    isOm: e.team.id === OM_TEAM_ID,
    playerName: e.player.name || "Inconnu",
    assistOrOutName: e.assist?.name ?? null,
    detail: e.detail || e.type,
  }));

  const homeLineupRaw = entry.lineups?.find((l) => l.team.id === entry.teams.home.id);
  const awayLineupRaw = entry.lineups?.find((l) => l.team.id === entry.teams.away.id);

  const oppId = summary.isHome ? summary.awayTeam.id : summary.homeTeam.id;
  let h2hMatches: MatchSummary[] = [];
  let omWins = 0;
  let draws = 0;
  let opponentWins = 0;

  try {
    const h2hRes = await apiFetch<ApiFixtureEntry[]>("/fixtures/headtohead", {
      h2h: `${OM_TEAM_ID}-${oppId}`,
      last: 6,
    });
    h2hMatches = h2hRes.response
      .map(mapFixtureToSummary)
      .sort((a, b) => new Date(b.dateUtc).getTime() - new Date(a.dateUtc).getTime());
    for (const m of h2hMatches) {
      if (m.omOutcome === "W") omWins += 1;
      else if (m.omOutcome === "D") draws += 1;
      else if (m.omOutcome === "L") opponentWins += 1;
    }
  } catch {
    // Non-fatal: H2H unavailable
  }

  return {
    ...summary,
    events,
    lineups: {
      home: mapLineup(homeLineupRaw),
      away: mapLineup(awayLineupRaw),
    },
    statistics: mapStatistics(entry.statistics, summary.homeTeam.id, summary.awayTeam.id),
    h2h: {
      omWins,
      draws,
      opponentWins,
      matches: h2hMatches,
    },
  };
}

function buildKnockoutRounds(fixtures: ApiFixtureEntry[]): KnockoutRound[] {
  const knockout = fixtures.filter((f) => {
    const r = f.league.round.toLowerCase();
    return (
      r.includes("final") ||
      r.includes("round of") ||
      r.includes("knockout") ||
      r.includes("play-off") ||
      r.includes("32") ||
      r.includes("16") ||
      r.includes("8") ||
      r.includes("semi") ||
      r.includes("quarter")
    );
  });

  const groups = new Map<string, KnockoutTie[]>();
  for (const f of knockout) {
    const list = groups.get(f.league.round) ?? [];
    const status = normalizeApiStatus(f.fixture.status.short, f.fixture.status.elapsed);
    const hasScore = f.goals.home !== null && f.goals.away !== null;
    const winnerId =
      hasScore && f.goals.home !== f.goals.away
        ? (f.goals.home ?? 0) > (f.goals.away ?? 0)
          ? f.teams.home.id
          : f.teams.away.id
        : null;
    list.push({
      id: `tie-${f.fixture.id}`,
      round: f.league.round,
      homeTeam: toTeamRef(f.teams.home),
      awayTeam: toTeamRef(f.teams.away),
      scoreText: hasScore ? `${f.goals.home} - ${f.goals.away}` : "À venir",
      winnerId,
      dateUtc: f.fixture.date,
      status: status.code,
      matchId: f.fixture.id,
    });
    groups.set(f.league.round, list);
  }

  return [...groups.entries()].map(([name, ties]) => ({
    key: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name,
    ties: ties.slice(0, 8),
  }));
}

export async function fetchApiStandings(
  season: number,
  competitions: CompetitionMeta[],
): Promise<StandingsBundle> {
  const result: StandingsBundle = {
    ligue1: null,
    europe: null,
    coupeDeFrance: null,
  };

  const l1Comp = competitions.find((c) => c.key === "ligue1") ?? {
    id: LIGUE1_LEAGUE_ID,
    key: "ligue1" as const,
    name: "Ligue 1",
    shortName: "Ligue 1",
    type: "league" as const,
  };

  try {
    const l1Res = await apiFetch<ApiStandingEntry[]>("/standings", {
      league: l1Comp.id,
      season,
    });
    const rawTable = l1Res.response[0]?.league.standings[0] ?? [];
    const buildSplit = (mode: "all" | "home" | "away"): StandingRow[] =>
      sortStandings(
        rawTable.map((row) => {
          const stat = mode === "all" ? row.all : (row[mode] ?? row.all);
          return {
            rank: row.rank,
            team: toTeamRef(row.team),
            played: stat.played,
            won: stat.win,
            drawn: stat.draw,
            lost: stat.lose,
            goalsFor: stat.goals.for,
            goalsAgainst: stat.goals.against,
            goalDiff: stat.goals.for - stat.goals.against,
            points: mode === "all" ? row.points : stat.win * 3 + stat.draw,
            form: parseFormString(row.form),
            zone: mapStandingZone("ligue1", row.rank, row.description),
            description: row.description ?? null,
          };
        }),
      );

    result.ligue1 = {
      competition: l1Comp,
      split: {
        all: buildSplit("all"),
        home: buildSplit("home"),
        away: buildSplit("away"),
      },
    };
  } catch {
    result.ligue1 = null;
  }

  const euComp = competitions.find((c) => c.key === "europe");
  if (euComp) {
    try {
      const euRes = await apiFetch<ApiStandingEntry[]>("/standings", {
        league: euComp.id,
        season,
      });
      const rawTable = euRes.response[0]?.league.standings[0] ?? [];
      const table: StandingRow[] = rawTable.map((row) => ({
        rank: row.rank,
        team: toTeamRef(row.team),
        played: row.all.played,
        won: row.all.win,
        drawn: row.all.draw,
        lost: row.all.lose,
        goalsFor: row.all.goals.for,
        goalsAgainst: row.all.goals.against,
        goalDiff: row.goalsDiff,
        points: row.points,
        form: parseFormString(row.form),
        zone: mapStandingZone("europe", row.rank, row.description),
        description: row.description ?? null,
      }));
      let knockoutRounds: KnockoutRound[] = [];
      try {
        const euFixtures = await apiFetch<ApiFixtureEntry[]>("/fixtures", {
          league: euComp.id,
          season,
        });
        knockoutRounds = buildKnockoutRounds(euFixtures.response);
      } catch {
        knockoutRounds = [];
      }
      result.europe = {
        competition: euComp,
        format: table.length >= 24 ? "league_phase" : "groups",
        table,
        knockoutRounds,
      };
    } catch {
      result.europe = null;
    }
  }

  const cdfComp = competitions.find((c) => c.key === "coupe_de_france");
  if (cdfComp) {
    try {
      const cdfRes = await apiFetch<ApiFixtureEntry[]>("/fixtures", {
        league: cdfComp.id,
        season,
      });
      const omFixtures = cdfRes.response
        .filter((f) => f.teams.home.id === OM_TEAM_ID || f.teams.away.id === OM_TEAM_ID)
        .sort((a, b) => new Date(a.fixture.date).getTime() - new Date(b.fixture.date).getTime());

      const omPath: CupRoundItem[] = omFixtures.map((f) => {
        const summary = mapFixtureToSummary(f);
        const opp = summary.isHome ? summary.awayTeam : summary.homeTeam;
        const hasScore = summary.score.home !== null && summary.score.away !== null;
        return {
          round: summary.round,
          matchId: summary.id,
          opponent: opp,
          isHome: summary.isHome,
          dateUtc: summary.dateUtc,
          scoreText: hasScore ? `${summary.score.home} - ${summary.score.away}` : "À venir",
          status: summary.status.code,
          outcome: summary.omOutcome ?? null,
        };
      });

      result.coupeDeFrance = {
        competition: cdfComp,
        omPath,
        knockoutRounds: buildKnockoutRounds(cdfRes.response),
      };
    } catch {
      result.coupeDeFrance = null;
    }
  }

  return result;
}

export async function fetchApiSquad(season: number): Promise<PlayerSummary[]> {
  const playersById = new Map<number, PlayerSummary>();

  // Cap at 3 pages to protect free API quota (~100 req/day)
  for (let page = 1; page <= 3; page += 1) {
    const res = await apiFetch<ApiPlayerEntry[]>("/players", {
      team: OM_TEAM_ID,
      season,
      page,
    });

    for (const entry of res.response) {
      const teamStats = entry.statistics.filter((s) => s.team.id === OM_TEAM_ID);
      if (teamStats.length === 0) continue;

      const primaryPos = mapPositionGroup(teamStats[0]?.games.position);
      const byCompetition: PlayerCompetitionStats[] = teamStats.map((s) => ({
        competitionKey: classifyCompetitionKey(s.league.id),
        competitionName: s.league.name,
        appearances: s.games.appearences ?? 0,
        starts: s.games.lineups ?? 0,
        minutes: s.games.minutes ?? 0,
        goals: s.goals?.total ?? 0,
        assists: s.goals?.assists ?? 0,
        shots: s.shots?.total ?? 0,
        shotsOnTarget: s.shots?.on ?? 0,
        keyPasses: s.passes?.key ?? 0,
        yellowCards: s.cards?.yellow ?? 0,
        redCards: s.cards?.red ?? 0,
        rating: s.games.rating ? Number(Number.parseFloat(s.games.rating).toFixed(2)) : null,
        saves: s.goals?.saves ?? null,
      }));

      const totalMinutes = byCompetition.reduce((acc, s) => acc + s.minutes, 0);
      const rated = byCompetition.filter((s) => s.rating !== null);
      const avgRating =
        rated.length > 0
          ? Number(
              (rated.reduce((acc, s) => acc + (s.rating ?? 0), 0) / rated.length).toFixed(2),
            )
          : null;

      const nameParts = entry.player.name.split(" ");
      playersById.set(entry.player.id, {
        id: entry.player.id,
        name: entry.player.name,
        shortName: nameParts[nameParts.length - 1] || entry.player.name,
        number: teamStats[0]?.games.number ?? 0,
        position: primaryPos,
        positionLabel: mapPositionLabel(primaryPos),
        nationality: entry.player.nationality || "—",
        age: entry.player.age ?? 0,
        height: entry.player.height ?? null,
        photo: entry.player.photo ?? null,
        totals: {
          appearances: byCompetition.reduce((acc, s) => acc + s.appearances, 0),
          starts: byCompetition.reduce((acc, s) => acc + s.starts, 0),
          minutes: totalMinutes,
          goals: byCompetition.reduce((acc, s) => acc + s.goals, 0),
          assists: byCompetition.reduce((acc, s) => acc + s.assists, 0),
          shots: byCompetition.reduce((acc, s) => acc + s.shots, 0),
          shotsOnTarget: byCompetition.reduce((acc, s) => acc + s.shotsOnTarget, 0),
          keyPasses: byCompetition.reduce((acc, s) => acc + s.keyPasses, 0),
          yellowCards: byCompetition.reduce((acc, s) => acc + s.yellowCards, 0),
          redCards: byCompetition.reduce((acc, s) => acc + s.redCards, 0),
          rating: avgRating,
          saves: byCompetition.reduce((acc, s) => acc + (s.saves ?? 0), 0) || null,
        },
        byCompetition,
      });
    }

    const totalPages = res.paging?.total ?? 1;
    if (page >= totalPages) break;
  }

  // Fill jersey numbers if missing via /players/squads (1 extra request)
  try {
    const squadRes = await apiFetch<ApiSquadEntry[]>("/players/squads", {
      team: OM_TEAM_ID,
    });
    for (const p of squadRes.response[0]?.players ?? []) {
      const existing = playersById.get(p.id);
      if (existing && (!existing.number || existing.number === 0) && p.number) {
        existing.number = p.number;
      }
    }
  } catch {
    // Optional enrichment
  }

  return [...playersById.values()].sort((a, b) => b.totals.minutes - a.totals.minutes);
}

export async function fetchApiClubInfo(
  season: number,
  standings: StandingsBundle,
): Promise<ClubInfo> {
  const base = getDemoClubInfo(season);
  try {
    const [teamRes, coachRes] = await Promise.all([
      apiFetch<ApiTeamInfoEntry[]>("/teams", { id: OM_TEAM_ID }),
      apiFetch<ApiCoachEntry[]>("/coachs", { team: OM_TEAM_ID }),
    ]);
    const t = teamRes.response[0];
    const currentCoach =
      coachRes.response.find((c) =>
        c.career?.some((job) => job.team.id === OM_TEAM_ID && !job.end),
      ) ?? coachRes.response[0];

    const omL1 = standings.ligue1?.split.all.find((r) => r.team.id === OM_TEAM_ID);

    return {
      ...base,
      team: t ? toTeamRef(t.team) : base.team,
      founded: t?.team.founded ?? base.founded,
      country: t?.team.country ?? base.country,
      city: t?.venue.city ?? base.city,
      stadium: {
        name: t?.venue.name ?? base.stadium.name,
        capacity: t?.venue.capacity ?? base.stadium.capacity,
        address: t?.venue.address ?? base.stadium.address,
        surface: t?.venue.surface ?? base.stadium.surface,
      },
      coach: currentCoach
        ? {
            name: currentCoach.name,
            nationality: currentCoach.nationality ?? base.coach.nationality,
            since:
              currentCoach.career?.find((job) => job.team.id === OM_TEAM_ID)?.start ??
              base.coach.since,
          }
        : base.coach,
      seasonSnapshot: {
        rankLigue1: omL1?.rank ?? null,
        europeStatus: standings.europe
          ? `Engagé en ${standings.europe.competition.shortName}`
          : null,
        cupStatus: standings.coupeDeFrance
          ? `${standings.coupeDeFrance.omPath.length} tour(s)`
          : null,
      },
    };
  } catch {
    return base;
  }
}

export function buildOverviewFromApi(
  matches: MatchSummary[],
  standings: StandingsBundle,
  squad: PlayerSummary[],
): OverviewData {
  const { heroMatch, lastResult, upcomingMatches } = getHeroAndSurroundingMatches(matches);
  const recentForm = computeForm(matches, 10, "all");
  const allL1 = standings.ligue1?.split.all ?? [];
  const omIdx = allL1.findIndex((r) => r.team.id === OM_TEAM_ID);
  const start = Math.max(0, Math.min(omIdx - 2, allL1.length - 5));
  const ligue1Snippet = omIdx >= 0 ? allL1.slice(start, start + 5) : allL1.slice(0, 5);

  return {
    heroMatch,
    lastResult,
    recentForm,
    upcomingMatches,
    ligue1Snippet,
    omRankLigue1: omIdx >= 0 ? (allL1[omIdx]?.rank ?? null) : null,
    topScorers: [...squad].sort((a, b) => b.totals.goals - a.totals.goals).slice(0, 3),
    topAssists: [...squad].sort((a, b) => b.totals.assists - a.totals.assists).slice(0, 3),
  };
}

export function buildStatsFromApi(
  matches: MatchSummary[],
  squad: PlayerSummary[],
): StatsAnalytics {
  const records = computeCompetitionRecords(matches);
  const venueSplit = computeVenueSplit(matches);
  const goalTiming = computeGoalTimingBuckets([]);

  const l1Finished = matches
    .filter((m) => m.competition.key === "ligue1" && m.status.code === "FINISHED")
    .sort((a, b) => new Date(a.dateUtc).getTime() - new Date(b.dateUtc).getTime());

  let pts = 0;
  const rankEvolution = l1Finished.map((m, i) => {
    if (m.omOutcome === "W") pts += 3;
    else if (m.omOutcome === "D") pts += 1;
    const approxRank = Math.max(1, Math.min(18, 12 - Math.round((pts - (i + 1) * 1.2) / 1.8)));
    return {
      round: `J${i + 1}`,
      roundNumber: i + 1,
      rank: approxRank,
      points: pts,
      opponent: m.isHome ? m.awayTeam.shortName : m.homeTeam.shortName,
      result: `${m.score.home ?? 0}-${m.score.away ?? 0}`,
    };
  });

  return {
    records,
    venueSplit,
    goalTiming,
    rankEvolution,
    topScorers: [...squad].sort((a, b) => b.totals.goals - a.totals.goals).slice(0, 6),
    topAssists: [...squad].sort((a, b) => b.totals.assists - a.totals.assists).slice(0, 6),
    mostPlayed: [...squad].sort((a, b) => b.totals.minutes - a.totals.minutes).slice(0, 6),
  };
}

export function buildPlayerDetailFromApi(
  playerId: number,
  squad: PlayerSummary[],
): PlayerDetail | null {
  const player = squad.find((p) => p.id === playerId);
  if (!player) return null;
  const peers = squad.filter((p) => p.id !== playerId);
  return {
    player,
    peers,
    recentHighlights: [],
  };
}
