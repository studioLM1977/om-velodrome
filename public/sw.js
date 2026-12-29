const CACHE_VERSION = "om-velodrome-v4";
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
  "/icons/icon-192.png",
  "/icons/icon-512.png",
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

  const isNavigation = request.mode === "navigate";
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/velodrome.webp" ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (!isNavigation && !isCacheableApi && !isStaticAsset) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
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
