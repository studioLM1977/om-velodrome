import {
  buildOverviewFromApi,
  buildPlayerDetailFromApi,
  buildStatsFromApi,
  fetchApiClubInfo,
  fetchApiCompetitions,
  fetchApiMatchDetail,
  fetchApiMatches,
  fetchApiSquad,
  fetchApiStandings,
} from "./api-football";
import {
  TTL_LIVE_MS,
  TTL_MATCHES_MS,
  TTL_SQUAD_MS,
  TTL_STANDINGS_MS,
  getOrSetCache,
} from "./cache";
import { getCurrentFootballSeason, isDemoMode } from "./config";
import {
  getDemoAvailableSeasons,
  getDemoClubInfo,
  getDemoCompetitions,
  getDemoMatchDetail,
  getDemoMatches,
  getDemoOverview,
  getDemoPlayerDetail,
  getDemoSquad,
  getDemoStandings,
  getDemoStats,
} from "./mock-provider";
import type {
  ClubInfo,
  CompetitionMeta,
  DataEnvelope,
  MatchDetail,
  MatchSummary,
  OverviewData,
  PlayerDetail,
  PlayerSummary,
  SearchResultItem,
  StandingsBundle,
  StatsAnalytics,
} from "./types";

async function resolveContext(
  season: number,
  forceRefresh: boolean,
): Promise<{
  source: "api-football" | "demo";
  competitions: CompetitionMeta[];
  availableSeasons: number[];
  notice?: string;
}> {
  if (isDemoMode()) {
    return {
      source: "demo",
      competitions: getDemoCompetitions(),
      availableSeasons: getDemoAvailableSeasons(),
    };
  }

  try {
    const res = await getOrSetCache(
      `meta:${season}`,
      () => fetchApiCompetitions(season),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return {
      source: "api-football",
      competitions:
        res.value.competitions.length > 0
          ? res.value.competitions
          : getDemoCompetitions(),
      availableSeasons: res.value.availableSeasons,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur API-Football";
    return {
      source: "demo",
      competitions: getDemoCompetitions(),
      availableSeasons: getDemoAvailableSeasons(),
      notice: `API indisponible (${message}) — bascule temporaire en mode démo.`,
    };
  }
}

function makeEnvelope<T>(
  data: T,
  updatedAtMs: number,
  ctx: {
    source: "api-football" | "demo";
    competitions: CompetitionMeta[];
    availableSeasons: number[];
    notice?: string;
  },
  season: number,
  hasLiveMatch: boolean,
  stale?: boolean,
): DataEnvelope<T> {
  return {
    data,
    updatedAt: new Date(updatedAtMs).toISOString(),
    source: ctx.source,
    season,
    availableSeasons: ctx.availableSeasons,
    competitions: ctx.competitions,
    hasLiveMatch,
    stale,
    notice: ctx.notice,
  };
}

export async function getMatchesEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<MatchSummary[]>> {
  const ctx = await resolveContext(season, forceRefresh);
  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:matches:${season}`,
      async () => getDemoMatches(season),
      { ttlMs: TTL_MATCHES_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      season,
      cached.value.some((m) => m.status.isLive),
    );
  }

  try {
    const cached = await getOrSetCache(
      `api:matches:${season}`,
      () => fetchApiMatches(season),
      { ttlMs: TTL_MATCHES_MS, forceRefresh },
    );
    const hasLive = cached.value.some((m) => m.status.isLive);
    // Re-check with shorter TTL when a live match is ongoing
    const liveAdjusted = hasLive
      ? await getOrSetCache(
          `api:matches-live:${season}`,
          () => fetchApiMatches(season),
          { ttlMs: TTL_LIVE_MS, forceRefresh },
        )
      : cached;
    return makeEnvelope(
      liveAdjusted.value,
      liveAdjusted.updatedAt,
      ctx,
      season,
      liveAdjusted.value.some((m) => m.status.isLive),
      liveAdjusted.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    const demoMatches = getDemoMatches(season);
    return makeEnvelope(
      demoMatches,
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      season,
      false,
    );
  }
}

export async function getMatchDetailEnvelope(
  matchId: number,
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<MatchDetail | null>> {
  const ctx = await resolveContext(season, false);
  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:match:${matchId}`,
      async () => getDemoMatchDetail(matchId),
      { ttlMs: TTL_MATCHES_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      cached.value?.season ?? season,
      Boolean(cached.value?.status.isLive),
    );
  }

  try {
    const cached = await getOrSetCache(
      `api:match:${matchId}`,
      () => fetchApiMatchDetail(matchId),
      { ttlMs: TTL_LIVE_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      cached.value?.season ?? season,
      Boolean(cached.value?.status.isLive),
      cached.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    const demo = getDemoMatchDetail(matchId);
    return makeEnvelope(
      demo,
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      demo?.season ?? season,
      false,
    );
  }
}

export async function getStandingsEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<StandingsBundle>> {
  const ctx = await resolveContext(season, forceRefresh);
  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:standings:${season}`,
      async () => getDemoStandings(season),
      { ttlMs: TTL_STANDINGS_MS, forceRefresh },
    );
    return makeEnvelope(cached.value, cached.updatedAt, ctx, season, false);
  }

  try {
    const cached = await getOrSetCache(
      `api:standings:${season}`,
      () => fetchApiStandings(season, ctx.competitions),
      { ttlMs: TTL_STANDINGS_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      season,
      false,
      cached.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    return makeEnvelope(
      getDemoStandings(season),
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      season,
      false,
    );
  }
}

export async function getSquadEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<PlayerSummary[]>> {
  const ctx = await resolveContext(season, forceRefresh);
  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:squad:${season}`,
      async () => getDemoSquad(season),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return makeEnvelope(cached.value, cached.updatedAt, ctx, season, false);
  }

  try {
    const cached = await getOrSetCache(
      `api:squad:${season}`,
      () => fetchApiSquad(season),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      season,
      false,
      cached.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    return makeEnvelope(
      getDemoSquad(season),
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      season,
      false,
    );
  }
}

export async function getPlayerDetailEnvelope(
  playerId: number,
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<PlayerDetail | null>> {
  const squadEnv = await getSquadEnvelope(season, forceRefresh);
  if (squadEnv.source === "demo") {
    return {
      ...squadEnv,
      data: getDemoPlayerDetail(playerId, season),
    };
  }
  return {
    ...squadEnv,
    data: buildPlayerDetailFromApi(playerId, squadEnv.data),
  };
}

export async function getOverviewEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<OverviewData>> {
  const [matchesEnv, standingsEnv, squadEnv] = await Promise.all([
    getMatchesEnvelope(season, forceRefresh),
    getStandingsEnvelope(season, forceRefresh),
    getSquadEnvelope(season, forceRefresh),
  ]);

  if (matchesEnv.source === "demo") {
    const data = getDemoOverview(season);
    return makeEnvelope(
      data,
      new Date(matchesEnv.updatedAt).getTime(),
      {
        source: "demo",
        competitions: matchesEnv.competitions,
        availableSeasons: matchesEnv.availableSeasons,
        notice: matchesEnv.notice,
      },
      season,
      Boolean(data.heroMatch?.status.isLive),
    );
  }

  const data = buildOverviewFromApi(matchesEnv.data, standingsEnv.data, squadEnv.data);
  return makeEnvelope(
    data,
    new Date(matchesEnv.updatedAt).getTime(),
    {
      source: matchesEnv.source,
      competitions: matchesEnv.competitions,
      availableSeasons: matchesEnv.availableSeasons,
      notice: matchesEnv.notice,
    },
    season,
    matchesEnv.hasLiveMatch,
    matchesEnv.stale,
  );
}

export async function getStatsEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<StatsAnalytics>> {
  const [matchesEnv, squadEnv] = await Promise.all([
    getMatchesEnvelope(season, forceRefresh),
    getSquadEnvelope(season, forceRefresh),
  ]);

  if (matchesEnv.source === "demo") {
    return {
      ...matchesEnv,
      data: getDemoStats(season),
    };
  }
  return {
    ...matchesEnv,
    data: buildStatsFromApi(matchesEnv.data, squadEnv.data),
  };
}

export async function getClubInfoEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<ClubInfo>> {
  const standingsEnv = await getStandingsEnvelope(season, forceRefresh);
  if (standingsEnv.source === "demo") {
    return {
      ...standingsEnv,
      data: getDemoClubInfo(season),
    };
  }
  const club = await getOrSetCache(
    `api:club:${season}`,
    () => fetchApiClubInfo(season, standingsEnv.data),
    { ttlMs: TTL_SQUAD_MS, forceRefresh },
  );
  return makeEnvelope(
    club.value,
    club.updatedAt,
    {
      source: "api-football",
      competitions: standingsEnv.competitions,
      availableSeasons: standingsEnv.availableSeasons,
    },
    season,
    false,
    club.stale,
  );
}

export async function searchAll(
  query: string,
  season: number = getCurrentFootballSeason(),
): Promise<SearchResultItem[]> {
  const q = query.trim().toLowerCase();
  const staticPages: SearchResultItem[] = [
    { id: "p-home", type: "page", title: "Accueil / Matchday", subtitle: "Prochain match, forme et widgets", href: "/" },
    { id: "p-matches", type: "page", title: "Calendrier & Matchs", subtitle: "Liste, calendrier mensuel et export .ics", href: "/matchs" },
    { id: "p-standings", type: "page", title: "Classements & Tableaux", subtitle: "Ligue 1, Coupe d'Europe et Coupe de France", href: "/classements" },
    { id: "p-squad", type: "page", title: "Effectif & Joueurs", subtitle: "Fiches joueurs et comparateur radar", href: "/effectif" },
    { id: "p-stats", type: "page", title: "Statistiques & Analytiques", subtitle: "Bilans, Vélodrome vs Extérieur, graphiques", href: "/stats" },
    { id: "p-club", type: "page", title: "Club & Palmarès", subtitle: "CEPAC Vélodrome, entraîneur et trophées", href: "/club" },
  ];

  if (!q) return staticPages;

  const [matchesEnv, squadEnv] = await Promise.all([
    getMatchesEnvelope(season, false),
    getSquadEnvelope(season, false),
  ]);

  const pageHits = staticPages.filter(
    (p) => p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q),
  );

  const playerHits: SearchResultItem[] = squadEnv.data
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.positionLabel.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        String(p.number) === q,
    )
    .slice(0, 6)
    .map((p) => ({
      id: `pl-${p.id}`,
      type: "player",
      title: `${p.name} (#${p.number})`,
      subtitle: `${p.positionLabel} · ${p.totals.goals} buts, ${p.totals.assists} passes`,
      href: `/effectif/${p.id}`,
      badge: p.positionLabel,
    }));

  const matchHits: SearchResultItem[] = matchesEnv.data
    .filter(
      (m) =>
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.competition.name.toLowerCase().includes(q) ||
        m.round.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q),
    )
    .slice(0, 6)
    .map((m) => ({
      id: `m-${m.id}`,
      type: "match",
      title: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
      subtitle: `${m.competition.shortName} · ${m.round}`,
      href: `/matchs/${m.id}`,
      badge:
        m.score.home !== null && m.score.away !== null
          ? `${m.score.home} - ${m.score.away}`
          : m.status.label,
    }));

  return [...playerHits, ...matchHits, ...pageHits].slice(0, 12);
}
