import { describe, expect, it } from "vitest";
import { getHeroAndSurroundingMatches, leagueProgress } from "../analytics";
import { getDemoMatches, getDemoMatchDetail, getDemoOverview } from "../mock-provider";
import { normalizeApiStatus } from "../dates";

describe("Accueil", () => {
  it("conserve les dix dernières rencontres de championnat malgré les coupes", () => {
    const { recentForm } = getDemoOverview(2026);
    const league = recentForm.filter(m => m.competition.key === "ligue1");
    expect(league).toHaveLength(10);
    expect(league[0]?.roundNumber).toBe(7);
    expect(league.at(-1)?.roundNumber).toBe(16);
    expect(recentForm.at(-1)?.competition.key).toBe("coupe_de_france");
  });

  it("cumule les points des matchs de Ligue 1 sans inventer de rang", () => {
    const points = leagueProgress(getDemoMatches(2026).reverse());
    expect(points.slice(0, 5).map(p => p.points)).toEqual([3, 4, 7, 10, 13]);
    expect(points).toHaveLength(16);
    expect(points.every(p => p.rank === null)).toBe(true);
  });

  it("écarte les reports et donne la priorité au direct", () => {
    const [a, b, c] = getDemoMatches(2026);
    if (!a || !b || !c) throw new Error("Saison incomplète");
    const postponed = { ...a, status: normalizeApiStatus("PST") };
    const next = { ...b, status: normalizeApiStatus("NS") };
    const live = { ...c, status: normalizeApiStatus("2H", 75) };
    expect(getHeroAndSurroundingMatches([postponed, next]).heroMatch).toEqual(next);
    const overview = getHeroAndSurroundingMatches([postponed, next, live]);
    expect(overview.heroMatch).toEqual(live);
    expect(overview.upcomingMatches).toEqual([next]);
  });

  it("affiche la même date dans le calendrier et la fiche de la saison passée", () => {
    const [match] = getDemoMatches(2025);
    if (!match) throw new Error("Saison vide");
    expect(getDemoMatchDetail(match.id)).toMatchObject({ dateUtc: match.dateUtc, season: 2025 });
  });
});
