import { TTL_SQUAD_MS, getOrSetCache } from "./cache";
import type { PlayerPositionGroup, PlayerSummary } from "./types";

const OM_OFFICIAL_BASE_URL = "https://www.om.fr/fr/equipe/hommes";
const OM_OFFICIAL_CACHE_KEY = "om-official:squad-media";
const OM_OFFICIAL_BIO_TTL_MS = 24 * 60 * 60 * 1000; // 24 h
const OM_OFFICIAL_SQUAD_TIMEOUT_MS = 5000;
const OM_OFFICIAL_BIO_TIMEOUT_MS = 4000;
const SANITY_PORTRAIT_QUERY =
  "w=320&h=320&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.22&auto=format&q=85";

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

export interface OmOfficialPerson {
  name: string;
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

export interface EnrichSquadOptions {
  forceRefresh?: boolean;
  includeAdditionalPlayers?: boolean;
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

async function fetchOmOfficialDirectory(
  forceRefresh = false,
): Promise<OmOfficialDirectory> {
  try {
    const init: NextFetchInit = {
      signal: AbortSignal.timeout(OM_OFFICIAL_SQUAD_TIMEOUT_MS),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OM-Velodrome-PWA/1.0; +https://om-velodrome.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
      ...(forceRefresh
        ? { cache: "no-store" as const }
        : { next: { revalidate: 21600 } }),
    };
    const res = await fetch(OM_OFFICIAL_BASE_URL, init);
    if (!res.ok) {
      return { players: [], staff: [] };
    }
    const html = await res.text();
    return parseOmOfficialSquadHtml(html);
  } catch {
    return { players: [], staff: [] };
  }
}

export async function getOmOfficialDirectory(
  forceRefresh = false,
): Promise<OmOfficialDirectory> {
  try {
    const cached = await getOrSetCache(
      OM_OFFICIAL_CACHE_KEY,
      () => fetchOmOfficialDirectory(forceRefresh),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return cached.value;
  } catch {
    return { players: [], staff: [] };
  }
}

async function fetchOmOfficialPlayerBio(
  slug: string,
  forceRefresh = false,
): Promise<OmOfficialPlayerBio | null> {
  try {
    const init: NextFetchInit = {
      signal: AbortSignal.timeout(OM_OFFICIAL_BIO_TIMEOUT_MS),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OM-Velodrome-PWA/1.0; +https://om-velodrome.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
      ...(forceRefresh
        ? { cache: "no-store" as const }
        : { next: { revalidate: 86400 } }),
    };
    const res = await fetch(buildOmPlayerUrl(slug), init);
    if (!res.ok) return null;
    const html = await res.text();
    return parseOmOfficialPlayerBioHtml(html, slug);
  } catch {
    return null;
  }
}

export async function getOmOfficialPlayerBio(
  slug: string,
  forceRefresh = false,
): Promise<OmOfficialPlayerBio | null> {
  const safeSlug = slug.trim().toLowerCase();
  if (!safeSlug) return null;
  try {
    const cached = await getOrSetCache(
      `om-official:bio:${safeSlug}`,
      () => fetchOmOfficialPlayerBio(safeSlug, forceRefresh),
      { ttlMs: OM_OFFICIAL_BIO_TTL_MS, forceRefresh },
    );
    return cached.value;
  } catch {
    return null;
  }
}

export async function enrichSquadWithOmOfficial(
  players: PlayerSummary[],
  options: EnrichSquadOptions = {},
): Promise<PlayerSummary[]> {
  if (players.length === 0) return players;

  const { forceRefresh = false, includeAdditionalPlayers = false } = options;
  const directory = await getOmOfficialDirectory(forceRefresh);
  if (directory.players.length === 0) return players;

  const matchedSlugs = new Set<string>();

  const enriched = players.map((player) => {
    const match = matchOmOfficialPerson(player.name, directory.players);
    if (!match) return player;

    matchedSlugs.add(match.slug);
    const shouldOverridePosition = Boolean(
      match.position && match.position !== player.position,
    );

    return {
      ...player,
      photo: player.photo || match.photo,
      number: player.number > 0 ? player.number : (match.number ?? player.number),
      position: shouldOverridePosition ? (match.position ?? player.position) : player.position,
      positionLabel: shouldOverridePosition
        ? (match.positionLabel ?? player.positionLabel)
        : player.positionLabel,
      omSlug: match.slug,
      omUrl: buildOmPlayerUrl(match.slug),
    };
  });

  if (!includeAdditionalPlayers) {
    return enriched;
  }

  const missing = directory.players.filter((p) => !matchedSlugs.has(p.slug));
  if (missing.length === 0) {
    return enriched;
  }

  const extras = await Promise.all(
    missing.map(async (p): Promise<PlayerSummary> => {
      const bio = await getOmOfficialPlayerBio(p.slug, forceRefresh);
      const parts = p.name.split(" ");
      return {
        id: deterministicOmPlayerId(p.slug),
        name: p.name,
        shortName: parts[parts.length - 1] || p.name,
        number: p.number ?? 0,
        position: p.position ?? "Midfielder",
        positionLabel: p.positionLabel ?? "Milieu",
        nationality: bio?.nationality || "—",
        age: computeAgeFromDob(bio?.dateOfBirth),
        height: bio?.height ?? null,
        weight: bio?.weight ?? null,
        placeOfBirth: bio?.placeOfBirth ?? null,
        photo: p.photo,
        preferredFoot: bio?.preferredFoot ?? null,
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
      };
    }),
  );

  return [...enriched, ...extras];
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

  const bio = await getOmOfficialPlayerBio(slug, forceRefresh);
  const omUrl = player.omUrl || buildOmPlayerUrl(slug);

  if (!bio) {
    return {
      ...player,
      omSlug: slug,
      omUrl,
    };
  }

  return {
    ...player,
    omSlug: slug,
    omUrl,
    nationality:
      player.nationality && player.nationality !== "—"
        ? player.nationality
        : (bio.nationality || player.nationality),
    age: player.age > 0 ? player.age : computeAgeFromDob(bio.dateOfBirth),
    height: player.height || bio.height,
    weight: player.weight || bio.weight,
    preferredFoot: player.preferredFoot || bio.preferredFoot,
    placeOfBirth: player.placeOfBirth || bio.placeOfBirth,
  };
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
