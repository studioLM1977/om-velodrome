import { readClubField } from "./om-feed";
import { TTL_SQUAD_MS, getOrSetCache } from "./cache";
import type {
  CompetitionKey,
  PlayerCompetitionStats,
  PlayerPositionGroup,
  PlayerSummary,
} from "./types";

const OM_OFFICIAL_BASE_URL = "https://www.om.fr/fr/equipe/hommes";
const OM_OFFICIAL_CACHE_KEY = "om-official:squad-media";
const OM_OFFICIAL_SQUAD_TIMEOUT_MS = 5000;
const OM_OFFICIAL_PROFILE_TIMEOUT_MS = 4500;
const SANITY_PORTRAIT_QUERY =
  "w=320&h=320&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.22&auto=format&q=85";

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

export interface OmOfficialPerson {
  name: string;
  lastName?: string;
  slug: string;
  number: number | null;
  photo: string;
  role: "player" | "staff";
  position: PlayerPositionGroup | null;
  positionLabel: string | null;
}

export interface OmOfficialDirectory {
  players: OmOfficialPerson[];
  staff: OmOfficialPerson[];
}

export interface OmOfficialPlayerBio {
  nationality: string | null;
  dateOfBirth: string | null;
  placeOfBirth: string | null;
  height: string | null;
  weight: string | null;
  preferredFoot: "Droit" | "Gauche" | "Ambidextre" | null;
}

export interface OmOfficialPlayerProfile {
  bio: OmOfficialPlayerBio | null;
  totals: PlayerSummary["totals"] | null;
  byCompetition: PlayerCompetitionStats[];
}

export interface EnrichSquadOptions {
  directory?: OmOfficialDirectory;
  forceRefresh?: boolean;
  includeAdditionalPlayers?: boolean;
  includeStats?: boolean;
}

export function buildOmPlayerUrl(slug: string): string {
  return `${OM_OFFICIAL_BASE_URL}/${slug}`;
}

export function buildSanityPortraitUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("https://cdn.sanity.io/images/")) {
    return trimmed;
  }
  const base = trimmed.split("?")[0] ?? trimmed;
  return `${base}?${SANITY_PORTRAIT_QUERY}`;
}

export function deterministicOmPlayerId(slug: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < slug.length; i += 1) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return 900000 + (hash % 90000);
}

export function normalizePersonName(input: string): string {
  return input
    .replace(/ø/g, "o")
    .replace(/Ø/g, "O")
    .replace(/œ/g, "oe")
    .replace(/Œ/g, "OE")
    .replace(/æ/g, "ae")
    .replace(/Æ/g, "AE")
    .replace(/ß/g, "ss")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’\u2019]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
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

function parseAriaLabel(rawLabel: string): { name: string; number: number | null } {
  const decoded = decodeHtmlEntities(rawLabel).trim();
  const match = decoded.match(/^(.+?),\s*n°\s*(\d+)$/i);
  if (match && match[1]) {
    const parsedNum = Number.parseInt(match[2] ?? "", 10);
    return {
      name: match[1].trim(),
      number: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : null,
    };
  }
  return { name: decoded, number: null };
}

function extractSanityImageFromMarkup(markup: string): string | null {
  const encodedMatch = markup.match(
    /url=(https%3A%2F%2Fcdn\.sanity\.io%2Fimages%2F[^"&\s<>]+)/i,
  );
  if (encodedMatch?.[1]) {
    try {
      return buildSanityPortraitUrl(decodeURIComponent(encodedMatch[1]));
    } catch {
      // Continue to raw match
    }
  }

  const rawMatch = markup.match(/https:\/\/cdn\.sanity\.io\/images\/[^"&\s<>\\]+/i);
  if (rawMatch?.[0]) {
    return buildSanityPortraitUrl(rawMatch[0]);
  }

  return null;
}

interface SectionMarker {
  index: number;
  role: "player" | "staff";
  position: PlayerPositionGroup | null;
  positionLabel: string | null;
}

function buildSectionMarkers(html: string): SectionMarker[] {
  const defs: Array<{
    regex: RegExp;
    role: "player" | "staff";
    position: PlayerPositionGroup | null;
    positionLabel: string | null;
  }> = [
    {
      regex: /<h2[^>]*>\s*Gardiens\s*<\/h2>/i,
      role: "player",
      position: "Goalkeeper",
      positionLabel: "Gardien",
    },
    {
      regex: /<h2[^>]*>\s*D[ée]fenseurs\s*<\/h2>/i,
      role: "player",
      position: "Defender",
      positionLabel: "Défenseur",
    },
    {
      regex: /<h2[^>]*>\s*Milieux\s*<\/h2>/i,
      role: "player",
      position: "Midfielder",
      positionLabel: "Milieu",
    },
    {
      regex: /<h2[^>]*>\s*Attaquants\s*<\/h2>/i,
      role: "player",
      position: "Attacker",
      positionLabel: "Attaquant",
    },
    {
      regex: /<h2[^>]*>\s*Staff\s*<\/h2>/i,
      role: "staff",
      position: null,
      positionLabel: null,
    },
  ];

  const markers: SectionMarker[] = [];
  for (const def of defs) {
    const match = html.match(def.regex);
    if (match && typeof match.index === "number") {
      markers.push({
        index: match.index,
        role: def.role,
        position: def.position,
        positionLabel: def.positionLabel,
      });
    }
  }
  return markers.sort((a, b) => a.index - b.index);
}

function resolveSectionForOffset(
  offset: number,
  markers: SectionMarker[],
): {
  role: "player" | "staff";
  position: PlayerPositionGroup | null;
  positionLabel: string | null;
} {
  let active: SectionMarker | null = null;
  for (const marker of markers) {
    if (marker.index <= offset) {
      active = marker;
    } else {
      break;
    }
  }
  if (!active) {
    return { role: "player", position: null, positionLabel: null };
  }
  return {
    role: active.role,
    position: active.position,
    positionLabel: active.positionLabel,
  };
}

export function parseOmOfficialSquadHtml(html: string): OmOfficialDirectory {
  const markers = buildSectionMarkers(html);

  const anchorRegex =
    /<a\b([^>]*?)href="(\/fr\/equipe\/hommes\/([^"/?#]+))"([^>]*)>([\s\S]*?)<\/a>/gi;

  const seenSlugs = new Set<string>();
  const players: OmOfficialPerson[] = [];
  const staff: OmOfficialPerson[] = [];

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const slug = (match[3] ?? "").trim().toLowerCase();
    if (
      !slug ||
      slug === "calendrier" ||
      slug === "resultats" ||
      slug === "classement" ||
      seenSlugs.has(slug)
    ) {
      continue;
    }

    const attrs = `${match[1] ?? ""} ${match[4] ?? ""}`;
    const inner = match[5] ?? "";
    const photo = extractSanityImageFromMarkup(inner);
    if (!photo) continue;

    const ariaMatch = attrs.match(/aria-label="([^"]+)"/i);
    let name = "";
    let number: number | null = null;

    if (ariaMatch?.[1]) {
      const parsed = parseAriaLabel(ariaMatch[1]);
      name = parsed.name;
      number = parsed.number;
    } else {
      const headingMatch = inner.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
      if (headingMatch?.[1]) {
        name = decodeHtmlEntities(
          headingMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
        ).trim();
      }
    }

    if (!name) continue;

    seenSlugs.add(slug);
    const section = resolveSectionForOffset(match.index, markers);
    const person: OmOfficialPerson = {
      name,
      slug,
      number,
      photo,
      role: section.role,
      position: section.position,
      positionLabel: section.positionLabel,
    };

    if (section.role === "player") {
      players.push(person);
    } else {
      staff.push(person);
    }
  }

  return { players, staff };
}

export function parseOmOfficialPlayerBioHtml(
  html: string,
  slug?: string,
): OmOfficialPlayerBio | null {
  const flat = html.replace(/\\"/g, '"');
  let anchorIndex = -1;

  if (slug) {
    anchorIndex = flat.indexOf(`"slug":"${slug}"`);
  }
  if (anchorIndex === -1) {
    anchorIndex = flat.indexOf('"teamKey":"men"');
  }
  if (anchorIndex === -1) {
    return null;
  }

  const windowSlice = flat.slice(Math.max(0, anchorIndex - 120), anchorIndex + 700);

  const nationalityMatch = windowSlice.match(/"nationality":"([^"]+)"/);
  const nationality =
    nationalityMatch?.[1] && nationalityMatch[1] !== "null"
      ? nationalityMatch[1].trim()
      : null;

  const dobMatch = windowSlice.match(
    /"dateOfBirth":"(?:\$D)?(\d{4}-\d{2}-\d{2}[^"]*)"/,
  );
  const dateOfBirth = dobMatch?.[1]?.trim() || null;

  const placeMatch = windowSlice.match(/"placeOfBirth":"([^"]+)"/);
  const placeOfBirth =
    placeMatch?.[1] && placeMatch[1] !== "null" ? placeMatch[1].trim() : null;

  const heightMatch = windowSlice.match(/"height":(\d+)/);
  let height: string | null = null;
  if (heightMatch?.[1]) {
    const h = Number.parseInt(heightMatch[1], 10);
    if (h > 100 && h < 230) {
      height = `${(h / 100).toFixed(2).replace(".", ",")} m`;
    }
  }

  const weightMatch = windowSlice.match(/"weight":(\d+)/);
  let weight: string | null = null;
  if (weightMatch?.[1]) {
    const w = Number.parseInt(weightMatch[1], 10);
    if (w > 40 && w < 140) {
      weight = `${w} kg`;
    }
  }

  const footMatch = windowSlice.match(/"foot":"(right|left|both)"/i);
  let preferredFoot: "Droit" | "Gauche" | "Ambidextre" | null = null;
  if (footMatch?.[1]) {
    const rawFoot = footMatch[1].toLowerCase();
    preferredFoot =
      rawFoot === "right" ? "Droit" : rawFoot === "left" ? "Gauche" : "Ambidextre";
  }

  if (
    !nationality &&
    !dateOfBirth &&
    !placeOfBirth &&
    !height &&
    !weight &&
    !preferredFoot
  ) {
    return null;
  }

  return {
    nationality,
    dateOfBirth,
    placeOfBirth,
    height,
    weight,
    preferredFoot,
  };
}

function readBalancedJson(
  str: string,
  startIdx: number,
  openCh: string,
  closeCh: string,
): string | null {
  if (str[startIdx] !== openCh) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;

  for (let i = startIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === "\\") {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === openCh) {
      depth += 1;
    } else if (ch === closeCh) {
      depth -= 1;
      if (depth === 0) {
        return str.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

function toNumber(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
}

function mapOptaStatsToTotals(
  raw: Record<string, unknown>,
): PlayerSummary["totals"] | null {
  if (Object.keys(raw).length === 0) return null;

  const appearances = toNumber(raw.appearances ?? raw.games_played);
  const starts = toNumber(raw.starts);
  const minutes = toNumber(raw.time_played);
  const goals = toNumber(raw.goals);
  const assists = toNumber(raw.goal_assists);
  const shots = toNumber(raw.total_shots);
  const shotsOnTarget = toNumber(raw.shots_on_target_inc_goals);
  const keyPasses = toNumber(raw.key_passes_attempt_assists ?? raw.shots_created);
  const yellowCards = toNumber(raw.yellow_cards);
  const redCards = toNumber(raw.total_red_cards ?? raw.red_cards);
  const cleanSheets =
    typeof raw.clean_sheets === "number" ? raw.clean_sheets : null;
  const saves = typeof raw.saves_made === "number" ? raw.saves_made : null;

  if (appearances <= 0 && minutes <= 0 && goals <= 0 && assists <= 0) {
    return null;
  }

  return {
    appearances,
    starts,
    minutes,
    goals,
    assists,
    shots,
    shotsOnTarget,
    keyPasses,
    yellowCards,
    redCards,
    rating: null,
    cleanSheets,
    saves,
  };
}

function classifyOmTournamentKey(name: string): CompetitionKey {
  if (/ligue 1/i.test(name)) return "ligue1";
  if (/europa|champions|conference|uefa/i.test(name)) return "europe";
  if (/coupe de france/i.test(name)) return "coupe_de_france";
  return "other";
}

const COMP_SORT_ORDER: CompetitionKey[] = [
  "ligue1",
  "europe",
  "coupe_de_france",
  "other",
];

export function parseOmOfficialPlayerProfileHtml(
  html: string,
  slug?: string,
): OmOfficialPlayerProfile {
  const bio = parseOmOfficialPlayerBioHtml(html, slug);
  const flat = html.replace(/\\"/g, '"');

  let anchorIdx = slug ? flat.indexOf(`"slug":"${slug}"`) : -1;
  if (anchorIdx === -1) {
    anchorIdx = flat.indexOf('"teamKey":"men"');
  }
  const searchFrom = anchorIdx !== -1 ? anchorIdx : 0;

  let totals: PlayerSummary["totals"] | null = null;
  const statsMarker = flat.indexOf('"stats":{', searchFrom);
  if (statsMarker !== -1) {
    const rawJson = readBalancedJson(flat, statsMarker + 8, "{", "}");
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        totals = mapOptaStatsToTotals(parsed);
      } catch {
        // ignore malformed chunk
      }
    }
  }

  const byCompetition: PlayerCompetitionStats[] = [];
  const byTMarker = flat.indexOf('"statsByTournament":[', searchFrom);
  if (byTMarker !== -1) {
    const rawArray = readBalancedJson(flat, byTMarker + 20, "[", "]");
    if (rawArray) {
      try {
        const parsed = JSON.parse(rawArray) as Array<{
          tournament?: { name?: string };
          stats?: Record<string, unknown>;
        }>;
        for (const entry of parsed) {
          const tName = (entry.tournament?.name ?? "").trim();
          if (!tName || !entry.stats) continue;
          const mapped = mapOptaStatsToTotals(entry.stats);
          if (!mapped) continue;

          byCompetition.push({
            competitionKey: classifyOmTournamentKey(tName),
            competitionName: tName,
            appearances: mapped.appearances,
            starts: mapped.starts,
            minutes: mapped.minutes,
            goals: mapped.goals,
            assists: mapped.assists,
            shots: mapped.shots,
            shotsOnTarget: mapped.shotsOnTarget,
            keyPasses: mapped.keyPasses,
            yellowCards: mapped.yellowCards,
            redCards: mapped.redCards,
            rating: null,
            cleanSheets: mapped.cleanSheets ?? null,
            saves: mapped.saves ?? null,
          });
        }
        byCompetition.sort(
          (a, b) =>
            COMP_SORT_ORDER.indexOf(a.competitionKey) -
            COMP_SORT_ORDER.indexOf(b.competitionKey),
        );
      } catch {
        // ignore malformed array
      }
    }
  }

  return { bio, totals, byCompetition };
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const ca = a[i - 1];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j] ?? 0;
    }
  }

  return prev[b.length] ?? Math.max(a.length, b.length);
}

function matchesInitialsForSharedSuffix(
  targetTokens: string[],
  candTokens: string[],
): boolean {
  const firstToken = targetTokens[0] ?? "";
  if (firstToken.length < 2 || firstToken.length > 3) return false;
  if (targetTokens.length < 2 || candTokens.length <= firstToken.length) return false;

  const targetSuffix = targetTokens.slice(1);
  const candSuffixStart = candTokens.length - targetSuffix.length;
  if (candSuffixStart < firstToken.length) return false;

  for (let i = 0; i < targetSuffix.length; i += 1) {
    if (targetSuffix[i] !== candTokens[candSuffixStart + i]) {
      return false;
    }
  }

  const prefixInitials = candTokens
    .slice(0, candSuffixStart)
    .map((t) => t[0] ?? "")
    .join("");
  return prefixInitials === firstToken;
}

export function matchOmOfficialPerson(
  targetName: string,
  candidates: OmOfficialPerson[],
): OmOfficialPerson | null {
  const normTarget = normalizePersonName(targetName);
  if (!normTarget || candidates.length === 0) return null;

  const indexed = candidates.map((person) => {
    const norm = normalizePersonName(person.name);
    return {
      person,
      norm,
      tokens: norm ? norm.split(" ") : [],
    };
  });

  // Level 1: exact normalized match
  const exact = indexed.find((c) => c.norm === normTarget);
  if (exact) return exact.person;

  const targetTokens = normTarget.split(" ");

  // Level 2: mononym match against unique candidate first or last token
  if (targetTokens.length === 1) {
    const token = targetTokens[0] ?? "";
    const hits = indexed.filter(
      (c) =>
        c.tokens.length >= 1 &&
        (c.tokens[0] === token || c.tokens[c.tokens.length - 1] === token),
    );
    return hits.length === 1 ? (hits[0]?.person ?? null) : null;
  }

  const targetFirst = targetTokens[0] ?? "";
  const targetLast = targetTokens[targetTokens.length - 1] ?? "";

  // Level 3: same last name + first name prefix OR initials matching shared suffix
  if (targetTokens.length >= 2) {
    const hits = indexed.filter((c) => {
      if (c.tokens.length < 2) return false;
      const candFirst = c.tokens[0] ?? "";
      const candLast = c.tokens[c.tokens.length - 1] ?? "";
      if (candLast !== targetLast) return false;

      const minFirstLen = Math.min(targetFirst.length, candFirst.length);
      const isPrefix =
        minFirstLen >= 2 &&
        (candFirst.startsWith(targetFirst) || targetFirst.startsWith(candFirst));

      return (
        isPrefix ||
        matchesInitialsForSharedSuffix(targetTokens, c.tokens) ||
        matchesInitialsForSharedSuffix(c.tokens, targetTokens)
      );
    });
    if (hits.length === 1) {
      return hits[0]?.person ?? null;
    }
  }

  // Level 4: exact first name (len >= 3) + Levenshtein <= 1 on last name (minLen >= 4)
  if (targetTokens.length >= 2 && targetFirst.length >= 3) {
    const hits = indexed.filter((c) => {
      if (c.tokens.length < 2) return false;
      const candFirst = c.tokens[0] ?? "";
      const candLast = c.tokens[c.tokens.length - 1] ?? "";
      if (candFirst !== targetFirst) return false;
      if (Math.min(targetLast.length, candLast.length) < 4) return false;
      return levenshteinDistance(targetLast, candLast) <= 1;
    });
    if (hits.length === 1) {
      return hits[0]?.person ?? null;
    }
  }

  return null;
}

interface ClubPerson {
  teamKey: string;
  positionKey: string;
  position: string;
  name: string;
  lastName: string;
  slug: string;
  number?: number;
  cardImage?: {asset?: {url?: string}};
}

export function readDirectory(html: string): OmOfficialDirectory {
  const people = readClubField(html, '"players":[') as ClubPerson[] | null;
  const positions: Record<string, PlayerPositionGroup> = {
    goalkeeper: "Goalkeeper", defender: "Defender", midfielder: "Midfielder", attacker: "Attacker",
  };
  const directory: OmOfficialDirectory = { players: [], staff: [] };
  const seen = new Set<string>();
  for (const p of people ?? []) {
    if (p.teamKey !== "men" || !p.slug || !p.name || seen.has(p.slug)) continue;
    const position = positions[p.positionKey];
    if (!position && p.positionKey !== "staff") continue;
    seen.add(p.slug);
    const photo = p.cardImage?.asset?.url;
    (position ? directory.players : directory.staff).push({
      name: p.name, slug: p.slug, lastName: p.lastName, number: p.number ?? null,
      role: position ? "player" : "staff", position: position ?? null, positionLabel: p.position,
      photo: photo?.startsWith("https://cdn.sanity.io/") ? buildSanityPortraitUrl(photo) : "",
    });
  }
  return directory.players.length ? directory : parseOmOfficialSquadHtml(html);
}

export async function loadDirectory(forceRefresh = false) {
  try {
    return await getOrSetCache(OM_OFFICIAL_CACHE_KEY, async () => {
      const res = await fetch(OM_OFFICIAL_BASE_URL, {
        cache: "no-store", signal: AbortSignal.timeout(OM_OFFICIAL_SQUAD_TIMEOUT_MS),
        headers: { accept: "text/html,application/xhtml+xml" },
      });
      if (!res.ok) throw new Error("Effectif indisponible");
      const data = readDirectory(await res.text());
      if (data.players.length < 11 || new Set(data.players.map(p => p.position)).size < 4)
        throw new Error("Effectif incomplet");
      return data;
    }, { ttlMs: TTL_SQUAD_MS, forceRefresh });
  } catch {
    return null;
  }
}

export async function getOmOfficialDirectory(forceRefresh = false): Promise<OmOfficialDirectory> {
  return (await loadDirectory(forceRefresh))?.value ?? { players: [], staff: [] };
}

async function fetchOmOfficialPlayerProfile(
  slug: string,
  forceRefresh = false,
): Promise<OmOfficialPlayerProfile> {
  try {
    const init: NextFetchInit = {
      signal: AbortSignal.timeout(OM_OFFICIAL_PROFILE_TIMEOUT_MS),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OM-Velodrome-PWA/1.0; +https://om-velodrome.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
      ...(forceRefresh
        ? { cache: "no-store" as const }
        : { next: { revalidate: 900 } }),
    };
    const res = await fetch(buildOmPlayerUrl(slug), init);
    if (!res.ok) return { bio: null, totals: null, byCompetition: [] };
    const html = await res.text();
    return parseOmOfficialPlayerProfileHtml(html, slug);
  } catch {
    return { bio: null, totals: null, byCompetition: [] };
  }
}

export async function getOmOfficialPlayerProfile(
  slug: string,
  forceRefresh = false,
): Promise<OmOfficialPlayerProfile> {
  const safeSlug = slug.trim().toLowerCase();
  if (!safeSlug) return { bio: null, totals: null, byCompetition: [] };
  try {
    const cached = await getOrSetCache(
      `om-official:profile:${safeSlug}`,
      () => fetchOmOfficialPlayerProfile(safeSlug, forceRefresh),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return cached.value;
  } catch {
    return { bio: null, totals: null, byCompetition: [] };
  }
}

export async function getOmOfficialPlayerBio(
  slug: string,
  forceRefresh = false,
): Promise<OmOfficialPlayerBio | null> {
  const profile = await getOmOfficialPlayerProfile(slug, forceRefresh);
  return profile.bio;
}

function mergeProfileIntoPlayer(
  player: PlayerSummary,
  profile: OmOfficialPlayerProfile,
  includeStats: boolean,
): PlayerSummary {
  const bio = profile.bio;
  const nextTotals =
    includeStats && profile.totals
      ? {
          ...profile.totals,
          rating: player.totals.rating ?? profile.totals.rating,
        }
      : player.totals;
  const nextByComp =
    includeStats && profile.byCompetition.length > 0
      ? profile.byCompetition
      : player.byCompetition;

  return {
    ...player,
    nationality:
      player.nationality && player.nationality !== "—"
        ? player.nationality
        : (bio?.nationality || player.nationality),
    age: player.age > 0 ? player.age : computeAgeFromDob(bio?.dateOfBirth),
    height: player.height || bio?.height || null,
    weight: player.weight || bio?.weight || null,
    preferredFoot: player.preferredFoot || bio?.preferredFoot || null,
    placeOfBirth: player.placeOfBirth || bio?.placeOfBirth || null,
    statisticsUnavailable: !nextTotals.appearances && !nextByComp.length,
    totals: nextTotals,
    byCompetition: nextByComp,
  };
}

export async function enrichSquadWithOmOfficial(
  players: PlayerSummary[],
  options: EnrichSquadOptions = {},
): Promise<PlayerSummary[]> {
  if (!players.length && !options.includeAdditionalPlayers) return players;

  const {
    forceRefresh = false,
    includeAdditionalPlayers = false,
    includeStats = false,
  } = options;
  const directory = options.directory ?? await getOmOfficialDirectory(forceRefresh);
  if (!directory.players.length) return players;

  const matchedSlugs = new Set<string>();
  const combined: PlayerSummary[] = [];
  for (const player of players) {
    const match = directory.players.find(p => p.slug === player.omSlug)
      ?? matchOmOfficialPerson(player.name, directory.players);
    if (!match || matchedSlugs.has(match.slug)) {
      if (!includeAdditionalPlayers) combined.push(player);
      continue;
    }
    matchedSlugs.add(match.slug);
    combined.push({
      ...player,
      name: match.name,
      shortName: match.lastName || match.name.split(" ").at(-1) || player.shortName,
      photo: match.photo || player.photo,
      number: match.number ?? 0,
      position: match.position ?? player.position,
      positionLabel: match.positionLabel ?? player.positionLabel,
      omSlug: match.slug,
      omUrl: buildOmPlayerUrl(match.slug),
    });
  }

  if (includeAdditionalPlayers) {
    const missing = directory.players.filter((p) => !matchedSlugs.has(p.slug));
    for (const p of missing) {
      const parts = p.name.split(" ");
      combined.push({
        id: deterministicOmPlayerId(p.slug),
        name: p.name,
        shortName: p.lastName || parts[parts.length - 1] || p.name,
        statisticsUnavailable: true,
        number: p.number ?? 0,
        position: p.position ?? "Midfielder",
        positionLabel: p.positionLabel ?? "Milieu",
        nationality: "—",
        age: 0,
        height: null,
        weight: null,
        placeOfBirth: null,
        photo: p.photo,
        preferredFoot: null,
        omSlug: p.slug,
        omUrl: buildOmPlayerUrl(p.slug),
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
  }

  if (!includeStats) {
    if (!includeAdditionalPlayers) return combined;
    // Still fetch bio for newly added players without full stats fetch
    return Promise.all(
      combined.map(async (player) => {
        if (player.age > 0 || !player.omSlug) return player;
        const profile = await getOmOfficialPlayerProfile(
          player.omSlug,
          forceRefresh,
        );
        return mergeProfileIntoPlayer(player, profile, false);
      }),
    );
  }

  return Promise.all(
    combined.map(async (player) => {
      if (!player.omSlug) return player;
      const profile = await getOmOfficialPlayerProfile(
        player.omSlug,
        forceRefresh,
      );
      return mergeProfileIntoPlayer(player, profile, true);
    }),
  );
}

export async function enrichPlayerWithOmOfficialBio(
  player: PlayerSummary,
  forceRefresh = false,
): Promise<PlayerSummary> {
  let slug = player.omSlug ?? null;
  if (!slug) {
    const directory = await getOmOfficialDirectory(forceRefresh);
    slug = matchOmOfficialPerson(player.name, directory.players)?.slug ?? null;
  }
  if (!slug) return player;

  const profile = await getOmOfficialPlayerProfile(slug, forceRefresh);
  const omUrl = player.omUrl || buildOmPlayerUrl(slug);
  const needsStats = player.totals.minutes <= 0 && player.byCompetition.length === 0;

  return mergeProfileIntoPlayer(
    { ...player, omSlug: slug, omUrl },
    profile,
    needsStats,
  );
}

export async function findOmOfficialCoachPhoto(
  coachName: string,
  forceRefresh = false,
): Promise<string | null> {
  if (!coachName.trim()) return null;
  const directory = await getOmOfficialDirectory(forceRefresh);
  if (directory.staff.length === 0) return null;
  const match = matchOmOfficialPerson(coachName, directory.staff);
  return match?.photo ?? null;
}
