/* Selmex PRICE CALCULATOR service worker. Bump VERSION whenever any file changes.
   Cache names are unique to this app so it never touches the other Selmex apps on the same github.io address. */
const PREFIX = 'selmex-calculator-';
const VERSION = PREFIX + 'v7';
const FONTS = PREFIX + 'fonts-v1';
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  'vendor/html2canvas.min.js', 'vendor/jspdf.umd.min.js'
];

self.addEventListener('install', (e) => {
  // cache:'reload' makes sure fresh files are fetched from the server, not the browser's old copy
  e.waitUntil(
    caches.open(VERSION)
      .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: serve cached copy, refresh in background
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(async (cache) => {
      const hit = await cache.match(req);
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  // App page: ALWAYS try the newest version first; use the saved copy only when offline
  if (req.mode === 'navigate'){
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      try {
        const r = await fetch(req, { cache: 'no-cache' });
        if (r && r.ok) cache.put('index.html', r.clone());
        return r;
      } catch (err) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html'));
      }
    }));
    return;
  }

  // Everything else (images, icons, libraries): cache first
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r && r.ok) cache.put(req, r.clone());
    return r;
  }));
});
