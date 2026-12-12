// Offline support: cache the whole game on install, serve from cache first.
// Files are fetched past the HTTP cache so a new CACHE name always stores the new build.
// Bump CACHE whenever any file changes.
const CACHE = 'pb-v8';
const FILES = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/main.js', 'js/game.js', 'js/config.js', 'js/court.js', 'js/physics.js', 'js/swipe.js',
  'js/shot.js', 'js/rules.js', 'js/ai.js', 'js/layout.js', 'js/render.js', 'js/fx.js', 'js/audio.js', 'js/stick.js', 'js/voice.js', 'js/storage.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).catch(() =>
      e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
