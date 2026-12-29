import { beforeEach, describe, expect, it, vi } from "vitest";
import { parsePlanSeasonRange } from "../api-football";
import { clearCache, getOrSetCache } from "../cache";
import { buildApiCacheHeaders } from "../http-cache";

describe("server cache", () => {
  beforeEach(() => {
    clearCache();
  });

  it("returns cached values within TTL and refreshes after expiration", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("v1").mockResolvedValueOnce("v2");

    const first = await getOrSetCache("k1", fetcher, { ttlMs: 1000, now: 1000 });
    expect(first.value).toBe("v1");
    expect(first.fromCache).toBe(false);

    const second = await getOrSetCache("k1", fetcher, { ttlMs: 1000, now: 1500 });
    expect(second.value).toBe("v1");
    expect(second.fromCache).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);

    const third = await getOrSetCache("k1", fetcher, { ttlMs: 1000, now: 2500 });
    expect(third.value).toBe("v2");
    expect(third.fromCache).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("adapts the cache lifetime when a live match ends", async () => {
    const fetcher = vi.fn<() => Promise<string>>().mockResolvedValueOnce("live").mockResolvedValueOnce("finished");
    const ttlMs = (status: string) => status === "live" ? 60_000 : 1_800_000;
    const read = (now: number) => getOrSetCache("fixture", fetcher, { ttlMs, now });
    expect((await read(0)).value).toBe("live");
    expect((await read(59_999)).fromCache).toBe(true);
    expect((await read(60_000)).value).toBe("finished");
    expect((await read(120_000)).fromCache).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("deduplicates concurrent in-flight calls", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return "shared";
    };

    const [a, b] = await Promise.all([
      getOrSetCache("k-inflight", fetcher, { ttlMs: 5000 }),
      getOrSetCache("k-inflight", fetcher, { ttlMs: 5000 }),
    ]);

    expect(a.value).toBe("shared");
    expect(b.value).toBe("shared");
    expect(calls).toBe(1);
  });

  it("deduplicates concurrent in-flight calls even when forceRefresh is true", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return "fresh";
    };

    const [a, b] = await Promise.all([
      getOrSetCache("k-inflight-force", fetcher, { ttlMs: 5000, forceRefresh: true }),
      getOrSetCache("k-inflight-force", fetcher, { ttlMs: 5000, forceRefresh: true }),
    ]);

    expect(a.value).toBe("fresh");
    expect(b.value).toBe("fresh");
    expect(calls).toBe(1);
  });

  it("enforces manual refresh cooldown and returns stale cache on error", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce("initial")
      .mockRejectedValueOnce(new Error("API limit"));

    await getOrSetCache("k-cd", fetcher, { ttlMs: 60_000, now: 0 });
    // Within cooldown (10s < 15s)
    const blocked = await getOrSetCache("k-cd", fetcher, {
      ttlMs: 60_000,
      forceRefresh: true,
      now: 10_000,
      cooldownMs: 15_000,
    });
    expect(blocked.value).toBe("initial");
    expect(blocked.fromCache).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);

    // After cooldown, fetcher throws -> falls back to stale entry
    const stale = await getOrSetCache("k-cd", fetcher, {
      ttlMs: 60_000,
      forceRefresh: true,
      now: 20_000,
      cooldownMs: 15_000,
    });
    expect(stale.value).toBe("initial");
    expect(stale.stale).toBe(true);
  });
});

describe("parsePlanSeasonRange", () => {
  it("extracts accessible season bounds from API-Football free plan errors", () => {
    expect(
      parsePlanSeasonRange(
        "API-Football: Free plans do not have access to this season, try from 2022 to 2024.",
      ),
    ).toEqual({ min: 2022, max: 2024 });
  });

  it("returns null for unrelated or invalid messages", () => {
    expect(parsePlanSeasonRange("Network timeout")).toBeNull();
    expect(parsePlanSeasonRange("try from 2025 to 2022")).toBeNull();
  });
});

describe("buildApiCacheHeaders", () => {
  it("disables caching on manual forceRefresh", () => {
    expect(buildApiCacheHeaders(1800, { forceRefresh: true })).toEqual({
      "Cache-Control": "no-store",
    });
  });

  it("caps s-maxage to 60s when a live match is active", () => {
    expect(buildApiCacheHeaders(1800, { hasLiveMatch: true })).toEqual({
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    });
  });

  it("sets s-maxage and bounded stale-while-revalidate for normal TTLs", () => {
    expect(buildApiCacheHeaders(1800)).toEqual({
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
    });
    expect(buildApiCacheHeaders(21600)).toEqual({
      "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=3600",
    });
  });
});
