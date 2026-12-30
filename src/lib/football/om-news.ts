import { XMLParser } from "fast-xml-parser";
import { decode } from "html-entities";
import { getOrSetCache } from "./cache";
import { readClubField } from "./om-feed";
import { newsSources, sourceIds, type NewsFeed, type NewsItem, type NewsSource } from "./news-sources";

const feeds = {
  om: newsSources.om.url,
  phoceen: "https://www.lephoceen.fr/rss/actualites.xml",
  fcm: "https://www.footballclubdemarseille.fr/feed",
};

type OmNewsItem = Omit<NewsItem, "source">;

function decodeHtmlEntities(value: string) {
  return decode(value).replace(/\s+/g, " ").trim();
}

function publicationDate(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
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

  type Article = { slug?: { current?: string }; displaySettings?: { publicationDate?: string } };
  const articles = readClubField(html, '"articles":[') as Article[] | null;
  const dates = new Map((Array.isArray(articles) ? articles : []).map(a =>
    [a?.slug?.current, publicationDate(a?.displaySettings?.publicationDate)]));
  const seen = new Set<string>();
  const items: OmNewsItem[] = [];

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    if (items.length >= maxItems) break;

    const slug = (match[3] ?? "").trim().toLowerCase();
    if (!/^[a-z0-9_-]+$/i.test(slug) || seen.has(slug)) continue;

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
      url: `${feeds.om}/${slug}`,
      ...(dates.get(slug) && { publishedAt: dates.get(slug) }),
    });
  }

  return items;
}

type PressSource = Exclude<NewsSource, "om">;

function trustedUrl(value: unknown, hosts: string[]): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(decodeHtmlEntities(value));
    if (url.protocol !== "https:" || url.username || url.password || !hosts.includes(url.host)) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export function parsePressRss(xml: string, source: PressSource): NewsItem[] {
  if (/<!DOCTYPE/i.test(xml)) return [];
  const parser = new XMLParser({
    ignoreAttributes: false, processEntities: false, parseTagValue: false,
    isArray: (_, path) => path === "rss.channel.item",
  });
  const entries = parser.parse(xml)?.rss?.channel?.item;
  if (!Array.isArray(entries)) return [];
  const host = new URL(feeds[source]).host;
  const imageHosts = source === "phoceen" ? [host, "static.lephoceen.net"] : [host];
  const items: NewsItem[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const url = trustedUrl(entry?.link, [host]);
    if (!url || url.pathname === "/" || typeof entry.title !== "string") continue;
    const title = decodeHtmlEntities(entry.title);
    const categoryText = Array.isArray(entry.category) ? entry.category[0] : entry.category;
    const category = typeof categoryText === "string" ? decodeHtmlEntities(categoryText) : "";
    if (!title || seen.has(url.pathname)) continue;
    if (/^(Vu de Marseille|Actu Foot|Non classé)$/i.test(category) &&
        !/\bOM\b|marseill|olympien/i.test(title)) continue;
    const media = entry["media:content"] ?? entry.enclosure;
    const image = trustedUrl(media?.["@_url"], imageHosts);
    seen.add(url.pathname);
    items.push({
      source, slug: url.pathname.split("/").filter(Boolean).pop()!,
      url: url.href, title, category: category || "Actualités",
      publishedAt: publicationDate(entry.pubDate),
      image: image?.href ?? null,
    });
  }
  return items;
}

async function fetchSource(source: NewsSource): Promise<NewsItem[]> {
  const res = await fetch(feeds[source], {
    cache: "no-store", signal: AbortSignal.timeout(5500),
    headers: { accept: source === "om" ? "text/html" : "application/rss+xml, application/xml, text/xml" },
  });
  if (!res.ok) throw new Error("Source indisponible");
  const content = await res.text();
  const items = source === "om"
    ? parseOmNewsHtml(content, 12).map(item => ({ ...item, source }))
    : parsePressRss(content, source);
  // A failure must not replace the last successful response with an empty list.
  if (!items.length) throw new Error("Flux vide");
  return items.slice(0, 12);
}

// Each row includes the next headline from every available publication.
export function mixNews(groups: NewsItem[][], limit: number): NewsItem[] {
  const result: NewsItem[] = [];
  for (let i = 0; i < Math.max(...groups.map(group => group.length)); i++) {
    const row = groups.flatMap(group => group.slice(i, i + 1));
    row.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    result.push(...row);
    if (result.length >= limit) break;
  }
  return result.slice(0, limit);
}

export async function getOmNews(limit = 6, forceRefresh = false): Promise<NewsFeed> {
  const results = await Promise.all(sourceIds.map(async source => {
    const cached = await getOrSetCache("news:" + source, () => fetchSource(source),
      { ttlMs: 300_000, forceRefresh }).catch(() => null);
    return { source, cached };
  }));
  const items = mixNews(results.map(({ cached }) => cached?.value ?? []), limit);
  const updatedAt = Math.max(0, ...results.map(({ cached }) => cached?.updatedAt ?? 0));
  return {
    items, updatedAt: new Date(updatedAt || Date.now()).toISOString(),
    unavailable: results.filter(r => !r.cached).map(r => r.source),
    staleSources: results.filter(r => r.cached?.stale).map(r => r.source),
  };
}
