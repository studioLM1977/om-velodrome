export interface ApiCacheHeaderOptions {
  forceRefresh?: boolean;
  hasLiveMatch?: boolean;
  degraded?: boolean;
}

export function buildApiCacheHeaders(
  ttlSeconds: number,
  options?: ApiCacheHeaderOptions,
): HeadersInit {
  if (options?.forceRefresh || options?.degraded) {
    return { "Cache-Control": "no-store" };
  }
  const effective = options?.hasLiveMatch ? 60 : Math.max(1, Math.floor(ttlSeconds));
  const swr = Math.min(effective * 2, 3600);
  return {
    "Cache-Control": `public, s-maxage=${effective}, stale-while-revalidate=${swr}`,
  };
}
