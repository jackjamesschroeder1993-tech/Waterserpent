// Offline support: serve from cache, refresh the cache in the background.
const CACHE = 'neon-oche-v1';
const FILES = ['./', 'index.html', 'style.css', 'icon.svg', 'manifest.webmanifest', 'js/app.js', 'js/board.js', 'js/games.js', 'js/vision.js', 'js/sim.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
