/* Between Nothing and Certainty — offline service worker.
   Cache names must stay in sync with src/content/offline.ts (BOOK_CACHE). */
const STATIC_CACHE = "between-static-v1";
const BOOK_CACHE = "between-book-v1";
const SITE_VERSION = "2";
const APP_SHELL = ["/", "/index.html", "/site.webmanifest", "/favicon.svg", "/offline.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([STATIC_CACHE, BOOK_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

// Vite dev responses carry a Vary header that makes Cache Storage entries
// unmatchable; store header-clean copies so offline matching always works.
function stripVary(response) {
  const headers = new Headers(response.headers);
  headers.delete("vary");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function isDevOnly(pathname) {
  return pathname.startsWith("/@fs/") || pathname.includes("__vite");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isDevOnly(url.pathname)) return;

  if (request.mode === "navigate") {
    const isDocumentRoute = !/\.[a-z0-9]+$/i.test(url.pathname);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isDocumentRoute) {
            const copy = stripVary(response.clone());
            caches.open(STATIC_CACHE).then((cache) => cache.put("/index.html", copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() =>
          caches
            .match("/index.html", { ignoreSearch: true })
            .then((shell) => shell || caches.match("/offline.html", { ignoreSearch: true })),
        ),
    );
    return;
  }

  const isBookChunk = url.pathname.includes("/page-chunks/") || url.pathname.includes("/assets/pages-") || url.pathname.startsWith("/downloads/");
  const isBookPhoto = url.pathname.startsWith("/assets/photos/");
  const isHashedAsset = url.pathname.startsWith("/assets/");
  const isDevModule = url.pathname.startsWith("/src/");
  const isDevDep = url.pathname === "/@vite/client" || url.pathname.startsWith("/node_modules/") || /\.(woff2?|ttf|css)$/i.test(url.pathname);

  if (isDevModule && !isBookChunk) {
    // Dev-only modules carry HMR timestamp query params. Serve fresh when
    // online, but keep a timestamp-stripped copy so an offline reload of the
    // cached shell can still boot. Production never requests /src/*.
    const normalizedUrl = new URL(request.url);
    normalizedUrl.searchParams.delete("t");
    const normalized = new Request(normalizedUrl.toString(), request);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = stripVary(response.clone());
            caches.open(STATIC_CACHE).then((cache) => cache.put(normalized, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(normalized, { ignoreSearch: true })),
    );
    return;
  }

  if (isBookChunk || isBookPhoto || isHashedAsset || isDevDep) {
    const cacheName = isBookChunk || isBookPhoto ? BOOK_CACHE : STATIC_CACHE;
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = stripVary(response.clone());
              caches.open(cacheName).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(request).catch(() => caches.match(request, { ignoreSearch: true })),
  );
});
