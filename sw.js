// service worker: network first, cache only as an offline fallback, so a new
// deploy is never hidden behind a stale copy on his phone.
const CACHE = 'uf3d-v6';
const LOCAL = [
  './', './index.html', './src/main.js', './src/stadium.js', './src/player.js',
  './src/teams.js', './src/textures.js', './src/ai.js', './src/modes.js', './src/sound.js', './art/start.js', './art/menu.js',
  './art/icon.js', './manifest.webmanifest', './icon.svg'
];
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(LOCAL).catch(() => {});
    try { await c.add(CDN); } catch (err) { /* first run offline is fine */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
      throw err;
    }
  })());
});
