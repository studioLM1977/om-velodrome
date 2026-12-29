import {
  computeCompetitionRecords,
  leagueProgress,
  overviewForm,
  computeGoalTimingBuckets,
  computeOmOutcome,
  computeVenueSplit,
  getHeroAndSurroundingMatches,
  sortStandings,
} from "./analytics";
import { COUPE_DE_FRANCE_ID, LIGUE1_LEAGUE_ID, OM_TEAM_ID } from "./config";
import type {
  ClubInfo,
  CompetitionMeta,
  CupRoundItem,
  H2HSummary,
  KnockoutRound,
  LineupPlayer,
  MatchDetail,
  MatchEvent,
  MatchOutcome,
  MatchScorerSummary,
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

const OM: TeamRef = {
  id: OM_TEAM_ID,
  name: "Olympique de Marseille",
  shortName: "OM",
  primaryColor: "#009FE3",
  secondaryColor: "#F8FAFC",
  isOm: true,
};

const L1_TEAMS: TeamRef[] = [
  OM,
  { id: 85, name: "Paris Saint-Germain", shortName: "PSG", primaryColor: "#004170", secondaryColor: "#DA291C" },
  { id: 91, name: "AS Monaco", shortName: "ASM", primaryColor: "#E10A17", secondaryColor: "#FFFFFF" },
  { id: 79, name: "LOSC Lille", shortName: "LOSC", primaryColor: "#E01E13", secondaryColor: "#142652" },
  { id: 80, name: "Olympique Lyonnais", shortName: "OL", primaryColor: "#1A3D8F", secondaryColor: "#E2001A" },
  { id: 84, name: "OGC Nice", shortName: "OGCN", primaryColor: "#C8102E", secondaryColor: "#111827" },
  { id: 116, name: "RC Lens", shortName: "RCL", primaryColor: "#E30613", secondaryColor: "#FACC15" },
  { id: 95, name: "RC Strasbourg", shortName: "RCSA", primaryColor: "#009FE3", secondaryColor: "#FFFFFF" },
  { id: 94, name: "Stade Rennais", shortName: "SRFC", primaryColor: "#CE1126", secondaryColor: "#111827" },
  { id: 106, name: "Stade Brestois 29", shortName: "SB29", primaryColor: "#D91920", secondaryColor: "#FFFFFF" },
  { id: 96, name: "Toulouse FC", shortName: "TFC", primaryColor: "#3B1E54", secondaryColor: "#FFFFFF" },
  { id: 83, name: "FC Nantes", shortName: "FCN", primaryColor: "#EAB308", secondaryColor: "#15803D" },
  { id: 108, name: "AJ Auxerre", shortName: "AJA", primaryColor: "#1D4ED8", secondaryColor: "#FFFFFF" },
  { id: 77, name: "Angers SCO", shortName: "SCO", primaryColor: "#111827", secondaryColor: "#FFFFFF" },
  { id: 111, name: "Le Havre AC", shortName: "HAC", primaryColor: "#0284C7", secondaryColor: "#1E3A8A" },
  { id: 1063, name: "AS Saint-Étienne", shortName: "ASSE", primaryColor: "#16A34A", secondaryColor: "#FFFFFF" },
  { id: 82, name: "Montpellier HSC", shortName: "MHSC", primaryColor: "#EA580C", secondaryColor: "#1E3A8A" },
  { id: 97, name: "FC Lorient", shortName: "FCL", primaryColor: "#F97316", secondaryColor: "#111827" },
];

const EU_TEAMS: TeamRef[] = [
  OM,
  { id: 541, name: "Real Madrid", shortName: "RMA", primaryColor: "#F8FAFC", secondaryColor: "#D4AF37" },
  { id: 529, name: "FC Barcelona", shortName: "BAR", primaryColor: "#A50044", secondaryColor: "#004D98" },
  { id: 40, name: "Liverpool", shortName: "LIV", primaryColor: "#C8102E", secondaryColor: "#FFFFFF" },
  { id: 505, name: "Inter Milan", shortName: "INT", primaryColor: "#010E80", secondaryColor: "#111827" },
  { id: 157, name: "Bayern Munich", shortName: "FCB", primaryColor: "#DC052D", secondaryColor: "#FFFFFF" },
  { id: 42, name: "Arsenal", shortName: "ARS", primaryColor: "#EF0107", secondaryColor: "#FFFFFF" },
  { id: 50, name: "Manchester City", shortName: "MCI", primaryColor: "#6CABDD", secondaryColor: "#1C2C5B" },
  { id: 85, name: "Paris Saint-Germain", shortName: "PSG", primaryColor: "#004170", secondaryColor: "#DA291C" },
  { id: 530, name: "Atlético Madrid", shortName: "ATM", primaryColor: "#CB3524", secondaryColor: "#1B2E59" },
  { id: 168, name: "Bayer Leverkusen", shortName: "B04", primaryColor: "#E32221", secondaryColor: "#111827" },
  { id: 165, name: "Borussia Dortmund", shortName: "BVB", primaryColor: "#FDE100", secondaryColor: "#111827" },
  { id: 499, name: "Atalanta", shortName: "ATA", primaryColor: "#1E71B8", secondaryColor: "#111827" },
  { id: 496, name: "Juventus", shortName: "JUV", primaryColor: "#111827", secondaryColor: "#FFFFFF" },
  { id: 489, name: "AC Milan", shortName: "ACM", primaryColor: "#FB090B", secondaryColor: "#111827" },
  { id: 211, name: "Benfica", shortName: "SLB", primaryColor: "#E30613", secondaryColor: "#FFFFFF" },
  { id: 228, name: "Sporting CP", shortName: "SCP", primaryColor: "#008057", secondaryColor: "#FFFFFF" },
  { id: 212, name: "FC Porto", shortName: "FCP", primaryColor: "#003893", secondaryColor: "#FFFFFF" },
  { id: 194, name: "Ajax", shortName: "AJA", primaryColor: "#D2122E", secondaryColor: "#FFFFFF" },
  { id: 197, name: "PSV Eindhoven", shortName: "PSV", primaryColor: "#ED1C24", secondaryColor: "#FFFFFF" },
  { id: 209, name: "Feyenoord", shortName: "FEY", primaryColor: "#D41920", secondaryColor: "#FFFFFF" },
  { id: 66, name: "Aston Villa", shortName: "AVL", primaryColor: "#670E36", secondaryColor: "#95BFE5" },
  { id: 91, name: "AS Monaco", shortName: "ASM", primaryColor: "#E10A17", secondaryColor: "#FFFFFF" },
  { id: 79, name: "LOSC Lille", shortName: "LOSC", primaryColor: "#E01E13", secondaryColor: "#142652" },
  { id: 569, name: "Club Brugge", shortName: "BRU", primaryColor: "#0066B3", secondaryColor: "#111827" },
  { id: 536, name: "Real Sociedad", shortName: "RSO", primaryColor: "#0067B1", secondaryColor: "#FFFFFF" },
  { id: 173, name: "RB Leipzig", shortName: "RBL", primaryColor: "#DD0741", secondaryColor: "#FFFFFF" },
  { id: 492, name: "Napoli", shortName: "NAP", primaryColor: "#007DC5", secondaryColor: "#FFFFFF" },
  { id: 247, name: "Celtic", shortName: "CEL", primaryColor: "#018749", secondaryColor: "#FFFFFF" },
  { id: 550, name: "Shakhtar Donetsk", shortName: "SHK", primaryColor: "#F36F21", secondaryColor: "#111827" },
  { id: 611, name: "Galatasaray", shortName: "GAL", primaryColor: "#A90432", secondaryColor: "#FDB912" },
  { id: 571, name: "RB Salzburg", shortName: "RBS", primaryColor: "#CC071E", secondaryColor: "#FFFFFF" },
  { id: 49, name: "Chelsea", shortName: "CHE", primaryColor: "#034694", secondaryColor: "#FFFFFF" },
  { id: 47, name: "Tottenham", shortName: "TOT", primaryColor: "#132257", secondaryColor: "#FFFFFF" },
  { id: 558, name: "Sparta Prague", shortName: "ACS", primaryColor: "#991B1B", secondaryColor: "#FFFFFF" },
  { id: 604, name: "Slovan Bratislava", shortName: "SLO", primaryColor: "#0284C7", secondaryColor: "#FFFFFF" },
];

const CUP_OPPONENTS: TeamRef[] = [
  { id: 109, name: "USL Dunkerque", shortName: "USLD", primaryColor: "#0284C7", secondaryColor: "#F8FAFC" },
  { id: 112, name: "FC Metz", shortName: "FCM", primaryColor: "#7C1D38", secondaryColor: "#FFFFFF" },
  { id: 103, name: "EA Guingamp", shortName: "EAG", primaryColor: "#DC2626", secondaryColor: "#111827" },
];

// Demo IDs are internal. Use only verified equivalents from the provider.
const badgeIds: Record<number, number | null> = {
  103: 98, 109: 1304, 536: 548, 611: 645, 558: null, 604: null,
};
for (const team of [...L1_TEAMS, ...EU_TEAMS, ...CUP_OPPONENTS]) {
  const id = team.id in badgeIds ? badgeIds[team.id] : team.id;
  if (!team.isOm && id) team.logo = `https://media.api-sports.io/football/teams/${id}.png`;
}

function getTeam(id: number): TeamRef {
  return (
    L1_TEAMS.find((t) => t.id === id) ??
    EU_TEAMS.find((t) => t.id === id) ??
    CUP_OPPONENTS.find((t) => t.id === id) ??
    OM
  );
}

const COMP_L1: CompetitionMeta = {
  id: LIGUE1_LEAGUE_ID,
  key: "ligue1",
  name: "Ligue 1 McDonald's",
  shortName: "Ligue 1",
  country: "France",
  type: "league",
  roundCount: 34,
};

const COMP_UCL: CompetitionMeta = {
  id: 2,
  key: "europe",
  name: "UEFA Champions League",
  shortName: "LDC",
  country: "Europe",
  type: "europe_league_phase",
  roundCount: 8,
};

const COMP_CDF: CompetitionMeta = {
  id: COUPE_DE_FRANCE_ID,
  key: "coupe_de_france",
  name: "Coupe de France",
  shortName: "CdF",
  country: "France",
  type: "cup",
};

export function getDemoCompetitions(): CompetitionMeta[] {
  return [COMP_L1, COMP_UCL, COMP_CDF];
}

export function getDemoAvailableSeasons(): number[] {
  return [2026, 2025];
}

const demoPhotos: Record<number, string> = {
  1001: "https://a.espncdn.com/i/headshots/soccer/players/full/167192.png",
  1002: "https://cdn.sanity.io/images/2omis1jj/production/3239b98c60d1a0fb34b6000aa0c67b575dc2d05d-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1003: "https://cdn.sanity.io/images/2omis1jj/production/694d3685f4b659af00b0112da8ec57b23a11b17c-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1011: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Balerdi_asse_om_2425.png/330px-Balerdi_asse_om_2425.png",
  1012: "https://a.espncdn.com/i/headshots/soccer/players/full/216420.png",
  1013: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Merlin_asse_om_2425_cdf.png/330px-Merlin_asse_om_2425_cdf.png",
  1014: "https://cdn.sanity.io/images/2omis1jj/production/7effddc18465ec1a43fcc21b3271874dab1e2a85-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1015: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Brassier_asse_om_2425.png/330px-Brassier_asse_om_2425.png",
  1016: "https://cdn.sanity.io/images/2omis1jj/production/c45ad07aaa63872b7452dd9a23fa0bbadd9803f4-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1017: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Lens_-_Marseille_%2803-02-2021%29_39.jpg/330px-Lens_-_Marseille_%2803-02-2021%29_39.jpg",
  1021: "https://cdn.sanity.io/images/2omis1jj/production/ed7545b9620e329c542e713972c141b6eb589b16-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1022: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Adrien_Rabiot_France_v_Senegal_16_June_2026-371_%28cropped%29.jpg/330px-Adrien_Rabiot_France_v_Senegal_16_June_2026-371_%28cropped%29.jpg",
  1023: "https://cdn.sanity.io/images/2omis1jj/production/ef3ed4a885d7bd7e16e687531ad1b55f9488a629-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1024: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Rongier_asse_om_2425.png/330px-Rongier_asse_om_2425.png",
  1025: "https://cdn.sanity.io/images/2omis1jj/production/f9d75eeabf1f2b9a6aecda3123edcc6ec6f1dc08-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1026: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Nadir_asse_om_2425.png/330px-Nadir_asse_om_2425.png",
  1031: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Mason_Greenwood_Fenerbah%C3%A7e_20260717_%281%29_%28cropped%29.jpg/330px-Mason_Greenwood_Fenerbah%C3%A7e_20260717_%281%29_%28cropped%29.jpg",
  1032: "https://cdn.sanity.io/images/2omis1jj/production/f397e896a19b9b6e17b6e6956975ec292a57f11c-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
  1034: "https://cdn.sanity.io/images/2omis1jj/production/aa4cecf2acf99f9f8b80d32cfe4f3c3ba5a2e680-700x970.jpg?w=320&h=400&fit=crop&auto=format&q=85",
};

interface DemoPlayerSeed {
  id: number;
  name: string;
  shortName: string;
  number: number;
  position: PlayerPositionGroup;
  positionLabel: string;
  nationality: string;
  age: number;
  height: string;
  foot: "Droit" | "Gauche" | "Ambidextre";
  l1: { app: number; starts: number; min: number; g: number; a: number; sh: number; sot: number; kp: number; y: number; r: number; rat: number; cs?: number; sv?: number };
  eu: { app: number; starts: number; min: number; g: number; a: number; sh: number; sot: number; kp: number; y: number; r: number; rat: number; cs?: number; sv?: number };
  cdf: { app: number; starts: number; min: number; g: number; a: number; sh: number; sot: number; kp: number; y: number; r: number; rat: number | null; cs?: number; sv?: number };
}

const SQUAD_SEEDS: DemoPlayerSeed[] = [
  // Gardiens
  { id: 1001, name: "Gerónimo Rulli", shortName: "Rulli", number: 1, position: "Goalkeeper", positionLabel: "Gardien", nationality: "Argentine", age: 34, height: "1m89", foot: "Droit",
    l1: { app: 15, starts: 15, min: 1350, g: 0, a: 0, sh: 0, sot: 0, kp: 1, y: 1, r: 0, rat: 7.3, cs: 7, sv: 46 },
    eu: { app: 6, starts: 6, min: 540, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: 7.4, cs: 2, sv: 24 },
    cdf: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null, cs: 0, sv: 0 } },
  { id: 1002, name: "Jeffrey de Lange", shortName: "de Lange", number: 12, position: "Goalkeeper", positionLabel: "Gardien", nationality: "Pays-Bas", age: 28, height: "1m90", foot: "Droit",
    l1: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: 6.9, cs: 0, sv: 3 },
    eu: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: 0, cs: 0, sv: 0 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null, cs: 1, sv: 4 } },
  { id: 1003, name: "Jelle Van Neck", shortName: "Van Neck", number: 36, position: "Goalkeeper", positionLabel: "Gardien", nationality: "Belgique", age: 22, height: "1m93", foot: "Droit",
    l1: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: 0, cs: 0, sv: 0 },
    eu: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: 0, cs: 0, sv: 0 },
    cdf: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null, cs: 0, sv: 0 } },
  // Défenseurs
  { id: 1011, name: "Leonardo Balerdi", shortName: "Balerdi", number: 5, position: "Defender", positionLabel: "Défenseur central", nationality: "Argentine", age: 27, height: "1m87", foot: "Droit",
    l1: { app: 15, starts: 15, min: 1310, g: 1, a: 0, sh: 7, sot: 3, kp: 4, y: 4, r: 0, rat: 7.2 },
    eu: { app: 6, starts: 6, min: 540, g: 1, a: 0, sh: 4, sot: 2, kp: 1, y: 2, r: 0, rat: 7.1 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 1, sot: 0, kp: 0, y: 0, r: 0, rat: null } },
  { id: 1012, name: "Michael Amir Murillo", shortName: "Murillo", number: 62, position: "Defender", positionLabel: "Latéral droit", nationality: "Panama", age: 30, height: "1m84", foot: "Droit",
    l1: { app: 14, starts: 13, min: 1125, g: 1, a: 3, sh: 11, sot: 5, kp: 17, y: 2, r: 0, rat: 7.1 },
    eu: { app: 6, starts: 5, min: 430, g: 0, a: 1, sh: 4, sot: 1, kp: 7, y: 1, r: 0, rat: 6.9 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 1, sot: 0, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1013, name: "Quentin Merlin", shortName: "Merlin", number: 3, position: "Defender", positionLabel: "Latéral gauche", nationality: "France", age: 24, height: "1m73", foot: "Gauche",
    l1: { app: 14, starts: 12, min: 1040, g: 0, a: 4, sh: 9, sot: 3, kp: 24, y: 2, r: 0, rat: 7.0 },
    eu: { app: 5, starts: 5, min: 412, g: 0, a: 1, sh: 3, sot: 1, kp: 8, y: 1, r: 0, rat: 6.8 },
    cdf: { app: 1, starts: 0, min: 28, g: 0, a: 1, sh: 0, sot: 0, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1014, name: "Derek Cornelius", shortName: "Cornelius", number: 13, position: "Defender", positionLabel: "Défenseur central", nationality: "Canada", age: 29, height: "1m87", foot: "Gauche",
    l1: { app: 12, starts: 10, min: 910, g: 1, a: 0, sh: 6, sot: 2, kp: 2, y: 3, r: 0, rat: 6.9 },
    eu: { app: 5, starts: 4, min: 360, g: 0, a: 0, sh: 2, sot: 1, kp: 0, y: 1, r: 0, rat: 6.8 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 1, r: 0, rat: null } },
  { id: 1015, name: "Lilian Brassier", shortName: "Brassier", number: 20, position: "Defender", positionLabel: "Défenseur central", nationality: "France", age: 27, height: "1m86", foot: "Gauche",
    l1: { app: 11, starts: 8, min: 765, g: 0, a: 1, sh: 4, sot: 1, kp: 3, y: 2, r: 1, rat: 6.7 },
    eu: { app: 3, starts: 2, min: 195, g: 0, a: 0, sh: 1, sot: 0, kp: 0, y: 1, r: 0, rat: 6.6 },
    cdf: { app: 1, starts: 1, min: 90, g: 1, a: 0, sh: 2, sot: 1, kp: 0, y: 0, r: 0, rat: null } },
  { id: 1016, name: "Ulisses Garcia", shortName: "Garcia", number: 6, position: "Defender", positionLabel: "Latéral gauche", nationality: "Suisse", age: 30, height: "1m85", foot: "Gauche",
    l1: { app: 9, starts: 5, min: 480, g: 1, a: 1, sh: 5, sot: 2, kp: 8, y: 1, r: 0, rat: 6.8 },
    eu: { app: 3, starts: 1, min: 120, g: 0, a: 0, sh: 1, sot: 0, kp: 2, y: 0, r: 0, rat: 6.6 },
    cdf: { app: 1, starts: 1, min: 62, g: 0, a: 0, sh: 1, sot: 0, kp: 1, y: 0, r: 0, rat: null } },
  { id: 1017, name: "Pol Lirola", shortName: "Lirola", number: 29, position: "Defender", positionLabel: "Latéral droit", nationality: "Espagne", age: 29, height: "1m83", foot: "Droit",
    l1: { app: 8, starts: 3, min: 345, g: 0, a: 1, sh: 3, sot: 1, kp: 6, y: 1, r: 0, rat: 6.6 },
    eu: { app: 2, starts: 1, min: 98, g: 0, a: 0, sh: 0, sot: 0, kp: 1, y: 0, r: 0, rat: 6.5 },
    cdf: { app: 1, starts: 0, min: 20, g: 0, a: 0, sh: 0, sot: 0, kp: 1, y: 0, r: 0, rat: null } },
  // Milieux
  { id: 1021, name: "Pierre-Emile Højbjerg", shortName: "Højbjerg", number: 23, position: "Midfielder", positionLabel: "Milieu défensif", nationality: "Danemark", age: 31, height: "1m85", foot: "Droit",
    l1: { app: 16, starts: 16, min: 1410, g: 2, a: 3, sh: 19, sot: 8, kp: 29, y: 3, r: 0, rat: 7.5 },
    eu: { app: 6, starts: 6, min: 540, g: 1, a: 1, sh: 7, sot: 3, kp: 11, y: 1, r: 0, rat: 7.4 },
    cdf: { app: 1, starts: 1, min: 70, g: 0, a: 0, sh: 1, sot: 1, kp: 3, y: 0, r: 0, rat: null } },
  { id: 1022, name: "Adrien Rabiot", shortName: "Rabiot", number: 25, position: "Midfielder", positionLabel: "Milieu central", nationality: "France", age: 31, height: "1m88", foot: "Gauche",
    l1: { app: 15, starts: 14, min: 1245, g: 4, a: 4, sh: 26, sot: 12, kp: 23, y: 2, r: 0, rat: 7.6 },
    eu: { app: 6, starts: 6, min: 522, g: 2, a: 2, sh: 10, sot: 5, kp: 9, y: 1, r: 0, rat: 7.5 },
    cdf: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null } },
  { id: 1023, name: "Geoffrey Kondogbia", shortName: "Kondogbia", number: 19, position: "Midfielder", positionLabel: "Milieu défensif", nationality: "Centrafrique", age: 33, height: "1m88", foot: "Gauche",
    l1: { app: 13, starts: 10, min: 880, g: 0, a: 1, sh: 8, sot: 2, kp: 7, y: 4, r: 0, rat: 6.9 },
    eu: { app: 5, starts: 3, min: 270, g: 0, a: 0, sh: 2, sot: 1, kp: 2, y: 2, r: 0, rat: 6.8 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 1, sot: 0, kp: 1, y: 1, r: 0, rat: null } },
  { id: 1024, name: "Valentin Rongier", shortName: "Rongier", number: 21, position: "Midfielder", positionLabel: "Milieu central", nationality: "France", age: 32, height: "1m72", foot: "Droit",
    l1: { app: 14, starts: 11, min: 945, g: 1, a: 2, sh: 10, sot: 4, kp: 19, y: 2, r: 0, rat: 7.1 },
    eu: { app: 5, starts: 4, min: 345, g: 0, a: 1, sh: 3, sot: 1, kp: 6, y: 1, r: 0, rat: 7.0 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 1, sh: 0, sot: 0, kp: 4, y: 0, r: 0, rat: null } },
  { id: 1025, name: "Amine Harit", shortName: "Harit", number: 11, position: "Midfielder", positionLabel: "Milieu offensif", nationality: "Maroc", age: 29, height: "1m80", foot: "Droit",
    l1: { app: 13, starts: 9, min: 760, g: 2, a: 5, sh: 16, sot: 7, kp: 31, y: 2, r: 0, rat: 7.2 },
    eu: { app: 4, starts: 2, min: 195, g: 0, a: 2, sh: 4, sot: 1, kp: 7, y: 0, r: 0, rat: 6.9 },
    cdf: { app: 1, starts: 1, min: 76, g: 0, a: 1, sh: 2, sot: 1, kp: 5, y: 0, r: 0, rat: null } },
  { id: 1026, name: "Bilal Nadir", shortName: "Nadir", number: 26, position: "Midfielder", positionLabel: "Milieu central", nationality: "Maroc", age: 23, height: "1m79", foot: "Droit",
    l1: { app: 9, starts: 2, min: 290, g: 1, a: 1, sh: 6, sot: 3, kp: 7, y: 1, r: 0, rat: 6.8 },
    eu: { app: 3, starts: 0, min: 64, g: 0, a: 0, sh: 1, sot: 0, kp: 1, y: 0, r: 0, rat: 6.5 },
    cdf: { app: 1, starts: 1, min: 90, g: 1, a: 0, sh: 3, sot: 2, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1027, name: "Ismaël Koné", shortName: "Koné", number: 51, position: "Midfielder", positionLabel: "Milieu relayeur", nationality: "Canada", age: 24, height: "1m88", foot: "Droit",
    l1: { app: 10, starts: 4, min: 410, g: 0, a: 1, sh: 7, sot: 2, kp: 8, y: 2, r: 0, rat: 6.7 },
    eu: { app: 2, starts: 1, min: 85, g: 0, a: 0, sh: 1, sot: 0, kp: 2, y: 0, r: 0, rat: 6.6 },
    cdf: { app: 1, starts: 0, min: 20, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null } },
  // Attaquants
  { id: 1031, name: "Mason Greenwood", shortName: "Greenwood", number: 10, position: "Attacker", positionLabel: "Ailier droit", nationality: "Angleterre", age: 25, height: "1m81", foot: "Ambidextre",
    l1: { app: 16, starts: 15, min: 1320, g: 11, a: 5, sh: 54, sot: 27, kp: 33, y: 1, r: 0, rat: 7.8 },
    eu: { app: 6, starts: 6, min: 515, g: 4, a: 2, sh: 21, sot: 11, kp: 12, y: 1, r: 0, rat: 7.7 },
    cdf: { app: 0, starts: 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, y: 0, r: 0, rat: null } },
  { id: 1032, name: "Amine Gouiri", shortName: "Gouiri", number: 9, position: "Attacker", positionLabel: "Avant-centre", nationality: "Algérie", age: 26, height: "1m81", foot: "Droit",
    l1: { app: 15, starts: 13, min: 1095, g: 8, a: 4, sh: 39, sot: 20, kp: 22, y: 1, r: 0, rat: 7.5 },
    eu: { app: 6, starts: 5, min: 440, g: 3, a: 1, sh: 16, sot: 8, kp: 7, y: 0, r: 0, rat: 7.4 },
    cdf: { app: 1, starts: 1, min: 65, g: 1, a: 0, sh: 4, sot: 2, kp: 1, y: 0, r: 0, rat: null } },
  { id: 1033, name: "Luis Henrique", shortName: "L. Henrique", number: 44, position: "Attacker", positionLabel: "Ailier gauche", nationality: "Brésil", age: 25, height: "1m81", foot: "Droit",
    l1: { app: 16, starts: 14, min: 1210, g: 5, a: 6, sh: 28, sot: 14, kp: 30, y: 2, r: 0, rat: 7.4 },
    eu: { app: 6, starts: 5, min: 455, g: 2, a: 2, sh: 11, sot: 5, kp: 9, y: 1, r: 0, rat: 7.2 },
    cdf: { app: 1, starts: 0, min: 25, g: 0, a: 1, sh: 1, sot: 1, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1034, name: "Neal Maupay", shortName: "Maupay", number: 8, position: "Attacker", positionLabel: "Avant-centre", nationality: "France", age: 30, height: "1m73", foot: "Droit",
    l1: { app: 13, starts: 6, min: 590, g: 3, a: 2, sh: 19, sot: 9, kp: 11, y: 3, r: 0, rat: 6.9 },
    eu: { app: 4, starts: 1, min: 140, g: 0, a: 1, sh: 4, sot: 2, kp: 2, y: 1, r: 0, rat: 6.7 },
    cdf: { app: 1, starts: 1, min: 90, g: 0, a: 0, sh: 3, sot: 1, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1035, name: "Jonathan Rowe", shortName: "Rowe", number: 17, position: "Attacker", positionLabel: "Ailier gauche", nationality: "Angleterre", age: 23, height: "1m73", foot: "Droit",
    l1: { app: 12, starts: 4, min: 430, g: 2, a: 2, sh: 15, sot: 7, kp: 10, y: 1, r: 0, rat: 6.9 },
    eu: { app: 4, starts: 1, min: 115, g: 1, a: 0, sh: 5, sot: 2, kp: 3, y: 0, r: 0, rat: 6.8 },
    cdf: { app: 1, starts: 1, min: 76, g: 0, a: 0, sh: 3, sot: 1, kp: 2, y: 0, r: 0, rat: null } },
  { id: 1036, name: "Robinio Vaz", shortName: "R. Vaz", number: 34, position: "Attacker", positionLabel: "Avant-centre", nationality: "France", age: 19, height: "1m85", foot: "Droit",
    l1: { app: 5, starts: 0, min: 96, g: 1, a: 0, sh: 4, sot: 2, kp: 1, y: 0, r: 0, rat: 6.7 },
    eu: { app: 1, starts: 0, min: 14, g: 0, a: 0, sh: 1, sot: 0, kp: 0, y: 0, r: 0, rat: 6.4 },
    cdf: { app: 1, starts: 0, min: 25, g: 0, a: 0, sh: 2, sot: 1, kp: 0, y: 0, r: 0, rat: null } },
];

function buildPlayers(season: number): PlayerSummary[] {
  const factor = season === 2025 ? 0.85 : 1;
  return SQUAD_SEEDS.map((seed) => {
    const byComp: PlayerCompetitionStats[] = [];
    const pushComp = (
      key: "ligue1" | "europe" | "coupe_de_france",
      name: string,
      s: DemoPlayerSeed["l1"] | DemoPlayerSeed["cdf"],
    ) => {
      if (s.app <= 0) return;
      byComp.push({
        competitionKey: key,
        competitionName: name,
        appearances: s.app,
        starts: s.starts,
        minutes: Math.round(s.min * factor),
        goals: Math.round(s.g * factor),
        assists: Math.round(s.a * factor),
        shots: Math.round(s.sh * factor),
        shotsOnTarget: Math.round(s.sot * factor),
        keyPasses: Math.round(s.kp * factor),
        yellowCards: s.y,
        redCards: s.r,
        rating: s.rat === 0 ? null : s.rat,
        cleanSheets: s.cs ?? null,
        saves: s.sv ?? null,
      });
    };

    pushComp("ligue1", COMP_L1.name, seed.l1);
    pushComp("europe", COMP_UCL.name, seed.eu);
    pushComp("coupe_de_france", COMP_CDF.name, seed.cdf);

    const rated = byComp.filter((c) => c.rating !== null);
    const avgRat =
      rated.length > 0
        ? Number((rated.reduce((a, c) => a + (c.rating ?? 0), 0) / rated.length).toFixed(2))
        : null;

    return {
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      number: seed.number,
      position: seed.position,
      positionLabel: seed.positionLabel,
      nationality: seed.nationality,
      age: seed.age - (season === 2025 ? 1 : 0),
      height: seed.height,
      photo: demoPhotos[seed.id] ?? null,
      preferredFoot: seed.foot,
      totals: {
        appearances: byComp.reduce((a, c) => a + c.appearances, 0),
        starts: byComp.reduce((a, c) => a + c.starts, 0),
        minutes: byComp.reduce((a, c) => a + c.minutes, 0),
        goals: byComp.reduce((a, c) => a + c.goals, 0),
        assists: byComp.reduce((a, c) => a + c.assists, 0),
        shots: byComp.reduce((a, c) => a + c.shots, 0),
        shotsOnTarget: byComp.reduce((a, c) => a + c.shotsOnTarget, 0),
        keyPasses: byComp.reduce((a, c) => a + c.keyPasses, 0),
        yellowCards: byComp.reduce((a, c) => a + c.yellowCards, 0),
        redCards: byComp.reduce((a, c) => a + c.redCards, 0),
        rating: avgRat,
        cleanSheets: byComp.reduce((a, c) => a + (c.cleanSheets ?? 0), 0) || null,
        saves: byComp.reduce((a, c) => a + (c.saves ?? 0), 0) || null,
      },
      byCompetition: byComp,
    };
  });
}

interface MatchSeed {
  id: number;
  dateUtc: string;
  comp: CompetitionMeta;
  round: string;
  roundNumber?: number;
  isHome: boolean;
  oppId: number;
  venue: string;
  city: string;
  referee?: string;
  homeScore: number | null;
  awayScore: number | null;
  htHome?: number | null;
  htAway?: number | null;
  status: "FT" | "NS" | "PST";
  scorers?: MatchScorerSummary[];
  events?: MatchEvent[];
  xgUnavailable?: boolean;
  stats?: {
    possessionHome: number;
    xgHome?: number;
    xgAway?: number;
    shotsHome: number;
    shotsAway: number;
    sotHome: number;
    sotAway: number;
    cornersHome: number;
    cornersAway: number;
    foulsHome: number;
    foulsAway: number;
    yellowHome: number;
    yellowAway: number;
    redHome: number;
    redAway: number;
    passesHome: number;
    passesAway: number;
    passesPctHome: number;
    passesPctAway: number;
  };
}

function mkMatch(seed: MatchSeed): MatchSummary {
  const opp = getTeam(seed.oppId);
  const homeTeam = seed.isHome ? OM : opp;
  const awayTeam = seed.isHome ? opp : OM;
  const statusObj =
    seed.status === "FT"
      ? { code: "FINISHED" as const, label: "Terminé", shortApiCode: "FT", isLive: false, minute: 90 }
      : seed.status === "PST"
        ? { code: "POSTPONED" as const, label: "Reporté", shortApiCode: "PST", isLive: false, minute: null }
        : { code: "UPCOMING" as const, label: "À venir", shortApiCode: "NS", isLive: false, minute: null };

  const summary: MatchSummary = {
    id: seed.id,
    dateUtc: seed.dateUtc,
    season: 2026,
    competition: seed.comp,
    round: seed.round,
    roundNumber: seed.roundNumber ?? null,
    venue: seed.venue,
    city: seed.city,
    referee: seed.referee ?? null,
    isHome: seed.isHome,
    homeTeam,
    awayTeam,
    score: {
      home: seed.homeScore,
      away: seed.awayScore,
      halftimeHome: seed.htHome ?? null,
      halftimeAway: seed.htAway ?? null,
    },
    status: statusObj,
    scorers: seed.scorers ?? [],
  };
  summary.omOutcome = computeOmOutcome(summary);
  return summary;
}

const MATCH_SEEDS_2026: MatchSeed[] = [
  // Août 2026
  { id: 9001, dateUtc: "2026-08-16T19:00:00Z", comp: COMP_L1, round: "Journée 1", roundNumber: 1, isHome: false, oppId: 106, venue: "Stade Francis-Le Blé", city: "Brest", referee: "François Letexier", homeScore: 1, awayScore: 3, htHome: 1, htAway: 2, status: "FT",
    scorers: [{ minute: 12, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 29, playerName: "Del Castillo", teamId: 106, type: "goal" }, { minute: 41, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 76, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9001-1", minute: 12, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", assistOrOutName: "Quentin Merlin", detail: "Frappe enroulée pied gauche" },
      { id: "9001-2", minute: 29, type: "goal", teamId: 106, isOm: false, playerName: "Romain Del Castillo", assistOrOutName: "Pierre Lees-Melou", detail: "But dans la surface" },
      { id: "9001-3", minute: 41, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", assistOrOutName: "Amine Harit", detail: "Reprise croisée" },
      { id: "9001-4", minute: 58, type: "yellow_card", teamId: OM_TEAM_ID, isOm: true, playerName: "Leonardo Balerdi", detail: "Faute tactique" },
      { id: "9001-5", minute: 76, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", assistOrOutName: "Mason Greenwood", detail: "Contre-attaque éclair" },
    ],
    stats: { possessionHome: 41, xgHome: 0.94, xgAway: 2.38, shotsHome: 9, shotsAway: 17, sotHome: 3, sotAway: 8, cornersHome: 4, cornersAway: 7, foulsHome: 13, foulsAway: 10, yellowHome: 2, yellowAway: 1, redHome: 0, redAway: 0, passesHome: 382, passesAway: 548, passesPctHome: 79, passesPctAway: 88 } },
  { id: 9002, dateUtc: "2026-08-23T18:45:00Z", comp: COMP_L1, round: "Journée 2", roundNumber: 2, isHome: true, oppId: 94, venue: "CEPAC Vélodrome", city: "Marseille", referee: "Clément Turpin", homeScore: 2, awayScore: 2, htHome: 1, htAway: 1, status: "FT",
    scorers: [{ minute: 22, playerName: "Rabiot", teamId: OM_TEAM_ID, type: "goal" }, { minute: 38, playerName: "Kalimuendo", teamId: 94, type: "goal" }, { minute: 64, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "penalty" }, { minute: 84, playerName: "Blas", teamId: 94, type: "goal" }],
    events: [
      { id: "9002-1", minute: 22, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Adrien Rabiot", assistOrOutName: "Luis Henrique", detail: "Tête piquée au premier poteau" },
      { id: "9002-2", minute: 38, type: "goal", teamId: 94, isOm: false, playerName: "Arnaud Kalimuendo", detail: "Tir ras de terre" },
      { id: "9002-3", minute: 64, type: "penalty", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Pénalty accordé après VAR" },
      { id: "9002-4", minute: 84, type: "goal", teamId: 94, isOm: false, playerName: "Ludovic Blas", detail: "Frappe lointaine" },
    ] },
  { id: 9003, dateUtc: "2026-08-30T19:00:00Z", comp: COMP_L1, round: "Journée 3", roundNumber: 3, isHome: false, oppId: 96, venue: "Stadium de Toulouse", city: "Toulouse", homeScore: 0, awayScore: 2, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 19, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 72, playerName: "Højbjerg", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9003-1", minute: 19, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Enchaînement contrôle-frappe" },
      { id: "9003-2", minute: 72, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Pierre-Emile Højbjerg", detail: "Frappe à l'entrée de la surface" },
    ] },
  // Septembre 2026
  { id: 9004, dateUtc: "2026-09-13T18:45:00Z", comp: COMP_L1, round: "Journée 4", roundNumber: 4, isHome: true, oppId: 84, venue: "CEPAC Vélodrome", city: "Marseille", referee: "Benoît Bastien", homeScore: 3, awayScore: 0, htHome: 2, htAway: 0, status: "FT",
    scorers: [{ minute: 14, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 35, playerName: "Maupay", teamId: OM_TEAM_ID, type: "goal" }, { minute: 68, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9004-1", minute: 14, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Lucarne opposée" },
      { id: "9004-2", minute: 35, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Neal Maupay", detail: "Renard des surfaces" },
      { id: "9004-3", minute: 68, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", detail: "Reprise volée" },
    ] },
  { id: 9005, dateUtc: "2026-09-17T19:00:00Z", comp: COMP_UCL, round: "Journée 1", roundNumber: 1, isHome: true, oppId: 165, venue: "CEPAC Vélodrome", city: "Marseille", referee: "Daniele Orsato", homeScore: 2, awayScore: 1, htHome: 1, htAway: 1, status: "FT",
    scorers: [{ minute: 26, playerName: "Rabiot", teamId: OM_TEAM_ID, type: "goal" }, { minute: 43, playerName: "Guirassy", teamId: 165, type: "goal" }, { minute: 81, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9005-1", minute: 26, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Adrien Rabiot", assistOrOutName: "Pierre-Emile Højbjerg", detail: "Frappe sèche dans la surface" },
      { id: "9005-2", minute: 43, type: "goal", teamId: 165, isOm: false, playerName: "Serhou Guirassy", detail: "Reprise de la tête" },
      { id: "9005-3", minute: 62, type: "yellow_card", teamId: OM_TEAM_ID, isOm: true, playerName: "Geoffrey Kondogbia", detail: "Faute d'antijeu" },
      { id: "9005-4", minute: 71, type: "substitution", teamId: OM_TEAM_ID, isOm: true, playerName: "Jonathan Rowe", assistOrOutName: "Amine Gouiri", detail: "Remplacement tactique" },
      { id: "9005-5", minute: 81, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", assistOrOutName: "Luis Henrique", detail: "Contre-attaque au Vélodrome en feu" },
    ],
    stats: { possessionHome: 54, xgHome: 2.12, xgAway: 1.35, shotsHome: 16, shotsAway: 11, sotHome: 7, sotAway: 4, cornersHome: 6, cornersAway: 5, foulsHome: 11, foulsAway: 14, yellowHome: 2, yellowAway: 3, redHome: 0, redAway: 0, passesHome: 521, passesAway: 436, passesPctHome: 87, passesPctAway: 83 } },
  { id: 9006, dateUtc: "2026-09-20T18:45:00Z", comp: COMP_L1, round: "Journée 5", roundNumber: 5, isHome: false, oppId: 80, venue: "Groupama Stadium", city: "Lyon", referee: "François Letexier", homeScore: 1, awayScore: 2, htHome: 1, htAway: 0, status: "FT",
    scorers: [{ minute: 33, playerName: "Lacazette", teamId: 80, type: "goal" }, { minute: 57, playerName: "Balerdi", teamId: OM_TEAM_ID, type: "goal" }, { minute: 89, playerName: "Rowe", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9006-1", minute: 33, type: "goal", teamId: 80, isOm: false, playerName: "Alexandre Lacazette", detail: "Tir en pivot" },
      { id: "9006-2", minute: 57, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Leonardo Balerdi", assistOrOutName: "Mason Greenwood", detail: "Corner rentrant repris de la tête" },
      { id: "9006-3", minute: 89, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Jonathan Rowe", assistOrOutName: "Quentin Merlin", detail: "Exploit individuel côté gauche" },
    ] },
  { id: 9007, dateUtc: "2026-09-27T18:45:00Z", comp: COMP_L1, round: "Journée 6", roundNumber: 6, isHome: true, oppId: 95, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 4, awayScore: 1, htHome: 2, htAway: 0, status: "FT",
    scorers: [{ minute: 8, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 27, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 52, playerName: "Emegha", teamId: 95, type: "goal" }, { minute: 66, playerName: "Harit", teamId: OM_TEAM_ID, type: "goal" }, { minute: 83, playerName: "R. Vaz", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9007-1", minute: 8, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Lob subtil" },
      { id: "9007-2", minute: 27, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Coup franc direct" },
      { id: "9007-3", minute: 52, type: "goal", teamId: 95, isOm: false, playerName: "Emanuel Emegha", detail: "Contre rapide" },
      { id: "9007-4", minute: 66, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Harit", detail: "Frappe croisée" },
      { id: "9007-5", minute: 83, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Robinio Vaz", detail: "Premier but en Ligue 1" },
    ] },
  // Octobre 2026
  { id: 9008, dateUtc: "2026-10-01T19:00:00Z", comp: COMP_UCL, round: "Journée 2", roundNumber: 2, isHome: false, oppId: 541, venue: "Estadio Santiago Bernabéu", city: "Madrid", homeScore: 3, awayScore: 1, htHome: 2, htAway: 1, status: "FT",
    scorers: [{ minute: 17, playerName: "Mbappé", teamId: 541, type: "goal" }, { minute: 31, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 44, playerName: "Vinícius Jr", teamId: 541, type: "goal" }, { minute: 79, playerName: "Bellingham", teamId: 541, type: "goal" }],
    events: [
      { id: "9008-1", minute: 17, type: "goal", teamId: 541, isOm: false, playerName: "Kylian Mbappé", detail: "Accélération dans l'axe" },
      { id: "9008-2", minute: 31, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Transition fulgurante" },
      { id: "9008-3", minute: 44, type: "goal", teamId: 541, isOm: false, playerName: "Vinícius Jr", detail: "Enroulé petit filet" },
      { id: "9008-4", minute: 79, type: "goal", teamId: 541, isOm: false, playerName: "Jude Bellingham", detail: "Reprise dans les six mètres" },
    ] },
  { id: 9009, dateUtc: "2026-10-04T18:45:00Z", comp: COMP_L1, round: "Journée 7", roundNumber: 7, isHome: false, oppId: 77, venue: "Stade Raymond-Kopa", city: "Angers", homeScore: 0, awayScore: 1, htHome: 0, htAway: 0, status: "FT",
    scorers: [{ minute: 74, playerName: "Rabiot", teamId: OM_TEAM_ID, type: "goal" }],
    events: [{ id: "9009-1", minute: 74, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Adrien Rabiot", detail: "Frappe limpide aux 20 mètres" }] },
  { id: 9010, dateUtc: "2026-10-18T18:45:00Z", comp: COMP_L1, round: "Journée 8", roundNumber: 8, isHome: true, oppId: 82, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 3, awayScore: 0, htHome: 1, htAway: 0, status: "FT",
    scorers: [{ minute: 21, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }, { minute: 56, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 88, playerName: "Maupay", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9010-1", minute: 21, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", detail: "Plat du pied" },
      { id: "9010-2", minute: 56, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Frappe puissante" },
      { id: "9010-3", minute: 88, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Neal Maupay", detail: "Déviation au premier poteau" },
    ] },
  { id: 9011, dateUtc: "2026-10-22T19:00:00Z", comp: COMP_UCL, round: "Journée 3", roundNumber: 3, isHome: true, oppId: 211, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 2, awayScore: 0, htHome: 1, htAway: 0, status: "FT",
    scorers: [{ minute: 37, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 69, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9011-1", minute: 37, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Crochet + frappe croisée" },
      { id: "9011-2", minute: 69, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", detail: "Action collective en 6 passes" },
    ] },
  { id: 9012, dateUtc: "2026-10-25T19:45:00Z", comp: COMP_L1, round: "Journée 9", roundNumber: 9, isHome: true, oppId: 85, venue: "CEPAC Vélodrome", city: "Marseille", referee: "Clément Turpin", homeScore: 1, awayScore: 1, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 28, playerName: "Dembélé", teamId: 85, type: "goal" }, { minute: 77, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9012-1", minute: 28, type: "goal", teamId: 85, isOm: false, playerName: "Ousmane Dembélé", assistOrOutName: "Vitinha", detail: "Frappe croisée au second poteau" },
      { id: "9012-2", minute: 51, type: "var", teamId: OM_TEAM_ID, isOm: true, playerName: "Arbitrage vidéo", detail: "But refusé pour hors-jeu de Gouiri" },
      { id: "9012-3", minute: 63, type: "yellow_card", teamId: OM_TEAM_ID, isOm: true, playerName: "Pierre-Emile Højbjerg", detail: "Intervention appuyée" },
      { id: "9012-4", minute: 77, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", assistOrOutName: "Amine Harit", detail: "Frappe fulgurante qui fait trembler le Vélodrome" },
    ],
    stats: { possessionHome: 47, xgHome: 1.64, xgAway: 1.48, shotsHome: 14, shotsAway: 13, sotHome: 5, sotAway: 5, cornersHome: 6, cornersAway: 4, foulsHome: 14, foulsAway: 12, yellowHome: 3, yellowAway: 2, redHome: 0, redAway: 0, passesHome: 438, passesAway: 502, passesPctHome: 84, passesPctAway: 88 } },
  // Novembre 2026
  { id: 9013, dateUtc: "2026-11-01T19:45:00Z", comp: COMP_L1, round: "Journée 10", roundNumber: 10, isHome: false, oppId: 83, venue: "Stade de la Beaujoire", city: "Nantes", homeScore: 1, awayScore: 2, htHome: 1, htAway: 1, status: "FT",
    scorers: [{ minute: 16, playerName: "Simon", teamId: 83, type: "goal" }, { minute: 42, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 85, playerName: "Rongier", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9013-1", minute: 16, type: "goal", teamId: 83, isOm: false, playerName: "Moses Simon", detail: "Contre rapide" },
      { id: "9013-2", minute: 42, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Frappe enroulée" },
      { id: "9013-3", minute: 85, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Valentin Rongier", detail: "But de la victoire contre son ancien club" },
    ] },
  { id: 9014, dateUtc: "2026-11-05T20:00:00Z", comp: COMP_UCL, round: "Journée 4", roundNumber: 4, isHome: false, oppId: 505, venue: "Stadio Giuseppe Meazza", city: "Milan", homeScore: 1, awayScore: 1, htHome: 1, htAway: 0, status: "FT",
    scorers: [{ minute: 36, playerName: "Lautaro Martínez", teamId: 505, type: "goal" }, { minute: 68, playerName: "Rabiot", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9014-1", minute: 36, type: "goal", teamId: 505, isOm: false, playerName: "Lautaro Martínez", detail: "Tête décroisée" },
      { id: "9014-2", minute: 68, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Adrien Rabiot", detail: "Frappe du gauche imparable" },
    ] },
  { id: 9015, dateUtc: "2026-11-08T19:45:00Z", comp: COMP_L1, round: "Journée 11", roundNumber: 11, isHome: true, oppId: 108, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 0, awayScore: 1, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 39, playerName: "Sinayoko", teamId: 108, type: "goal" }],
    events: [
      { id: "9015-1", minute: 39, type: "goal", teamId: 108, isOm: false, playerName: "Lassine Sinayoko", detail: "Contre-attaque clinique" },
      { id: "9015-2", minute: 61, type: "red_card", teamId: OM_TEAM_ID, isOm: true, playerName: "Lilian Brassier", detail: "Faute en position de dernier défenseur" },
    ] },
  { id: 9016, dateUtc: "2026-11-22T16:00:00Z", comp: COMP_L1, round: "Journée 12", roundNumber: 12, isHome: false, oppId: 116, venue: "Stade Bollaert-Delelis", city: "Lens", homeScore: 1, awayScore: 3, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 34, playerName: "Højbjerg", teamId: OM_TEAM_ID, type: "goal" }, { minute: 53, playerName: "Sotoca", teamId: 116, type: "goal" }, { minute: 67, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 90, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9016-1", minute: 34, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Pierre-Emile Højbjerg", detail: "Coup franc dévié" },
      { id: "9016-2", minute: 53, type: "goal", teamId: 116, isOm: false, playerName: "Florian Sotoca", detail: "Tête au second poteau" },
      { id: "9016-3", minute: 67, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Frappe en première intention" },
      { id: "9016-4", minute: 90, extraMinute: 2, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Break dans le temps additionnel" },
    ] },
  { id: 9017, dateUtc: "2026-11-26T20:00:00Z", comp: COMP_UCL, round: "Journée 5", roundNumber: 5, isHome: true, oppId: 197, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 3, awayScore: 1, htHome: 2, htAway: 0, status: "FT",
    scorers: [{ minute: 11, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 29, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 59, playerName: "De Jong", teamId: 197, type: "goal" }, { minute: 78, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9017-1", minute: 11, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Tir croisé à ras de terre" },
      { id: "9017-2", minute: 29, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Enroulé côté fermé" },
      { id: "9017-3", minute: 59, type: "goal", teamId: 197, isOm: false, playerName: "Luuk de Jong", detail: "Tête puissante" },
      { id: "9017-4", minute: 78, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", detail: "Contre rapide" },
    ] },
  { id: 9018, dateUtc: "2026-11-29T19:45:00Z", comp: COMP_L1, round: "Journée 13", roundNumber: 13, isHome: true, oppId: 91, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 2, awayScore: 1, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 32, playerName: "Golovin", teamId: 91, type: "goal" }, { minute: 54, playerName: "L. Henrique", teamId: OM_TEAM_ID, type: "goal" }, { minute: 88, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "penalty" }],
    events: [
      { id: "9018-1", minute: 32, type: "goal", teamId: 91, isOm: false, playerName: "Aleksandr Golovin", detail: "Frappe placée" },
      { id: "9018-2", minute: 54, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Luis Henrique", detail: "Tête plongeante" },
      { id: "9018-3", minute: 88, type: "penalty", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Pénalty décisif en fin de match" },
    ] },
  // Décembre 2026
  { id: 9019, dateUtc: "2026-12-06T19:45:00Z", comp: COMP_L1, round: "Journée 14", roundNumber: 14, isHome: false, oppId: 1063, venue: "Stade Geoffroy-Guichard", city: "Saint-Étienne", homeScore: 0, awayScore: 2, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 23, playerName: "Rabiot", teamId: OM_TEAM_ID, type: "goal" }, { minute: 65, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9019-1", minute: 23, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Adrien Rabiot", detail: "Tête décroisée" },
      { id: "9019-2", minute: 65, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", detail: "Reprise croisée" },
    ] },
  { id: 9020, dateUtc: "2026-12-10T20:00:00Z", comp: COMP_UCL, round: "Journée 6", roundNumber: 6, isHome: false, oppId: 569, venue: "Jan Breydelstadion", city: "Bruges", homeScore: 1, awayScore: 2, htHome: 0, htAway: 1, status: "FT",
    scorers: [{ minute: 27, playerName: "Højbjerg", teamId: OM_TEAM_ID, type: "goal" }, { minute: 58, playerName: "Vanaken", teamId: 569, type: "goal" }, { minute: 76, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9020-1", minute: 27, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Pierre-Emile Højbjerg", detail: "Frappe ras de terre" },
      { id: "9020-2", minute: 58, type: "goal", teamId: 569, isOm: false, playerName: "Hans Vanaken", detail: "Tête sur coup de pied arrêté" },
      { id: "9020-3", minute: 76, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", detail: "Enroulé parfait dans le petit filet" },
    ] },
  { id: 9021, dateUtc: "2026-12-13T16:00:00Z", comp: COMP_L1, round: "Journée 15", roundNumber: 15, isHome: true, oppId: 79, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: 1, awayScore: 1, htHome: 1, htAway: 0, status: "FT",
    scorers: [{ minute: 18, playerName: "Murillo", teamId: OM_TEAM_ID, type: "goal" }, { minute: 86, playerName: "David", teamId: 79, type: "goal" }],
    events: [
      { id: "9021-1", minute: 18, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Michael Amir Murillo", detail: "Montée tranchante côté droit" },
      { id: "9021-2", minute: 86, type: "goal", teamId: 79, isOm: false, playerName: "Jonathan David", detail: "Égalisation tardive sur corner" },
    ] },
  { id: 9022, dateUtc: "2026-12-19T19:45:00Z", comp: COMP_L1, round: "Journée 16", roundNumber: 16, isHome: false, oppId: 111, venue: "Stade Océane", city: "Le Havre", homeScore: 1, awayScore: 2, htHome: 0, htAway: 2, status: "FT",
    scorers: [{ minute: 15, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 38, playerName: "Greenwood", teamId: OM_TEAM_ID, type: "goal" }, { minute: 71, playerName: "Ayew", teamId: 111, type: "goal" }],
    events: [
      { id: "9022-1", minute: 15, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", assistOrOutName: "Quentin Merlin", detail: "Frappe croisée" },
      { id: "9022-2", minute: 38, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Mason Greenwood", assistOrOutName: "Pierre-Emile Højbjerg", detail: "Enroulé du gauche" },
      { id: "9022-3", minute: 71, type: "goal", teamId: 111, isOm: false, playerName: "André Ayew", detail: "Tête décroisée face à son ancien club" },
    ] },
  { id: 9023, dateUtc: "2026-12-22T14:00:00Z", comp: COMP_CDF, round: "32e de finale", isHome: false, oppId: 109, venue: "Stade Marcel-Tribut", city: "Dunkerque", referee: "Ruddy Buquet", homeScore: 0, awayScore: 3, htHome: 0, htAway: 1, status: "FT",
    xgUnavailable: true,
    scorers: [{ minute: 24, playerName: "Gouiri", teamId: OM_TEAM_ID, type: "goal" }, { minute: 61, playerName: "Brassier", teamId: OM_TEAM_ID, type: "goal" }, { minute: 82, playerName: "Nadir", teamId: OM_TEAM_ID, type: "goal" }],
    events: [
      { id: "9023-1", minute: 24, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Amine Gouiri", assistOrOutName: "Amine Harit", detail: "Reprise croisée" },
      { id: "9023-2", minute: 61, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Lilian Brassier", assistOrOutName: "Valentin Rongier", detail: "Tête sur corner" },
      { id: "9023-3", minute: 82, type: "goal", teamId: OM_TEAM_ID, isOm: true, playerName: "Bilal Nadir", assistOrOutName: "Luis Henrique", detail: "Frappe limpide dans le petit filet" },
    ],
    stats: { possessionHome: 34, shotsHome: 6, shotsAway: 18, sotHome: 2, sotAway: 9, cornersHome: 3, cornersAway: 8, foulsHome: 15, foulsAway: 9, yellowHome: 2, yellowAway: 1, redHome: 0, redAway: 0, passesHome: 294, passesAway: 612, passesPctHome: 74, passesPctAway: 89 } },

  // Prochains matchs (Janvier → Mai 2027)
  { id: 9024, dateUtc: "2027-01-03T19:45:00Z", comp: COMP_L1, round: "Journée 17", roundNumber: 17, isHome: true, oppId: 97, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9025, dateUtc: "2027-01-10T19:45:00Z", comp: COMP_L1, round: "Journée 18", roundNumber: 18, isHome: false, oppId: 94, venue: "Roazhon Park", city: "Rennes", homeScore: null, awayScore: null, status: "NS" },
  { id: 9026, dateUtc: "2027-01-14T20:10:00Z", comp: COMP_CDF, round: "16e de finale", isHome: true, oppId: 112, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9027, dateUtc: "2027-01-17T19:45:00Z", comp: COMP_L1, round: "Journée 19", roundNumber: 19, isHome: true, oppId: 95, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9028, dateUtc: "2027-01-21T20:00:00Z", comp: COMP_UCL, round: "Journée 7", roundNumber: 7, isHome: true, oppId: 40, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9029, dateUtc: "2027-01-24T19:45:00Z", comp: COMP_L1, round: "Journée 20", roundNumber: 20, isHome: false, oppId: 84, venue: "Allianz Riviera", city: "Nice", homeScore: null, awayScore: null, status: "NS" },
  { id: 9030, dateUtc: "2027-01-29T20:00:00Z", comp: COMP_UCL, round: "Journée 8", roundNumber: 8, isHome: false, oppId: 168, venue: "BayArena", city: "Leverkusen", homeScore: null, awayScore: null, status: "NS" },
  { id: 9031, dateUtc: "2027-02-02T19:45:00Z", comp: COMP_L1, round: "Journée 21", roundNumber: 21, isHome: true, oppId: 80, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9032, dateUtc: "2027-02-08T19:45:00Z", comp: COMP_L1, round: "Journée 22", roundNumber: 22, isHome: false, oppId: 77, venue: "Stade Raymond-Kopa", city: "Angers", homeScore: null, awayScore: null, status: "NS" },
  { id: 9033, dateUtc: "2027-02-15T19:45:00Z", comp: COMP_L1, round: "Journée 23", roundNumber: 23, isHome: true, oppId: 1063, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9034, dateUtc: "2027-02-22T19:45:00Z", comp: COMP_L1, round: "Journée 24", roundNumber: 24, isHome: false, oppId: 108, venue: "Stade de l'Abbé-Deschamps", city: "Auxerre", homeScore: null, awayScore: null, status: "NS" },
  { id: 9035, dateUtc: "2027-03-08T19:45:00Z", comp: COMP_L1, round: "Journée 25", roundNumber: 25, isHome: false, oppId: 85, venue: "Parc des Princes", city: "Paris", homeScore: null, awayScore: null, status: "NS" },
  { id: 9036, dateUtc: "2027-03-15T19:45:00Z", comp: COMP_L1, round: "Journée 26", roundNumber: 26, isHome: true, oppId: 116, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9037, dateUtc: "2027-04-12T19:00:00Z", comp: COMP_L1, round: "Journée 29", roundNumber: 29, isHome: false, oppId: 91, venue: "Stade Louis-II", city: "Monaco", homeScore: null, awayScore: null, status: "NS" },
  { id: 9038, dateUtc: "2027-05-03T19:00:00Z", comp: COMP_L1, round: "Journée 32", roundNumber: 32, isHome: false, oppId: 79, venue: "Decathlon Arena", city: "Lille", homeScore: null, awayScore: null, status: "NS" },
  { id: 9039, dateUtc: "2027-05-16T19:00:00Z", comp: COMP_L1, round: "Journée 34", roundNumber: 34, isHome: true, oppId: 106, venue: "CEPAC Vélodrome", city: "Marseille", homeScore: null, awayScore: null, status: "NS" },
];

export function getDemoMatches(season: number): MatchSummary[] {
  if (season === 2025) {
    return MATCH_SEEDS_2026.slice(0, 12).map((s) => ({
      ...mkMatch({
        ...s,
        id: s.id - 1000,
        dateUtc: s.dateUtc.replace("2026-", "2025-").replace("2027-", "2026-"),
        status: "FT",
        homeScore: s.homeScore ?? 2,
        awayScore: s.awayScore ?? 1,
      }),
      season: 2025,
    }));
  }
  return MATCH_SEEDS_2026.map(mkMatch);
}

function buildOmLineup(isCdf = false): TeamLineup {
  const startXI: LineupPlayer[] = isCdf
    ? [
        { id: 1002, name: "J. de Lange", number: 12, position: "Goalkeeper", grid: "1:1" },
        { id: 1012, name: "M. Murillo", number: 62, position: "Defender", grid: "2:4" },
        { id: 1011, name: "L. Balerdi", number: 5, position: "Defender", grid: "2:3", isCaptain: true },
        { id: 1015, name: "L. Brassier", number: 20, position: "Defender", grid: "2:2", events: ["goal"] },
        { id: 1016, name: "U. Garcia", number: 6, position: "Defender", grid: "2:1" },
        { id: 1021, name: "P.-E. Højbjerg", number: 23, position: "Midfielder", grid: "3:2", events: ["sub_out"] },
        { id: 1024, name: "V. Rongier", number: 21, position: "Midfielder", grid: "3:1" },
        { id: 1026, name: "B. Nadir", number: 26, position: "Midfielder", grid: "4:3", events: ["goal"] },
        { id: 1025, name: "A. Harit", number: 11, position: "Midfielder", grid: "4:2" },
        { id: 1035, name: "J. Rowe", number: 17, position: "Attacker", grid: "4:1", events: ["sub_out"] },
        { id: 1032, name: "A. Gouiri", number: 9, position: "Attacker", grid: "5:1", events: ["goal", "sub_out"] },
      ]
    : [
        { id: 1001, name: "G. Rulli", number: 1, position: "Goalkeeper", grid: "1:1", rating: 7.4 },
        { id: 1012, name: "M. Murillo", number: 62, position: "Defender", grid: "2:4", rating: 7.2 },
        { id: 1011, name: "L. Balerdi", number: 5, position: "Defender", grid: "2:3", isCaptain: true, rating: 7.5 },
        { id: 1014, name: "D. Cornelius", number: 13, position: "Defender", grid: "2:2", rating: 7.0 },
        { id: 1013, name: "Q. Merlin", number: 3, position: "Defender", grid: "2:1", rating: 7.1 },
        { id: 1021, name: "P.-E. Højbjerg", number: 23, position: "Midfielder", grid: "3:2", rating: 7.6, events: ["yellow"] },
        { id: 1022, name: "A. Rabiot", number: 25, position: "Midfielder", grid: "3:1", rating: 7.7 },
        { id: 1031, name: "M. Greenwood", number: 10, position: "Attacker", grid: "4:3", rating: 8.1, events: ["goal"] },
        { id: 1025, name: "A. Harit", number: 11, position: "Midfielder", grid: "4:2", rating: 7.3 },
        { id: 1033, name: "L. Henrique", number: 44, position: "Attacker", grid: "4:1", rating: 7.4 },
        { id: 1032, name: "A. Gouiri", number: 9, position: "Attacker", grid: "5:1", rating: 7.6, events: ["sub_out"] },
      ];

  const substitutes: LineupPlayer[] = [
    { id: isCdf ? 1001 : 1002, name: isCdf ? "G. Rulli" : "J. de Lange", number: isCdf ? 1 : 12, position: "Goalkeeper" },
    { id: 1023, name: "G. Kondogbia", number: 19, position: "Midfielder" },
    { id: 1024, name: "V. Rongier", number: 21, position: "Midfielder" },
    { id: 1034, name: "N. Maupay", number: 8, position: "Attacker", events: ["sub_in"] },
    { id: 1035, name: "J. Rowe", number: 17, position: "Attacker" },
    { id: 1036, name: "R. Vaz", number: 34, position: "Attacker" },
    { id: 1017, name: "P. Lirola", number: 29, position: "Defender" },
  ];

  return {
    team: OM,
    formation: "4-2-3-1",
    coach: "Roberto De Zerbi",
    startXI,
    substitutes: substitutes.filter(sub => !startXI.some(p => p.id === sub.id)),
  };
}

function buildOpponentLineup(opp: TeamRef): TeamLineup {
  const startXI: LineupPlayer[] = [
    { id: 2001, name: "Gardien", number: 16, position: "Goalkeeper", grid: "1:1", rating: 6.7 },
    { id: 2002, name: "Latéral D", number: 2, position: "Defender", grid: "2:4", rating: 6.5 },
    { id: 2003, name: "Défenseur C", number: 4, position: "Defender", grid: "2:3", isCaptain: true, rating: 6.8 },
    { id: 2004, name: "Défenseur C", number: 5, position: "Defender", grid: "2:2", rating: 6.4 },
    { id: 2005, name: "Latéral G", number: 21, position: "Defender", grid: "2:1", rating: 6.6 },
    { id: 2006, name: "Milieu D", number: 6, position: "Midfielder", grid: "3:3", rating: 6.7, events: ["yellow"] },
    { id: 2007, name: "Sentinelle", number: 8, position: "Midfielder", grid: "3:2", rating: 6.9 },
    { id: 2008, name: "Milieu G", number: 14, position: "Midfielder", grid: "3:1", rating: 6.5 },
    { id: 2009, name: "Ailier D", number: 7, position: "Attacker", grid: "4:3", rating: 6.8 },
    { id: 2010, name: "Avant-centre", number: 9, position: "Attacker", grid: "4:2", rating: 6.9 },
    { id: 2011, name: "Ailier G", number: 11, position: "Attacker", grid: "4:1", rating: 6.6 },
  ];

  return {
    team: opp,
    formation: "4-3-3",
    coach: "Entraîneur principal",
    startXI,
    substitutes: [
      { id: 2020, name: "Remplaçant G", number: 1, position: "Goalkeeper" },
      { id: 2021, name: "Remplaçant D", number: 15, position: "Defender" },
      { id: 2022, name: "Remplaçant M", number: 18, position: "Midfielder" },
      { id: 2023, name: "Remplaçant A", number: 20, position: "Attacker" },
    ],
  };
}

function buildDefaultStats(seed: MatchSeed): MatchStatItem[] {
  const s = seed.stats ?? {
    possessionHome: seed.isHome ? 57 : 45,
    xgHome: seed.isHome ? 1.92 : 1.08,
    xgAway: seed.isHome ? 0.96 : 1.78,
    shotsHome: seed.isHome ? 16 : 10,
    shotsAway: seed.isHome ? 9 : 14,
    sotHome: seed.isHome ? 7 : 4,
    sotAway: seed.isHome ? 3 : 6,
    cornersHome: seed.isHome ? 7 : 4,
    cornersAway: seed.isHome ? 3 : 6,
    foulsHome: 11,
    foulsAway: 13,
    yellowHome: 2,
    yellowAway: 2,
    redHome: 0,
    redAway: 0,
    passesHome: seed.isHome ? 534 : 412,
    passesAway: seed.isHome ? 392 : 510,
    passesPctHome: seed.isHome ? 88 : 82,
    passesPctAway: seed.isHome ? 81 : 87,
  };

  return [
    { key: "possession", label: "Possession", homeValue: s.possessionHome, awayValue: 100 - s.possessionHome, unit: "%" },
    {
      key: "xg",
      label: "Expected Goals (xG)",
      homeValue: seed.xgUnavailable ? null : (s.xgHome ?? null),
      awayValue: seed.xgUnavailable ? null : (s.xgAway ?? null),
      unit: "xg",
      isUnavailable: Boolean(seed.xgUnavailable),
    },
    { key: "shots", label: "Tirs totaux", homeValue: s.shotsHome, awayValue: s.shotsAway },
    { key: "shots_on_target", label: "Tirs cadrés", homeValue: s.sotHome, awayValue: s.sotAway },
    { key: "corners", label: "Corners", homeValue: s.cornersHome, awayValue: s.cornersAway },
    { key: "fouls", label: "Fautes", homeValue: s.foulsHome, awayValue: s.foulsAway },
    { key: "yellow_cards", label: "Cartons jaunes", homeValue: s.yellowHome, awayValue: s.yellowAway },
    { key: "red_cards", label: "Cartons rouges", homeValue: s.redHome, awayValue: s.redAway },
    { key: "passes", label: "Passes totales", homeValue: s.passesHome, awayValue: s.passesAway },
    { key: "passes_pct", label: "Précision de passes", homeValue: s.passesPctHome, awayValue: s.passesPctAway, unit: "%" },
  ];
}

function buildH2H(opp: TeamRef, comp: CompetitionMeta): H2HSummary {
  const mkHist = (
    idx: number,
    dateUtc: string,
    isHome: boolean,
    omScore: number,
    oppScore: number,
  ): MatchSummary => {
    const s: MatchSummary = {
      id: 80000 + opp.id * 10 + idx,
      dateUtc,
      season: Number(dateUtc.slice(0, 4)),
      competition: comp,
      round: "Confrontation précédente",
      venue: isHome ? "CEPAC Vélodrome" : "Stade adverse",
      isHome,
      homeTeam: isHome ? OM : opp,
      awayTeam: isHome ? opp : OM,
      score: {
        home: isHome ? omScore : oppScore,
        away: isHome ? oppScore : omScore,
      },
      status: { code: "FINISHED", label: "Terminé", shortApiCode: "FT", isLive: false, minute: 90 },
    };
    s.omOutcome = computeOmOutcome(s);
    return s;
  };

  const matches = [
    mkHist(1, "2026-04-12T19:00:00Z", true, 2, 1),
    mkHist(2, "2025-11-02T19:45:00Z", false, 1, 1),
    mkHist(3, "2025-03-16T19:45:00Z", true, 3, 1),
    mkHist(4, "2024-10-20T18:45:00Z", false, 0, 1),
    mkHist(5, "2024-02-11T19:45:00Z", true, 2, 0),
  ];

  return {
    omWins: matches.filter((m) => m.omOutcome === "W").length,
    draws: matches.filter((m) => m.omOutcome === "D").length,
    opponentWins: matches.filter((m) => m.omOutcome === "L").length,
    matches,
  };
}

export function getDemoMatchDetail(matchId: number): MatchDetail | null {
  const seed = MATCH_SEEDS_2026.find((s) => s.id === matchId || s.id - 1000 === matchId);
  if (!seed) return null;
  const effectiveSeed = seed.id - 1000 === matchId
    ? { ...seed, id: matchId, status: "FT" as const, homeScore: seed.homeScore ?? 2, awayScore: seed.awayScore ?? 1 }
    : seed;

  const summary = seed.id === matchId
    ? mkMatch(effectiveSeed)
    : getDemoMatches(2025).find((match) => match.id === matchId);
  if (!summary) return null;
  const opp = getTeam(effectiveSeed.oppId);
  const isFinished = summary.status.code === "FINISHED";
  const isCdf = summary.competition.key === "coupe_de_france";

  const omLineup = buildOmLineup(isCdf);
  const oppLineup = buildOpponentLineup(opp);

  return {
    ...summary,
    events: isFinished ? (effectiveSeed.events ?? []) : [],
    lineups: {
      home: effectiveSeed.isHome ? omLineup : oppLineup,
      away: effectiveSeed.isHome ? oppLineup : omLineup,
    },
    statistics: isFinished ? buildDefaultStats(effectiveSeed) : [],
    h2h: buildH2H(opp, summary.competition),
    notes: isCdf && effectiveSeed.xgUnavailable
      ? ["Les Expected Goals (xG) et notes individuelles ne sont pas fournis par l'organisateur sur ce tour de Coupe de France."]
      : !isFinished
        ? ["Compositions probables affichées à titre indicatif en attendant l'annonce officielle H-1."]
        : undefined,
  };
}

function l1Zone(rank: number): StandingZone {
  if (rank <= 3) return "ucl";
  if (rank === 4) return "ucl_playoff";
  if (rank === 5) return "uel";
  if (rank === 6) return "uecl";
  if (rank === 16) return "relegation_playoff";
  if (rank >= 17) return "relegation";
  return "none";
}

function euZone(rank: number): StandingZone {
  if (rank <= 8) return "direct_r16";
  if (rank <= 24) return "knockout_playoff";
  return "eliminated";
}

const L1_STANDINGS_RAW: Array<{
  teamId: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  form: MatchOutcome[];
}> = [
  { teamId: 85, w: 12, d: 3, l: 1, gf: 39, ga: 14, form: ["W", "D", "W", "W", "W"] },
  { teamId: OM_TEAM_ID, w: 11, d: 3, l: 2, gf: 34, ga: 14, form: ["W", "W", "W", "D", "W"] },
  { teamId: 91, w: 10, d: 3, l: 3, gf: 30, ga: 17, form: ["W", "L", "W", "D", "W"] },
  { teamId: 79, w: 9, d: 4, l: 3, gf: 26, ga: 15, form: ["D", "W", "W", "D", "W"] },
  { teamId: 80, w: 8, d: 4, l: 4, gf: 28, ga: 20, form: ["W", "W", "D", "L", "W"] },
  { teamId: 84, w: 7, d: 6, l: 3, gf: 24, ga: 16, form: ["D", "W", "D", "W", "D"] },
  { teamId: 116, w: 7, d: 5, l: 4, gf: 22, ga: 18, form: ["L", "W", "D", "W", "L"] },
  { teamId: 95, w: 7, d: 4, l: 5, gf: 27, ga: 25, form: ["W", "D", "L", "W", "W"] },
  { teamId: 94, w: 6, d: 4, l: 6, gf: 23, ga: 22, form: ["L", "W", "W", "L", "D"] },
  { teamId: 106, w: 6, d: 3, l: 7, gf: 21, ga: 24, form: ["W", "L", "L", "W", "D"] },
  { teamId: 96, w: 5, d: 5, l: 6, gf: 19, ga: 20, form: ["D", "D", "W", "L", "L"] },
  { teamId: 108, w: 5, d: 4, l: 7, gf: 20, ga: 26, form: ["W", "L", "D", "L", "W"] },
  { teamId: 83, w: 4, d: 6, l: 6, gf: 18, ga: 22, form: ["L", "D", "D", "W", "L"] },
  { teamId: 1063, w: 4, d: 4, l: 8, gf: 16, ga: 28, form: ["L", "W", "L", "L", "D"] },
  { teamId: 77, w: 4, d: 4, l: 8, gf: 15, ga: 27, form: ["D", "L", "L", "D", "W"] },
  { teamId: 111, w: 3, d: 4, l: 9, gf: 14, ga: 29, form: ["L", "L", "W", "L", "L"] },
  { teamId: 82, w: 3, d: 3, l: 10, gf: 15, ga: 33, form: ["L", "D", "L", "L", "L"] },
  { teamId: 97, w: 2, d: 3, l: 11, gf: 13, ga: 34, form: ["L", "L", "D", "L", "W"] },
];

export function getDemoStandings(season: number): StandingsBundle {
  const adj = season === 2025 ? -1 : 0;
  const allL1: StandingRow[] = sortStandings(
    L1_STANDINGS_RAW.map((r, i) => {
      const w = Math.max(1, r.w + (i === 1 ? adj : 0));
      const d = r.d;
      const l = Math.max(0, r.l - (i === 1 ? adj : 0));
      return {
        rank: i + 1,
        team: getTeam(r.teamId),
        played: w + d + l,
        won: w,
        drawn: d,
        lost: l,
        goalsFor: r.gf,
        goalsAgainst: r.ga,
        goalDiff: r.gf - r.ga,
        points: w * 3 + d,
        form: r.form,
        zone: "none" as StandingZone,
      };
    }),
  ).map((row) => ({ ...row, zone: l1Zone(row.rank) }));

  const buildSplit = (isHome: boolean): StandingRow[] =>
    sortStandings(
      allL1.map((row, idx) => {
        const halfW = isHome ? Math.ceil(row.won * 0.6) : Math.floor(row.won * 0.4);
        const halfD = isHome ? Math.floor(row.drawn * 0.45) : Math.ceil(row.drawn * 0.55);
        const halfL = isHome ? Math.floor(row.lost * 0.4) : Math.ceil(row.lost * 0.6);
        const gf = isHome ? Math.ceil(row.goalsFor * 0.58) : Math.floor(row.goalsFor * 0.42);
        const ga = isHome ? Math.floor(row.goalsAgainst * 0.44) : Math.ceil(row.goalsAgainst * 0.56);
        return {
          ...row,
          rank: idx + 1,
          played: halfW + halfD + halfL,
          won: halfW,
          drawn: halfD,
          lost: halfL,
          goalsFor: gf,
          goalsAgainst: ga,
          goalDiff: gf - ga,
          points: halfW * 3 + halfD,
        };
      }),
    ).map((row) => ({ ...row, zone: l1Zone(row.rank) }));

  // 36-team Champions League league phase
  const euOrder = [
    40, 529, 541, 505, 42, 157, OM_TEAM_ID, 50,
    168, 530, 499, 85, 165, 228, 66, 211,
    91, 496, 489, 79, 212, 197, 209, 194,
    569, 492, 536, 173, 49, 47, 247, 611,
    550, 571, 558, 604,
  ];
  const euPoints = [
    18, 15, 15, 14, 13, 13, 13, 12,
    12, 12, 11, 11, 10, 10, 10, 10,
    9, 9, 9, 9, 8, 8, 8, 8,
    7, 7, 6, 6, 6, 5, 4, 4,
    3, 3, 2, 0,
  ];

  const euTable: StandingRow[] = euOrder.map((teamId, i) => {
    const pts = euPoints[i] ?? 0;
    const won = Math.floor(pts / 3);
    const drawn = pts % 3;
    const lost = Math.max(0, 6 - won - drawn);
    const gf = Math.max(2, 16 - Math.floor(i * 0.35));
    const ga = Math.max(2, 3 + Math.floor(i * 0.38));
    const form: MatchOutcome[] =
      teamId === OM_TEAM_ID
        ? ["W", "L", "W", "D", "W"]
        : i < 8
          ? ["W", "W", "D", "W", "W"]
          : i < 24
            ? ["W", "L", "D", "W", "L"]
            : ["L", "L", "D", "L", "L"];

    return {
      rank: i + 1,
      team: getTeam(teamId),
      played: 6,
      won,
      drawn,
      lost,
      goalsFor: gf,
      goalsAgainst: ga,
      goalDiff: gf - ga,
      points: pts,
      form,
      zone: euZone(i + 1),
    };
  });

  const euKnockout: KnockoutRound[] = [
    {
      key: "playoffs",
      name: "Barrages (Aperçu projeté)",
      ties: [
        { id: "eu-po-1", round: "Barrages", homeTeam: getTeam(168), awayTeam: getTeam(194), scoreText: "Fév. 2027", status: "UPCOMING" },
        { id: "eu-po-2", round: "Barrages", homeTeam: getTeam(85), awayTeam: getTeam(212), scoreText: "Fév. 2027", status: "UPCOMING" },
        { id: "eu-po-3", round: "Barrages", homeTeam: getTeam(165), awayTeam: getTeam(79), scoreText: "Fév. 2027", status: "UPCOMING" },
        { id: "eu-po-4", round: "Barrages", homeTeam: getTeam(228), awayTeam: getTeam(489), scoreText: "Fév. 2027", status: "UPCOMING" },
      ],
    },
    {
      key: "r16",
      name: "Huitièmes de finale",
      ties: [
        { id: "eu-r16-1", round: "1/8 de finale", homeTeam: OM, awayTeam: getTeam(530), scoreText: "Mars 2027", status: "UPCOMING" },
        { id: "eu-r16-2", round: "1/8 de finale", homeTeam: getTeam(40), awayTeam: getTeam(211), scoreText: "Mars 2027", status: "UPCOMING" },
        { id: "eu-r16-3", round: "1/8 de finale", homeTeam: getTeam(529), awayTeam: getTeam(499), scoreText: "Mars 2027", status: "UPCOMING" },
        { id: "eu-r16-4", round: "1/8 de finale", homeTeam: getTeam(541), awayTeam: getTeam(91), scoreText: "Mars 2027", status: "UPCOMING" },
      ],
    },
  ];

  const cdfOmPath: CupRoundItem[] = [
    {
      round: "32e de finale",
      matchId: 9023,
      opponent: getTeam(109),
      isHome: false,
      dateUtc: "2026-12-22T14:00:00Z",
      scoreText: "0 - 3",
      status: "FINISHED",
      outcome: "W",
      note: "Qualification maîtrisée à Dunkerque",
    },
    {
      round: "16e de finale",
      matchId: 9026,
      opponent: getTeam(112),
      isHome: true,
      dateUtc: "2027-01-14T20:10:00Z",
      scoreText: "À venir",
      status: "UPCOMING",
      note: "CEPAC Vélodrome",
    },
  ];

  const cdfBracket: KnockoutRound[] = [
    {
      key: "cdf-16",
      name: "16e de finale",
      ties: [
        { id: "cdf-1", round: "16e", homeTeam: OM, awayTeam: getTeam(112), scoreText: "14 janv.", status: "UPCOMING", matchId: 9026 },
        { id: "cdf-2", round: "16e", homeTeam: getTeam(80), awayTeam: getTeam(103), scoreText: "14 janv.", status: "UPCOMING" },
        { id: "cdf-3", round: "16e", homeTeam: getTeam(85), awayTeam: getTeam(111), scoreText: "15 janv.", status: "UPCOMING" },
        { id: "cdf-4", round: "16e", homeTeam: getTeam(91), awayTeam: getTeam(84), scoreText: "15 janv.", status: "UPCOMING" },
      ],
    },
    {
      key: "cdf-8",
      name: "8e de finale",
      ties: [
        { id: "cdf-8-1", round: "8e", homeTeam: OM, awayTeam: getTeam(80), scoreText: "Fév. 2027", status: "UPCOMING" },
        { id: "cdf-8-2", round: "8e", homeTeam: getTeam(85), awayTeam: getTeam(91), scoreText: "Fév. 2027", status: "UPCOMING" },
      ],
    },
    {
      key: "cdf-final",
      name: "Finale · Stade de France",
      ties: [
        { id: "cdf-f", round: "Finale", homeTeam: OM, awayTeam: getTeam(85), scoreText: "Mai 2027", status: "UPCOMING" },
      ],
    },
  ];

  return {
    ligue1: {
      competition: COMP_L1,
      split: {
        all: allL1,
        home: buildSplit(true),
        away: buildSplit(false),
      },
    },
    europe: {
      competition: COMP_UCL,
      format: "league_phase",
      table: euTable,
      knockoutRounds: euKnockout,
    },
    coupeDeFrance: {
      competition: COMP_CDF,
      omPath: cdfOmPath,
      knockoutRounds: cdfBracket,
    },
  };
}

export function getDemoSquad(season: number): PlayerSummary[] {
  return buildPlayers(season);
}

export function getDemoPlayerDetail(
  playerId: number,
  season: number,
): PlayerDetail | null {
  const squad = buildPlayers(season);
  const player = squad.find((p) => p.id === playerId);
  if (!player) return null;

  const recentMatches = getDemoMatches(season)
    .filter((m) => m.status.code === "FINISHED")
    .slice(-5)
    .reverse();

  const recentHighlights = recentMatches.map((m) => {
    const goals = (m.scorers ?? []).filter(
      (s) => s.teamId === OM_TEAM_ID && s.playerName.toLowerCase().includes(player.shortName.toLowerCase()),
    ).length;
    return {
      matchId: m.id,
      dateUtc: m.dateUtc,
      opponentName: m.isHome ? m.awayTeam.name : m.homeTeam.name,
      competitionShort: m.competition.shortName,
      result: `${m.score.home ?? 0} - ${m.score.away ?? 0}`,
      minutes: player.position === "Goalkeeper" ? (player.id === 1001 ? 90 : 0) : 78,
      goals,
      assists: goals === 0 && player.totals.assists >= 4 ? 1 : 0,
      rating: m.competition.key === "coupe_de_france" ? null : player.totals.rating,
    };
  });

  return {
    player,
    peers: squad.filter((p) => p.id !== playerId),
    recentHighlights,
  };
}

export function getDemoOverview(season: number): OverviewData {
  const matches = getDemoMatches(season);
  const standings = getDemoStandings(season);
  const squad = getDemoSquad(season);
  const { heroMatch, lastResult, upcomingMatches } = getHeroAndSurroundingMatches(matches);
  const recentForm = overviewForm(matches);

  const allL1 = standings.ligue1?.split.all ?? [];
  const omIdx = allL1.findIndex((r) => r.team.id === OM_TEAM_ID);
  const start = Math.max(0, Math.min(omIdx - 2, allL1.length - 5));

  return {
    heroMatch,
    lastResult,
    recentForm,
    upcomingMatches,
    ligue1Snippet: omIdx >= 0 ? allL1.slice(start, start + 5) : allL1.slice(0, 5),
    omRankLigue1: omIdx >= 0 ? (allL1[omIdx]?.rank ?? null) : null,
    topScorers: [...squad].sort((a, b) => b.totals.goals - a.totals.goals).slice(0, 3),
    topAssists: [...squad].sort((a, b) => b.totals.assists - a.totals.assists).slice(0, 3),
  };
}

export function getDemoStats(season: number): StatsAnalytics {
  const matches = getDemoMatches(season);
  const squad = getDemoSquad(season);
  const records = computeCompetitionRecords(matches);
  const venueSplit = computeVenueSplit(matches);

  const detailsForTiming = MATCH_SEEDS_2026
    .filter((m) => m.status === "FT" && m.events && m.events.length > 0)
    .map((m) => ({ events: m.events ?? [] }));

  const goalTiming = computeGoalTimingBuckets(detailsForTiming);

  const rankEvolution = leagueProgress(matches);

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

export function getDemoClubInfo(season: number): ClubInfo {
  const standings = getDemoStandings(season);
  const omL1 = standings.ligue1?.split.all.find((r) => r.team.id === OM_TEAM_ID);

  return {
    team: OM,
    founded: 1899,
    country: "France",
    city: "Marseille",
    motto: "Droit au But",
    stadium: {
      name: "CEPAC Vélodrome",
      capacity: 67394,
      address: "3 Boulevard Michelet, 13008 Marseille",
      surface: "Pelouse hybride",
    },
    coach: {
      name: "Roberto De Zerbi",
      nationality: "Italie",
      since: "Juillet 2024",
    },
    president: "Pablo Longoria",
    colors: "Blanc & Bleu Azur",
    trophies: [
      {
        id: "ucl",
        title: "Ligue des Champions",
        count: 1,
        category: "europe",
        highlight: true,
        years: ["1993"],
      },
      {
        id: "ligue1",
        title: "Championnat de France",
        count: 9,
        category: "national",
        years: ["1937", "1948", "1971", "1972", "1989", "1990", "1991", "1992", "2010"],
      },
      {
        id: "cdf",
        title: "Coupe de France",
        count: 10,
        category: "cup",
        years: ["1924", "1926", "1927", "1935", "1938", "1943", "1969", "1972", "1976", "1989"],
      },
      {
        id: "cdl",
        title: "Coupe de la Ligue",
        count: 3,
        category: "cup",
        years: ["2010", "2011", "2012"],
      },
      {
        id: "tdc",
        title: "Trophée des Champions",
        count: 3,
        category: "national",
        years: ["1971", "2010", "2011"],
      },
      {
        id: "intertoto",
        title: "Coupe Intertoto",
        count: 1,
        category: "europe",
        years: ["2005"],
      },
    ],
    seasonSnapshot: {
      rankLigue1: omL1?.rank ?? 2,
      europeStatus: "Top 8 · Phase de ligue LDC",
      cupStatus: "Qualifié en 16e de finale",
    },
  };
}
