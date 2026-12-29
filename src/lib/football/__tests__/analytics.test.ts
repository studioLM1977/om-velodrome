import { describe, expect, it } from "vitest";
import {
  computeCompetitionRecords,
  computeForm,
  computeGoalTimingBuckets,
  computeVenueSplit,
  sortStandings,
} from "../analytics";
import type { MatchSummary, StandingRow } from "../types";

const baseTeam = (id: number, name: string) => ({
  id,
  name,
  shortName: name.slice(0, 3).toUpperCase(),
  primaryColor: "#009FE3",
});

const mkMatch = (
  id: number,
  dateUtc: string,
  compKey: "ligue1" | "europe",
  isHome: boolean,
  omScore: number,
  oppScore: number,
): MatchSummary => ({
  id,
  dateUtc,
  season: 2026,
  competition: {
    id: compKey === "ligue1" ? 61 : 2,
    key: compKey,
    name: compKey === "ligue1" ? "Ligue 1" : "Champions League",
    shortName: compKey === "ligue1" ? "L1" : "LDC",
    type: compKey === "ligue1" ? "league" : "europe_league_phase",
  },
  round: "J1",
  venue: isHome ? "CEPAC Vélodrome" : "Extérieur",
  isHome,
  homeTeam: isHome ? baseTeam(81, "OM") : baseTeam(85, "PSG"),
  awayTeam: isHome ? baseTeam(85, "PSG") : baseTeam(81, "OM"),
  score: {
    home: isHome ? omScore : oppScore,
    away: isHome ? oppScore : omScore,
  },
  status: {
    code: "FINISHED",
    label: "Terminé",
    shortApiCode: "FT",
    isLive: false,
    minute: 90,
  },
});

describe("analytics", () => {
  it("sorts standings by points, goalDiff, goalsFor, then name", () => {
    const rows: StandingRow[] = [
      { rank: 1, team: baseTeam(1, "Zeta"), played: 10, won: 6, drawn: 2, lost: 2, goalsFor: 18, goalsAgainst: 10, goalDiff: 8, points: 20, form: [], zone: "none" },
      { rank: 2, team: baseTeam(2, "Beta"), played: 10, won: 6, drawn: 2, lost: 2, goalsFor: 20, goalsAgainst: 12, goalDiff: 8, points: 20, form: [], zone: "none" },
      { rank: 3, team: baseTeam(3, "Alpha"), played: 10, won: 7, drawn: 0, lost: 3, goalsFor: 15, goalsAgainst: 10, goalDiff: 5, points: 21, form: [], zone: "none" },
      { rank: 4, team: baseTeam(4, "Gamma"), played: 10, won: 6, drawn: 2, lost: 2, goalsFor: 20, goalsAgainst: 12, goalDiff: 8, points: 20, form: [], zone: "none" },
    ];
    const sorted = sortStandings(rows);
    expect(sorted.map((r) => r.team.name)).toEqual(["Alpha", "Beta", "Gamma", "Zeta"]);
    expect(sorted.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });

  it("computes recent form respecting limit and competition filter", () => {
    const matches = [
      mkMatch(1, "2026-09-01T19:00:00Z", "ligue1", true, 2, 0),
      mkMatch(2, "2026-09-05T19:00:00Z", "europe", false, 1, 2),
      mkMatch(3, "2026-09-12T19:00:00Z", "ligue1", false, 1, 1),
      mkMatch(4, "2026-09-19T19:00:00Z", "ligue1", true, 3, 1),
    ];
    expect(computeForm(matches, 2, "all").map((m) => m.id)).toEqual([3, 4]);
    expect(computeForm(matches, 5, "ligue1").map((m) => m.id)).toEqual([1, 3, 4]);
  });

  it("computes venue split and competition records", () => {
    const matches = [
      mkMatch(1, "2026-09-01T19:00:00Z", "ligue1", true, 3, 0),
      mkMatch(2, "2026-09-08T19:00:00Z", "ligue1", false, 1, 1),
      mkMatch(3, "2026-09-15T19:00:00Z", "europe", true, 2, 1),
    ];
    const split = computeVenueSplit(matches);
    expect(split[0]?.label).toBe("CEPAC Vélodrome");
    expect(split[0]?.won).toBe(2);
    expect(split[0]?.cleanSheets).toBe(1);
    expect(split[1]?.drawn).toBe(1);

    const records = computeCompetitionRecords(matches);
    expect(records[0]?.competitionKey).toBe("all");
    expect(records[0]?.played).toBe(3);
    expect(records[0]?.goalsFor).toBe(6);
  });

  it("buckets goals by 15-minute intervals", () => {
    const buckets = computeGoalTimingBuckets([
      {
        events: [
          { id: "1", minute: 10, type: "goal", teamId: 81, isOm: true, playerName: "A", detail: "" },
          { id: "2", minute: 45, extraMinute: 2, type: "penalty", teamId: 81, isOm: true, playerName: "B", detail: "" },
          { id: "3", minute: 88, type: "goal", teamId: 85, isOm: false, playerName: "C", detail: "" },
          { id: "4", minute: 50, type: "yellow_card", teamId: 81, isOm: true, playerName: "D", detail: "" },
        ],
      },
    ]);
    expect(buckets[0]?.scored).toBe(1);
    expect(buckets[2]?.scored).toBe(1);
    expect(buckets[5]?.conceded).toBe(1);
    expect(buckets[3]?.scored).toBe(0);
  });
});
