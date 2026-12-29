import { describe, expect, it } from "vitest";
import {
  formatDateInTimeZone,
  formatRelativeUpdated,
  normalizeApiStatus,
} from "../dates";

describe("dates & statuses", () => {
  it("normalizes API-Football status codes accurately", () => {
    expect(normalizeApiStatus("1H", 32)).toMatchObject({
      code: "LIVE",
      isLive: true,
      minute: 32,
      label: "En direct · 32'",
    });
    expect(normalizeApiStatus("HT")).toMatchObject({
      code: "HALFTIME",
      isLive: true,
      label: "Mi-temps",
    });
    expect(normalizeApiStatus("FT")).toMatchObject({
      code: "FINISHED",
      isLive: false,
      label: "Terminé",
    });
    expect(normalizeApiStatus("PEN")).toMatchObject({
      code: "FINISHED",
      isLive: false,
      label: "Terminé (T.A.B.)",
    });
    expect(normalizeApiStatus("PST")).toMatchObject({
      code: "POSTPONED",
      isLive: false,
    });
    expect(normalizeApiStatus("NS")).toMatchObject({
      code: "UPCOMING",
      isLive: false,
    });
  });

  it("converts UTC timestamps into target timezones", () => {
    const paris = formatDateInTimeZone("2027-01-03T19:45:00Z", "Europe/Paris");
    expect(paris.time).toBe("20h45");
    expect(paris.monthKey).toBe("2027-01");

    const ny = formatDateInTimeZone("2027-01-03T19:45:00Z", "America/New_York");
    expect(ny.time).toBe("14h45");
  });

  it("formats relative updated timestamps in French", () => {
    const now = new Date("2026-12-29T12:00:00Z");
    expect(formatRelativeUpdated("2026-12-29T11:59:40Z", now)).toBe(
      "Mis à jour à l'instant",
    );
    expect(formatRelativeUpdated("2026-12-29T11:55:00Z", now)).toBe(
      "Mis à jour il y a 5 min",
    );
    expect(formatRelativeUpdated("2026-12-29T09:00:00Z", now)).toBe(
      "Mis à jour il y a 3 h",
    );
  });
});
