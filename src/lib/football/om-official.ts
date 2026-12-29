import { TTL_SQUAD_MS, getOrSetCache } from "./cache";
import type { PlayerSummary } from "./types";

const OM_OFFICIAL_SQUAD_URL = "https://www.om.fr/fr/equipe/hommes";
const OM_OFFICIAL_CACHE_KEY = "om-official:squad-media";
const OM_OFFICIAL_TIMEOUT_MS = 5000;
const SANITY_PORTRAIT_QUERY =
  "w=320&h=320&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.22&auto=format&q=85";

export interface OmOfficialPerson {
  name: string;
  slug: string;
  number: number | null;
  photo: string;
  role: "player" | "staff";
}

export interface OmOfficialDirectory {
  players: OmOfficialPerson[];
  staff: OmOfficialPerson[];
}

export function buildSanityPortraitUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("https://cdn.sanity.io/images/")) {
    return trimmed;
  }
  const base = trimmed.split("?")[0] ?? trimmed;
  return `${base}?${SANITY_PORTRAIT_QUERY}`;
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

export function parseOmOfficialSquadHtml(html: string): OmOfficialDirectory {
  const staffHeadingMatch = html.match(/<h2[^>]*>\s*Staff\s*<\/h2>/i);
  const staffOffset = staffHeadingMatch?.index ?? Number.POSITIVE_INFINITY;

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
    const role: "player" | "staff" = match.index < staffOffset ? "player" : "staff";
    const person: OmOfficialPerson = { name, slug, number, photo, role };

    if (role === "player") {
      players.push(person);
    } else {
      staff.push(person);
    }
  }

  return { players, staff };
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

async function fetchOmOfficialDirectory(): Promise<OmOfficialDirectory> {
  try {
    const res = await fetch(OM_OFFICIAL_SQUAD_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(OM_OFFICIAL_TIMEOUT_MS),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OM-Velodrome-PWA/1.0; +https://om-velodrome.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
    });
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
      () => fetchOmOfficialDirectory(),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return cached.value;
  } catch {
    return { players: [], staff: [] };
  }
}

export async function enrichSquadWithOmOfficial(
  players: PlayerSummary[],
  forceRefresh = false,
): Promise<PlayerSummary[]> {
  if (players.length === 0) return players;

  const needsEnrichment = players.some((p) => !p.photo || p.number <= 0);
  if (!needsEnrichment) return players;

  const directory = await getOmOfficialDirectory(forceRefresh);
  if (directory.players.length === 0) return players;

  return players.map((player) => {
    if (player.photo && player.number > 0) return player;
    const match = matchOmOfficialPerson(player.name, directory.players);
    if (!match) return player;

    return {
      ...player,
      photo: player.photo || match.photo,
      number: player.number > 0 ? player.number : (match.number ?? player.number),
    };
  });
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
