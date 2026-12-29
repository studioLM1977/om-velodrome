import { describe, expect, it } from "vitest";
import { buildApiCacheHeaders } from "../http-cache";

describe("buildApiCacheHeaders", () => {
  it("returns no-store when forceRefresh is true", () => {
    expect(buildApiCacheHeaders(3600, { forceRefresh: true })).toEqual({
      "Cache-Control": "no-store",
    });
  });

  it("returns no-store when degraded is true so fallbacks are never CDN-cached", () => {
    expect(buildApiCacheHeaders(21600, { degraded: true })).toEqual({
      "Cache-Control": "no-store",
    });
    expect(
      buildApiCacheHeaders(1800, { hasLiveMatch: true, degraded: true }),
    ).toEqual({
      "Cache-Control": "no-store",
    });
  });

  it("caps s-maxage to 60s when a live match is active", () => {
    expect(buildApiCacheHeaders(1800, { hasLiveMatch: true })).toEqual({
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    });
  });

  it("sets bounded stale-while-revalidate for normal TTLs", () => {
    expect(buildApiCacheHeaders(900)).toEqual({
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
    });
    expect(buildApiCacheHeaders(21600)).toEqual({
      "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=3600",
    });
  });
});
