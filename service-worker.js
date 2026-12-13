/* মোবাইল ডক্টর — service worker
   Precaches the app shell for offline + fast loads.
   Updates: the new service worker only activates after an explicit
   SKIP_WAITING message (from the in-app update banner).
   Bump CACHE whenever the app shell changes. */
const CACHE = 'mobile-doctor-v4';

const SHELL = [
  './index.html',
  './privacy.html',
  './css/styles.css',
  './js/app.js',
  './js/detect.js',
  './js/data.js',
  './js/report.js',
  './js/update.js',
  './js/update-core.js',
  './manifest.webmanifest',
  './favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon.png',
  './assets/fonts/noto-sans-bengali-bengali-400-normal.woff2',
  './assets/fonts/noto-sans-bengali-bengali-600-normal.woff2',
  './assets/fonts/noto-sans-bengali-bengali-700-normal.woff2',
  './assets/fonts/noto-sans-bengali-bengali-800-normal.woff2',
  './assets/fonts/noto-sans-bengali-latin-400-normal.woff2',
  './assets/fonts/noto-sans-bengali-latin-600-normal.woff2',
  './assets/fonts/noto-sans-bengali-latin-700-normal.woff2',
  './assets/fonts/noto-sans-bengali-latin-800-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
    ))
  );
});

/* In-app update screen: explicit user request to take over */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return; // let external requests pass through
  // never serve the version file from cache — always fresh
  if (url.pathname.endsWith('/version.json')) return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.ok && event.request.method === 'GET') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
