import { describe, expect, it } from "vitest";
import { readMen, officialMatches, mergeSchedule } from "../om-calendar";
import { getHeroAndSurroundingMatches } from "../analytics";
import { generateCalendarIcs } from "../ics";
import { matchDate, normalizeApiStatus } from "../dates";
import snapshot from "../calendar-2026.json";

const games = officialMatches(snapshot, 2026);
const { heroMatch, upcomingMatches, lastResult } = getHeroAndSurroundingMatches(games);
describe("Calendrier du club au 29 décembre 2026", () => {
  it("isole les hommes même si le serveur découpe les chaînes", () => {
    const data = JSON.stringify({ allMatches: { men: snapshot, women: [snapshot[0]] } });
    const chunks = [data.slice(0, 98), data.slice(98)].map(s =>
      "<script>self.__next_f.push(" + JSON.stringify([1, s]) + ")</script>").join("");
    expect(readMen(chunks)).toHaveLength(44);
    expect(readMen("indisponible")).toEqual([]);
    expect(officialMatches(snapshot, 2025)).toEqual([]);
  });
  it("inclut les deux coupes sans doubler les journées du championnat", () => {
    const ligue = games.filter(m => m.competition.key === "ligue1").map((m,i) => ({...m, id: i+1}));
    const merged = mergeSchedule(ligue, games);
    expect(merged).toHaveLength(44);
    expect(new Set(merged.map(m => m.id)).size).toBe(44);
    expect(merged.filter(m => m.competition.key === "europe")).toHaveLength(8);
    expect(merged.filter(m => m.competition.key === "coupe_de_france")).toHaveLength(2);
    expect(merged.find(m => m.id === 15)?.homeTeam.name).toBe("Brest");
  });
  it("affiche Brest, Thaon puis Lille aux bonnes heures de Paris", () => {
    expect(lastResult?.homeTeam.name).toBe("Castanet");
    expect(lastResult?.score).toMatchObject({ home: 0, away: 5 });
    const next = [heroMatch!, ...upcomingMatches].map(m => {
      const dt = matchDate(m, "Europe/Paris");
      return [m.isHome ? m.awayTeam.name : m.homeTeam.name, dt.isoDateLocal, dt.time];
    });
    expect(next).toEqual([["Brest","2027-01-02","17h00"],["ES Thaon","2027-01-10","21h10"],
      ["Lille","2027-01-15","20h45"],["Celtic","2027-01-21","21h00"]]);
  });
  it("exclut les dates provisoires de l’agenda même hors de France", () => {
    const tbd = games.filter(m => m.status.shortApiCode === "TBD");
    expect(tbd).toHaveLength(14);
    expect(matchDate(tbd[0]!, "America/New_York")).toMatchObject({ time: "À confirmer", isoDateLocal: "2027-02-13" });
    const ics = generateCalendarIcs(games);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(30);
    expect(ics).toContain("DTSTART:20270102T160000Z");
    expect(ics).not.toContain("DTSTART:20270213");
  });
  it("conserve le direct, les reports et les identifiants du fournisseur", () => {
    for (const code of ["1H","PST","CANC"]) {
      const current = { ...heroMatch!, id: 123, status: normalizeApiStatus(code) };
      const result = mergeSchedule([current], [heroMatch!]);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ id: 123, status: current.status });
    }
  });
});
