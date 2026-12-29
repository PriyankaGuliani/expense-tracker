// Cache-first offline support. Bump VERSION whenever any app file changes so phones pick up the update.
const VERSION = 'v3';
const CACHE = `expenses-${VERSION}`;
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/main.js', 'js/dom.js', 'js/theme.js', 'js/model.js', 'js/summary.js', 'js/storage.js', 'js/backup.js',
  'js/views/add.js', 'js/views/summary.js', 'js/views/budgets.js', 'js/views/settings.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
});
