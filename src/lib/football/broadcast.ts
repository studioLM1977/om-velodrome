import { getOrSetCache } from "./cache";
import type { MatchSummary } from "./types";

export const scheduleUrl = "https://www.om.fr/fr/equipe/hommes/calendrier";

interface Listing {
  date: string;
  home: string;
  away: string;
  channels: string[];
}

// OM.fr embeds the match calendar as serialized data in its server-rendered page.
export function readListings(html: string): Listing[] {
  const fixtures = html.replaceAll('\\"', '"').split('"date":"$D');
  const results: Listing[] = [];
  for (const fragment of fixtures.slice(1)) {
    const date = fragment.split('"', 1)[0];
    const home = fragment.match(/"homeClub":\{[^{}]*?"name":"([^"]+)"/)?.[1];
    const away = fragment.match(/"awayClub":\{[^{}]*?"name":"([^"]+)"/)?.[1];
    const media = fragment.match(/"diffusers":\[([^\]]*)\]/)?.[1];
    if (!date || !home || !away || !media) continue;
    const channels = Array.from(media.matchAll(/"name":"([^"]{1,60})"/g), m => m[1]!);
    if (channels.length) results.push({ date, home, away, channels });
  }
  return results;
}

function clubKey(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\b(olympique de|fc|rc|sc|ac|as|ogc|losc|stade|de|du|racing club)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function channelsFor(match: MatchSummary, listings: Listing[]) {
  const [home, away] = [match.homeTeam, match.awayTeam].map(team =>
    team.isOm ? "marseille" : clubKey(team.name));
  return listings.find(item =>
    Date.parse(item.date) === Date.parse(match.dateUtc) &&
    clubKey(item.home) === home && clubKey(item.away) === away
  )?.channels ?? [];
}

export async function getChannels(match: MatchSummary) {
  try {
    const { value } = await getOrSetCache("om:tv", async () => {
      const response = await fetch(scheduleUrl, { signal: AbortSignal.timeout(2500) });
      if (!response.ok) return [];
      return readListings(await response.text());
    }, { ttlMs: 900_000 });
    return channelsFor(match, value);
  } catch {
    return [];
  }
}
