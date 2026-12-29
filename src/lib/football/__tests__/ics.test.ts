import { describe, expect, it } from "vitest";
import { generateCalendarIcs, generateMatchIcs } from "../ics";
import type { MatchSummary } from "../types";

const sampleMatch: MatchSummary = {
  id: 9024,
  dateUtc: "2027-01-03T19:45:00Z",
  season: 2026,
  competition: {
    id: 61,
    key: "ligue1",
    name: "Ligue 1, France",
    shortName: "Ligue 1",
    type: "league",
  },
  round: "Journée 17; Phase retour",
  venue: "CEPAC Vélodrome",
  city: "Marseille",
  isHome: true,
  homeTeam: { id: 81, name: "Olympique de Marseille", shortName: "OM", primaryColor: "#009FE3", isOm: true },
  awayTeam: { id: 97, name: "FC Lorient", shortName: "FCL", primaryColor: "#F97316" },
  score: { home: null, away: null },
  status: { code: "UPCOMING", label: "À venir", shortApiCode: "NS", isLive: false, minute: null },
};

describe("iCalendar (.ics) generator", () => {
  it("generates valid RFC 5545 single-match ICS with escaped characters", () => {
    const ics = generateMatchIcs(sampleMatch, new Date("2026-12-29T10:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("UID:om-match-9024@velodrome.app");
    expect(ics).toContain("DTSTART:20270103T194500Z");
    expect(ics).toContain("DTEND:20270103T214500Z");
    expect(ics).toContain("Ligue 1\\, France");
    expect(ics).toContain("Journée 17\\; Phase retour");
    expect(ics).toContain("END:VEVENT");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("generates multi-event season calendar ICS", () => {
    const second: MatchSummary = { ...sampleMatch, id: 9025, dateUtc: "2027-01-10T19:45:00Z" };
    const ics = generateCalendarIcs([sampleMatch, second], "OM 2026-2027");
    const count = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
    expect(count).toBe(2);
    expect(ics).toContain("X-WR-CALNAME:OM 2026-2027");
  });
});
