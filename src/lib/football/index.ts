import { mergeSchedule, schedule } from "./om-calendar";
import { buildHeroMatchContext } from "./analytics";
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
  parsePlanSeasonRange,
  type PlanSeasonRange,
} from "./api-football";
import {
  buildClubInfoFromFd,
  buildOverviewFromFd,
  buildPlayerDetailFromFd,
  buildStatsFromFd,
  fetchFdMatchDetail,
  fetchFdMatches,
  fetchFdSquad,
  fetchFdStandings,
  fetchFdTeam,
} from "./football-data";
import {
  enrichPlayerWithOmOfficialBio,
  enrichSquadWithOmOfficial,
  findOmOfficialCoachPhoto,
} from "./om-official";
import {
  TTL_LIVE_MS,
  TTL_MATCHES_MS,
  TTL_SQUAD_MS,
  TTL_STANDINGS_MS,
  getCacheEntryMeta,
  getOrSetCache,
} from "./cache";
import { getCurrentFootballSeason, resolveActiveProvider } from "./config";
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
  DataSource,
  MatchDetail,
  MatchSummary,
  OverviewData,
  PlayerDetail,
  PlayerSummary,
  SearchResultItem,
  StandingsBundle,
  StatsAnalytics,
} from "./types";

const PLAN_RANGE_CACHE_KEY = "api:plan-season-range";
const globalPlanRangeKey = "__om_velodrome_plan_range__";

function getStoredPlanRange(): PlanSeasonRange | null {
  const meta = getCacheEntryMeta(PLAN_RANGE_CACHE_KEY);
  if (!meta || Date.now() >= meta.expiresAt) return null;
  const g = globalThis as unknown as Record<string, PlanSeasonRange | undefined>;
  return g[globalPlanRangeKey] ?? null;
}

async function savePlanRange(range: PlanSeasonRange): Promise<void> {
  const g = globalThis as unknown as Record<string, PlanSeasonRange | undefined>;
  g[globalPlanRangeKey] = range;
  await getOrSetCache(PLAN_RANGE_CACHE_KEY, async () => range, {
    ttlMs: TTL_SQUAD_MS,
    forceRefresh: true,
    cooldownMs: 0,
  });
}

function clampSeasonToRange(
  season: number,
  range: PlanSeasonRange | null,
): {
  effectiveSeason: number;
  planSeasons: number[] | null;
  planNotice?: string;
} {
  if (!range) {
    return { effectiveSeason: season, planSeasons: null };
  }
  const planSeasons: number[] = [];
  for (let y = range.max; y >= range.min; y -= 1) {
    planSeasons.push(y);
  }
  const clamped = Math.min(Math.max(season, range.min), range.max);
  if (clamped !== season) {
    return {
      effectiveSeason: clamped,
      planSeasons,
      planNotice: `Plan gratuit API-Football : saisons ${range.min}-${range.min + 1} à ${range.max}-${range.max + 1} accessibles (saison ${clamped}-${clamped + 1} affichée).`,
    };
  }
  return { effectiveSeason: clamped, planSeasons };
}

async function recordRangeIfPresent(message: string): Promise<PlanSeasonRange | null> {
  const parsed = parsePlanSeasonRange(message);
  if (parsed) {
    await savePlanRange(parsed);
    return parsed;
  }
  return null;
}

interface ResolvedContext {
  source: DataSource;
  competitions: CompetitionMeta[];
  availableSeasons: number[];
  effectiveSeason: number;
  notice?: string;
  fdTeamRaw?: Awaited<ReturnType<typeof fetchFdTeam>>["raw"];
}

async function resolveContext(
  season: number,
  forceRefresh: boolean,
): Promise<ResolvedContext> {
  const active = resolveActiveProvider();

  if (active === "demo") {
    return {
      source: "demo",
      competitions: getDemoCompetitions(),
      availableSeasons: getDemoAvailableSeasons(),
      effectiveSeason: season,
    };
  }

  if (active === "football-data") {
    try {
      const res = await getOrSetCache(
        "fd:team",
        () => fetchFdTeam(forceRefresh),
        { ttlMs: TTL_SQUAD_MS, forceRefresh },
      );
      return {
        source: "football-data",
        competitions: res.value.competitions,
        availableSeasons: res.value.availableSeasons,
        effectiveSeason: season,
        fdTeamRaw: res.value.raw,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur football-data.org";
      return {
        source: "demo",
        competitions: getDemoCompetitions(),
        availableSeasons: getDemoAvailableSeasons(),
        effectiveSeason: season,
        notice: `football-data.org indisponible (${message}) — bascule temporaire en mode démo.`,
      };
    }
  }

  const knownRange = getStoredPlanRange();
  const { effectiveSeason, planSeasons, planNotice } = clampSeasonToRange(
    season,
    knownRange,
  );

  try {
    const res = await getOrSetCache(
      `meta:${effectiveSeason}`,
      () => fetchApiCompetitions(effectiveSeason),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return {
      source: "api-football",
      competitions:
        res.value.competitions.length > 0
          ? res.value.competitions
          : getDemoCompetitions(),
      availableSeasons: planSeasons ?? res.value.availableSeasons,
      effectiveSeason,
      notice: planNotice,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur API-Football";
    const parsedRange = await recordRangeIfPresent(message);
    if (parsedRange) {
      const retryClamp = clampSeasonToRange(season, parsedRange);
      try {
        const res = await getOrSetCache(
          `meta:${retryClamp.effectiveSeason}`,
          () => fetchApiCompetitions(retryClamp.effectiveSeason),
          { ttlMs: TTL_SQUAD_MS, forceRefresh: false },
        );
        return {
          source: "api-football",
          competitions:
            res.value.competitions.length > 0
              ? res.value.competitions
              : getDemoCompetitions(),
          availableSeasons: retryClamp.planSeasons ?? res.value.availableSeasons,
          effectiveSeason: retryClamp.effectiveSeason,
          notice: retryClamp.planNotice,
        };
      } catch {
        // Fall through to demo fallback below
      }
    }

    return {
      source: "demo",
      competitions: getDemoCompetitions(),
      availableSeasons: getDemoAvailableSeasons(),
      effectiveSeason: season,
      notice: `API indisponible (${message}) — bascule temporaire en mode démo.`,
    };
  }
}

function makeEnvelope<T>(
  data: T,
  updatedAtMs: number,
  ctx: {
    source: DataSource;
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

function fixturesTtl(matches: MatchSummary[]) {
  return matches.some(m => m.status.isLive) ? TTL_LIVE_MS : TTL_MATCHES_MS;
}

function detailTtl(match: MatchDetail | null) {
  return match?.status.isLive ? TTL_LIVE_MS : TTL_MATCHES_MS;
}

export async function getMatchesEnvelope(
  season = getCurrentFootballSeason(), forceRefresh = false,
): Promise<DataEnvelope<MatchSummary[]>> {
  if (process.env.FOOTBALL_PROVIDER?.trim().toLowerCase() === "demo") {
    return providerMatches(season, forceRefresh);
  }
  const [base, official] = await Promise.all([
    providerMatches(season, forceRefresh), schedule(season, forceRefresh),
  ]);
  const usable = base.source !== "demo" && base.season === season;
  if (!official.games.length && !usable) throw new Error("Calendrier officiel indisponible pour cette saison.");
  const data = mergeSchedule(usable ? base.data : [], official.games, official.stale);
  const fromArchive = official.stale && !!official.games.length;
  const competitions = [...new Map(data.map(m => [m.competition.key, m.competition])).values()];
  return { ...base, data, season, competitions,
    availableSeasons: [...new Set([season, ...base.availableSeasons])].sort((a,b) => b-a),
    source: usable ? base.source : "om-official", hasLiveMatch: data.some(m => m.status.isLive),
    updatedAt: usable ? base.updatedAt : official.updatedAt,
    stale: (usable && base.stale) || (!usable && fromArchive),
    notice: fromArchive ? "Calendrier OM.fr du " + new Date(official.updatedAt).toLocaleDateString("fr-FR") + " · Actualisation en attente."
      : usable ? base.notice : undefined,
  };
}

async function providerMatches(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<MatchSummary[]>> {
  const ctx = await resolveContext(season, forceRefresh);
  const targetSeason = ctx.effectiveSeason;

  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:matches:${targetSeason}`,
      async () => getDemoMatches(targetSeason),
      { ttlMs: TTL_MATCHES_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      targetSeason,
      cached.value.some((m) => m.status.isLive),
    );
  }

  if (ctx.source === "football-data") {
    try {
      const cached = await getOrSetCache(
        `fd:matches:${targetSeason}`,
        () => fetchFdMatches(targetSeason, forceRefresh),
        { ttlMs: fixturesTtl, forceRefresh },
      );
      return makeEnvelope(
        cached.value,
        cached.updatedAt,
        ctx,
        targetSeason,
        cached.value.some((m) => m.status.isLive),
        cached.stale,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur football-data.org";
      return makeEnvelope(
        getDemoMatches(targetSeason),
        Date.now(),
        { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
        targetSeason,
        false,
      );
    }
  }

  const loadForSeason = (s: number, refreshFlag: boolean) => {
    return getOrSetCache(
      `api:matches:${s}`,
      () => fetchApiMatches(s),
      { ttlMs: fixturesTtl, forceRefresh: refreshFlag },
    );
  };

  try {
    const res = await loadForSeason(targetSeason, forceRefresh);
    return makeEnvelope(
      res.value,
      res.updatedAt,
      ctx,
      targetSeason,
      res.value.some((m) => m.status.isLive),
      res.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    const parsedRange = await recordRangeIfPresent(msg);
    if (parsedRange) {
      const clamped = clampSeasonToRange(targetSeason, parsedRange);
      if (clamped.effectiveSeason !== targetSeason) {
        try {
          const retryCtx = await resolveContext(clamped.effectiveSeason, false);
          const retryRes = await loadForSeason(clamped.effectiveSeason, false);
          return makeEnvelope(
            retryRes.value,
            retryRes.updatedAt,
            {
              ...retryCtx,
              availableSeasons: clamped.planSeasons ?? retryCtx.availableSeasons,
              notice: clamped.planNotice ?? retryCtx.notice,
            },
            clamped.effectiveSeason,
            retryRes.value.some((m) => m.status.isLive),
            retryRes.stale,
          );
        } catch {
          // Fall through to demo fallback
        }
      }
    }

    return makeEnvelope(
      getDemoMatches(targetSeason),
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      targetSeason,
      false,
    );
  }
}

export async function getMatchDetailEnvelope(
  matchId: number, season = getCurrentFootballSeason(), forceRefresh = false,
): Promise<DataEnvelope<MatchDetail | null>> {
  if (process.env.FOOTBALL_PROVIDER?.trim().toLowerCase() === "demo") return providerDetail(matchId, season, forceRefresh);
  const calendar = await getMatchesEnvelope(season, forceRefresh);
  const game = calendar.data.find(m => m.id === matchId);
  if (!game) return { ...calendar, data: null };
  const full = matchId < 10000000000 ? await providerDetail(matchId, season, forceRefresh) : null;
  const detail = full?.source === calendar.source && full.season === season ? full.data : null;
  const events = game.scorers?.map((scorer, i) => ({
    ...scorer, id: game.id + "-goal-" + i, isOm: scorer.teamId === (game.isHome ? game.homeTeam : game.awayTeam).id, detail: "But",
  })) ?? [];
  const recent = detail && !full?.stale && (detail.status.isLive || detail.status.code === "FINISHED");
  const data: MatchDetail = {
    ...game,
    status: recent ? detail.status : game.status, score: recent ? detail.score : game.score,
    omOutcome: recent ? detail.omOutcome : game.omOutcome,
    events: detail?.events.length ? detail.events : events,
    lineups: detail?.lineups ?? { home: null, away: null },
    statistics: detail?.statistics ?? [],
    h2h: detail?.h2h ?? { matches: [], draws: 0, opponentWins: 0, omWins: 0 },
    notes: events.length && calendar.source === "football-data" ? ["Buteurs publiés par l’Olympique de Marseille."] : detail?.notes ?? ["Calendrier et résultats publiés par l’Olympique de Marseille."],
  };
  return { ...calendar, data, hasLiveMatch: data.status.isLive };
}

async function providerDetail(
  matchId: number,
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<MatchDetail | null>> {
  const ctx = await resolveContext(season, false);
  const targetSeason = ctx.effectiveSeason;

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
      cached.value?.season ?? targetSeason,
      Boolean(cached.value?.status.isLive),
    );
  }

  if (ctx.source === "football-data") {
    try {
      const cached = await getOrSetCache(
        `fd:match:${matchId}`,
        () => fetchFdMatchDetail(matchId, targetSeason, forceRefresh),
        { ttlMs: detailTtl, forceRefresh },
      );
      return makeEnvelope(
        cached.value,
        cached.updatedAt,
        ctx,
        cached.value?.season ?? targetSeason,
        Boolean(cached.value?.status.isLive),
        cached.stale,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur football-data.org";
      const demo = getDemoMatchDetail(matchId);
      return makeEnvelope(
        demo,
        Date.now(),
        { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
        demo?.season ?? targetSeason,
        false,
      );
    }
  }

  try {
    const cached = await getOrSetCache(
      `api:match:${matchId}`,
      () => fetchApiMatchDetail(matchId),
      { ttlMs: detailTtl, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      cached.value?.season ?? targetSeason,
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
      demo?.season ?? targetSeason,
      false,
    );
  }
}

export async function getStandingsEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<StandingsBundle>> {
  const ctx = await resolveContext(season, forceRefresh);
  const targetSeason = ctx.effectiveSeason;

  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:standings:${targetSeason}`,
      async () => getDemoStandings(targetSeason),
      { ttlMs: TTL_STANDINGS_MS, forceRefresh },
    );
    return makeEnvelope(cached.value, cached.updatedAt, ctx, targetSeason, false);
  }

  if (ctx.source === "football-data") {
    try {
      const cached = await getOrSetCache(
        `fd:standings:${targetSeason}`,
        () =>
          fetchFdStandings(
            targetSeason,
            ctx.fdTeamRaw?.runningCompetitions ?? [],
            forceRefresh,
          ),
        { ttlMs: TTL_STANDINGS_MS, forceRefresh },
      );
      return makeEnvelope(
        cached.value,
        cached.updatedAt,
        ctx,
        targetSeason,
        false,
        cached.stale,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur football-data.org";
      return makeEnvelope(
        getDemoStandings(targetSeason),
        Date.now(),
        { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
        targetSeason,
        false,
      );
    }
  }

  try {
    const cached = await getOrSetCache(
      `api:standings:${targetSeason}`,
      () => fetchApiStandings(targetSeason, ctx.competitions),
      { ttlMs: TTL_STANDINGS_MS, forceRefresh },
    );
    return makeEnvelope(
      cached.value,
      cached.updatedAt,
      ctx,
      targetSeason,
      false,
      cached.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    const parsedRange = await recordRangeIfPresent(msg);
    if (parsedRange) {
      const clamped = clampSeasonToRange(targetSeason, parsedRange);
      if (clamped.effectiveSeason !== targetSeason) {
        try {
          const retryCtx = await resolveContext(clamped.effectiveSeason, false);
          const retryRes = await getOrSetCache(
            `api:standings:${clamped.effectiveSeason}`,
            () => fetchApiStandings(clamped.effectiveSeason, retryCtx.competitions),
            { ttlMs: TTL_STANDINGS_MS, forceRefresh: false },
          );
          return makeEnvelope(
            retryRes.value,
            retryRes.updatedAt,
            {
              ...retryCtx,
              availableSeasons: clamped.planSeasons ?? retryCtx.availableSeasons,
              notice: clamped.planNotice ?? retryCtx.notice,
            },
            clamped.effectiveSeason,
            false,
            retryRes.stale,
          );
        } catch {
          // Fall through to demo fallback
        }
      }
    }

    return makeEnvelope(
      getDemoStandings(targetSeason),
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      targetSeason,
      false,
    );
  }
}

export async function getSquadEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<PlayerSummary[]>> {
  const ctx = await resolveContext(season, forceRefresh);
  const targetSeason = ctx.effectiveSeason;

  if (ctx.source === "demo") {
    const cached = await getOrSetCache(
      `demo:squad:${targetSeason}`,
      async () => getDemoSquad(targetSeason),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    return makeEnvelope(cached.value, cached.updatedAt, ctx, targetSeason, false);
  }

  if (ctx.source === "football-data" && ctx.fdTeamRaw) {
    try {
      const teamRaw = ctx.fdTeamRaw;
      const cached = await getOrSetCache(
        `fd:squad:${targetSeason}`,
        () =>
          fetchFdSquad(
            targetSeason,
            teamRaw,
            teamRaw.runningCompetitions ?? [],
            forceRefresh,
          ),
        { ttlMs: TTL_SQUAD_MS, forceRefresh },
      );
      const enriched = await enrichSquadWithOmOfficial(cached.value, {
        forceRefresh,
        includeAdditionalPlayers: targetSeason === getCurrentFootballSeason(),
        includeStats: targetSeason === getCurrentFootballSeason(),
      });
      return makeEnvelope(
        enriched,
        cached.updatedAt,
        ctx,
        targetSeason,
        false,
        cached.stale,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur football-data.org";
      return makeEnvelope(
        getDemoSquad(targetSeason),
        Date.now(),
        { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
        targetSeason,
        false,
      );
    }
  }

  try {
    const cached = await getOrSetCache(
      `api:squad:${targetSeason}`,
      () => fetchApiSquad(targetSeason),
      { ttlMs: TTL_SQUAD_MS, forceRefresh },
    );
    const enriched = await enrichSquadWithOmOfficial(cached.value, {
      forceRefresh,
      includeAdditionalPlayers: targetSeason === getCurrentFootballSeason(),
    });
    return makeEnvelope(
      enriched,
      cached.updatedAt,
      ctx,
      targetSeason,
      false,
      cached.stale,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur API-Football";
    const parsedRange = await recordRangeIfPresent(msg);
    if (parsedRange) {
      const clamped = clampSeasonToRange(targetSeason, parsedRange);
      if (clamped.effectiveSeason !== targetSeason) {
        try {
          const retryCtx = await resolveContext(clamped.effectiveSeason, false);
          const retryRes = await getOrSetCache(
            `api:squad:${clamped.effectiveSeason}`,
            () => fetchApiSquad(clamped.effectiveSeason),
            { ttlMs: TTL_SQUAD_MS, forceRefresh: false },
          );
          const enriched = await enrichSquadWithOmOfficial(retryRes.value, {
            forceRefresh: false,
            includeAdditionalPlayers:
              clamped.effectiveSeason === getCurrentFootballSeason(),
          });
          return makeEnvelope(
            enriched,
            retryRes.updatedAt,
            {
              ...retryCtx,
              availableSeasons: clamped.planSeasons ?? retryCtx.availableSeasons,
              notice: clamped.planNotice ?? retryCtx.notice,
            },
            clamped.effectiveSeason,
            false,
            retryRes.stale,
          );
        } catch {
          // Fall through to demo fallback
        }
      }
    }

    return makeEnvelope(
      getDemoSquad(targetSeason),
      Date.now(),
      { ...ctx, source: "demo", notice: `Fallback démo (${msg}).` },
      targetSeason,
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
      data: getDemoPlayerDetail(playerId, squadEnv.season),
    };
  }
  const detail =
    squadEnv.source === "football-data"
      ? buildPlayerDetailFromFd(playerId, squadEnv.data)
      : buildPlayerDetailFromApi(playerId, squadEnv.data);

  if (!detail) {
    return {
      ...squadEnv,
      data: null,
    };
  }

  const enrichedPlayer = await enrichPlayerWithOmOfficialBio(
    detail.player,
    forceRefresh,
  );
  return {
    ...squadEnv,
    data: {
      ...detail,
      player: enrichedPlayer,
    },
  };
}

export async function getOverviewEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<OverviewData>> {
  const matchesEnv = await getMatchesEnvelope(season, forceRefresh);
  const effectiveSeason = matchesEnv.season;
  if (matchesEnv.source === "demo") {
    const rawDemo = getDemoOverview(effectiveSeason);
    const data = {
      ...rawDemo,
      heroMatchContext:
        rawDemo.heroMatchContext ??
        buildHeroMatchContext(rawDemo.heroMatch, getDemoStandings(effectiveSeason)),
    };
    return makeEnvelope(
      data,
      new Date(matchesEnv.updatedAt).getTime(),
      {
        source: "demo",
        competitions: matchesEnv.competitions,
        availableSeasons: matchesEnv.availableSeasons,
        notice: matchesEnv.notice,
      },
      effectiveSeason,
      Boolean(data.heroMatch?.status.isLive),
    );
  }

  if (matchesEnv.source === "om-official") {
    const data = buildOverviewFromFd(matchesEnv.data, { ligue1: null, europe: null, coupeDeFrance: null }, []);
    return { ...matchesEnv, data };
  }

  const [standingsEnv, squadEnv] = await Promise.all([
    getStandingsEnvelope(effectiveSeason, forceRefresh),
    getSquadEnvelope(effectiveSeason, forceRefresh),
  ]);

  // Do not mix simulated rankings or players into a real match centre.
  const rankingsAvailable = standingsEnv.source === matchesEnv.source && standingsEnv.season === effectiveSeason;
  const squadAvailable = squadEnv.source === matchesEnv.source && squadEnv.season === effectiveSeason;
  const standings = rankingsAvailable ? standingsEnv.data : { ligue1: null, europe: null, coupeDeFrance: null };
  const squad = squadAvailable ? squadEnv.data : [];
  const buildOverview = matchesEnv.source === "football-data" ? buildOverviewFromFd : buildOverviewFromApi;
  const rawLive = buildOverview(matchesEnv.data, standings, squad);
  const data = {
    ...rawLive,
    heroMatchContext: rawLive.heroMatchContext ?? buildHeroMatchContext(rawLive.heroMatch, standings),
  };

  return makeEnvelope(
    data,
    new Date(matchesEnv.updatedAt).getTime(),
    {
      source: matchesEnv.source,
      competitions: matchesEnv.competitions,
      availableSeasons: matchesEnv.availableSeasons,
      notice: !rankingsAvailable || !squadAvailable
        ? "Certaines statistiques sont temporairement indisponibles."
        : matchesEnv.notice ?? standingsEnv.notice ?? squadEnv.notice,
    },
    effectiveSeason,
    matchesEnv.hasLiveMatch,
    matchesEnv.stale,
  );
}

export async function getStatsEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<StatsAnalytics>> {
  const matchesEnv = await getMatchesEnvelope(season, forceRefresh);
  const effectiveSeason = matchesEnv.season;
  if (matchesEnv.source === "demo") {
    return {
      ...matchesEnv,
      data: getDemoStats(effectiveSeason),
    };
  }
  const squadEnv = await getSquadEnvelope(effectiveSeason, forceRefresh);
  const sameSource = squadEnv.source === matchesEnv.source && squadEnv.season === effectiveSeason;
  const squad = sameSource ? squadEnv.data : [];
  return {
    ...matchesEnv,
    notice: sameSource ? matchesEnv.notice : "Statistiques individuelles temporairement indisponibles.",
    data: matchesEnv.source !== "api-football"
      ? buildStatsFromFd(matchesEnv.data, squad)
      : buildStatsFromApi(matchesEnv.data, squad),
  };
}

export async function getClubInfoEnvelope(
  season: number = getCurrentFootballSeason(),
  forceRefresh = false,
): Promise<DataEnvelope<ClubInfo>> {
  const ctx = await resolveContext(season, forceRefresh);
  const standingsEnv = await getStandingsEnvelope(ctx.effectiveSeason, forceRefresh);
  const effectiveSeason = standingsEnv.season;

  if (standingsEnv.source === "demo") {
    return {
      ...standingsEnv,
      data: getDemoClubInfo(effectiveSeason),
    };
  }

  if (standingsEnv.source === "football-data" && ctx.fdTeamRaw) {
    const clubInfo = buildClubInfoFromFd(effectiveSeason, ctx.fdTeamRaw, standingsEnv.data);
    const coachPhoto = await findOmOfficialCoachPhoto(clubInfo.coach.name, forceRefresh);
    return makeEnvelope(
      coachPhoto
        ? { ...clubInfo, coach: { ...clubInfo.coach, photo: coachPhoto } }
        : clubInfo,
      new Date(standingsEnv.updatedAt).getTime(),
      {
        source: "football-data",
        competitions: standingsEnv.competitions,
        availableSeasons: standingsEnv.availableSeasons,
        notice: standingsEnv.notice,
      },
      effectiveSeason,
      false,
      standingsEnv.stale,
    );
  }

  const club = await getOrSetCache(
    `api:club:${effectiveSeason}`,
    () => fetchApiClubInfo(effectiveSeason, standingsEnv.data),
    { ttlMs: TTL_SQUAD_MS, forceRefresh },
  );
  const coachPhoto = await findOmOfficialCoachPhoto(club.value.coach.name, forceRefresh);
  return makeEnvelope(
    coachPhoto
      ? { ...club.value, coach: { ...club.value.coach, photo: coachPhoto } }
      : club.value,
    club.updatedAt,
    {
      source: "api-football",
      competitions: standingsEnv.competitions,
      availableSeasons: standingsEnv.availableSeasons,
      notice: standingsEnv.notice,
    },
    effectiveSeason,
    false,
    club.stale,
  );
}

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-’']/g, " ");
}

export async function searchAll(
  query: string,
  season: number = getCurrentFootballSeason(),
): Promise<SearchResultItem[]> {
  const q = searchText(query.trim());
  const staticPages: SearchResultItem[] = [
    { id: "p-home", type: "page", title: "Accueil", subtitle: "Prochain match, résultats et forme récente", href: "/" },
    { id: "p-matches", type: "page", title: "Calendrier & Matchs", subtitle: "Liste, calendrier mensuel et export .ics", href: "/matchs" },
    { id: "p-standings", type: "page", title: "Classements & Tableaux", subtitle: "Ligue 1, Coupe d'Europe et Coupe de France", href: "/classements" },
    { id: "p-squad", type: "page", title: "Effectif & Joueurs", subtitle: "Fiches joueurs et comparateur radar", href: "/effectif" },
    { id: "p-stats", type: "page", title: "Statistiques & Analytiques", subtitle: "Bilans, Vélodrome vs Extérieur, graphiques", href: "/stats" },
    { id: "p-club", type: "page", title: "Club & Palmarès", subtitle: "CEPAC Vélodrome, entraîneur et trophées", href: "/club" },
  ];

  if (!q) return staticPages;

  const matchesEnv = await getMatchesEnvelope(season, false);
  const squadEnv = await getSquadEnvelope(matchesEnv.season, false);

  const pageHits = staticPages.filter(
    (p) => searchText(p.title).includes(q) || searchText(p.subtitle).includes(q),
  );

  const playerHits: SearchResultItem[] = (squadEnv.source === matchesEnv.source ? squadEnv.data : [])
    .filter(
      (p) =>
        searchText(p.name).includes(q) ||
        searchText(p.positionLabel).includes(q) ||
        searchText(p.nationality).includes(q) ||
        String(p.number) === q,
    )
    .slice(0, 6)
    .map((p) => ({
      id: `pl-${p.id}`,
      type: "player",
      title: p.number > 0 ? `${p.name} (#${p.number})` : p.name,
      subtitle: `${p.positionLabel} · ${p.totals.goals} buts, ${p.totals.assists} passes`,
      href: `/effectif/${p.id}`,
      badge: p.positionLabel,
    }));

  const matchHits: SearchResultItem[] = matchesEnv.data
    .filter(
      (m) =>
        searchText(m.homeTeam.shortName).includes(q) ||
        searchText(m.awayTeam.shortName).includes(q) ||
        searchText(m.homeTeam.name).includes(q) ||
        searchText(m.awayTeam.name).includes(q) ||
        searchText(m.competition.name).includes(q) ||
        searchText(m.round).includes(q) ||
        searchText(m.venue).includes(q),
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
