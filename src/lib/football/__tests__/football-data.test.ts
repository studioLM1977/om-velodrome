import { afterEach, describe, expect, it } from "vitest";
import { resolveActiveProvider } from "../config";
import { mapFdPosition, mapFdStatus, parseFdForm } from "../football-data";

describe("football-data.org adapter helpers", () => {
  it("maps match statuses accurately", () => {
    expect(mapFdStatus("IN_PLAY", 67)).toMatchObject({
      code: "LIVE",
      isLive: true,
      minute: 67,
      label: "En direct · 67'",
    });
    expect(mapFdStatus("PAUSED")).toMatchObject({
      code: "HALFTIME",
      isLive: true,
      label: "Mi-temps",
    });
    expect(mapFdStatus("FINISHED")).toMatchObject({
      code: "FINISHED",
      isLive: false,
      label: "Terminé",
    });
    expect(mapFdStatus("TIMED")).toMatchObject({
      code: "UPCOMING",
      isLive: false,
      label: "À venir",
    });
    expect(mapFdStatus("POSTPONED")).toMatchObject({
      code: "POSTPONED",
      isLive: false,
    });
    expect(mapFdStatus("CANCELLED")).toMatchObject({
      code: "CANCELLED",
      isLive: false,
    });
  });

  it("maps v4 player positions to canonical groups and French labels", () => {
    expect(mapFdPosition("Goalkeeper")).toEqual({ group: "Goalkeeper", label: "Gardien" });
    expect(mapFdPosition("Centre-Back")).toEqual({ group: "Defender", label: "Défenseur central" });
    expect(mapFdPosition("Defensive Midfield")).toEqual({ group: "Midfielder", label: "Milieu défensif" });
    expect(mapFdPosition("Right Winger")).toEqual({ group: "Attacker", label: "Ailier droit" });
    expect(mapFdPosition("Offence")).toEqual({ group: "Attacker", label: "Attaquant" });
  });

  it("parses comma-separated and compact form strings", () => {
    expect(parseFdForm("W,D,L,W,W")).toEqual(["W", "D", "L", "W", "W"]);
    expect(parseFdForm("WWDLW")).toEqual(["W", "W", "D", "L", "W"]);
    expect(parseFdForm(null)).toEqual([]);
  });
});

describe("resolveActiveProvider", () => {
  const saved = {
    fd: process.env.FOOTBALL_DATA_API_KEY,
    af: process.env.FOOTBALL_API_KEY,
    pr: process.env.FOOTBALL_PROVIDER,
  };

  afterEach(() => {
    if (saved.fd === undefined) delete process.env.FOOTBALL_DATA_API_KEY;
    else process.env.FOOTBALL_DATA_API_KEY = saved.fd;
    if (saved.af === undefined) delete process.env.FOOTBALL_API_KEY;
    else process.env.FOOTBALL_API_KEY = saved.af;
    if (saved.pr === undefined) delete process.env.FOOTBALL_PROVIDER;
    else process.env.FOOTBALL_PROVIDER = saved.pr;
  });

  it("prioritizes football-data > api-football > demo automatically", () => {
    delete process.env.FOOTBALL_PROVIDER;
    delete process.env.FOOTBALL_DATA_API_KEY;
    delete process.env.FOOTBALL_API_KEY;
    expect(resolveActiveProvider()).toBe("demo");

    process.env.FOOTBALL_API_KEY = "af-key";
    expect(resolveActiveProvider()).toBe("api-football");

    process.env.FOOTBALL_DATA_API_KEY = "fd-key";
    expect(resolveActiveProvider()).toBe("football-data");
  });

  it("respects explicit FOOTBALL_PROVIDER override", () => {
    process.env.FOOTBALL_DATA_API_KEY = "fd-key";
    process.env.FOOTBALL_API_KEY = "af-key";
    process.env.FOOTBALL_PROVIDER = "api-football";
    expect(resolveActiveProvider()).toBe("api-football");

    process.env.FOOTBALL_PROVIDER = "demo";
    expect(resolveActiveProvider()).toBe("demo");
  });
});
