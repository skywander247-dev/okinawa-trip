// Okinawa Trip Assistant v2.28 (Custom stop photos for 7 itinerary stops + offline pre-cache) — Root Service Worker
var CACHE = "okinawa-github-v2.28";
var CORE = [
  "./",
  "./index.html",
  "./style.css",
  "./map.js",
  "./app.js",
  "./itinerary.json",
  "./manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/funpass-map.png",
  "./assets/hospitals.png",
  "./assets/symptoms.png",
  "./assets/ots-route.jpg",
  "./assets/okinawa-map.png",
  "./assets/photo-daruma-temple.jpg",
  "./assets/photo-naha-airport-arrival.jpg",
  "./assets/photo-airport-lunch.jpg",
  "./assets/photo-ots-shuttle.jpg",
  "./assets/photo-big-express.jpg",
  "./assets/photo-marine-piazza.jpg",
  "./assets/photo-kouri-tower.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);

  // Cache Wikimedia Commons stop photos via CORS (never cache opaque responses,
  // which cause browsers to pad storage.estimate() by several MB per entry)
  if (url.hostname === "upload.wikimedia.org") {
    event.respondWith(
      caches.match(event.request).then(function (hit) {
        if (hit && hit.type !== "opaque") return hit;
        var corsReq = new Request(event.request.url, { mode: "cors", credentials: "omit" });
        return fetch(corsReq).then(function (res) {
          if (res && res.ok && res.type === "cors") {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(event.request, copy); });
          }
          return res;
        }).catch(function () {
          return fetch(event.request).catch(function () { return hit; });
        });
      })
    );
    return;
  }

  // Skip Cloudflare Access paths, external APIs, and map tiles
  if (url.origin !== self.location.origin || url.pathname.indexOf("/cdn-cgi/") === 0) return;

  var isAsset = url.pathname.indexOf("/assets/") >= 0;
  if (isAsset) {
    event.respondWith(
      caches.match(event.request).then(function (hit) {
        var net = fetch(event.request).then(function (res) {
          if (res && res.ok && !res.redirected) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(event.request, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request).then(function (res) {
      if (res && res.ok && !res.redirected) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(event.request, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(event.request).then(function (hit) {
        return hit || (event.request.mode === "navigate" ? caches.match("./index.html") : undefined);
      });
    })
  );
});
// Okinawa Trip Assistant v2.28 service worker package
