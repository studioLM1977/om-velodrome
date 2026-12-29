import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, getOrSetCache } from "../cache";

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
