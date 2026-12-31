// Keeps the page on the phone or computer: opens at once, and fetches any new version for the next opening.
// Only this page's own files are kept. Clients, orders and texts never go through here.
var NAME = 'order-chaser-page', FILES = ['./', 'messages.html', 'manifest.json', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NAME).then(function (c) { return Promise.all(FILES.map(function (f) { return fetch(f, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(f, r); }).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || /\.(pmtiles|bin)$/.test(u.pathname)) return;      // the Sydney map's files are kept by sydney-map.html itself
  var key = e.request.mode === 'navigate' ? (/messages\.html$/.test(u.pathname) ? 'messages.html' : /sydney-map\.html$/.test(u.pathname) ? 'sydney-map.html' : './') : e.request;
  var fresh = fetch(u.href.split('#')[0], { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) return r;
    var copy = r.clone(); return caches.open(NAME).then(function (c) { return c.put(key, copy); }).then(function () { return r; });
  });
  e.waitUntil(fresh.catch(function () {}));
  e.respondWith(caches.open(NAME).then(function (c) { return c.match(key); }).then(function (hit) { return hit || fresh; }));
});
