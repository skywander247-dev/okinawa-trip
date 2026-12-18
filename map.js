// Okinawa Trip Assistant v2.23.1 — OpenStreetMap Interactive Map Adapter (Leaflet)
// Replaces Meta/fbcdn HatchMaps with standard open-source Leaflet + OSM tiles,
// so GitHub Pages deployments never hit Referer/CORS blocks and stay lightweight.
(function (global) {
  "use strict";

  var OKINAWA_BOUNDS = [[23.8, 122.2], [29.0, 132.2]];
  var MIN_ZOOM = 8;
  var MAX_ZOOM = 18;
  var SELECT_MIN_ZOOM = 14;

  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function mountDayMap(container, opts, onUnavailable) {
    if (!container || typeof global.L === "undefined") {
      if (onUnavailable) onUnavailable();
      return null;
    }
    var L = global.L;
    var places = opts.places || [];
    var selectedIdx = null;
    var destroyed = false;
    var map;
    try {
      map = L.map(container, {
        zoomControl: true,
        attributionControl: true,
        tap: false,
        scrollWheelZoom: false,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        maxBounds: OKINAWA_BOUNDS,
        maxBoundsViscosity: 0.75
      });
    } catch (e) {
      if (onUnavailable) onUnavailable();
      return null;
    }

    var tileErrors = 0;
    var tileLoaded = false;
    var tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      attribution: "&copy; OpenStreetMap contributors"
    });
    tiles.on("tileload", function () { tileLoaded = true; });
    tiles.on("tileerror", function () {
      tileErrors++;
      if (!tileLoaded && tileErrors >= 6 && onUnavailable) {
        try { map.remove(); } catch (e) {}
        onUnavailable();
      }
    });
    tiles.addTo(map);

    var coords = places.map(function (p) { return [p.lat, p.lng]; });
    if (coords.length > 1) {
      L.polyline(coords, {
        color: "#1450d8",
        weight: 4,
        opacity: 0.75,
        dashArray: "8, 8"
      }).addTo(map);
    }

    function makeIcon(place, idx, selected) {
      var html = '<div class="pin' + (selected ? " pin--on" : "") +
        '" data-map-pin="' + idx + '" role="button" tabindex="0" aria-label="第 ' +
        place.num + " 站：" + escHtml(place.stop ? place.stop.title : place.label) +
        '"><span>' + place.num + "</span></div>";
      return L.divIcon({
        className: "ok-pin-icon",
        html: html,
        iconSize: [48, 48],
        iconAnchor: [24, 24]
      });
    }

    var markers = places.map(function (p, idx) {
      var m = L.marker([p.lat, p.lng], {
        icon: makeIcon(p, idx, false),
        zIndexOffset: idx * 10
      }).addTo(map);
      m.on("click", function (ev) {
        L.DomEvent.stopPropagation(ev);
        handle.selectPlace(idx);
        if (opts.onSelectPlace) opts.onSelectPlace(idx);
      });
      return m;
    });

    map.on("click", function () {
      handle.selectPlace(null);
      if (opts.onSelectPlace) opts.onSelectPlace(null);
    });

    function fitTripBounds(animate) {
      if (destroyed) return;
      try {
        map.invalidateSize(false);
        var sz = map.getSize();
        if (!sz || sz.x < 32 || sz.y < 32) {
          map.setView(coords.length ? coords[0] : [26.45, 127.85], 10, { animate: false });
          return;
        }
        if (coords.length === 1) {
          map.setView(coords[0], SELECT_MIN_ZOOM, { animate: !!animate });
        } else if (coords.length > 1) {
          map.fitBounds(L.latLngBounds(coords), {
            padding: [36, 36],
            maxZoom: SELECT_MIN_ZOOM,
            animate: !!animate
          });
        } else {
          map.setView([26.45, 127.85], 10, { animate: !!animate });
        }
      } catch (e) {}
    }

    fitTripBounds(false);

    // User location marker + accuracy halo (v2.7: on-demand toggle, non-interactive)
    var userMarker = null;
    var userCircle = null;
    var userIcon = L.divIcon({
      className: "ok-me-icon",
      html: '<div class="me-pin" aria-label="我的目前位置"><span class="me-pulse"></span><span class="me-dot"></span></div>',
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    function clearUserLayer() {
      if (userMarker) { try { map.removeLayer(userMarker); } catch (e) {} userMarker = null; }
      if (userCircle) { try { map.removeLayer(userCircle); } catch (e) {} userCircle = null; }
    }

    // Ensure proper sizing after flex/tab paint on iOS Safari without disturbing active selection
    var initTimer = setTimeout(function () {
      if (destroyed) return;
      try {
        map.invalidateSize(false);
        if (selectedIdx == null && !userMarker) fitTripBounds(false);
      } catch (e) {}
    }, 120);

    var handle = {
      selectPlace: function (index) {
        if (destroyed) return;
        if (selectedIdx != null && markers[selectedIdx]) {
          markers[selectedIdx].setIcon(makeIcon(places[selectedIdx], selectedIdx, false));
          markers[selectedIdx].setZIndexOffset(selectedIdx * 10);
        }
        selectedIdx = (index != null && markers[index]) ? index : null;
        if (selectedIdx != null) {
          var p = places[selectedIdx];
          markers[selectedIdx].setIcon(makeIcon(p, selectedIdx, true));
          markers[selectedIdx].setZIndexOffset(1000);
          try {
            map.invalidateSize(false);
            var curZoom = map.getZoom();
            var targetZoom = (typeof curZoom === "number" && isFinite(curZoom))
              ? Math.min(16, Math.max(curZoom, SELECT_MIN_ZOOM))
              : SELECT_MIN_ZOOM;
            map.setView([p.lat, p.lng], targetZoom, { animate: true });
          } catch (e) {}
        }
      },
      setUserLocation: function (loc, viewOpts) {
        if (destroyed) return;
        if (!loc || loc.lat == null || loc.lng == null) {
          clearUserLayer();
          return;
        }
        var ll = [loc.lat, loc.lng];
        if (!userMarker) {
          userMarker = L.marker(ll, {
            icon: userIcon,
            interactive: false,
            keyboard: false,
            zIndexOffset: 900
          }).addTo(map);
        } else {
          userMarker.setLatLng(ll);
        }
        var acc = Number(loc.acc);
        if (isFinite(acc) && acc > 0 && acc <= 5000) {
          var rad = Math.max(12, acc);
          if (!userCircle) {
            userCircle = L.circle(ll, {
              radius: rad,
              color: "#1450d8",
              weight: 2,
              opacity: 0.65,
              fillColor: "#12aee8",
              fillOpacity: 0.2,
              interactive: false
            }).addTo(map);
          } else {
            userCircle.setLatLng(ll);
            userCircle.setRadius(rad);
          }
        } else if (userCircle) {
          try { map.removeLayer(userCircle); } catch (e) {}
          userCircle = null;
        }
        if (viewOpts && viewOpts.center) {
          try {
            var curZoom = map.getZoom();
            var targetZoom = Math.min(17, Math.max(curZoom || 15, 15));
            map.setView(ll, targetZoom, { animate: viewOpts.animate !== false });
          } catch (e) {}
        }
      },
      fitAll: function (animate) {
        fitTripBounds(animate !== false);
      },
      destroy: function () {
        destroyed = true;
        if (initTimer) { clearTimeout(initTimer); initTimer = null; }
        clearUserLayer();
        try { map.remove(); } catch (e) {}
      }
    };
    return handle;
  }

  global.OkinawaMap = { mountDayMap: mountDayMap };
})(window);
