import { describe, expect, it } from "vitest";
import { getDemoMatchDetail } from "../mock-provider";
import { readListings, channelsFor } from "../broadcast";
import { normalizeApiStatus } from "../dates";
import { matchChanges } from "../matchday";

const fixture = getDemoMatchDetail(9024)!;

describe("Diffusion en France", () => {
  const block = `"date":"$D${fixture.dateUtc}","homeClub":{"name":"Marseille"},"awayClub":{"name":"Lorient"},"diffusers":[{"name":"Chaîne A"},{"name":"Chaîne B"}]`;
  it("affiche les chaînes du bon match uniquement", () => {
    const schedule = readListings(JSON.stringify(block));
    expect(channelsFor(fixture, schedule)).toEqual(["Chaîne A", "Chaîne B"]);
    expect(channelsFor({ ...fixture, dateUtc: "2027-01-08T19:45:00Z" }, schedule)).toEqual([]);
    expect(channelsFor({ ...fixture, awayTeam: fixture.homeTeam }, schedule)).toEqual([]);
    expect(readListings("aucun calendrier")).toEqual([]);
  });
});

describe("Alertes", () => {
  const live = { ...fixture, status: normalizeApiStatus("1H", 1), score: { home: 0, away: 0 } };
  const goal = { ...live, score: { home: 1, away: 0 } };
  it("distingue la publication du onze, le coup d’envoi et les buts", () => {
    expect(matchChanges({ ...fixture, lineups: { home: null, away: null } }, fixture)[0]?.kind).toBe("lineup");
    expect(matchChanges(fixture, live).map(a => a.kind)).toEqual(["kickoff"]);
    expect(matchChanges(live, goal)[0]?.kind).toBe("goals");
  });
  it("ne répète pas un but et ignore les corrections à la baisse et autres matchs", () => {
    expect(matchChanges(goal, goal)).toEqual([]);
    expect(matchChanges(goal, live)).toEqual([]);
    expect(matchChanges(live, { ...goal, id: goal.id + 1 })).toEqual([]);
  });
});
