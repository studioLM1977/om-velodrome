import { getOrSetCache } from "./cache";

const OM_NEWS_URL = "https://www.om.fr/fr/actualites";
const OM_NEWS_CACHE_KEY = "om-official:news";
const OM_NEWS_TTL_MS = 15 * 60 * 1000; // 15 min
const OM_NEWS_TIMEOUT_MS = 5000;

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

export interface OmNewsItem {
  slug: string;
  title: string;
  category: string;
  image: string | null;
  url: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&rsquo;/g, "’")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

export function buildSanityNewsImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("https://cdn.sanity.io/images/")) {
    return trimmed;
  }
  const base = trimmed.split("?")[0] ?? trimmed;
  return `${base}?w=640&h=360&fit=crop&auto=format&q=80`;
}

function extractNewsImage(snippet: string): string | null {
  const encoded = snippet.match(
    /url=(https%3A%2F%2Fcdn\.sanity\.io%2Fimages%2F[^"&\s<>]+)/i,
  );
  if (encoded?.[1]) {
    try {
      return buildSanityNewsImageUrl(decodeURIComponent(encoded[1]));
    } catch {
      // Fallback to raw
    }
  }
  const raw = snippet.match(/https:\/\/cdn\.sanity\.io\/images\/[^"&\s<>\\]+/i);
  if (raw?.[0]) {
    return buildSanityNewsImageUrl(raw[0]);
  }
  return null;
}

export function parseOmNewsHtml(html: string, limit = 8): OmNewsItem[] {
  const maxItems = Math.max(1, Math.min(20, limit));
  const anchorRegex =
    /<a\b([^>]*?)href="(\/fr\/actualites\/([^"/?#]+))"([^>]*)>([\s\S]*?)<\/a>/gi;

  const seen = new Set<string>();
  const items: OmNewsItem[] = [];

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    if (items.length >= maxItems) break;

    const slug = (match[3] ?? "").trim().toLowerCase();
    if (!slug || seen.has(slug)) continue;

    const attrs = `${match[1] ?? ""} ${match[4] ?? ""}`;
    const inner = match[5] ?? "";
    const isEmptyAnchor = inner.trim().length < 20;
    let snippet = inner;
    if (isEmptyAnchor) {
      const rest = html.slice(match.index, match.index + 2400);
      const sectionEnd = rest.search(/<\/section>/i);
      snippet = sectionEnd !== -1 ? rest.slice(0, sectionEnd) : rest;
    }

    const headingMatch = snippet.match(/<(?:h1|h2|h3|p)[^>]*>([^<]{4,})<\/(?:h1|h2|h3|p)>/i);
    const ariaMatch = attrs.match(/aria-label="([^"]+)"/i);
    const altMatch = snippet.match(/<img[^>]*alt="([^"]+)"/i);

    const rawTitle = isEmptyAnchor
      ? (ariaMatch?.[1] ?? headingMatch?.[1] ?? altMatch?.[1] ?? "")
      : (headingMatch?.[1] ?? ariaMatch?.[1] ?? altMatch?.[1] ?? "");
    const title = decodeHtmlEntities(rawTitle).replace(/\s+/g, " ").trim();
    if (!title) continue;

    // Extract category from short text nodes appearing before the title
    const texts = [...snippet.matchAll(/>([^<]{2,60})</g)]
      .map((t) => decodeHtmlEntities(t[1] ?? "").replace(/\s+/g, " ").trim())
      .filter((t) => t.length >= 2 && t !== title);

    const category = texts[0] || "OM.fr";
    const image = extractNewsImage(snippet);

    seen.add(slug);
    items.push({
      slug,
      title,
      category,
      image,
      url: `${OM_NEWS_URL}/${slug}`,
    });
  }

  return items;
}

async function fetchOmOfficialNews(forceRefresh = false): Promise<OmNewsItem[]> {
  try {
    const init: NextFetchInit = {
      signal: AbortSignal.timeout(OM_NEWS_TIMEOUT_MS),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OM-Velodrome-PWA/1.0; +https://om-velodrome.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
      ...(forceRefresh
        ? { cache: "no-store" as const }
        : { next: { revalidate: 900 } }),
    };
    const res = await fetch(OM_NEWS_URL, init);
    if (!res.ok) return [];
    const html = await res.text();
    return parseOmNewsHtml(html, 12);
  } catch {
    return [];
  }
}

export async function getOmOfficialNews(
  limit = 6,
  forceRefresh = false,
): Promise<{ items: OmNewsItem[]; updatedAt: string }> {
  const safeLimit = Math.max(1, Math.min(12, Math.floor(limit) || 6));
  try {
    const cached = await getOrSetCache(
      OM_NEWS_CACHE_KEY,
      () => fetchOmOfficialNews(forceRefresh),
      { ttlMs: OM_NEWS_TTL_MS, forceRefresh },
    );
    return {
      items: cached.value.slice(0, safeLimit),
      updatedAt: new Date(cached.updatedAt).toISOString(),
    };
  } catch {
    return {
      items: [],
      updatedAt: new Date().toISOString(),
    };
  }
}
