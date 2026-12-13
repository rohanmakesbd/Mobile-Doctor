/* মোবাইল ডক্টর — service worker
   Precaches the app shell for offline + fast loads.
   Bump CACHE on every deploy if the app shell changes. */
const CACHE = 'mobile-doctor-v2';

const SHELL = [
  './index.html',
  './css/styles.css',
  './js/app.js',
  './js/detect.js',
  './js/data.js',
  './js/report.js',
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
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return; // let external requests pass through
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
