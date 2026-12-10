/* Bilal Rahim portfolio — service worker.
   Works whether this file sits in assets/ or at the site root:
   the app root is derived from the registration scope. */
var CACHE = 'bilal-portfolio-v3';
var SCOPE = self.registration.scope;
var ROOT = SCOPE.replace(/assets\/$/, '');

var PRECACHE = [
  ROOT,
  ROOT + 'index.html',
  ROOT + 'assets/bilal.jpg',
  ROOT + 'assets/manifest.json',
  ROOT + 'assets/icon-192.png',
  ROOT + 'assets/icon-512.png',
  ROOT + 'assets/icon-maskable-512.png',
  ROOT + 'assets/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // Cache each file on its own so one missing file can't fail the install.
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(url).catch(function () { /* optional asset */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  // Never intercept audio/video. Browsers fetch media with Range
  // requests, and answering those from cache (a full 200 instead of a
  // 206 partial response) makes the intro voice fail to play, notably
  // on mobile Safari. Let the network serve media directly.
  if (request.headers.get('range') ||
      request.destination === 'audio' ||
      request.destination === 'video') return;

  var url = new URL(request.url);

  // Page loads: fresh copy when online, cached portfolio when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(ROOT + 'index.html', copy);
        });
        return response;
      }).catch(function () {
        return caches.match(ROOT + 'index.html', { ignoreSearch: true })
          .then(function (cached) { return cached || caches.match(ROOT); });
      })
    );
    return;
  }

  // Same-origin files and Google Fonts: serve from cache, refresh in background.
  var isFont = url.hostname === 'fonts.googleapis.com' ||
               url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        // Only full responses can be cached; a 206 partial would throw.
        if (response && (response.status === 200 || response.type === 'opaque')) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
