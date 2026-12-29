export type CompetitionKey = "ligue1" | "europe" | "coupe_de_france" | "other";

export type MatchStatusCode =
  | "UPCOMING"
  | "LIVE"
  | "HALFTIME"
  | "EXTRA_TIME"
  | "PENALTIES"
  | "FINISHED"
  | "POSTPONED"
  | "CANCELLED";

export type MatchOutcome = "W" | "D" | "L";

export type PlayerPositionGroup =
  | "Goalkeeper"
  | "Defender"
  | "Midfielder"
  | "Attacker";

export interface TeamRef {
  id: number;
  name: string;
  shortName: string;
  logo?: string | null;
  primaryColor: string;
  secondaryColor?: string;
  isOm?: boolean;
}

export interface CompetitionMeta {
  id: number;
  key: CompetitionKey;
  name: string;
  shortName: string;
  logo?: string | null;
  country?: string;
  type: "league" | "europe_league_phase" | "cup";
  roundCount?: number;
}

export interface MatchScorerSummary {
  minute: number;
  extraMinute?: number | null;
  playerName: string;
  teamId: number;
  type: "goal" | "penalty" | "own_goal";
}

export interface MatchSummary {
  channels?: string[];
  id: number;
  dateUtc: string;
  season: number;
  competition: CompetitionMeta;
  round: string;
  roundNumber?: number | null;
  venue: string;
  city?: string | null;
  referee?: string | null;
  isHome: boolean;
  homeTeam: TeamRef;
  awayTeam: TeamRef;
  score: {
    home: number | null;
    away: number | null;
    halftimeHome?: number | null;
    halftimeAway?: number | null;
    penaltiesHome?: number | null;
    penaltiesAway?: number | null;
  };
  status: {
    code: MatchStatusCode;
    label: string;
    shortApiCode: string;
    isLive: boolean;
    minute?: number | null;
  };
  scorers?: MatchScorerSummary[];
  omOutcome?: MatchOutcome | null;
}

export type MatchEventType =
  | "goal"
  | "penalty"
  | "own_goal"
  | "missed_penalty"
  | "yellow_card"
  | "second_yellow"
  | "red_card"
  | "substitution"
  | "var";

export interface MatchEvent {
  id: string;
  minute: number;
  extraMinute?: number | null;
  type: MatchEventType;
  teamId: number;
  isOm: boolean;
  playerName: string;
  assistOrOutName?: string | null;
  detail: string;
}

export interface LineupPlayer {
  id: number;
  name: string;
  number: number;
  position: PlayerPositionGroup;
  grid?: string | null; // e.g. "2:1" (row:col)
  isCaptain?: boolean;
  rating?: number | null;
  events?: Array<"goal" | "yellow" | "red" | "sub_out" | "sub_in">;
}

export interface TeamLineup {
  team: TeamRef;
  formation: string;
  coach: string;
  startXI: LineupPlayer[];
  substitutes: LineupPlayer[];
}

export interface MatchStatItem {
  key: string;
  label: string;
  homeValue: number | string | null;
  awayValue: number | string | null;
  unit?: "%" | "xg" | "";
  isUnavailable?: boolean;
}

export interface H2HSummary {
  omWins: number;
  draws: number;
  opponentWins: number;
  matches: MatchSummary[];
}

export interface MatchDetail extends MatchSummary {
  events: MatchEvent[];
  lineups: {
    home: TeamLineup | null;
    away: TeamLineup | null;
  };
  statistics: MatchStatItem[];
  h2h: H2HSummary;
  notes?: string[];
}

export type StandingZone =
  | "ucl"
  | "ucl_playoff"
  | "uel"
  | "uecl"
  | "relegation_playoff"
  | "relegation"
  | "direct_r16"
  | "knockout_playoff"
  | "eliminated"
  | "none";

export interface StandingRow {
  rank: number;
  team: TeamRef;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: MatchOutcome[];
  zone: StandingZone;
  description?: string | null;
}

export interface StandingsSplit {
  all: StandingRow[];
  home: StandingRow[];
  away: StandingRow[];
}

export interface KnockoutTie {
  id: string;
  round: string;
  label?: string;
  homeTeam: TeamRef;
  awayTeam: TeamRef;
  leg1Score?: string | null;
  leg2Score?: string | null;
  aggregateScore?: string | null;
  scoreText?: string | null;
  winnerId?: number | null;
  dateUtc?: string | null;
  status: MatchStatusCode;
  matchId?: number | null;
}

export interface KnockoutRound {
  key: string;
  name: string;
  ties: KnockoutTie[];
}

export interface CupRoundItem {
  round: string;
  matchId?: number | null;
  opponent: TeamRef;
  isHome: boolean;
  dateUtc: string;
  scoreText: string;
  status: MatchStatusCode;
  outcome?: MatchOutcome | null;
  note?: string | null;
}

export interface StandingsBundle {
  ligue1: {
    competition: CompetitionMeta;
    split: StandingsSplit;
  } | null;
  europe: {
    competition: CompetitionMeta;
    format: "league_phase" | "groups" | "knockout_only";
    table: StandingRow[];
    knockoutRounds: KnockoutRound[];
  } | null;
  coupeDeFrance: {
    competition: CompetitionMeta;
    omPath: CupRoundItem[];
    knockoutRounds: KnockoutRound[];
  } | null;
}

export interface PlayerCompetitionStats {
  competitionKey: CompetitionKey;
  competitionName: string;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  keyPasses: number;
  yellowCards: number;
  redCards: number;
  rating: number | null;
  cleanSheets?: number | null;
  saves?: number | null;
}

export interface PlayerSummary {
  statisticsUnavailable?: boolean;
  id: number;
  name: string;
  shortName: string;
  number: number;
  position: PlayerPositionGroup;
  positionLabel: string;
  nationality: string;
  age: number;
  height?: string | null;
  weight?: string | null;
  placeOfBirth?: string | null;
  photo?: string | null;
  preferredFoot?: "Droit" | "Gauche" | "Ambidextre" | null;
  omSlug?: string | null;
  omUrl?: string | null;
  totals: {
    appearances: number;
    starts: number;
    minutes: number;
    goals: number;
    assists: number;
    shots: number;
    shotsOnTarget: number;
    keyPasses: number;
    yellowCards: number;
    redCards: number;
    rating: number | null;
    cleanSheets?: number | null;
    saves?: number | null;
  };
  byCompetition: PlayerCompetitionStats[];
}

export interface PlayerDetail {
  player: PlayerSummary;
  peers: PlayerSummary[];
  recentHighlights: Array<{
    matchId: number;
    dateUtc: string;
    opponentName: string;
    competitionShort: string;
    result: string;
    minutes: number;
    goals: number;
    assists: number;
    rating: number | null;
  }>;
}

export interface CompetitionRecord {
  competitionKey: CompetitionKey | "all";
  competitionName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  winRate: number;
  cleanSheets: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsPerMatch: number;
  concededPerMatch: number;
}

export interface VenueSplitStat {
  venueKey: "home" | "away";
  label: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  winRate: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  pointsPerMatch: number;
}

export interface GoalTimingBucket {
  bucket: string;
  scored: number;
  conceded: number;
}

export interface RankEvolutionPoint {
  round: string;
  roundNumber: number;
  rank: number | null;
  points: number;
  opponent: string;
  result: string;
}

export interface StatsAnalytics {
  records: CompetitionRecord[];
  venueSplit: VenueSplitStat[];
  goalTiming: GoalTimingBucket[];
  goalTimingMode?: "quarter_hour" | "halves";
  rankEvolution: RankEvolutionPoint[];
  topScorers: PlayerSummary[];
  topAssists: PlayerSummary[];
  mostPlayed: PlayerSummary[];
}

export interface ClubTrophy {
  id: string;
  title: string;
  count: number;
  category: "europe" | "national" | "cup";
  highlight?: boolean;
  years: string[];
}

export interface ClubInfo {
  team: TeamRef;
  founded: number;
  country: string;
  city: string;
  motto: string;
  stadium: {
    name: string;
    capacity: number;
    address: string;
    surface: string;
  };
  coach: {
    name: string;
    nationality: string;
    since: string;
    photo?: string | null;
  };
  president?: string;
  colors: string;
  trophies: ClubTrophy[];
  seasonSnapshot: {
    rankLigue1: number | null;
    europeStatus: string | null;
    cupStatus: string | null;
  };
}

export interface HeroMatchTeamContext {
  rank: number | null;
  points: number | null;
  form: MatchOutcome[];
}

export interface HeroMatchContext {
  home: HeroMatchTeamContext;
  away: HeroMatchTeamContext;
}

export interface OverviewData {
  heroMatch: MatchSummary | null;
  heroMatchContext?: HeroMatchContext | null;
  lastResult: MatchSummary | null;
  recentForm: MatchSummary[];
  upcomingMatches: MatchSummary[];
  ligue1Snippet: StandingRow[];
  omRankLigue1: number | null;
  topScorers: PlayerSummary[];
  topAssists: PlayerSummary[];
}

export interface SearchResultItem {
  id: string;
  type: "page" | "match" | "player";
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

export type DataSource = "football-data" | "api-football" | "om-official" | "demo";

export interface DataEnvelope<T> {
  data: T;
  updatedAt: string;
  source: DataSource;
  season: number;
  availableSeasons: number[];
  competitions: CompetitionMeta[];
  hasLiveMatch: boolean;
  stale?: boolean;
  notice?: string;
}
