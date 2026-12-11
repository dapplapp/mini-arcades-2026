/* Мини-игры: офлайн-кэш оболочки (сеть не нужна после первой загрузки). */
var CACHE = 'mini-games-v3';
var ASSETS = [
  './',
  'index.html',
  'pet/',
  'pet/index.html',
  'pet/style.css',
  'pet/game.js',
  'catch/',
  'catch/index.html',
  'catch/style.css',
  'catch/game.js',
  'manifest.webmanifest',
  'icon.svg',
  'og.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return hit; });
    })
  );
});
