/* Applycator service worker (web app only). Generated at build time; do not edit dist/sw.js. */
const VERSION = '__VERSION__';
const CORE = '__CORE__';
const REST = '__REST__';
const CACHE = `applycator-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE).then(() => cache))
      .then((cache) => {
        // Everything else (PDF reader, export tools…) is nice to have offline, but must not block installing.
        void Promise.allSettled(REST.map((url) => cache.add(url)));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('applycator-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Only the app's own files. The API, sign-in redirects and other sites always go to the network.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/^\/(v1|dev)\/|^\/healthz$/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    // The page itself: fresh when online, the saved copy when not.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) void caches.open(CACHE).then((cache) => cache.put('./', response.clone()));
          return response.clone();
        })
        .catch(() => caches.match('./', { cacheName: CACHE }).then((hit) => hit ?? Response.error())),
    );
    return;
  }
  // Built files have their content hash in the name, so a saved copy is always right.
  event.respondWith(
    caches.match(request, { cacheName: CACHE }).then(
      (hit) =>
        hit ??
        fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
