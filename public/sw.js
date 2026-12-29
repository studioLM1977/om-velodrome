const CACHE_VERSION = "om-velodrome-v7";
const SHELL_ASSETS = [
  "/",
  "/matchs",
  "/classements",
  "/effectif",
  "/stats",
  "/club",
  "/mon-om",
  "/manifest.webmanifest",
  "/velodrome.webp",
  "/icons/om-logo-2026.svg",
  "/favicon.ico",
  "/icons/apple-touch-icon.png?v=2026-2",
  "/icons/icon-192.png?v=2026-2",
  "/icons/icon-512.png?v=2026-2",
];

const CACHEABLE_API_PREFIXES = [
  "/api/om/matches",
  "/api/om/overview",
  "/api/om/standings",
  "/api/om/squad",
  "/api/om/club",
  "/api/om/stats",
  "/api/om/news",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith("om-velodrome-") && key !== CACHE_VERSION).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/webpack-hmr")) return;
  if (url.pathname.includes("/ics")) return;

  const isCacheableApi =
    url.pathname.startsWith("/api/om/") &&
    CACHEABLE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));

  const cacheKey = new URL(url);
  if (isCacheableApi) cacheKey.searchParams.delete("refresh");
  if (url.pathname === "/favicon.ico") cacheKey.search = "";
  const isNavigation = request.mode === "navigate";
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/velodrome.webp" ||
    url.pathname === "/favicon.ico" ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (!isNavigation && !isCacheableApi && !isStaticAsset) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(cacheKey.href, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(cacheKey.href);
        if (cached && isCacheableApi) {
          const data = await cached.json();
          return Response.json({ ...data, stale: true, notice: data.notice ||
            "Hors connexion · Dernière synchronisation " + new Date(data.updatedAt).toLocaleString("fr-FR") });
        }
        if (cached) return cached;
        if (isNavigation) {
          const fallback = await caches.match("/");
          if (fallback) return fallback;
        }
        return new Response(
          JSON.stringify({
            error: "Hors connexion — aucune donnée en cache pour cette requête.",
          }),
          {
            status: 503,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          },
        );
      }),
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const id = event.notification.data?.id;
  if (Number.isSafeInteger(id) && id > 0) {
    event.waitUntil(self.clients.openWindow("/matchs/" + id));
  }
});

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let payload;
    try { payload = event.data?.json(); } catch { return; }
    if (!Number.isSafeInteger(payload?.id) || payload.id <= 0 ||
        !Array.isArray(payload.changes) || typeof payload.stamp !== "number" ||
        Date.now() - payload.stamp > 150000) return;
    // Keep spoiler protection even if a preference change has not reached the server.
    const cache = await caches.open("om-push-policy");
    const allowed = await (await cache.match("/__om_alerts"))?.json();
    if (!Array.isArray(allowed)) return;
    const body = payload.changes.filter(change => allowed.includes(change.kind))
      .map(change => change.text).join(" · ");
    if (!body) return;
    await self.registration.showNotification(payload.title, {
      body, tag: "om-" + payload.id, icon: "/icons/icon-192.png?v=2026-2",
      data: { id: payload.id }, lang: "fr", renotify: true,
    });
  })());
});
