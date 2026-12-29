import {
  buildHeroMatchContext,
  computeCompetitionRecords,
  computeForm,
  computeHalftimeGoalBuckets,
  computeOmOutcome,
  computeVenueSplit,
  getHeroAndSurroundingMatches,
  sortStandings,
} from "./analytics";
import {
  FOOTBALL_DATA_BASE_URL,
  OM_FOOTBALL_DATA_TEAM_ID,
  getCurrentFootballSeason,
  getFootballDataApiKey,
} from "./config";
import { getDemoClubInfo } from "./mock-provider";
import type {
  ClubInfo,
  CompetitionKey,
  CompetitionMeta,
  MatchDetail,
  MatchOutcome,
  MatchStatusCode,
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
  TeamRef,
} from "./types";

interface FdTeamRef {
  id: number;
  name: string;
  shortName?: string | null;
  tla?: string | null;
  crest?: string | null;
}

interface FdCompetitionRef {
  id: number;
  name: string;
  code?: string | null;
  type?: string | null;
  emblem?: string | null;
}

interface FdMatch {
  id: number;
  utcDate: string;
  status: string;
  minute?: number | null;
  matchday?: number | null;
  stage?: string | null;
  venue?: string | null;
  competition: FdCompetitionRef;
  season?: { startDate?: string | null };
  homeTeam: FdTeamRef;
  awayTeam: FdTeamRef;
  score?: {
    winner?: string | null;
    duration?: string | null;
    fullTime?: { home: number | null; away: number | null };
    halfTime?: { home: number | null; away: number | null };
    penalties?: { home: number | null; away: number | null };
  };
  referees?: Array<{ name: string; type?: string }>;
}

interface FdTeamResponse extends FdTeamRef {
  address?: string | null;
  founded?: number | null;
  clubColors?: string | null;
  venue?: string | null;
  area?: { name?: string | null };
  runningCompetitions?: FdCompetitionRef[];
  coach?: {
    name?: string | null;
    nationality?: string | null;
    contract?: { start?: string | null };
  } | null;
  squad?: Array<{
    id: number;
    name: string;
    position?: string | null;
    dateOfBirth?: string | null;
    nationality?: string | null;
    shirtNumber?: number | null;
  }>;
}

interface FdStandingsResponse {
  competition: FdCompetitionRef;
  standings: Array<{
    stage?: string;
    type: "TOTAL" | "HOME" | "AWAY";
    table: Array<{
      position: number;
      team: FdTeamRef;
      playedGames: number;
      form?: string | null;
      won: number;
      draw: number;
      lost: number;
      points: number;
      goalsFor: number;
      goalsAgainst: number;
      goalDifference: number;
    }>;
  }>;
}

interface FdScorersResponse {
  competition: FdCompetitionRef;
  scorers: Array<{
    player: {
      id: number;
      name: string;
      position?: string | null;
      dateOfBirth?: string | null;
      nationality?: string | null;
      shirtNumber?: number | null;
    };
    team: FdTeamRef;
    playedMatches?: number | null;
    goals?: number | null;
    assists?: number | null;
    penalties?: number | null;
  }>;
}

interface FdH2HResponse {
  matches?: FdMatch[];
}

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

async function fdFetch<T>(
  path: string,
  params?: Record<string, string | number>,
  options?: { revalidateSeconds?: number; forceRefresh?: boolean },
): Promise<T> {
  const token = getFootballDataApiKey();
  if (!token) {
    throw new Error("FOOTBALL_DATA_API_KEY non configurée.");
  }

  const base = FOOTBALL_DATA_BASE_URL.endsWith("/")
    ? FOOTBALL_DATA_BASE_URL
    : `${FOOTBALL_DATA_BASE_URL}/`;
  const url = new URL(path.replace(/^\/+/, ""), base);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }
  }

  const init: NextFetchInit = {
    headers: {
      "X-Auth-Token": token,
      Accept: "application/json",
    },
    ...(options?.forceRefresh
      ? { cache: "no-store" as const }
      : { next: { revalidate: options?.revalidateSeconds ?? 1800 } }),
  };

  let res = await fetch(url.toString(), init);

  if (res.status === 429) {
    const retryAfterHeader = res.headers.get("retry-after");
    const retryAfterSeconds = retryAfterHeader
      ? Number.parseInt(retryAfterHeader, 10)
      : Number.NaN;
    if (
      Number.isInteger(retryAfterSeconds) &&
      retryAfterSeconds >= 1 &&
      retryAfterSeconds <= 3
    ) {
      await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000));
      res = await fetch(url.toString(), init);
    }
  }

  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) detail = ` — ${body.message}`;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(`football-data.org HTTP ${res.status}${detail}`);
  }

  return (await res.json()) as T;
}

export function mapFdStatus(
  status: string,
  minute?: number | null,
): {
  code: MatchStatusCode;
  label: string;
  shortApiCode: string;
  isLive: boolean;
  minute: number | null;
} {
  const upper = (status || "SCHEDULED").toUpperCase();
  const safeMinute =
    typeof minute === "number" && Number.isFinite(minute) ? minute : null;

  switch (upper) {
    case "IN_PLAY":
    case "LIVE":
      return {
        code: "LIVE",
        label: safeMinute !== null ? `En direct · ${safeMinute}'` : "En direct",
        shortApiCode: upper,
        isLive: true,
        minute: safeMinute,
      };
    case "PAUSED":
      return {
        code: "HALFTIME",
        label: "Mi-temps",
        shortApiCode: "HT",
        isLive: true,
        minute: 45,
      };
    case "EXTRA_TIME":
      return {
        code: "EXTRA_TIME",
        label:
          safeMinute !== null ? `Prolongations · ${safeMinute}'` : "Prolongations",
        shortApiCode: "ET",
        isLive: true,
        minute: safeMinute,
      };
    case "PENALTY_SHOOTOUT":
      return {
        code: "PENALTIES",
        label: "Tirs au but",
        shortApiCode: "P",
        isLive: true,
        minute: 120,
      };
    case "FINISHED":
    case "AWARDED":
      return {
        code: "FINISHED",
        label: "Terminé",
        shortApiCode: "FT",
        isLive: false,
        minute: 90,
      };
    case "POSTPONED":
    case "SUSPENDED":
      return {
        code: "POSTPONED",
        label: upper === "SUSPENDED" ? "Suspendu" : "Reporté",
        shortApiCode: "PST",
        isLive: false,
        minute: null,
      };
    case "CANCELLED":
      return {
        code: "CANCELLED",
        label: "Annulé",
        shortApiCode: "CANC",
        isLive: false,
        minute: null,
      };
    case "TIMED":
    case "SCHEDULED":
    default:
      return {
        code: "UPCOMING",
        label: upper === "TIMED" ? "À venir" : "Programmé",
        shortApiCode: "NS",
        isLive: false,
        minute: null,
      };
  }
}

export function mapFdPosition(position?: string | null): {
  group: PlayerPositionGroup;
  label: string;
} {
  const p = (position ?? "").toLowerCase();
  if (p.includes("goalkeeper") || p.includes("keeper")) {
    return { group: "Goalkeeper", label: "Gardien" };
  }
  if (p.includes("midfield")) {
    if (p.includes("defensive")) return { group: "Midfielder", label: "Milieu défensif" };
    if (p.includes("attacking")) return { group: "Midfielder", label: "Milieu offensif" };
    return { group: "Midfielder", label: "Milieu" };
  }
  if (p.includes("back") || p.includes("defen")) {
    if (p.includes("left")) return { group: "Defender", label: "Latéral gauche" };
    if (p.includes("right")) return { group: "Defender", label: "Latéral droit" };
    if (p.includes("centre") || p.includes("center")) {
      return { group: "Defender", label: "Défenseur central" };
    }
    return { group: "Defender", label: "Défenseur" };
  }
  if (p.includes("winger")) {
    return { group: "Attacker", label: p.includes("left") ? "Ailier gauche" : "Ailier droit" };
  }
  if (p.includes("forward") || p.includes("striker")) {
    return { group: "Attacker", label: "Avant-centre" };
  }
  return { group: "Attacker", label: "Attaquant" };
}

export function parseFdForm(form?: string | null): MatchOutcome[] {
  if (!form) return [];
  const raw = form.includes(",") ? form.split(",") : form.split("");
  return raw
    .map((x) => x.trim().toUpperCase())
    .filter((x): x is MatchOutcome => x === "W" || x === "D" || x === "L")
    .slice(-5);
}

function classifyFdCompetitionKey(code?: string | null, name?: string | null): CompetitionKey {
  const c = (code ?? "").toUpperCase();
  const n = (name ?? "").toLowerCase();
  if (c === "FL1" || n.includes("ligue 1")) return "ligue1";
  if (
    c === "CL" ||
    c === "EL" ||
    c === "ECL" ||
    n.includes("champions league") ||
    n.includes("europa") ||
    n.includes("conference")
  ) {
    return "europe";
  }
  if (n.includes("coupe de france") || c === "CDF") return "coupe_de_france";
  return "other";
}

function toCompetitionMeta(comp: FdCompetitionRef): CompetitionMeta {
  const key = classifyFdCompetitionKey(comp.code, comp.name);
  const c = (comp.code ?? "").toUpperCase();
  const shortName =
    key === "ligue1"
      ? "Ligue 1"
      : c === "CL"
        ? "LDC"
        : c === "EL"
          ? "Europa"
          : c === "ECL"
            ? "Conference"
            : key === "coupe_de_france"
              ? "CdF"
              : comp.name;

  return {
    id: comp.id,
    key,
    name: comp.name,
    shortName,
    logo: comp.emblem ?? null,
    type:
      key === "ligue1"
        ? "league"
        : key === "europe"
          ? "europe_league_phase"
          : "cup",
  };
}

function toTeamRef(team: FdTeamRef): TeamRef {
  const isOm = team.id === OM_FOOTBALL_DATA_TEAM_ID;
  const fallbackShort = (team.tla || team.shortName || team.name)
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase();
  return {
    id: team.id,
    name: team.name,
    shortName: isOm ? "OM" : team.tla || fallbackShort,
    logo: team.crest ?? null,
    primaryColor: isOm ? "#009FE3" : "#475569",
    secondaryColor: isOm ? "#F8FAFC" : "#1E293B",
    isOm,
  };
}

function mapFdStageLabel(stage?: string | null, matchday?: number | null): string {
  if (typeof matchday === "number" && matchday > 0) {
    return `Journée ${matchday}`;
  }
  switch ((stage ?? "").toUpperCase()) {
    case "LEAGUE_STAGE":
      return "Phase de ligue";
    case "PLAYOFFS":
      return "Barrages";
    case "LAST_16":
      return "Huitièmes de finale";
    case "QUARTER_FINALS":
      return "Quarts de finale";
    case "SEMI_FINALS":
      return "Demi-finales";
    case "FINAL":
      return "Finale";
    default:
      return stage || "Match officiel";
  }
}

function mapStandingZone(key: CompetitionKey, rank: number): StandingZone {
  if (key === "europe") {
    if (rank <= 8) return "direct_r16";
    if (rank <= 24) return "knockout_playoff";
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

function computeAgeFromDob(dob?: string | null): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const mDiff = now.getUTCMonth() - birth.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

function mapFdMatchToSummary(m: FdMatch, fallbackSeason: number): MatchSummary {
  const isHome = m.homeTeam.id === OM_FOOTBALL_DATA_TEAM_ID;
  const seasonYear = m.season?.startDate
    ? Number.parseInt(m.season.startDate.slice(0, 4), 10) || fallbackSeason
    : fallbackSeason;
  const mainRef =
    m.referees?.find((r) => r.type === "REFEREE")?.name ??
    m.referees?.[0]?.name ??
    null;

  const summary: MatchSummary = {
    id: m.id,
    dateUtc: m.utcDate,
    season: seasonYear,
    competition: toCompetitionMeta(m.competition),
    round: mapFdStageLabel(m.stage, m.matchday),
    roundNumber: m.matchday ?? null,
    venue: m.venue || (isHome ? "CEPAC Vélodrome" : "Stade adverse"),
    city: isHome ? "Marseille" : null,
    referee: mainRef,
    isHome,
    homeTeam: toTeamRef(m.homeTeam),
    awayTeam: toTeamRef(m.awayTeam),
    score: {
      home: m.score?.fullTime?.home ?? null,
      away: m.score?.fullTime?.away ?? null,
      halftimeHome: m.score?.halfTime?.home ?? null,
      halftimeAway: m.score?.halfTime?.away ?? null,
      penaltiesHome: m.score?.penalties?.home ?? null,
      penaltiesAway: m.score?.penalties?.away ?? null,
    },
    status: mapFdStatus(m.status, m.minute),
  };
  summary.omOutcome = computeOmOutcome(summary);
  return summary;
}

export async function fetchFdTeam(forceRefresh = false): Promise<{
  raw: FdTeamResponse;
  competitions: CompetitionMeta[];
  availableSeasons: number[];
}> {
  const raw = await fdFetch<FdTeamResponse>(
    `teams/${OM_FOOTBALL_DATA_TEAM_ID}`,
    undefined,
    { revalidateSeconds: 21600, forceRefresh },
  );
  const comps: CompetitionMeta[] = [];
  for (const c of raw.runningCompetitions ?? []) {
    const key = classifyFdCompetitionKey(c.code, c.name);
    if (key !== "other") {
      comps.push(toCompetitionMeta(c));
    }
  }
  const order: CompetitionKey[] = ["ligue1", "europe", "coupe_de_france", "other"];
  comps.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

  const cur = getCurrentFootballSeason();
  return {
    raw,
    competitions: comps.length > 0 ? comps : [
      { id: 2015, key: "ligue1", name: "Ligue 1", shortName: "Ligue 1", type: "league" },
    ],
    availableSeasons: [cur, cur - 1, cur - 2],
  };
}

export async function fetchFdMatches(
  season: number,
  forceRefresh = false,
): Promise<MatchSummary[]> {
  const res = await fdFetch<{ matches?: FdMatch[] }>(
    `teams/${OM_FOOTBALL_DATA_TEAM_ID}/matches`,
    { season },
    { revalidateSeconds: 900, forceRefresh },
  );
  return (res.matches ?? [])
    .map((m) => mapFdMatchToSummary(m, season))
    .sort((a, b) => new Date(a.dateUtc).getTime() - new Date(b.dateUtc).getTime());
}

export async function fetchFdMatchDetail(
  matchId: number,
  season: number,
  forceRefresh = false,
): Promise<MatchDetail | null> {
  const raw = await fdFetch<FdMatch>(
    `matches/${matchId}`,
    undefined,
    { revalidateSeconds: 300, forceRefresh },
  );
  const summary = mapFdMatchToSummary(raw, season);

  let h2hMatches: MatchSummary[] = [];
  let omWins = 0;
  let draws = 0;
  let opponentWins = 0;

  try {
    const h2h = await fdFetch<FdH2HResponse>(
      `matches/${matchId}/head2head`,
      { limit: 6 },
      { revalidateSeconds: 300, forceRefresh },
    );
    h2hMatches = (h2h.matches ?? [])
      .map((m) => mapFdMatchToSummary(m, season))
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
    events: [],
    lineups: { home: null, away: null },
    statistics: [],
    h2h: {
      omWins,
      draws,
      opponentWins,
      matches: h2hMatches,
    },
    notes: [
      "Le plan gratuit football-data.org fournit les scores, statuts, arbitres et confrontations (H2H) ; le fil minute par minute, les compositions et les statistiques avancées ne sont pas inclus.",
    ],
  };
}

function mapFdStandingTable(
  rows: FdStandingsResponse["standings"][number]["table"],
  key: CompetitionKey,
): StandingRow[] {
  return sortStandings(
    rows.map((r) => ({
      rank: r.position,
      team: toTeamRef(r.team),
      played: r.playedGames,
      won: r.won,
      drawn: r.draw,
      lost: r.lost,
      goalsFor: r.goalsFor,
      goalsAgainst: r.goalsAgainst,
      goalDiff: r.goalDifference,
      points: r.points,
      form: parseFdForm(r.form),
      zone: mapStandingZone(key, r.position),
    })),
  );
}

export async function fetchFdStandings(
  season: number,
  runningCompetitions: FdCompetitionRef[] = [],
  forceRefresh = false,
): Promise<StandingsBundle> {
  const result: StandingsBundle = {
    ligue1: null,
    europe: null,
    coupeDeFrance: null,
  };
  let lastError: unknown = null;

  try {
    const fl1 = await fdFetch<FdStandingsResponse>(
      "competitions/FL1/standings",
      { season },
      { revalidateSeconds: 3600, forceRefresh },
    );
    const total = fl1.standings.find((s) => s.type === "TOTAL")?.table ?? [];
    const home = fl1.standings.find((s) => s.type === "HOME")?.table ?? total;
    const away = fl1.standings.find((s) => s.type === "AWAY")?.table ?? total;

    result.ligue1 = {
      competition: toCompetitionMeta(fl1.competition),
      split: {
        all: mapFdStandingTable(total, "ligue1"),
        home: mapFdStandingTable(home, "ligue1"),
        away: mapFdStandingTable(away, "ligue1"),
      },
    };
  } catch (err) {
    lastError = err;
    result.ligue1 = null;
  }

  const hasCl =
    runningCompetitions.length === 0 ||
    runningCompetitions.some((c) => (c.code ?? "").toUpperCase() === "CL");

  if (hasCl) {
    try {
      const cl = await fdFetch<FdStandingsResponse>(
        "competitions/CL/standings",
        { season },
        { revalidateSeconds: 3600, forceRefresh },
      );
      const tableRows =
        cl.standings.find((s) => s.type === "TOTAL")?.table ??
        cl.standings[0]?.table ??
        [];
      if (tableRows.length > 0) {
        result.europe = {
          competition: toCompetitionMeta(cl.competition),
          format: tableRows.length >= 24 ? "league_phase" : "groups",
          table: mapFdStandingTable(tableRows, "europe"),
          knockoutRounds: [],
        };
      }
    } catch (err) {
      if (!lastError) lastError = err;
      result.europe = null;
    }
  }

  if (result.ligue1 === null && result.europe === null && lastError) {
    throw lastError;
  }

  return result;
}

export async function fetchFdSquad(
  season: number,
  teamRaw: FdTeamResponse,
  runningCompetitions: FdCompetitionRef[] = [],
  forceRefresh = false,
): Promise<PlayerSummary[]> {
  const byId = new Map<number, PlayerSummary>();

  for (const p of teamRaw.squad ?? []) {
    const pos = mapFdPosition(p.position);
    const parts = p.name.split(" ");
    byId.set(p.id, {
      id: p.id,
      name: p.name,
      shortName: parts[parts.length - 1] || p.name,
      number: p.shirtNumber ?? 0,
      position: pos.group,
      positionLabel: pos.label,
      nationality: p.nationality || "—",
      age: computeAgeFromDob(p.dateOfBirth),
      height: null,
      photo: null,
      preferredFoot: null,
      totals: {
        appearances: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        shots: 0,
        shotsOnTarget: 0,
        keyPasses: 0,
        yellowCards: 0,
        redCards: 0,
        rating: null,
      },
      byCompetition: [],
    });
  }

  const codesToFetch = ["FL1"];
  if (runningCompetitions.some((c) => (c.code ?? "").toUpperCase() === "CL")) {
    codesToFetch.push("CL");
  }

  for (const code of codesToFetch) {
    try {
      const scorers = await fdFetch<FdScorersResponse>(
        `competitions/${code}/scorers`,
        { season, limit: 100 },
        { revalidateSeconds: 21600, forceRefresh },
      );
      const compMeta = toCompetitionMeta(scorers.competition);
      for (const s of scorers.scorers ?? []) {
        if (s.team.id !== OM_FOOTBALL_DATA_TEAM_ID) continue;
        let player = byId.get(s.player.id);
        if (!player) {
          const pos = mapFdPosition(s.player.position);
          const parts = s.player.name.split(" ");
          player = {
            id: s.player.id,
            name: s.player.name,
            shortName: parts[parts.length - 1] || s.player.name,
            number: s.player.shirtNumber ?? 0,
            position: pos.group,
            positionLabel: pos.label,
            nationality: s.player.nationality || "—",
            age: computeAgeFromDob(s.player.dateOfBirth),
            height: null,
            photo: null,
            preferredFoot: null,
            totals: {
              appearances: 0,
              starts: 0,
              minutes: 0,
              goals: 0,
              assists: 0,
              shots: 0,
              shotsOnTarget: 0,
              keyPasses: 0,
              yellowCards: 0,
              redCards: 0,
              rating: null,
            },
            byCompetition: [],
          };
          byId.set(s.player.id, player);
        }

        const compStat: PlayerCompetitionStats = {
          competitionKey: compMeta.key,
          competitionName: compMeta.name,
          appearances: s.playedMatches ?? 0,
          starts: 0,
          minutes: 0,
          goals: s.goals ?? 0,
          assists: s.assists ?? 0,
          shots: 0,
          shotsOnTarget: 0,
          keyPasses: 0,
          yellowCards: 0,
          redCards: 0,
          rating: null,
        };
        player.byCompetition.push(compStat);
        player.totals.appearances += compStat.appearances;
        player.totals.goals += compStat.goals;
        player.totals.assists += compStat.assists;
      }
    } catch {
      // Non-fatal: scorers endpoint optional
    }
  }

  return [...byId.values()].sort(
    (a, b) =>
      b.totals.goals - a.totals.goals ||
      b.totals.assists - a.totals.assists ||
      b.totals.appearances - a.totals.appearances ||
      (a.number || 99) - (b.number || 99),
  );
}

export function buildClubInfoFromFd(
  season: number,
  teamRaw: FdTeamResponse,
  standings: StandingsBundle,
): ClubInfo {
  const base = getDemoClubInfo(season);
  const omL1 = standings.ligue1?.split.all.find(
    (r) => r.team.id === OM_FOOTBALL_DATA_TEAM_ID,
  );
  const omEu = standings.europe?.table.find(
    (r) => r.team.id === OM_FOOTBALL_DATA_TEAM_ID,
  );

  return {
    ...base,
    team: toTeamRef(teamRaw),
    founded: teamRaw.founded ?? base.founded,
    country: teamRaw.area?.name ?? base.country,
    colors: teamRaw.clubColors ?? base.colors,
    stadium: {
      ...base.stadium,
      name: teamRaw.venue ?? base.stadium.name,
      address: teamRaw.address ?? base.stadium.address,
    },
    coach: teamRaw.coach?.name
      ? {
          name: teamRaw.coach.name,
          nationality: teamRaw.coach.nationality ?? base.coach.nationality,
          since: teamRaw.coach.contract?.start ?? base.coach.since,
        }
      : base.coach,
    seasonSnapshot: {
      rankLigue1: omL1?.rank ?? null,
      europeStatus: omEu
        ? `${omEu.rank}e · ${standings.europe?.competition.shortName ?? "Europe"}`
        : standings.europe
          ? `Engagé en ${standings.europe.competition.shortName}`
          : "Non inclus dans le plan gratuit",
      cupStatus: "Non couverte par le plan gratuit football-data.org",
    },
  };
}

export function buildOverviewFromFd(
  matches: MatchSummary[],
  standings: StandingsBundle,
  squad: PlayerSummary[],
): OverviewData {
  const { heroMatch, lastResult, upcomingMatches } =
    getHeroAndSurroundingMatches(matches);
  const recentForm = computeForm(matches, 10, "all");
  const allL1 = standings.ligue1?.split.all ?? [];
  const omIdx = allL1.findIndex((r) => r.team.id === OM_FOOTBALL_DATA_TEAM_ID);
  const start = Math.max(0, Math.min(omIdx - 2, allL1.length - 5));
  const ligue1Snippet =
    omIdx >= 0 ? allL1.slice(start, start + 5) : allL1.slice(0, 5);

  return {
    heroMatch,
    heroMatchContext: buildHeroMatchContext(heroMatch, standings),
    lastResult,
    recentForm,
    upcomingMatches,
    ligue1Snippet,
    omRankLigue1: omIdx >= 0 ? (allL1[omIdx]?.rank ?? null) : null,
    topScorers: [...squad]
      .sort(
        (a, b) =>
          b.totals.goals - a.totals.goals ||
          b.totals.assists - a.totals.assists ||
          b.totals.minutes - a.totals.minutes,
      )
      .slice(0, 3),
    topAssists: [...squad]
      .sort(
        (a, b) =>
          b.totals.assists - a.totals.assists ||
          b.totals.goals - a.totals.goals ||
          b.totals.minutes - a.totals.minutes,
      )
      .slice(0, 3),
  };
}

export function buildStatsFromFd(
  matches: MatchSummary[],
  squad: PlayerSummary[],
): StatsAnalytics {
  const records = computeCompetitionRecords(matches);
  const venueSplit = computeVenueSplit(matches);
  const goalTiming = computeHalftimeGoalBuckets(matches);

  const l1Finished = matches
    .filter((m) => m.competition.key === "ligue1" && m.status.code === "FINISHED")
    .sort((a, b) => new Date(a.dateUtc).getTime() - new Date(b.dateUtc).getTime());

  let pts = 0;
  const rankEvolution = l1Finished.map((m, i) => {
    if (m.omOutcome === "W") pts += 3;
    else if (m.omOutcome === "D") pts += 1;
    const approxRank = Math.max(
      1,
      Math.min(18, 12 - Math.round((pts - (i + 1) * 1.2) / 1.8)),
    );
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
    goalTimingMode: "halves",
    rankEvolution,
    topScorers: [...squad]
      .sort(
        (a, b) =>
          b.totals.goals - a.totals.goals ||
          b.totals.assists - a.totals.assists ||
          b.totals.minutes - a.totals.minutes,
      )
      .slice(0, 6),
    topAssists: [...squad]
      .sort(
        (a, b) =>
          b.totals.assists - a.totals.assists ||
          b.totals.goals - a.totals.goals ||
          b.totals.minutes - a.totals.minutes,
      )
      .slice(0, 6),
    mostPlayed: [...squad]
      .sort(
        (a, b) =>
          b.totals.minutes - a.totals.minutes ||
          b.totals.appearances - a.totals.appearances,
      )
      .slice(0, 6),
  };
}

export function buildPlayerDetailFromFd(
  playerId: number,
  squad: PlayerSummary[],
): PlayerDetail | null {
  const player = squad.find((p) => p.id === playerId);
  if (!player) return null;
  return {
    player,
    peers: squad.filter((p) => p.id !== playerId),
    recentHighlights: [],
  };
}
