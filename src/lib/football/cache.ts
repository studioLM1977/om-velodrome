export const TTL_LIVE_MS = 60 * 1000; // 60 s
export const TTL_MATCHES_MS = 30 * 60 * 1000; // 30 min
export const TTL_STANDINGS_MS = 60 * 60 * 1000; // 1 h
export const TTL_SQUAD_MS = 6 * 60 * 60 * 1000; // 6 h
export const MANUAL_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 s anti-abuse cooldown

interface CacheEntry<T> {
  value: T;
  updatedAt: number;
  expiresAt: number;
}

interface CacheStore {
  entries: Map<string, CacheEntry<unknown>>;
  inflight: Map<string, Promise<unknown>>;
  lastManualRefresh: Map<string, number>;
}

const GLOBAL_CACHE_KEY = "__om_velodrome_cache_store__";

function getStore(): CacheStore {
  const g = globalThis as unknown as Record<string, CacheStore | undefined>;
  if (!g[GLOBAL_CACHE_KEY]) {
    g[GLOBAL_CACHE_KEY] = {
      entries: new Map(),
      inflight: new Map(),
      lastManualRefresh: new Map(),
    };
  }
  return g[GLOBAL_CACHE_KEY];
}

export interface CacheResult<T> {
  value: T;
  updatedAt: number;
  fromCache: boolean;
  stale?: boolean;
}

export interface GetOrSetOptions<T = unknown> {
  ttlMs: number | ((value: T) => number);
  forceRefresh?: boolean;
  now?: number;
  cooldownMs?: number;
}

export async function getOrSetCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: GetOrSetOptions<T>,
): Promise<CacheResult<T>> {
  const store = getStore();
  const now = options.now ?? Date.now();
  const cooldownMs = options.cooldownMs ?? MANUAL_REFRESH_COOLDOWN_MS;
  const existing = store.entries.get(key) as CacheEntry<T> | undefined;

  let shouldBypass = false;
  if (options.forceRefresh) {
    const lastRefresh = store.lastManualRefresh.get(key) ?? 0;
    if (now - lastRefresh >= cooldownMs || !existing) {
      shouldBypass = true;
      store.lastManualRefresh.set(key, now);
    }
  }

  if (existing && !shouldBypass && now < existing.expiresAt) {
    return {
      value: existing.value,
      updatedAt: existing.updatedAt,
      fromCache: true,
    };
  }

  const pending = store.inflight.get(key) as Promise<CacheResult<T>> | undefined;
  if (pending) {
    return pending;
  }

  const promise = (async (): Promise<CacheResult<T>> => {
    try {
      const value = await fetcher();
      const finishedAt = options.now ?? Date.now();
      store.entries.set(key, {
        value,
        updatedAt: finishedAt,
        expiresAt: finishedAt + (typeof options.ttlMs === "function" ? options.ttlMs(value) : options.ttlMs),
      });
      return {
        value,
        updatedAt: finishedAt,
        fromCache: false,
      };
    } catch (error) {
      if (existing) {
        return {
          value: existing.value,
          updatedAt: existing.updatedAt,
          fromCache: true,
          stale: true,
        };
      }
      throw error;
    } finally {
      store.inflight.delete(key);
    }
  })();

  store.inflight.set(key, promise);
  return promise;
}

export function getCacheEntryMeta(key: string): {
  updatedAt: number;
  expiresAt: number;
} | null {
  const entry = getStore().entries.get(key);
  if (!entry) return null;
  return { updatedAt: entry.updatedAt, expiresAt: entry.expiresAt };
}

export function invalidateCacheKey(key: string): boolean {
  const store = getStore();
  store.lastManualRefresh.delete(key);
  return store.entries.delete(key);
}

export function clearCache(): void {
  const store = getStore();
  store.entries.clear();
  store.inflight.clear();
  store.lastManualRefresh.clear();
}
