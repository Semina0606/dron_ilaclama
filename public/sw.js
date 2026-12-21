/* DROTAR Service Worker — YALNIZ statik varliklar cache'lenir; oturumlu/finansal sayfalar ve API yanitlari ASLA cache'lenmez. */
const STATIC_CACHE = "drotar-static-v1";
const PRECACHE_URLS = [
  "/manifest.json",
  "/brand/drotar-logo.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

const FORBIDDEN_PREFIXES = [
  "/api/",
  "/dashboard",
  "/portal",
  "/login",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/davet",
];

const ALLOWED_STATIC_PREFIXES = [
  "/_next/static/",
  "/brand/",
  "/icons/",
  "/fonts/",
];

const ALLOWED_STATIC_EXACT = ["/manifest.json", "/favicon.ico", "/icon.svg"];

const ALLOWED_STATIC_EXTENSIONS = [
  ".css",
  ".js",
  ".woff",
  ".woff2",
  ".ttf",
  ".svg",
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".ico",
];

function isCacheableStaticRequest(request) {
  if (request.method !== "GET") return false;
  if (request.mode === "navigate" || request.destination === "document") {
    return false;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  if (FORBIDDEN_PREFIXES.some((p) => path === p || path.startsWith(p))) {
    return false;
  }
  if (ALLOWED_STATIC_EXACT.includes(path)) return true;
  if (ALLOWED_STATIC_PREFIXES.some((p) => path.startsWith(p))) return true;
  const lower = path.toLowerCase();
  return ALLOWED_STATIC_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_ALL_CACHES") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k)))),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!isCacheableStaticRequest(request)) {
    // Oturumlu sayfalar, HTML navigasyonları ve API istekleri doğrudan ağa gider (cache'lenmez).
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }
        const cc = (response.headers.get("cache-control") || "").toLowerCase();
        if (
          cc.includes("no-store") ||
          cc.includes("private") ||
          response.headers.has("set-cookie")
        ) {
          return response;
        }
        const clone = response.clone();
        caches
          .open(STATIC_CACHE)
          .then((cache) => cache.put(request, clone))
          .catch(() => undefined);
        return response;
      });
    }),
  );
});
