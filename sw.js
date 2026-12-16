// Okinawa trip GitHub Pages version — offline cache.
// Placement: copy this file to the repo ROOT next to index.html
// (recommended: scope then covers the whole page, true offline).
// The assets/ copy is only a fallback for previews; its scope is
// limited to the assets folder.
// Bump CACHE on every release so old caches are dropped on activate.
var CACHE = "okinawa-github-v2";
var IN_ASSETS = /\/assets\/sw\.js$/.test(self.location.pathname);
var PREFIX = IN_ASSETS ? "" : "assets/";
var CORE = [
  "icon-192.png", "icon-512.png", "manifest.webmanifest", "okinawa-map.png",
  "funpass-map.png", "hospitals.png", "symptoms.png", "ots-route.jpg",
  "hatch-maps.css", "hatch-maps.js", "map_helpers.js"
].concat([
  "photos/aeon-rycom.jpg", "photos/big-express.jpg", "photos/breakfast.jpg",
  "photos/daruma-temple.jpg", "photos/don-quijote.jpg", "photos/glass-village.jpg",
  "photos/gokoku-shrine.jpg", "photos/heart-rock.jpg", "photos/himeyuri.jpg",
  "photos/ikei-shop.jpg", "photos/kokusai-dori.jpg", "photos/kouri-bridge.jpg",
  "photos/kouri-shrimp.jpg", "photos/kouri-tower.jpg", "photos/kyan-cape.jpg",
  "photos/makishi-market.jpg", "photos/marine-piazza.jpg",
  "photos/mibaru-glassboat.jpg", "photos/nago-pineapple.jpg",
  "photos/naha-airport.jpg", "photos/nuchimasu.jpg", "photos/obaru-beach.jpg",
  "photos/okinawa-world.jpg", "photos/okinomiya.jpg", "photos/ots-rental.jpg",
  "photos/oujima-beach.jpg", "photos/oujima-ryugujin.jpg",
  "photos/parlor-tokaibara.jpg", "photos/pork-egg-onigiri.jpg",
  "photos/ramen.jpg", "photos/shell-cafe.jpg", "photos/shuri-castle.jpg",
  "photos/tokyu-stay.jpg", "photos/umi-budo.jpg", "photos/umikaji-terrace.jpg"
]).map(function (f) { return PREFIX + f; });
if (!IN_ASSETS) CORE = ["./", "index.html"].concat(CORE);

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // Precache one by one: a single missing file must not fail
      // the whole install (that would silently kill offline mode).
      return Promise.all(CORE.map(function (u) {
        return cache.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      // Only remove this app's own old caches. Deleting every cache
      // on the origin could wipe unrelated data.
      return Promise.all(keys.map(function (k) {
        return (k === CACHE || k.indexOf("okinawa-github-") !== 0)
          ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // maps/rate/fonts: network
  var isPage = event.request.mode === "navigate" ||
    /\/$/.test(url.pathname) || /\/index\.html$/.test(url.pathname);
  if (isPage) {
    // Network-first for the page itself: after a new version is
    // uploaded to GitHub, reopening shows the new version at once;
    // the cache is only the offline fallback.
    event.respondWith(
      fetch(event.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match(event.request, { ignoreSearch: true })
          .then(function (hit) {
            return hit || caches.match("index.html") || caches.match("./");
          });
      })
    );
    return;
  }
  // Assets (photos, css, js): stale-while-revalidate.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
      var network = fetch(event.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
