
      "use strict";
      var APP_VERSION = "v2.28";
      var DATA_CACHE_KEY = "okinawa-itinerary-cache-v2.1";
      // External itinerary.json loader with offline localStorage cache fallback.
      // Safe under Cloudflare Access / GitHub Pages (verifies JSON content-type).
      (function boot() {
        function renderBootError(msg) {
          var el = document.getElementById("app");
          if (!el) return;
          el.innerHTML = '<main><section class="card"><h2>無法載入行程資料</h2>' +
            '<p class="small dim" style="margin:0.5rem 0 0">' + msg + '</p>' +
            '<div class="btnrow"><button type="button" class="btn primary" onclick="location.reload()">重新載入</button></div>' +
            '</section></main>';
        }
        (function () { var o = { cache: "no-cache", credentials: "same-origin" }; if (typeof AbortController !== "undefined") { var c = new AbortController(); o.signal = c.signal; setTimeout(function () { c.abort(); }, 8000); } return fetch("./itinerary.json", o); })()
          .then(function (res) {
            var ct = (res.headers && res.headers.get("content-type")) || "";
            if (!res.ok || (ct && ct.indexOf("html") >= 0))
              throw new Error("HTTP " + res.status);
            return res.json();
          })
          .then(function (json) {
            if (!json || !Array.isArray(json.stops)) throw new Error("itinerary.json 格式不正確");
            try { window.localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(json)); } catch (e) {}
            return json;
          })
          .catch(function (err) {
            try {
              var cached = window.localStorage.getItem(DATA_CACHE_KEY);
              if (cached) return JSON.parse(cached);
            } catch (e) {}
            throw err;
          })
          .then(function (DATA) {
            runApp(DATA);
          })
          .catch(function (err) {
            renderBootError("目前無法讀取 itinerary.json（" + ((err && err.message) || "離線或權限驗證中") +
              "）。請確認網路連線，並確認以 HTTP/GitHub Pages 開啟（非直接雙擊本地檔案），再按重新載入。");
          });
      })();

      function runApp(DATA) {
      var STOPS = DATA.stops;
      var PHOTOS = DATA.photos;

      var DAYS = [
        { day: "2027-04-12", label: "4/12 一", short: "第一天" },
        { day: "2027-04-13", label: "4/13 二", short: "第二天" },
        { day: "2027-04-14", label: "4/14 三", short: "第三天" },
        { day: "2027-04-15", label: "4/15 四", short: "第四天" },
        { day: "2027-04-16", label: "4/16 五", short: "第五天" },
        { day: "2027-04-17", label: "4/17 六", short: "第六天" }
      ];
      var CATEGORIES = ["餐飲", "門票", "購物", "交通/油錢", "住宿", "其他"];
      var WISH_CATS = [
        { key: "do", label: "想做", hint: "例如：看守禮門、拍全景" },
        { key: "eat", label: "想吃", hint: "例如：蝦蝦飯原味、蒜香各一份" },
        { key: "buy", label: "想買・收集", hint: "例如：御朱印、限定紀念品" },
        { key: "special", label: "特別事項", hint: "例如：其他想記的事" }
      ];
      var WISH_TEXT_MAX = 1000;
      var WISH_DRAFT_MAX = 5000;
      var LS_KEY = "okinawa-github-v1";

      // ---- sunrise/sunset (computed) & tides (JMA prediction, fetched 2026-12-14) ----
      // Same data as the MVP version: nearest station per day — west coast
      // uses 那覇站 (NH), south/east coast uses 沖縄站 (ZO, 南城市知念).
      var SUN_TIDE = {
        "2027-04-12": { loc: "本部町", lat: 26.65, lng: 127.89, station: "那覇站",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/NH.pdf",
          high: [["09:51", 178], ["23:45", 148]], low: [["03:58", 88], ["16:58", 19]],
          tip: "傍晚 16:58 乾潮（19cm，今天最低），礁岩與潮間帶會露出；本部町在西海岸，日落前後適合在海邊看夕陽，退潮後戲水注意礁岩濕滑、不要走太遠。" },
        "2027-04-13": { loc: "古宇利島", lat: 26.694, lng: 128.021, station: "那覇站",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/NH.pdf",
          high: [["10:44", 165]], low: [["04:52", 101], ["18:09", 32]],
          tip: "上午 10:44 滿潮前後海水較深，適合海邊戲水；傍晚 18:09 乾潮接近日落，心形岩一帶礁岩露出好拍照，但地面濕滑、帶小孩請牽好，也留意漲潮時間不要被困在礁岩區。" },
        "2027-04-14": { loc: "新原海灘（南城市）", lat: 26.146, lng: 127.777, station: "沖縄站（南城市知念）",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/ZO.pdf",
          high: [["00:58", 144], ["11:37", 153]], low: [["05:57", 114], ["19:09", 42]],
          tip: "今天上弦月、屬小潮前後，潮差較小。清晨乾潮 05:57 接近日出，新原海灘在東南岸，早起可看日出；傍晚 19:09 乾潮在日落後，海邊活動請在天黑前結束。" },
        "2027-04-15": { loc: "伊計島", lat: 26.388, lng: 127.997, station: "沖縄站（南城市知念）",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/ZO.pdf",
          high: [["02:33", 149], ["13:36", 150]], low: [["08:06", 108], ["20:36", 43]],
          tip: "伊計島在東岸，日出適合在海邊看；中午 13:36 滿潮前後海水較深，是今天最適合下水戲水的時段。早上 08:06 乾潮時礁岩區水淺，注意腳下。" },
        "2027-04-16": { loc: "那霸／喜屋武岬", lat: 26.085, lng: 127.663, station: "那覇站",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/NH.pdf",
          high: [["04:04", 159], ["15:43", 159]], low: [["10:00", 85], ["22:15", 37]],
          tip: "上午 10:00 乾潮，潮間帶與礁岩較明顯，適合觀察但不要攀爬濕滑礁岩；下午 15:43 滿潮後海水回升。喜屋武岬朝西南，日落時分景色佳，崖邊風大請注意安全。" },
        "2027-04-17": { loc: "那霸／瀨長島", lat: 26.175, lng: 127.645, station: "那覇站",
          stationUrl: "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/pdf_hilo/2027/NH.pdf",
          high: [["04:49", 172], ["16:50", 173]], low: [["10:55", 63], ["23:07", 35]],
          tip: "上午 10:55 乾潮，瀨長島海邊礁岩與沙灘露出較多，散步拍照可以，戲水水深較淺；下午要還車搭機，海邊活動請預留交通時間，不要太晚離開。" }
      };

      // SunCalc-style solar calculation (standard astronomical formulas), JST display
      var SUN = (function () {
        var PI = Math.PI, sin = Math.sin, cos = Math.cos, asin = Math.asin, acos = Math.acos, rad = PI / 180;
        var dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397;
        function toDays(date) { return date.valueOf() / dayMs - 0.5 + J1970 - J2000; }
        function fromJulian(j) { return new Date((j + 0.5 - J1970) * dayMs); }
        function declination(l) { return asin(sin(e) * sin(l)); }
        function solarMeanAnomaly(d) { return rad * (357.5291 + 0.98560028 * d); }
        function eclipticLongitude(M) {
          var C = rad * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
          return M + C + rad * 102.9372 + PI;
        }
        function approxTransit(Ht, lw, n) { return 0.0009 + (Ht + lw) / (2 * PI) + n; }
        function solarTransitJ(ds, M, L) { return J2000 + ds + 0.0053 * sin(M) - 0.0069 * sin(2 * L); }
        function getSetJ(h, lw, phi, dec, n, M, L) {
          var w = acos((sin(h) - sin(phi) * sin(dec)) / (cos(phi) * cos(dec)));
          return solarTransitJ(approxTransit(w, lw, n), M, L);
        }
        var angles = [[-0.833, "sunrise", "sunset"], [-6, "dawn", "dusk"], [6, "goldenHourEnd", "goldenHour"]];
        return function (dayStr, lat, lng) {
          var p = dayStr.split("-");
          var date = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 3, 0)); // noon JST
          var lw = rad * -lng, phi = rad * lat, d = toDays(date);
          var n = Math.round(d - 0.0009 - lw / (2 * PI));
          var ds = approxTransit(0, lw, n);
          var M = solarMeanAnomaly(ds), L = eclipticLongitude(M), dec = declination(L);
          var Jnoon = solarTransitJ(ds, M, L), result = {};
          angles.forEach(function (t) {
            var Jset = getSetJ(t[0] * rad, lw, phi, dec, n, M, L);
            result[t[1]] = fromJulian(Jnoon - (Jset - Jnoon));
            result[t[2]] = fromJulian(Jset);
          });
          return result;
        };
      })();
      function jstTime(date) {
        return new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false
        }).format(date);
      }
      function renderSunTide(day) {
        var info = SUN_TIDE[day];
        if (!info) return "";
        var t = SUN(day, info.lat, info.lng);
        function tideRows(list, label) {
          return list.map(function (x) {
            return '<div class="sun-row"><span>' + label + '</span><span><span class="t mono">' + x[0] +
              '</span> <span class="cm">' + x[1] + "cm</span></span></div>";
          }).join("");
        }
        // Collapsed by default like the other explanation blocks: the
        // summary row keeps sunrise/sunset and the day's lowest low tide
        // glanceable; the full table opens on tap. Open state is shared
        // across days/tabs via ui.helpOpen (see helpDetails).
        var lowestLow = info.low.reduce(function (a, b) { return b[1] < a[1] ? b : a; }, info.low[0]);
        var html = '<section class="card sun-card" aria-label="日出日落與潮汐">';
        html += '<details class="help-details sun-details" data-help-key="sun-tide-card"' +
          (ui.helpOpen["sun-tide-card"] ? " open" : "") + "><summary><h2>日出日落・潮汐</h2>" +
          '<span class="sun-summary-meta">日出 <span class="mono">' + jstTime(t.sunrise) +
          '</span>・日落 <span class="mono">' + jstTime(t.sunset) + "</span>" +
          (lowestLow ? '・最低乾潮 <span class="mono">' + lowestLow[0] + "</span>" : "") +
          "</span></summary>";
        html += '<p class="sun-loc">以' + esc(info.loc) + "為準（日本時間）；潮汐測站：" + esc(info.station) + "</p>";
        html += '<div class="sun-grid"><div class="sun-col"><h3>太陽</h3>';
        html += '<div class="sun-row"><span>曙光（天亮）</span><span class="t mono">' + jstTime(t.dawn) + "</span></div>";
        html += '<div class="sun-row"><span>日出</span><span class="t mono">' + jstTime(t.sunrise) + "</span></div>";
        html += '<div class="sun-row"><span>上午黃金時刻至</span><span class="t mono">' + jstTime(t.goldenHourEnd) + "</span></div>";
        html += '<div class="sun-row"><span>傍晚黃金時刻起</span><span class="t mono">' + jstTime(t.goldenHour) + "</span></div>";
        html += '<div class="sun-row"><span>日落</span><span class="t mono">' + jstTime(t.sunset) + "</span></div>";
        html += '<div class="sun-row"><span>暮光（天黑）</span><span class="t mono">' + jstTime(t.dusk) + "</span></div>";
        html += '</div><div class="sun-col"><h3>潮汐（' + esc(info.station) + '）</h3>';
        html += tideRows(info.high, "滿潮") + tideRows(info.low, "乾潮");
        html += "</div></div>";
        html += '<p class="sun-tip">' + esc(info.tip) + "</p>";
        html += helpDetails("sun-tide-src", "潮汐資料來源與注意事項",
          '<p>潮高為潮位表基準面起算；各海灘時間略有差異。海邊活動請看現場旗幟與救生員指示。</p>' +
          '<p>日出日落依當日地點座標計算；潮汐為日本氣象廳推算潮位預測值（西海岸用那覇站、南部／東海岸用沖縄站，2026/12/14 查詢），實際受天氣與氣壓影響，<strong>出發前請再確認</strong>。' +
          '<a href="' + esc(info.stationUrl) + '" target="_blank" rel="noopener noreferrer">氣象廳潮位表（' + esc(info.station) + '）</a></p>');
        html += "</details></section>";
        return html;
      }

      // ---- derived stop fields ----
      var sortCounter = {};
      STOPS.forEach(function (s, i) {
        // s.id is a permanent string code from DATA (e.g. "d2-kouri-tower"):
        // user data keys off it, so inserting/removing stops or retitling
        // a stop can never shift records onto a neighbouring stop.
        s.seq = i;
        s.sort = sortCounter[s.day] || 0;
        sortCounter[s.day] = s.sort + 1;
        s.startMin = toMin(s.start);
        s.endMin = s.end ? toMin(s.end) : null;
        s.deadlineMin = s.deadline ? toMin(s.deadline) : null;
        s.mapcode = s.mapcode || "";
        s.mapcodeNote = s.mapcodeNote || "";
        s.tel = s.tel || "";
        s.parkMapcode = s.parkMapcode || "";
        s.notes = s.notes || "";
        s.travelMin = (s.travel != null ? s.travel : null);
        s.fixed = !!s.fixed;
        // Same two constraint kinds as the MVP version: fixed (glass
        // boat, return flight — cannot leave early, never moves) and
        // deadline （期限型： airport arrival, car pickup/return,
        // checkouts — moves with the chain, warns when projected late,
        // leaving early never prompts).
        s.deadlineKind = s.deadlineKind || null;
        s.deadlineStop = !s.fixed && s.deadlineMin != null;
        s.anchored = s.fixed;
        s.bufferAfterMin = s.bufferAfter || 0;
        s.isLodging = !!s.lodging;
        s.telNote = s.telNote || "";
        s.lat = (s.lat != null ? s.lat : null);
        s.lng = (s.lng != null ? s.lng : null);
        s.navQuery = s.navQuery || s.nav || s.title;
        s.parkNavQuery = s.parkNavQuery || "";
        s.radius = (s.radius != null ? s.radius : null);
        s.funpass = s.funpass || "";
      });
      // Frozen pre-v2 order: old builds keyed user data by array index
      // (0..47). Migration maps those numeric keys to the stable ids.
      var LEGACY_STOP_IDS = [
        "d1-naha-airport-arrival",
        "d1-airport-lunch",
        "d1-ots-shuttle",
        "d1-ots-pickup",
        "d1-big-express",
        "d1-marine-piazza",
        "d2-breakfast-checkout",
        "d2-heart-rock",
        "d2-kouri-tower",
        "d2-kouri-shrimp",
        "d2-parlor-tokaibara",
        "d2-kouri-plaza",
        "d2-nago-pineapple",
        "d2-tokyu-checkin",
        "d2-dinner-donki",
        "d3-breakfast",
        "d3-gokoku-shrine",
        "d3-okinogu-shrine",
        "d3-okinawa-world",
        "d3-mibaru-glassboat",
        "d3-oujima-ryugujin",
        "d3-oujima-beach",
        "d3-tokyu-return",
        "d3-dinner-donki",
        "d4-breakfast",
        "d4-obaru-beach",
        "d4-ikei-shop",
        "d4-shell-cafe",
        "d4-nuchimasu",
        "d4-aeon-rycom",
        "d4-tokyu-return",
        "d4-dinner-donki",
        "d5-breakfast",
        "d5-shuri-castle",
        "d5-daruma-temple",
        "d5-umi-budo",
        "d5-kyan-cape",
        "d5-glass-village",
        "d5-himeyuri",
        "d5-tokyu-return",
        "d5-dinner-kokusai",
        "d6-breakfast",
        "d6-kokusai-dori",
        "d6-tokyu-checkout",
        "d6-umikaji-terrace",
        "d6-ots-return",
        "d6-naha-airport",
        "d6-flight-home"
      ];
      // Pre-alignment share builds used four different stop codes; map
      // them onto the MVP codes so existing on-device records and old
      // backups keep pointing at the same stops.
      var OLD_SHARE_STOP_IDS = {
        "d1-naha-arrival": "d1-naha-airport-arrival",
        "d3-okinomiya": "d3-okinogu-shrine",
        "d4-shell-cafe-lunch": "d4-shell-cafe",
        "d6-umikaji-lunch": "d6-umikaji-terrace"
      };
      function legacyStopId(key) {
        if (key == null || key === "") return null;
        if (typeof key === "string" && OLD_SHARE_STOP_IDS[key]) return OLD_SHARE_STOP_IDS[key];
        if (typeof key === "string" && STOPS.some(function (s) { return s.id === key; })) return key;
        if (typeof key === "string" && /^cs-[A-Za-z0-9_-]{3,48}$/.test(key)) return key;
        var n = Number(key);
        if (Number.isInteger(n) && n >= 0 && n < LEGACY_STOP_IDS.length &&
            String(n) === String(key).trim()) return LEGACY_STOP_IDS[n];
        return null;
      }
      function deadlineBadge(s) {
        if (s.deadlineMin == null) return null;
        if (s.fixed) return fmt(s.deadlineMin) + " 集合";
        return "期限 " + fmt(s.deadlineMin) + " 前" + (s.deadlineKind === "depart" ? "離開" : "抵達");
      }
      function stopTimeTag(s) {
        return s.fixed ? "（不可提早離開）" : s.deadlineStop ? "（" + deadlineBadge(s) + "）" : "";
      }
      function parseCoordInput(raw) {
        var s = String(raw == null ? "" : raw).trim();
        if (!s) return { empty: true, lat: null, lng: null };
        var dec = s;
        try { dec = decodeURIComponent(s); } catch (e) {}
        function finish(latVal, lngVal) {
          var lat = Number(latVal), lng = Number(lngVal);
          if (!Number.isFinite(lat) || !Number.isFinite(lng))
            return { error: "座標數字格式不正確，請輸入「26.xxxx, 127.xxxx」。" };
          if (Math.abs(lat) > 90 && Math.abs(lng) <= 90)
            return { error: "經緯度順序似乎顛倒，請輸入「緯度, 經度」（沖繩約為 26.xxxx, 127.xxxx）。" };
          if (lat < -90 || lat > 90 || lng < -180 || lng > 180)
            return { error: "座標超出合理範圍（緯度 -90～90、經度 -180～180）。" };
          return {
            empty: false,
            lat: Math.round(lat * 1000000) / 1000000,
            lng: Math.round(lng * 1000000) / 1000000
          };
        }
        // 1. Google Maps exact pin (!3dLAT!4dLNG)
        var m = dec.match(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/);
        if (m) return finish(m[1], m[2]);
        // 2. Google Maps query/ll/destination parameters
        m = dec.match(/(?:[?&](?:q|query|ll|destination)=)(-?\d{1,3}\.\d+)\s*[,，\s]\s*(-?\d{1,3}\.\d+)/i);
        if (m) return finish(m[1], m[2]);
        // 3. Google Maps viewport (@LAT,LNG)
        m = dec.match(/@(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
        if (m) return finish(m[1], m[2]);
        // 4. Plain pair with optional N/S/E/W degree labels
        var norm = dec.replace(/[，、;；]/g, ",").replace(/°/g, " ").trim();
        m = norm.match(/^(-?\d{1,3}(?:\.\d+)?)\s*([NS])?\s*[,\s]+\s*(-?\d{1,3}(?:\.\d+)?)\s*([EW])?$/i);
        if (m) {
          var la = Number(m[1]), lo = Number(m[3]);
          if (m[2] && m[2].toUpperCase() === "S") la = -Math.abs(la);
          if (m[4] && m[4].toUpperCase() === "W") lo = -Math.abs(lo);
          return finish(la, lo);
        }
        if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(dec)) {
          return { error: "Google Maps 短網址不含座標數字；請在 Google Maps 長按地點或點開資訊複製「26.xxxx, 127.xxxx」座標貼上。" };
        }
        return { error: "無法辨識座標格式；請貼上「26.2124, 127.6809」或含 @座標 的完整 Google Maps 網址。" };
      }
      function formatStopCountText(baseCount, customCount, pocketCount) {
        var b = Number(baseCount) || 0;
        var c = Number(customCount) || 0;
        var p = Number(pocketCount) || 0;
        var total = b + c;
        var text = total + " 站" + (c > 0 ? "（原 " + b + "＋自訂 " + c + "）" : "");
        if (p > 0) text += "・待排口袋 " + p + " 站";
        return text;
      }
      function normalizeCustomStop(raw, idx) {
        if (!raw || typeof raw !== "object") return null;
        var title = typeof raw.title === "string" ? raw.title.trim().slice(0, 60) : "";
        if (!title) return null;
        var id = (typeof raw.id === "string" && /^cs-[A-Za-z0-9_-]{3,48}$/.test(raw.id))
          ? raw.id : ("cs-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7));
        var day = DAYS.some(function (d) { return d.day === raw.day; }) ? raw.day : "2027-04-12";
        var dur = Math.round(Number(raw.durationMin));
        if (!Number.isFinite(dur) || dur < 10) dur = 45;
        if (dur > 480) dur = 480;
        var fixedStart = (raw.fixedStartMin != null && raw.fixedStartMin !== "" &&
          Number.isFinite(Number(raw.fixedStartMin)) && Number(raw.fixedStartMin) >= 0 && Number(raw.fixedStartMin) < 1440)
          ? Math.round(Number(raw.fixedStartMin)) : null;
        var baseStart = fixedStart != null ? fixedStart : 720;
        var rawNavQ = typeof raw.navQuery === "string" ? raw.navQuery.trim().slice(0, 120) : "";
        var navQ = (rawNavQ && rawNavQ !== (title + " 沖繩")) ? rawNavQ : "";
        var lat = (raw.lat != null && raw.lat !== "" && Number.isFinite(Number(raw.lat)) &&
          Number(raw.lat) >= -90 && Number(raw.lat) <= 90) ? Math.round(Number(raw.lat) * 1000000) / 1000000 : null;
        var lng = (raw.lng != null && raw.lng !== "" && Number.isFinite(Number(raw.lng)) &&
          Number(raw.lng) >= -180 && Number(raw.lng) <= 180) ? Math.round(Number(raw.lng) * 1000000) / 1000000 : null;
        if (lat == null || lng == null) { lat = null; lng = null; }
        return {
          id: id,
          day: day,
          title: title,
          start: fmt(baseStart),
          end: fmt(baseStart + dur),
          startMin: baseStart,
          endMin: baseStart + dur,
          durationMin: dur,
          fixedStartMin: fixedStart,
          deadlineMin: null,
          deadlineKind: null,
          deadlineStop: false,
          fixed: false,
          anchored: false,
          custom: true,
          mapcode: typeof raw.mapcode === "string" ? raw.mapcode.trim().slice(0, 40) : "",
          mapcodeNote: "",
          tel: typeof raw.tel === "string" ? raw.tel.trim().slice(0, 30) : "",
          telNote: "",
          parkMapcode: "",
          parkNavQuery: "",
          navQuery: navQ,
          notes: typeof raw.notes === "string" ? raw.notes.trim().slice(0, WISH_TEXT_MAX) : "",
          travelMin: null,
          bufferAfterMin: 0,
          isLodging: false,
          lat: lat,
          lng: lng,
          radius: null,
          funpass: "",
          seq: 10000 + (idx || 0),
          sort: 1000 + (idx || 0)
        };
      }
      function activeCustomStops() {
        if (typeof ui !== "undefined" && ui && ui.simEnabled)
          return Array.isArray(ui.simCustomStops) ? ui.simCustomStops : [];
        return (typeof store !== "undefined" && store && Array.isArray(store.customStops))
          ? store.customStops : [];
      }
      function activePocket() {
        if (typeof ui !== "undefined" && ui && ui.simEnabled)
          return Array.isArray(ui.simPocket) ? ui.simPocket : [];
        return (typeof store !== "undefined" && store && Array.isArray(store.pocket))
          ? store.pocket : [];
      }
      function activeStopDurations() {
        if (typeof ui !== "undefined" && ui && ui.simEnabled)
          return (ui.simStopDurations && typeof ui.simStopDurations === "object") ? ui.simStopDurations : {};
        return (typeof store !== "undefined" && store && store.stopDurations && typeof store.stopDurations === "object")
          ? store.stopDurations : {};
      }
      function hasCustomStopNote(stop) {
        return !!(stop && !stop.custom && typeof store !== "undefined" && store &&
          store.stopNotes && Object.prototype.hasOwnProperty.call(store.stopNotes, stop.id));
      }
      function effectiveNotesOf(stop) {
        if (!stop) return "";
        if (!stop.custom && typeof store !== "undefined" && store &&
            store.stopNotes && Object.prototype.hasOwnProperty.call(store.stopNotes, stop.id)) {
          return String(store.stopNotes[stop.id] || "");
        }
        return String(stop.notes || "");
      }
      function allStops() {
        var cs = activeCustomStops();
        return cs.length ? STOPS.concat(cs) : STOPS;
      }
      function stopById(id) {
        if (!id) return null;
        for (var i = 0; i < STOPS.length; i++) if (STOPS[i].id === id) return STOPS[i];
        var cs = activeCustomStops();
        for (var j = 0; j < cs.length; j++) if (cs[j].id === id) return cs[j];
        return null;
      }
      // Migrate a persisted store object (localStorage or imported backup)
      // from numeric stop keys to stable string ids. Idempotent.
      function migrateStoreData(obj) {
        if (!obj || typeof obj !== "object") return obj;
        var changed = false;
        function remapKeys(map, merge) {
          if (!map || typeof map !== "object" || Array.isArray(map)) return map;
          var out = {};
          Object.keys(map).forEach(function (k) {
            var nk = legacyStopId(k) || k;
            if (nk !== k) changed = true;
            if (out[nk] != null && merge) out[nk] = merge(out[nk], map[k]);
            else if (out[nk] == null) out[nk] = map[k];
          });
          return out;
        }
        if (Array.isArray(obj.expenses)) obj.expenses.forEach(function (e) {
          if (e && e.stopId != null) {
            var nid = legacyStopId(e.stopId);
            if (nid !== e.stopId) { e.stopId = nid; changed = true; }
          }
        });
        obj.wishlist = remapKeys(obj.wishlist, function (a, b) {
          return (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []);
        });
        obj.geoVisits = remapKeys(obj.geoVisits, function (a, b) {
          var keep = (b && b.departedAt) ? b : a;
          if (keep && !keep.arrivedAt && ((a && a.arrivedAt) || (b && b.arrivedAt)))
            keep.arrivedAt = (a && a.arrivedAt) || (b && b.arrivedAt);
          return keep;
        });
        if (Array.isArray(obj.myPhotos)) obj.myPhotos.forEach(function (p) {
          if (p && p.stopId != null) {
            var mid = legacyStopId(p.stopId);
            if (mid !== p.stopId) { p.stopId = mid; changed = true; }
          }
        });
        obj.geoRadius = remapKeys(obj.geoRadius, null);
        obj.skipped = remapKeys(obj.skipped, null);
        obj.stopNotes = remapKeys(obj.stopNotes, null);
        if (obj.geoTrack && obj.geoTrack.stopId != null) {
          var tid = legacyStopId(obj.geoTrack.stopId);
          if (tid !== obj.geoTrack.stopId) { obj.geoTrack.stopId = tid; changed = true; }
          if (!tid) obj.geoTrack = null;
        }
        if (Array.isArray(obj.geoPrompts)) obj.geoPrompts.forEach(function (p) {
          if (!p) return;
          if (p.stopId != null) { var pid = legacyStopId(p.stopId); if (pid !== p.stopId) { p.stopId = pid; changed = true; } }
          if (p.laterStopId != null) { var lid = legacyStopId(p.laterStopId); if (lid !== p.laterStopId) { p.laterStopId = lid; changed = true; } }
        });
        if (obj.delays && typeof obj.delays === "object") {
          Object.keys(obj.delays).forEach(function (day) {
            var d = obj.delays[day];
            if (d && !d.anchorId && d.fromSort != null) {
              var dayList = STOPS.filter(function (s) { return s.day === day; });
              var anchor = dayList[d.fromSort];
              if (anchor) { d.anchorId = anchor.id; changed = true; }
            }
          });
        }
        if (obj.schemaVersion !== 2) { obj.schemaVersion = 2; changed = true; }
        obj._migrated = changed;
        return obj;
      }


      var HARD_START_BOUNDARY_IDS = { "d1-naha-airport-arrival": true };
      var HARD_END_BOUNDARY_IDS = { "d6-naha-airport": true, "d6-flight-home": true };
      var SKELETON_STOP_IDS = {
        "d1-naha-airport-arrival": true,
        "d1-ots-shuttle": true,
        "d1-ots-pickup": true,
        "d1-marine-piazza": true,
        "d2-breakfast-checkout": true,
        "d2-tokyu-checkin": true,
        "d6-tokyu-checkout": true,
        "d6-ots-return": true,
        "d6-naha-airport": true,
        "d6-flight-home": true
      };
      var EVENING_ANCHOR_IDS = {
        "d1-marine-piazza": true,
        "d2-tokyu-checkin": true,
        "d3-tokyu-return": true,
        "d4-tokyu-return": true,
        "d5-tokyu-return": true,
        "d6-ots-return": true
      };
      // Normalise persisted/imported state so a corrupt or hand-edited
      // backup cannot break rendering, totals, or item controls (string
      // ids, string amounts, unknown stops/categories, bad timestamps).
      function sanitizeStoreData(obj) {
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
        var usedIds = {};
        function cleanId(id, i) {
          var n = Number(id);
          if (!Number.isFinite(n) || n <= 0 || usedIds[n]) n = 1700000000000 + i * 1000 + Math.floor(Math.random() * 999);
          while (usedIds[n]) n++;
          usedIds[n] = true;
          return n;
        }
        function cleanRate(r) {
          if (!r || typeof r !== "object" || !(Number(r.rate) > 0) || Number(r.rate) > 10) return null;
          var src = ["frankfurter", "erapi", "currencyapi", "backup"].indexOf(r.source) >= 0 ? r.source : null;
          return { rate: Number(r.rate), date: typeof r.date === "string" ? r.date.slice(0, 10) : "", source: src };
        }
        obj.rate = cleanRate(obj.rate);
        obj.manualRate = cleanRate(obj.manualRate);
        var customStops = [], seenCs = {};
        if (Array.isArray(obj.customStops)) {
          obj.customStops.forEach(function (rawCs, idx) {
            var cs = normalizeCustomStop(rawCs, idx);
            if (cs && !seenCs[cs.id]) {
              seenCs[cs.id] = cs;
              customStops.push(cs);
            }
          });
        }
        obj.customStops = customStops;
        function lookupStop(sid) {
          if (sid == null || sid === "") return null;
          var leg = legacyStopId(sid);
          if (leg) return stopById(leg);
          if (typeof sid === "string" && seenCs[sid]) return seenCs[sid];
          return stopById(sid);
        }
        obj.expenses = (Array.isArray(obj.expenses) ? obj.expenses : []).filter(function (e) {
          return e && typeof e === "object" && DAYS.some(function (d) { return d.day === e.day; }) &&
            Number(e.amountJpy) > 0 && Number(e.amountJpy) <= 10000000;
        }).map(function (e, i) {
          var stop = e.stopId ? lookupStop(e.stopId) : null;
          return {
            id: cleanId(e.id, i), day: e.day,
            stopId: stop ? stop.id : null,
            amountJpy: Math.round(Number(e.amountJpy)),
            category: CATEGORIES.indexOf(e.category) >= 0 ? e.category : "其他",
            payment: e.payment === "刷卡" ? "刷卡" : "現金",
            taxMode: e.taxMode === "excl" ? "excl" : "incl",
            rateJpyToTwd: Number(e.rateJpyToTwd) > 0 && Number(e.rateJpyToTwd) <= 10 ? Number(e.rateJpyToTwd) : null,
            origExclJpy: Number(e.origExclJpy) > 0 && Number(e.origExclJpy) <= 10000000 ? Math.round(Number(e.origExclJpy)) : null,
            taxRatePct: (e.taxRatePct === 8 || e.taxRatePct === 10) ? e.taxRatePct : null,
            note: typeof e.note === "string" ? e.note.slice(0, 500) : ""
          };
        });
        var wish = {};
        if (obj.wishlist && typeof obj.wishlist === "object" && !Array.isArray(obj.wishlist)) {
          Object.keys(obj.wishlist).forEach(function (sid) {
            var stop = lookupStop(sid);
            if (!stop || !Array.isArray(obj.wishlist[sid])) return;
            wish[stop.id] = obj.wishlist[sid].filter(function (w) { return w && typeof w === "object"; })
              .map(function (w, i) {
                var pids = [], seenP = {};
                if (Array.isArray(w.photoIds)) {
                  w.photoIds.forEach(function (pid) {
                    if (typeof pid === "string" && pid && !seenP[pid]) { seenP[pid] = true; pids.push(pid); }
                  });
                }
                if (typeof w.photoId === "string" && w.photoId && !seenP[w.photoId]) {
                  seenP[w.photoId] = true; pids.push(w.photoId);
                }
                return {
                  id: cleanId(w.id, 100000 + i),
                  cat: WISH_CATS.some(function (c) { return c.key === w.cat; }) ? w.cat : "special",
                  text: typeof w.text === "string" ? w.text.slice(0, WISH_TEXT_MAX) : "",
                  done: !!w.done,
                  photoIds: pids,
                  photoId: pids[0] || null
                };
              }).filter(function (w) { return w.text || w.photoIds.length; });
          });
        }
        obj.wishlist = wish;
        var delays = {};
        if (obj.delays && typeof obj.delays === "object" && !Array.isArray(obj.delays)) {
          DAYS.forEach(function (d) {
            var rec = obj.delays[d.day];
            if (!rec || typeof rec !== "object" || !Number.isFinite(Number(rec.offsetMin))) return;
            var anchor = rec.anchorId ? lookupStop(rec.anchorId) : null;
            delays[d.day] = {
              fromSort: anchor ? anchor.sort : Math.max(0, Math.round(Number(rec.fromSort) || 0)),
              anchorId: anchor ? anchor.id : null,
              offsetMin: Math.max(-180, Math.min(600, Math.round(Number(rec.offsetMin))))
            };
          });
        }
        obj.delays = delays;
        var visits = {};
        if (obj.geoVisits && typeof obj.geoVisits === "object" && !Array.isArray(obj.geoVisits)) {
          Object.keys(obj.geoVisits).forEach(function (sid) {
            var stop = lookupStop(sid);
            var v = obj.geoVisits[sid];
            if (!stop || !v || typeof v !== "object") return;
            function ts(x) { return Number.isFinite(Number(x)) && Number(x) > 0 ? Number(x) : null; }
            var out = { arrivedAt: ts(v.arrivedAt), departedAt: ts(v.departedAt),
              firstSeenAt: ts(v.firstSeenAt), lastInsideAt: ts(v.lastInsideAt),
              source: typeof v.source === "string" ? v.source : "auto",
              arrivedSource: typeof v.arrivedSource === "string" ? v.arrivedSource : null,
              departedSource: typeof v.departedSource === "string" ? v.departedSource : null };
            if (out.arrivedAt || out.departedAt) visits[stop.id] = out;
          });
        }
        obj.geoVisits = visits;
        var radius = {};
        if (obj.geoRadius && typeof obj.geoRadius === "object" && !Array.isArray(obj.geoRadius)) {
          Object.keys(obj.geoRadius).forEach(function (sid) {
            var stop = lookupStop(sid);
            var val = Math.round(Number(obj.geoRadius[sid]));
            if (stop && val >= 50 && val <= 1000) radius[stop.id] = val;
          });
        }
        obj.geoRadius = radius;
        var skipped = {};
        if (obj.skipped && typeof obj.skipped === "object" && !Array.isArray(obj.skipped)) {
          Object.keys(obj.skipped).forEach(function (sid) {
            var stop = lookupStop(sid);
            var v = stop ? visits[stop.id] : null;
            if (stop && !stop.anchored && obj.skipped[sid] && !(v && (v.arrivedAt || v.departedAt)))
              skipped[stop.id] = true;
          });
        }
        obj.skipped = skipped;
        var pocket = [], seenPkt = {};
        if (Array.isArray(obj.pocket)) {
          obj.pocket.forEach(function (sid) {
            var st = lookupStop(sid);
            var v = st ? visits[st.id] : null;
            if (st && !st.fixed && !SKELETON_STOP_IDS[st.id] && !(v && (v.arrivedAt || v.departedAt)) && !seenPkt[st.id]) {
              seenPkt[st.id] = true;
              pocket.push(st.id);
            }
          });
        }
        obj.pocket = pocket;
        var dayOrder = {};
        if (obj.dayOrder && typeof obj.dayOrder === "object" && !Array.isArray(obj.dayOrder)) {
          var seenOrd = {};
          DAYS.forEach(function (d) {
            var arr = obj.dayOrder[d.day];
            if (!Array.isArray(arr)) return;
            var cleaned = [];
            arr.forEach(function (sid) {
              var st = lookupStop(sid);
              if (st && !seenOrd[st.id] && !seenPkt[st.id]) {
                seenOrd[st.id] = true;
                cleaned.push(st.id);
              }
            });
            dayOrder[d.day] = cleaned;
          });
        }
        obj.dayOrder = Object.keys(dayOrder).length ? dayOrder : {};
        var stopDurations = {};
        if (obj.stopDurations && typeof obj.stopDurations === "object" && !Array.isArray(obj.stopDurations)) {
          Object.keys(obj.stopDurations).forEach(function (sid) {
            var st = lookupStop(sid);
            var dval = Math.round(Number(obj.stopDurations[sid]));
            if (st && !st.fixed && Number.isFinite(dval) && dval >= 10 && dval <= 480) {
              stopDurations[st.id] = dval;
            }
          });
        }
        obj.stopDurations = stopDurations;
        var stopNotes = {};
        if (obj.stopNotes && typeof obj.stopNotes === "object" && !Array.isArray(obj.stopNotes)) {
          Object.keys(obj.stopNotes).forEach(function (sid) {
            var st = lookupStop(sid);
            if (st && !st.custom && typeof obj.stopNotes[sid] === "string") {
              stopNotes[st.id] = obj.stopNotes[sid].trim().slice(0, WISH_TEXT_MAX);
            }
          });
        }
        obj.stopNotes = stopNotes;
        var moveFloors = {};
        if (obj.moveFloors && typeof obj.moveFloors === "object" && !Array.isArray(obj.moveFloors)) {
          Object.keys(obj.moveFloors).forEach(function (sid) {
            var st = lookupStop(sid);
            var mf = obj.moveFloors[sid];
            if (st && mf && typeof mf === "object" &&
                DAYS.some(function (d) { return d.day === mf.day; }) &&
                Number.isFinite(Number(mf.min)) && Number(mf.min) >= 0 && Number(mf.min) < 1440) {
              moveFloors[st.id] = { day: mf.day, min: Math.round(Number(mf.min)) };
            }
          });
        }
        obj.moveFloors = moveFloors;
        if (!obj.geoTrack || typeof obj.geoTrack !== "object" || !lookupStop(obj.geoTrack.stopId) ||
            ["candidate", "inside", "exiting"].indexOf(obj.geoTrack.phase) < 0)
          obj.geoTrack = null;
        obj.geoPrompts = (Array.isArray(obj.geoPrompts) ? obj.geoPrompts : []).filter(function (pr) {
          return pr && typeof pr === "object" && lookupStop(pr.stopId);
        });
        obj.geoEnabled = !!obj.geoEnabled;
        return obj;
      }

      function toMin(t) { var p = t.split(":"); return Number(p[0]) * 60 + Number(p[1]); }
      function fmt(min) {
        var m = ((min % 1440) + 1440) % 1440;
        return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      }
      function jpy(n) { return "¥" + n.toLocaleString("ja-JP"); }
      function esc(s) {
        return String(s == null ? "" : s)
          .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      }
      // Hero title as per-character crayon letters (anime title style);
      // the plain title stays in aria-label for screen readers.
      function heroTitle(text) {
        var t = String(text == null ? "" : text);
        var chars = Array.from(t).map(function (ch, i) {
          if (ch === " ") return " ";
          return '<span class="cr cr' + (i % 6) + '">' + esc(ch) + "</span>";
        }).join("");
        return '<h1 aria-label="' + esc(t) + '"><span aria-hidden="true">' + chars + "</span></h1>";
      }
      function navUrl(stop) {
        // Original stops prefer curated Japanese place/parking names so Google Maps
        // routes to the parking entrance and shows opening hours.
        // Custom stops: explicit navQuery wins; otherwise use user-entered exact
        // coordinates (prevents matching the wrong branch), else title + 沖繩.
        var dest;
        if (stop.custom) {
          var customQ = (stop.navQuery && stop.navQuery !== (stop.title + " 沖繩")) ? stop.navQuery : "";
          dest = customQ ? encodeURIComponent(customQ)
            : (stop.lat != null && stop.lng != null ? (stop.lat + "," + stop.lng)
               : encodeURIComponent(stop.title + " 沖繩"));
        } else {
          var query = stop.parkNavQuery || stop.navQuery || stop.title;
          dest = query ? encodeURIComponent(query)
            : (stop.lat != null && stop.lng != null ? stop.lat + "," + stop.lng : encodeURIComponent(stop.title));
        }
        return "https://www.google.com/maps/dir/?api=1&destination=" + dest + "&travelmode=driving";
      }
      function navTargetLabel(stop) {
        return "Google 導航到此站";
      }

      // ---- persisted state (this device only) ----
      // Persistence audit 2026-12-16 (wife: closing the app lost text +
      // photos). Root causes fixed here and below:
      //  1. save() latched OFF forever after any single failure
      //     (storageOk=false -> every later save silently skipped).
      //     The usual trigger was quota: the photo-backup key alone was
      //     allowed 2.6M chars (~5.2MB as UTF-16), over iOS Safari's
      //     ~5MB localStorage quota, so adding a photo filled storage,
      //     the text save threw, and everything after that in the
      //     session was silently never written.
      //  2. No read-back verification and no visible saved/failed state
      //     at the point of action, so failure looked like success.
      //  3. Typed-but-not-added drafts (checklist text, picked draft
      //     photo, expense amount/note) lived in memory only.
      //  4. Checklist add wrote the photo (async) BEFORE the item text,
      //     so closing mid-write lost both.
      // Fix: write-through synchronous save with read-back verify on
      // every mutation, persisted drafts, a visible 已儲存 HH:MM /
      // 儲存失敗 status, and flush-on-hide. A separate 儲存 button was
      // rejected: 新增即儲存 + visible status removes the extra step
      // users can forget.
      // Storage split (2026-12-16, user-approved): TEXT stays in
      // localStorage (small, synchronous); PHOTOS live only as Blobs
      // in IndexedDB (large quota). The old localStorage photo-backup
      // copy is migrated into IndexedDB on first open, then deleted,
      // so photos can never crowd out text again. The exported JSON
      // backup is the insurance copy, not a second live store.
      var PHOTO_BACKUP_KEY = "okinawa-github-photo-backup-v1"; // legacy, migrated then removed
      var STORAGE_META_KEY = "okinawa-github-storage-meta-v1"; // tiny metadata only
      var DRAFT_KEY = "okinawa-github-drafts-v1";
      var store = {
        schemaVersion: 2, _rev: 0, _savedAt: 0,
        delays: {}, expenses: [], rate: null, manualRate: null, wishlist: {},
        geoEnabled: false, geoVisits: {}, geoTrack: null, geoPrompts: [], geoRadius: {},
        skipped: {}, dayOrder: {}, moveFloors: {}, customStops: [], pocket: [], stopDurations: {}, stopNotes: {}, myPhotos: []
      };
      var storageOk = true;      // result of the most recent save attempt
      var saveState = { at: null, failed: false, loadedExisting: false };
      var loadRaw = null, loadReadFailed = false;
      try { loadRaw = window.localStorage.getItem(LS_KEY); }
      catch (e) { loadReadFailed = true; storageOk = false; }
      if (loadRaw) {
        try {
          var parsed = JSON.parse(loadRaw);
          if (parsed && typeof parsed === "object") {
            migrateStoreData(parsed);
            sanitizeStoreData(parsed);
            store = Object.assign(store, parsed);
            delete store._migrated;
            saveState.loadedExisting = true;
          } else { throw new Error("bad store shape"); }
        } catch (e) {
          // Corrupt payload: quarantine the original bytes under a
          // side key (never overwrite them with the empty seed), then
          // start clean so new entries can still be saved.
          try {
            window.localStorage.setItem(LS_KEY + "-corrupt-" + Date.now(),
              loadRaw.slice(0, 400000));
          } catch (e2) {}
          saveState.failed = true;
        }
      }
      if (!store.wishlist || typeof store.wishlist !== "object" || Array.isArray(store.wishlist))
        store.wishlist = {};
      if (!store.geoVisits || typeof store.geoVisits !== "object" || Array.isArray(store.geoVisits))
        store.geoVisits = {};
      if (!store.geoRadius || typeof store.geoRadius !== "object" || Array.isArray(store.geoRadius))
        store.geoRadius = {};
      if (!Array.isArray(store.geoPrompts)) store.geoPrompts = [];
      if (!store.skipped || typeof store.skipped !== "object" || Array.isArray(store.skipped))
        store.skipped = {};
      if (!store.dayOrder || typeof store.dayOrder !== "object" || Array.isArray(store.dayOrder))
        store.dayOrder = {};
      if (!store.moveFloors || typeof store.moveFloors !== "object" || Array.isArray(store.moveFloors))
        store.moveFloors = {};
      if (!Array.isArray(store.customStops)) store.customStops = [];
      if (!Array.isArray(store.pocket)) store.pocket = [];
      if (!store.stopDurations || typeof store.stopDurations !== "object" || Array.isArray(store.stopDurations))
        store.stopDurations = {};
      if (!store.stopNotes || typeof store.stopNotes !== "object" || Array.isArray(store.stopNotes))
        store.stopNotes = {};
      if (!Array.isArray(store.expenses)) store.expenses = [];
      if (!Array.isArray(store.myPhotos)) store.myPhotos = [];
      store.myPhotos = store.myPhotos.filter(function (p) {
        return p && typeof p === "object" && p.photoId && stopById(p.stopId);
      });
      if (!store.delays || typeof store.delays !== "object" || Array.isArray(store.delays))
        store.delays = {};
      if (store.geoTrack && (typeof store.geoTrack !== "object" || store.geoTrack.stopId == null))
        store.geoTrack = null;
      store.geoEnabled = !!store.geoEnabled;
      // Text data always wins: if a store write hits quota while a
      // legacy photo-backup key still exists (pre-migration), drop its
      // oldest entries and retry instead of losing the text. After
      // migration the key is gone and this is a no-op.
      function shrinkPhotoBackupsForText() {
        try {
          var rawB = window.localStorage.getItem(PHOTO_BACKUP_KEY);
          if (!rawB) return false;
          var map = JSON.parse(rawB);
          if (!map || typeof map !== "object") {
            window.localStorage.removeItem(PHOTO_BACKUP_KEY);
            return true;
          }
          var ids = Object.keys(map).sort(function (a, b) {
            return ((map[a] && map[a].savedAt) || 0) - ((map[b] && map[b].savedAt) || 0);
          });
          if (!ids.length) return false;
          // Drop the oldest half (at least one) per retry round.
          ids.slice(0, Math.max(1, Math.ceil(ids.length / 2)))
            .forEach(function (id) { delete map[id]; });
          if (Object.keys(map).length)
            window.localStorage.setItem(PHOTO_BACKUP_KEY, JSON.stringify(map));
          else window.localStorage.removeItem(PHOTO_BACKUP_KEY);
          return true;
        } catch (e) {
          try { window.localStorage.removeItem(PHOTO_BACKUP_KEY); return true; }
          catch (e2) { return false; }
        }
      }
      // ---- first-party storage (GitHub Pages) ----
      // This page is served from its own origin (github.io), not inside
      // a cross-origin iframe, so localStorage / IndexedDB are ordinary
      // first-party storage: they survive a full close and are only
      // removed when the user clears Safari website data. The share
      // version needed triple mirrors + a persistence probe because
      // Safari treated its iframe storage as ephemeral and purged it
      // on close (2026-12-16 field tests); that workaround is removed
      // here on purpose -- extra copies only add quota pressure.
      // What stays from those lessons: write-through save with
      // read-back verification, photos as single IndexedDB Blobs
      // (never in localStorage, never duplicated), persisted drafts,
      // a visible saved/failed status, and the ZIP backup as the
      // copy that lives outside browser storage.
      function userDataCount(s) {
        if (!s || typeof s !== "object") return 0;
        var n = 0;
        if (Array.isArray(s.expenses)) n += s.expenses.length;
        if (Array.isArray(s.myPhotos)) n += s.myPhotos.length;
        if (Array.isArray(s.customStops)) n += s.customStops.length;
        if (s.stopNotes && typeof s.stopNotes === "object") n += Object.keys(s.stopNotes).length;
        if (s.wishlist && typeof s.wishlist === "object")
          Object.keys(s.wishlist).forEach(function (k) {
            if (Array.isArray(s.wishlist[k])) n += s.wishlist[k].length;
          });
        if (s.geoVisits && typeof s.geoVisits === "object")
          n += Object.keys(s.geoVisits).length;
        if (s.delays && typeof s.delays === "object")
          n += Object.keys(s.delays).length;
        return n;
      }
      var bootDiag = {
        lsHadStore: !!loadRaw,
        lsUserData: userDataCount(store),
        standalone: false
      };
      try {
        bootDiag.standalone = !!(window.navigator.standalone ||
          (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches));
      } catch (e) {}
      // Write-through, synchronous, read-back verified. Returns true only
      // when the bytes on disk match. Never latches off: every mutation
      // retries, so a transient quota/private-mode failure cannot
      // silently swallow the rest of the session.
      function save() {
        clearSchedCache();
        store._rev = ((typeof store._rev === "number" && store._rev > 0)
          ? store._rev : 0) + 1;
        store._savedAt = Date.now();
        var payload;
        try { payload = JSON.stringify(store); }
        catch (e) { storageOk = false; saveState.failed = true; return false; }
        for (var attempt = 0; attempt < 6; attempt++) {
          try {
            window.localStorage.setItem(LS_KEY, payload);
            if (window.localStorage.getItem(LS_KEY) === payload) {
              storageOk = true;
              saveState.failed = false;
              saveState.at = Date.now();
              return true;
            }
            throw new Error("read-back mismatch");
          } catch (e) {
            if (!shrinkPhotoBackupsForText()) break;
          }
        }
        storageOk = false;
        saveState.failed = true;
        return false;
      }
      function saveStatusHtml(actionLabel) {
        var act = actionLabel || "新增";
        if (saveState.failed)
          return '<p class="save-status bad" role="alert">⚠ 儲存失敗：這支手機目前存不進去（空間不足或瀏覽器限制），關閉後可能消失。請到「管理」分頁匯出完整備份 ZIP，並確認不是用無痕模式開啟。</p>';
        if (saveState.at) {
          var d = new Date(saveState.at);
          var hh = String(d.getHours()).padStart(2, "0");
          var mm = String(d.getMinutes()).padStart(2, "0");
          return '<p class="save-status" role="status">✓ 已儲存 ' + hh + ":" + mm +
            '（存在這支手機，按「' + esc(act) + '」即自動儲存，不需再按儲存）</p>';
        }
        return '<p class="save-status" role="status">' +
          (saveState.loadedExisting
            ? "✓ 已載入這支手機先前儲存的資料；按「" + esc(act) + "」即自動儲存並顯示時間。"
            : "按「" + esc(act) + "」後會自動儲存到這支手機，並在此顯示儲存時間。") + "</p>";
      }

      // ---- ui state ----
      var todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date());
      var ui = {
        tab: "now",
        day: DAYS.some(function (d) { return d.day === todayStr; }) ? todayStr : "2027-04-12",
        copied: null,
        expandedPhotos: {},
        mapFailed: false,
        mapSelectedId: null,
        mapLocActive: false,
        mapLocBusy: false,
        mapLocFix: null,
        mapLocErr: null,
        rateError: null,
        rateRefreshing: false,
        moneyError: null,
        taxFreeOpen: false,
        // Whether the amount being entered is tax-inclusive or not. This is
        // a property of the expense itself (saved with it), independent of
        // whether the tax-free panel below is open.
        taxFreeMode: "incl",
        exclTaxRate: "10", // "10" | "8" | "0" when taxFreeMode === "excl"
        exclTaxUserSet: false,
        taxFreeNotice: null,
        taxConversion: null,
        manualInput: "",
        expAmount: "",
        expCategory: "餐飲",
        expStopId: "",
        expNote: "",
        zoom: null,
        phrase: null,
        openDelayId: null,
        openMoveId: null,
        openListId: null,
        pocketOpen: false,
        addStopOpen: false,
        stopForm: null,
        stopFormErr: null,
        confirmDelCustomId: null,
        wishInputs: {}, // keyed by stopId|category so drafts never leak across stops
        wishDraftList: {},       // wishKey -> [{ id, photo, persisted }] (supports multi-photo pick)
        wishNotice: null,
        wishError: null,
        wishPhotoBusy: false,
        editingWish: null,
        wishExpanded: {},
        editingNote: null,
        noteExpanded: {},
        wheelMin: 0,
        clockHour: 0,
        clockMin: 0,
        exportMsg: null,
        pendingExport: null, // generated backup file awaiting share/download handoff
        backupText: null, // complete backup JSON as copyable text (share-blocked fallback)
        importPasteText: "", // pasted backup text awaiting restore preview
        exportBusy: false,
        storageMsg: null,
        storagePurgeMsg: null,
        storagePurging: false,
        filePickerOpen: false,
        uploadSelfTestBusy: false,
        uploadSelfTestMsg: null,
        lastUploadDiag: null,
        backupReminderDismissed: false,
        geoError: null,
        geoNotice: null,
        geoLastFix: null,
        geoExpectedId: null,
        geoExpectedDist: null,
        geoIgnoredAcc: null,
        openVisitEditId: null,
        visitEdit: { arrived: "", departed: "" },
        visitError: null,
        geoPromptKey: null,
        geoPromptHour: 0,
        geoPromptMin: 0,
        pendingEarlyVisit: null,
        expPayment: "現金",
        editingExpenseId: null,
        reviewMode: "mixed",
        reviewDay: "all",
        reviewSeconds: 3,
        reviewIndex: 0,
        reviewPlaying: false,
        videoExporting: null,
        videoMsg: null,
        videoError: null,
        myPhotoCaptions: {},
        myPhotoExpanded: null,
        myPhotoConfirmDelete: null,
        myPhotoBusy: false,
        myPhotoMsg: {},
        visitConfirmId: null,
        importMsg: null,
        pendingImport: null,
        simEnabled: false,
        simStartedAtReal: null,
        simAtMs: Date.parse("2027-04-14T14:35:00+09:00"),
        simInput: "2027-04-14T14:35",
        simVisits: {},
        simDelays: {},
        simSkipped: {},
        simOrder: {},
        simMoveFloors: {},
        simCustomStops: [],
        simPocket: [],
        simStopDurations: {},
        settleView: "money",
        planNotice: null,
        simNotice: null,
        resetNotice: null,
        resetConfirmFull: false,
        resetConfirmTrip: false,
        resetStep: 1,
        sensitiveWarn: null,
        helpOpen: {}
      };
      // Collapsed explanation block (native <details>): long how-it-works /
      // privacy / storage notes stay one tap away instead of filling the
      // page. Open state survives re-renders via ui.helpOpen.
      function helpDetails(key, title, bodyHtml, cls) {
        return '<details class="help-details' + (cls ? " " + cls : "") +
          '" data-help-key="' + key + '"' + (ui.helpOpen[key] ? " open" : "") +
          '><summary>' + esc(title) + '</summary><div class="help-body">' +
          bodyHtml + "</div></details>";
      }
      // ---- persisted drafts ----
      // Typed-but-not-added text (checklist inputs, expense amount/note)
      // is written to localStorage on every keystroke and restored on
      // reopen, so closing the app mid-typing no longer looks like
      // data loss. Draft photos persist via the photo stores under
      // "draft|<stopId>|<cat>" ids (see ensureWishPhotoInput).
      var draftSaveFailed = false;
      function saveDrafts() {
        try {
          var wish = {};
          Object.keys(ui.wishInputs || {}).forEach(function (k) {
            if (ui.wishInputs[k]) wish[k] = String(ui.wishInputs[k]).slice(0, WISH_DRAFT_MAX);
          });
          window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
            wishInputs: wish,
            expAmount: ui.expAmount || "", expNote: ui.expNote || "",
            expCategory: ui.expCategory, expPayment: ui.expPayment,
            expStopId: ui.expStopId || "", taxFreeMode: ui.taxFreeMode,
            exclTaxRate: ui.exclTaxRate, exclTaxUserSet: !!ui.exclTaxUserSet,
            editingExpenseId: ui.editingExpenseId
          }));
          draftSaveFailed = false;
          return true;
        } catch (e) { draftSaveFailed = true; return false; }
      }
      (function restoreDrafts() {
        try {
          var rawD = window.localStorage.getItem(DRAFT_KEY);
          if (!rawD) return;
          var d = JSON.parse(rawD);
          if (!d || typeof d !== "object") return;
          if (d.wishInputs && typeof d.wishInputs === "object")
            Object.keys(d.wishInputs).forEach(function (k) {
              if (typeof d.wishInputs[k] === "string" && d.wishInputs[k])
                ui.wishInputs[k] = d.wishInputs[k].slice(0, WISH_DRAFT_MAX);
            });
          if (typeof d.expAmount === "string") ui.expAmount = d.expAmount.slice(0, 12);
          if (typeof d.expNote === "string") ui.expNote = d.expNote.slice(0, 500);
          if (CATEGORIES.indexOf(d.expCategory) >= 0) ui.expCategory = d.expCategory;
          if (d.expPayment === "刷卡" || d.expPayment === "現金") ui.expPayment = d.expPayment;
          if (typeof d.expStopId === "string" && stopById(d.expStopId)) ui.expStopId = d.expStopId;
          if (d.taxFreeMode === "excl" || d.taxFreeMode === "incl") ui.taxFreeMode = d.taxFreeMode;
          if (d.exclTaxRate === "10" || d.exclTaxRate === "8" || d.exclTaxRate === "0") ui.exclTaxRate = d.exclTaxRate;
          if (typeof d.exclTaxUserSet === "boolean") ui.exclTaxUserSet = d.exclTaxUserSet;
          if (d.editingExpenseId != null &&
              store.expenses.some(function (e) { return e.id === d.editingExpenseId; }))
            ui.editingExpenseId = d.editingExpenseId;
        } catch (e) {}
      })();
      // Simulation/test mode: a labelled rehearsal clock. Manual check-in,
      // delay and skip actions write to ui.sim* memory only and never touch
      // the real records in store/localStorage.
      function nowMs() {
        if (ui.simEnabled && ui.simAtMs)
          return ui.simAtMs + (ui.simStartedAtReal ? Date.now() - ui.simStartedAtReal : 0);
        return Date.now();
      }
      var SIM_BLOCK_MSG = "模擬模式中不會寫入真實記帳、清單、照片或定位設定；請先結束模擬再操作。";
      function effectiveTodayStr() {
        return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date(nowMs()));
      }

      // ---- sensitive-data warning for free-text inputs ----
      // Format-based guard on the checklist (incl. photo captions), its
      // edits, and expense notes: if the text looks like an email, phone,
      // passport / Taiwan ID, credit-card number, booking code, or a
      // sensitive keyword next to a code, saving pauses behind a
      // 取消 / 仍要儲存 dialog. Benign travel numbers are scrubbed first
      // (MapCode, dates, times, currency amounts) so prices, gathering
      // times and car-nav codes do not false-trigger. Detection is a
      // heuristic: it can miss things (and cannot read text inside
      // photos), so the dialog says so instead of promising safety.
      var sensitivePendingAction = null;
      var sensitiveReturnFocus = null;
      var sensitiveApprovedTexts = {}; // exact texts approved this session only
      function maskSensitive(v) {
        v = String(v || "");
        if (v.length <= 4) return "***";
        return v.slice(0, 2) + "***" + v.slice(-2);
      }
      function luhnOk(digits) {
        var sum = 0, alt = false;
        for (var i = digits.length - 1; i >= 0; i--) {
          var d = digits.charCodeAt(i) - 48;
          if (d < 0 || d > 9) return false;
          if (alt) { d = d * 2; if (d > 9) d -= 9; }
          sum += d; alt = !alt;
        }
        return digits.length >= 13 && sum % 10 === 0;
      }
      function detectSensitive(text) {
        if (!text) return [];
        // Normalise full-width ASCII (０９１２, ＡＢＣ, ：) to half-width.
        var t = String(text).replace(/[！-～]/g, function (ch) {
          return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
        }).replace(/　/g, " ");
        var findings = [], seen = {};
        function add(label, sample) {
          if (seen[label]) return;
          seen[label] = true;
          findings.push({ label: label, masked: sample ? maskSensitive(sample) : null });
        }
        // Scrub benign numeric formats before digit-based checks.
        var scrubNoMap = t
          .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g, " ") // dates
          .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, " ") // times
          .replace(/(?:NT\$|¥|￥|\$)\s*[\d,]+(?:\.\d+)?/gi, " ") // currency amounts
          .replace(/[\d,]+\s*(?:日圓|日元|台幣|元|円)/g, " ");
        // MapCode (485 693 485*14) is scrubbed for most checks, but not
        // for phones: +886 912 345 678 has the same 3-3-3 shape.
        var scrub = scrubNoMap
          .replace(/\b\d{2,3}\s+\d{3}\s+\d{3}(?:\s*\*\s*\d{2})?\b/g, " ");
        var m;
        if ((m = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/))) add("Email", m[0]);
        if ((m = scrub.match(/\b[A-Za-z][1289]\d{8}\b/))) add("身分證字號", m[0]);
        // Credit card: 13-19 digits, grouped or continuous, Luhn-valid.
        var cardCands = scrub.match(/\b(?:\d[ -]?){12,18}\d\b/g) || [];
        for (var ci = 0; ci < cardCands.length; ci++) {
          var digits = cardCands[ci].replace(/\D/g, "");
          if (digits.length >= 13 && digits.length <= 19 && luhnOk(digits)) {
            add("信用卡號", digits); break;
          }
        }
        // Phones: Taiwan mobile/landline, Japan mobile/landline, intl.
        var phoneRes = [
          /(?:\+?886[-\s]?9|09)\d{2}[-\s]?\d{3}[-\s]?\d{3}\b/,
          /\(0[2-8]\)\s?\d{3,4}[-\s]?\d{4}\b/,
          /\b0[789]0[-\s]?\d{4}[-\s]?\d{4}\b/,
          /\b0[2-8][-\s]\d{3,4}[-\s]\d{4}\b/,
          /\b0\d{1,3}[-\s]\d{3,4}[-\s]\d{4}\b/,
          /\b0[2-8]\d{7,8}\b/,
          /\+\d{1,3}[-\s](?:\d[-\s]?){7,}\d/
        ];
        for (var pi = 0; pi < phoneRes.length; pi++) {
          if ((m = scrubNoMap.match(phoneRes[pi]))) { add("電話號碼", m[0]); break; }
        }
        // Taiwan passport is 9 digits; a bare 9-digit run in a note is
        // far more likely a document/order number than a price.
        if (!seen["電話號碼"] && !seen["信用卡號"] && (m = scrub.match(/\b\d{9}\b/)))
          add("護照／證件號碼", m[0]);
        // Standalone booking/PNR-style code: 6-10 upper-case alphanumerics
        // with at least two letters and two digits (ABC123, X7K2P9).
        // Flight numbers (CI310), FunPASS, eSIM and model names stay clean.
        var tokens = scrub.match(/\b[A-Z0-9]{6,10}\b/g) || [];
        for (var ti = 0; ti < tokens.length; ti++) {
          var tok = tokens[ti];
          var letters = (tok.match(/[A-Z]/g) || []).length;
          var nums = (tok.match(/\d/g) || []).length;
          if (letters >= 2 && nums >= 2 &&
              !/^(COVID19|IPHONE\d+|ANDROID\d+|WINDOWS\d+|GALAXY.*)$/.test(tok)) {
            add("訂位／預約代號", tok); break;
          }
        }
        // Sensitive keyword next to a code-like value. The keyword alone
        // ("記得帶護照", "訂位代號在 Wallet 裡") never warns: a digit-bearing
        // token of 4+ chars must sit within a small window of the keyword
        // (passwords may be letters-only after a colon).
        var keywordRules = [
          { label: "訂位／預約代號", re: /訂位代號|訂房代號|預約編號|預約號碼|預訂編號|確認碼|確認編號|取票代號|\bPNR\b|booking\s*(?:code|ref(?:erence)?|number|no\.?)|reservation\s*(?:code|number|no\.?)/i },
          { label: "護照／證件號碼", re: /護照(?:號碼|編號|號)|passport\s*(?:no\.?|number|#)/i },
          { label: "身分證字號", re: /身[分份]證(?:字號|號碼|編號)/ },
          { label: "信用卡號", re: /信用卡(?:號碼|卡號|號)|卡號|\bCVV\b|\bCVC\b/i },
          { label: "密碼", re: /密碼|password|passwd|\bPIN\s*碼/i, password: true },
          { label: "銀行帳號", re: /銀行帳號|帳戶號碼|account\s*(?:no\.?|number)/i },
          { label: "電話號碼", re: /電話|手機號碼|聯絡電話|\bTEL\b/i },
          { label: "Email", re: /e-?mail|電子郵件|信箱/i }
        ];
        keywordRules.forEach(function (rule) {
          var km = scrub.match(rule.re);
          if (!km) return;
          var start = Math.max(0, km.index - 24);
          var win = scrub.slice(start, km.index + km[0].length + 36)
            .replace(rule.re, " ");
          if (rule.password) {
            var pv = win.match(/[:=]\s*(\S{4,})/);
            if (pv) { add(rule.label, pv[1]); return; }
          }
          var codes = win.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g) || [];
          for (var i = 0; i < codes.length; i++) {
            var code = codes[i];
            var bare = code.replace(/-/g, "");
            var minLen = /\b(?:CVV|CVC)\b/i.test(km[0]) ? 3 : 4;
            if (bare.length >= minLen && /\d/.test(bare)) { add(rule.label, code); return; }
          }
        });
        return findings;
      }
      function sensitiveLabelsIn(texts) {
        var labels = [], seen = {};
        (texts || []).forEach(function (tx) {
          detectSensitive(tx).forEach(function (f) {
            if (!seen[f.label]) { seen[f.label] = true; labels.push(f.label); }
          });
        });
        return labels;
      }
      // Run proceed() now, or pause behind the warning dialog first.
      function guardSensitive(text, proceed, focusSelector) {
        var findings = sensitiveApprovedTexts[String(text || "")]
          ? [] : detectSensitive(text);
        if (!findings.length) { proceed(); return; }
        sensitivePendingAction = function () {
          sensitiveApprovedTexts[String(text || "")] = true;
          proceed();
        };
        sensitiveReturnFocus = focusSelector || null;
        ui.sensitiveWarn = findings;
        render();
        var cancelBtn = app.querySelector("[data-sensitive-cancel]");
        if (cancelBtn) cancelBtn.focus();
      }
      function cancelSensitiveWarn() {
        sensitivePendingAction = null;
        ui.sensitiveWarn = null;
        var sel = sensitiveReturnFocus;
        sensitiveReturnFocus = null;
        render();
        if (sel) {
          var el = app.querySelector(sel);
          if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
        }
      }

      // ---- Non-destructive dynamic day/order scheduling layer ----
      var effDaysCache = null;
      var schedCache = {};
      function clearSchedCache() { schedCache = {}; effDaysCache = null; }
      function activeDayOrderMap() {
        return ui.simEnabled ? ui.simOrder : store.dayOrder;
      }
      function getEffDays() {
        if (effDaysCache) return effDaysCache;
        var raw = activeDayOrderMap();
        var pkt = activePocket();
        var pocketSet = {};
        pkt.forEach(function (sid) { pocketSet[sid] = true; });
        var stopsAll = allStops();
        var hasCustom = !!(raw && typeof raw === "object" && Object.keys(raw).length > 0);
        var byDay = {}, stopDay = {}, stopIdx = {}, assigned = {};
        DAYS.forEach(function (d) { byDay[d.day] = []; });
        if (hasCustom) {
          DAYS.forEach(function (d) {
            var arr = Array.isArray(raw[d.day]) ? raw[d.day] : null;
            if (!arr) return;
            arr.forEach(function (sid) {
              if (pocketSet[sid]) return;
              var st = stopById(sid);
              if (st && !assigned[st.id]) {
                assigned[st.id] = true;
                byDay[d.day].push(st);
                stopDay[st.id] = d.day;
                stopIdx[st.id] = byDay[d.day].length - 1;
              }
            });
          });
          stopsAll.forEach(function (st) {
            if (!assigned[st.id] && !pocketSet[st.id]) {
              assigned[st.id] = true;
              if (!byDay[st.day]) byDay[st.day] = [];
              byDay[st.day].push(st);
              stopDay[st.id] = st.day;
              stopIdx[st.id] = byDay[st.day].length - 1;
            }
          });
        } else {
          stopsAll.forEach(function (st) {
            if (pocketSet[st.id]) return;
            if (!byDay[st.day]) byDay[st.day] = [];
            byDay[st.day].push(st);
            stopDay[st.id] = st.day;
            stopIdx[st.id] = byDay[st.day].length - 1;
          });
        }
        effDaysCache = { byDay: byDay, stopDay: stopDay, stopIdx: stopIdx, pocketSet: pocketSet, hasCustom: hasCustom };
        return effDaysCache;
      }
      function isInPocket(stop) {
        return !!(stop && getEffDays().pocketSet[stop.id]);
      }
      function dayStops(day) {
        return (getEffDays().byDay[day] || []).slice();
      }
      function stopDayOf(stop) {
        if (!stop) return "";
        return getEffDays().stopDay[stop.id] || stop.day;
      }
      function stopPosOf(stop) {
        if (!stop) return 0;
        var idx = getEffDays().stopIdx[stop.id];
        return idx != null ? idx : stop.sort;
      }
      function isStopMoved(stop) {
        return !!(stop && !stop.custom && !isInPocket(stop) && stopDayOf(stop) !== stop.day);
      }
      function movedStopCount() {
        var n = 0;
        STOPS.forEach(function (s) { if (isStopMoved(s)) n++; });
        return n;
      }
      function isDayOrderCustomFor(orderMap) {
        if (!orderMap || typeof orderMap !== "object" || !Object.keys(orderMap).length) return false;
        for (var di = 0; di < DAYS.length; di++) {
          var d = DAYS[di].day;
          var orig = STOPS.filter(function (s) { return s.day === d; }).map(function (s) { return s.id; });
          var cur = Array.isArray(orderMap[d]) ? orderMap[d] : orig;
          if (cur.length !== orig.length) return true;
          for (var i = 0; i < orig.length; i++) if (cur[i] !== orig[i]) return true;
        }
        return false;
      }
      function origDurationOf(stop) {
        if (!stop) return 0;
        if (stop.custom) return stop.durationMin || 45;
        if (stop.endMin != null) return Math.max(0, stop.endMin - stop.startMin);
        return isStopMoved(stop) ? 45 : 0;
      }
      function effectiveDurationOf(stop) {
        if (!stop) return 0;
        if (!stop.fixed) {
          var ov = activeStopDurations()[stop.id];
          if (Number.isFinite(Number(ov)) && Number(ov) >= 10 && Number(ov) <= 480) {
            return Math.round(Number(ov));
          }
        }
        return origDurationOf(stop);
      }
      function hasCustomDuration(stop) {
        if (!stop || stop.fixed) return false;
        var ov = activeStopDurations()[stop.id];
        return Number.isFinite(Number(ov)) && Math.round(Number(ov)) !== origDurationOf(stop);
      }
      function setStopDuration(stopId, mins) {
        var stop = stopById(stopId);
        if (!stop || stop.fixed || hasVisitRecord(stop) || isStopPastByClock(stop)) return false;
        var map = activeStopDurations();
        if (mins == null) {
          delete map[stop.id];
        } else {
          var val = Math.max(10, Math.min(480, Math.round(Number(mins) || 45)));
          if (stop.custom) {
            stop.durationMin = val;
            stop.endMin = stop.startMin + val;
            stop.end = fmt(stop.endMin);
            delete map[stop.id];
          } else if (val === origDurationOf(stop)) {
            delete map[stop.id];
          } else {
            map[stop.id] = val;
          }
        }
        if (ui.simEnabled) clearSchedCache();
        else save();
        return true;
      }
      function commitDayOrder(nextByDayIds) {
        var clean = isDayOrderCustomFor(nextByDayIds) ? nextByDayIds : {};
        if (ui.simEnabled) {
          ui.simOrder = clean;
          clearSchedCache();
        } else {
          store.dayOrder = clean;
          save();
        }
      }
      function snapshotDayOrderIds() {
        var eff = getEffDays();
        var map = {};
        DAYS.forEach(function (d) {
          map[d.day] = (eff.byDay[d.day] || []).map(function (s) { return s.id; });
        });
        return map;
      }

      function isHardBoundaryStop(stop) {
        return !!(stop && (HARD_START_BOUNDARY_IDS[stop.id] || HARD_END_BOUNDARY_IDS[stop.id]));
      }
      function isSkeletonStop(stop) {
        return !!(stop && (stop.fixed || SKELETON_STOP_IDS[stop.id]));
      }
      function nowJstMinOf(ms) {
        var d = new Date((ms != null ? ms : nowMs()) + 9 * 3600000);
        return d.getUTCHours() * 60 + d.getUTCMinutes();
      }
      function activeMoveFloors() {
        return ui.simEnabled ? ui.simMoveFloors : store.moveFloors;
      }
      function moveFloorOf(stopId, day) {
        var mf = activeMoveFloors()[stopId];
        return (mf && mf.day === day) ? mf.min : null;
      }
      function setMoveFloor(stopId, day, min) {
        activeMoveFloors()[stopId] = { day: day, min: Math.max(0, Math.min(1439, Math.round(min))) };
      }
      function clearMoveFloor(stopId) {
        var map = activeMoveFloors();
        if (map[stopId]) delete map[stopId];
      }
      function tripPhase() {
        var today = effectiveTodayStr();
        var beforeTrip = today < "2027-04-12";
        var afterTrip = today > "2027-04-17";
        return { today: today, beforeTrip: beforeTrip, afterTrip: afterTrip, inTrip: !beforeTrip && !afterTrip };
      }
      function editableDays() {
        var tp = tripPhase();
        if (tp.afterTrip) return [];
        if (tp.beforeTrip) return DAYS.map(function (d) { return d.day; });
        return DAYS.filter(function (d) { return d.day >= tp.today; }).map(function (d) { return d.day; });
      }
      function isPastDay(day) {
        var ed = editableDays();
        return !!(ed.length && day < ed[0]);
      }
      // Clock-level history check: covers both past days (< today) AND already-ended
      // stops on today (scheduled end <= nowMs(), unless currently checked in).
      function isStopPastByClock(stop) {
        if (!stop || isInPocket(stop)) return false;
        var tp = tripPhase();
        if (!tp.inTrip) return tp.afterTrip;
        var curDay = stopDayOf(stop);
        if (curDay < tp.today) return true;
        if (curDay > tp.today) return false;
        var v = visitOf(stop);
        if (v && v.arrivedAt && !v.departedAt) return false;
        var sc = schedOf(stop);
        var endMin = (stop.endMin != null || sc.isMoved || sc.isReordered || stop.custom || hasCustomDuration(stop)) ? sc.end : sc.start;
        var endMs = Date.parse(curDay + "T00:00:00+09:00") + endMin * 60000;
        return endMs <= nowMs();
      }
      // Planning permission:
      // - Pre-trip: all flexible stops across 4/12-4/17 can be rescheduled/reordered.
      // - In-trip: upcoming stops on today & future days can move to [today..4/17];
      //   past days AND already-ended stops on today are locked as history EXCEPT
      //   explicitly skipped stops (can be rescued to later today or future days).
      // - Stops in Pocket can always be scheduled into any editableDay().
      // - Skeleton stops (flights, car pickup/return, check-in/checkout, fixed glass boat) stay on their date.
      function canRescheduleStop(stop) {
        if (!stop || isSkeletonStop(stop) || hasVisitRecord(stop)) return false;
        var ed = editableDays();
        if (!ed.length) return false;
        if (isInPocket(stop)) return true;
        if (isStopPastByClock(stop)) return isSkipped(stop);
        return true;
      }
      function moveStopToPocket(stopId) {
        var stop = stopById(stopId);
        if (!stop || !canRescheduleStop(stop) || isInPocket(stop)) return false;
        var fromDay = stopDayOf(stop);
        var map = snapshotDayOrderIds();
        map[fromDay] = (map[fromDay] || []).filter(function (id) { return id !== stop.id; });
        var pkt = activePocket().filter(function (id) { return id !== stop.id; });
        pkt.push(stop.id);
        if (ui.simEnabled) ui.simPocket = pkt;
        else store.pocket = pkt;
        var skipMap = ui.simEnabled ? ui.simSkipped : store.skipped;
        if (skipMap[stop.id]) delete skipMap[stop.id];
        clearMoveFloor(stop.id);
        var oldD = delayOf(fromDay);
        if (oldD && oldD.anchorId === stop.id) {
          if (ui.simEnabled) delete ui.simDelays[fromDay];
          else delete store.delays[fromDay];
        }
        commitDayOrder(map);
        ui.openDelayId = null;
        ui.openMoveId = null;
        ui.pocketOpen = true;
        ui.planNotice = "已將「" + stop.title + "」移入待排口袋（不佔當日時間軸，隨時可再排進任一天）。";
        return true;
      }
      function dayFlightBounds(day) {
        var out = { minMin: 0, maxMin: 1439, minLabel: "", maxLabel: "" };
        if (day === "2027-04-12") {
          var land = stopById("d1-naha-airport-arrival");
          if (land) {
            out.minMin = land.startMin;
            out.minLabel = fmt(land.startMin) + " 抵達那霸機場";
          }
        }
        if (day === "2027-04-17") {
          var ap = stopById("d6-naha-airport");
          var fl = stopById("d6-flight-home");
          var limStop = ap || fl;
          if (limStop) {
            out.maxMin = limStop.deadlineMin != null ? Math.min(limStop.startMin, limStop.deadlineMin) : limStop.startMin;
            out.maxLabel = fmt(out.maxMin) + " " + limStop.title;
          }
        }
        return out;
      }
      function validAfterSlotsForDay(day, excludeStopId) {
        var stops = dayStops(day).filter(function (st) { return st.id !== excludeStopId; });
        var ids = stops.map(function (st) { return st.id; });
        var tp = tripPhase();
        var minIdx = 0, maxIdx = stops.length;
        if (day === "2027-04-12") {
          var landIdx = ids.indexOf("d1-naha-airport-arrival");
          if (landIdx >= 0) minIdx = landIdx + 1;
        }
        if (day === "2027-04-17") {
          var apIdx = ids.indexOf("d6-naha-airport");
          var flIdx = ids.indexOf("d6-flight-home");
          if (apIdx >= 0) maxIdx = Math.min(maxIdx, apIdx);
          else if (flIdx >= 0) maxIdx = Math.min(maxIdx, flIdx);
        }
        if (tp.inTrip && day === tp.today) {
          stops.forEach(function (st, idx) {
            if (hasVisitRecord(st) || isStopPastByClock(st)) {
              minIdx = Math.max(minIdx, idx + 1);
            }
          });
        }
        if (minIdx > maxIdx) minIdx = maxIdx;
        var slots = [];
        for (var pos = minIdx; pos <= maxIdx; pos++) {
          if (pos === 0) {
            slots.push({ value: "START", label: "排在當天最前面（第 1 站）" });
          } else {
            var prev = stops[pos - 1];
            var psc = schedOf(prev);
            slots.push({
              value: prev.id,
              label: "排在「" + prev.title + "」（" + fmt(psc.end) + " 結束）之後"
            });
          }
        }
        return { slots: slots, minIdx: minIdx, maxIdx: maxIdx, stops: stops };
      }
      function openStopForm(editStopId) {
        var ed = editableDays();
        if (!ed.length) return;
        if (editStopId) {
          var st = stopById(editStopId);
          if (!st || !st.custom) return;
          var inP = isInPocket(st);
          var curDay = inP ? "pocket" : stopDayOf(st);
          if (curDay !== "pocket" && ed.indexOf(curDay) < 0) curDay = ed[0];
          ui.stopForm = {
            editingId: st.id,
            title: st.title,
            targetDay: curDay,
            afterId: "AUTO",
            durationMin: String(effectiveDurationOf(st) || 45),
            fixedStart: st.fixedStartMin != null ? fmt(st.fixedStartMin) : "",
            coordText: (st.lat != null && st.lng != null) ? (st.lat + ", " + st.lng) : "",
            mapcode: st.mapcode || "",
            tel: st.tel || "",
            navQuery: st.navQuery === (st.title + " 沖繩") ? "" : (st.navQuery || ""),
            notes: st.notes || ""
          };
        } else {
          var defDay = ed.indexOf(ui.day) >= 0 ? ui.day : ed[0];
          ui.stopForm = {
            editingId: null,
            title: "",
            targetDay: defDay,
            afterId: "AUTO",
            durationMin: "45",
            fixedStart: "",
            coordText: "",
            mapcode: "",
            tel: "",
            navQuery: "",
            notes: ""
          };
        }
        ui.stopFormErr = null;
        ui.addStopOpen = true;
        ui.openDelayId = null;
        ui.openMoveId = null;
        ui.openListId = null;
      }
      function saveStopForm() {
        var f = ui.stopForm;
        if (!f) return false;
        var title = (f.title || "").trim();
        if (!title) { ui.stopFormErr = "請輸入行程點名稱。"; return false; }
        var dur = Math.round(Number(f.durationMin));
        if (!Number.isFinite(dur) || dur < 10 || dur > 480) {
          ui.stopFormErr = "預計停留分鐘請填 10 至 480 之間的整數。";
          return false;
        }
        var ed = editableDays();
        var target = f.targetDay || "pocket";
        if (target !== "pocket" && ed.indexOf(target) < 0) {
          ui.stopFormErr = "只能排入目前起至 2027/04/17 的行程日期，或先放進待排口袋。";
          return false;
        }
        var fixedStartMin = null;
        var rawTime = (f.fixedStart || "").trim();
        if (rawTime) {
          var m = rawTime.match(/^(\d{1,2}):(\d{2})$/);
          if (!m) { ui.stopFormErr = "指定開始時間格式不正確（請用 HH:MM）。"; return false; }
          var hh = Number(m[1]), mm = Number(m[2]);
          if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
            ui.stopFormErr = "指定開始時間超出 00:00–23:59 範圍。";
            return false;
          }
          fixedStartMin = hh * 60 + mm;
        }
        var tp = tripPhase();
        // Hard flight & past-time validation
        if (target !== "pocket" && fixedStartMin != null) {
          var bounds = dayFlightBounds(target);
          if (target === "2027-04-12" && fixedStartMin < bounds.minMin) {
            ui.stopFormErr = "時間衝突：4/12 班機於 " + bounds.minLabel + "，不可排在抵達時間之前。";
            return false;
          }
          if (target === "2027-04-17" && (fixedStartMin + dur) > bounds.maxMin) {
            ui.stopFormErr = "時間衝突：4/17 需於 " + bounds.maxLabel + "，此站結束時間（" +
              fmt(fixedStartMin + dur) + "）已與回程航班衝突。";
            return false;
          }
          if (tp.inTrip && target === tp.today && fixedStartMin < nowJstMinOf()) {
            ui.stopFormErr = "時間衝突：指定開始時間（" + fmt(fixedStartMin) +
              "）早於現在（" + fmt(nowJstMinOf()) + "），不可排在已過去的時段。";
            return false;
          }
        }
        var isEdit = !!f.editingId;
        var existing = isEdit ? stopById(f.editingId) : null;
        if (isEdit && (!existing || !existing.custom)) {
          ui.stopFormErr = "找不到要編輯的自訂行程點。";
          return false;
        }
        var rawNotes = String(f.notes || "").trim();
        if (rawNotes.length > WISH_TEXT_MAX) {
          ui.stopFormErr = "備註已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + rawNotes.length + " 字），請刪減 " + (rawNotes.length - WISH_TEXT_MAX) + " 字後再儲存。";
          return false;
        }
        var parsedCoord = parseCoordInput(f.coordText);
        if (parsedCoord.error) {
          ui.stopFormErr = parsedCoord.error;
          return false;
        }
        var list = activeCustomStops();
        var stopObj = normalizeCustomStop({
          id: existing ? existing.id : undefined,
          day: target === "pocket" ? (existing ? existing.day : (ed[0] || "2027-04-12")) : target,
          title: title,
          durationMin: dur,
          fixedStartMin: fixedStartMin,
          lat: parsedCoord.lat,
          lng: parsedCoord.lng,
          mapcode: f.mapcode || "",
          tel: f.tel || "",
          navQuery: f.navQuery || "",
          notes: f.notes || ""
        }, list.length);
        if (existing) {
          var idxEx = list.indexOf(existing);
          if (idxEx >= 0) list[idxEx] = stopObj;
          var dMap = activeStopDurations();
          if (dMap[stopObj.id]) delete dMap[stopObj.id];
        } else {
          list.push(stopObj);
          if (ui.simEnabled) ui.simCustomStops = list;
          else store.customStops = list;
        }
        var map = snapshotDayOrderIds();
        DAYS.forEach(function (d) {
          map[d.day] = (map[d.day] || []).filter(function (id) { return id !== stopObj.id; });
        });
        var pkt = activePocket().filter(function (id) { return id !== stopObj.id; });
        if (target === "pocket") {
          pkt.push(stopObj.id);
          clearMoveFloor(stopObj.id);
        } else {
          var slotInfo = validAfterSlotsForDay(target, stopObj.id);
          var destArr = map[target] || [];
          var insertIdx = slotInfo.maxIdx;
          if (f.afterId && f.afterId !== "AUTO") {
            if (f.afterId === "START") insertIdx = slotInfo.minIdx;
            else {
              var afterPos = destArr.indexOf(f.afterId);
              if (afterPos >= 0) insertIdx = Math.max(slotInfo.minIdx, Math.min(slotInfo.maxIdx, afterPos + 1));
            }
          } else if (fixedStartMin != null) {
            insertIdx = slotInfo.maxIdx;
            for (var si = slotInfo.minIdx; si < slotInfo.maxIdx; si++) {
              var st = slotInfo.stops[si];
              if (st && schedOf(st).start >= fixedStartMin) { insertIdx = si; break; }
            }
          } else if (tp.inTrip && target === tp.today) {
            insertIdx = slotInfo.minIdx;
            var nowMin = nowJstMinOf();
            while (insertIdx < slotInfo.maxIdx) {
              var nx = slotInfo.stops[insertIdx];
              if (!nx || isSkipped(nx)) { insertIdx++; continue; }
              var lockedNx = nx.fixed || (nx.deadlineMin != null && !isStopMoved(nx));
              if (!lockedNx) break;
              var lim = nx.deadlineMin != null ? nx.deadlineMin : nx.startMin;
              if (nowMin + dur + travelBetween(stopObj, nx).min > lim) insertIdx++;
              else break;
            }
          } else {
            for (var ej = slotInfo.minIdx; ej < slotInfo.maxIdx; ej++) {
              if (EVENING_ANCHOR_IDS[slotInfo.stops[ej].id]) { insertIdx = ej; break; }
            }
            if (target === "2027-04-12") {
              var pIdx = destArr.indexOf("d1-ots-pickup");
              if (pIdx >= 0 && insertIdx <= pIdx) insertIdx = Math.min(slotInfo.maxIdx, pIdx + 1);
            }
            if (target === "2027-04-17") {
              var rIdx = destArr.indexOf("d6-ots-return");
              if (rIdx >= 0 && insertIdx > rIdx) insertIdx = rIdx;
            }
          }
          insertIdx = Math.max(slotInfo.minIdx, Math.min(slotInfo.maxIdx, insertIdx));
          destArr.splice(insertIdx, 0, stopObj.id);
          map[target] = destArr;
          if (tp.inTrip && target === tp.today) {
            setMoveFloor(stopObj.id, target, fixedStartMin != null ? Math.max(fixedStartMin, nowJstMinOf()) : nowJstMinOf());
          } else {
            clearMoveFloor(stopObj.id);
          }
        }
        if (ui.simEnabled) ui.simPocket = pkt;
        else store.pocket = pkt;
        commitDayOrder(map);
        ui.addStopOpen = false;
        ui.stopForm = null;
        ui.stopFormErr = null;
        if (target === "pocket") {
          ui.pocketOpen = true;
          ui.planNotice = (isEdit ? "已更新自訂行程點「" : "已新增自訂行程點「") + stopObj.title + "」至待排口袋。";
        } else {
          ui.day = target;
          ui.planNotice = (isEdit ? "已更新自訂行程點「" : "已新增自訂行程點「") + stopObj.title +
            "」至 " + target.slice(5).replace("-", "/") + "（預計停留 " + stopObj.durationMin + " 分）。";
        }
        return true;
      }
      function deleteCustomStop(stopId) {
        var stop = stopById(stopId);
        if (!stop || !stop.custom) return false;
        var list = activeCustomStops().filter(function (s) { return s.id !== stop.id; });
        var pkt = activePocket().filter(function (id) { return id !== stop.id; });
        var map = snapshotDayOrderIds();
        DAYS.forEach(function (d) {
          map[d.day] = (map[d.day] || []).filter(function (id) { return id !== stop.id; });
        });
        var skipMap = ui.simEnabled ? ui.simSkipped : store.skipped;
        delete skipMap[stop.id];
        delete activeStopDurations()[stop.id];
        clearMoveFloor(stop.id);
        var visitsMap = ui.simEnabled ? ui.simVisits : store.geoVisits;
        delete visitsMap[stop.id];
        var delaysMap = ui.simEnabled ? ui.simDelays : store.delays;
        Object.keys(delaysMap).forEach(function (d) {
          if (delaysMap[d] && delaysMap[d].anchorId === stop.id) delete delaysMap[d];
        });
        if (ui.simEnabled) {
          ui.simCustomStops = list;
          ui.simPocket = pkt;
        } else {
          store.customStops = list;
          store.pocket = pkt;
          delete store.wishlist[stop.id];
          store.myPhotos = (store.myPhotos || []).filter(function (p) {
            if (p.stopId === stop.id) { if (p.photoId) wishPhotoDelete(p.photoId); return false; }
            return true;
          });
          store.expenses.forEach(function (e) { if (e.stopId === stop.id) e.stopId = null; });
        }
        commitDayOrder(map);
        ui.confirmDelCustomId = null;
        if (ui.openMoveId === stop.id) ui.openMoveId = null;
        if (ui.openDelayId === stop.id) ui.openDelayId = null;
        if (ui.openListId === stop.id) ui.openListId = null;
        if (ui.editingNote && ui.editingNote.stopId === stop.id) ui.editingNote = null;
        delete ui.noteExpanded["note-" + stop.id];
        delete ui.noteExpanded["pkt-" + stop.id];
        delete ui.noteExpanded["map-" + stop.id];
        ui.planNotice = "已刪除自訂行程點「" + stop.title + "」。";
        return true;
      }
      function canReorderStop(stop, delta) {
        if (!stop || isHardBoundaryStop(stop) || stop.fixed || hasVisitRecord(stop) || isSkipped(stop)) return false;
        var d = stopDayOf(stop);
        if (editableDays().indexOf(d) < 0) return false;
        if (isStopPastByClock(stop)) return false;
        var arr = dayStops(d).map(function (x) { return x.id; });
        var idx = arr.indexOf(stop.id);
        var nextIdx = idx + delta;
        if (idx < 0 || nextIdx < 0 || nextIdx >= arr.length) return false;
        var neighbor = stopById(arr[nextIdx]);
        if (!neighbor || hasVisitRecord(neighbor) || isHardBoundaryStop(neighbor)) return false;
        // Never allow reordering a future stop earlier across an already-elapsed stop today.
        if (isStopPastByClock(neighbor)) return false;
        // Flight hard boundaries: never cross before 4/12 arrival or after 4/17 airport/flight.
        if (d === "2027-04-12") {
          var arrIdx = arr.indexOf("d1-naha-airport-arrival");
          if (arrIdx >= 0 && nextIdx <= arrIdx) return false;
        }
        if (d === "2027-04-17") {
          var apIdx = arr.indexOf("d6-naha-airport");
          var flIdx = arr.indexOf("d6-flight-home");
          var endLim = apIdx >= 0 ? apIdx : flIdx;
          if (endLim >= 0 && nextIdx >= endLim) return false;
        }
        return true;
      }
      function moveStopToDay(stopId, targetDay) {
        var stop = stopById(stopId);
        var ed = editableDays();
        if (!stop || !canRescheduleStop(stop)) return false;
        if (ed.indexOf(targetDay) < 0) return false;
        var fromPocket = isInPocket(stop);
        var fromDay = fromPocket ? "pocket" : stopDayOf(stop);
        var tp = tripPhase();
        var wasSkipped = isSkipped(stop);
        var sameDayRescue = (!fromPocket && fromDay === targetDay && wasSkipped && isStopPastByClock(stop));
        if (!fromPocket && fromDay === targetDay && !sameDayRescue) return false;
        var now = nowMs();
        var nowMin = nowJstMinOf(now);
        // Capture current schedules BEFORE mutating dayOrder so smart insertion
        // knows which stops on targetDay have already ended or are fixed/deadline.
        var preSched = (tp.inTrip && targetDay === tp.today) ? scheduleForDay(targetDay) : null;
        var map = snapshotDayOrderIds();
        if (fromPocket) {
          var nextPkt = activePocket().filter(function (id) { return id !== stop.id; });
          if (ui.simEnabled) ui.simPocket = nextPkt;
          else store.pocket = nextPkt;
        } else {
          map[fromDay] = (map[fromDay] || []).filter(function (id) { return id !== stop.id; });
        }
        var destArr = (map[targetDay] || []).filter(function (id) { return id !== stop.id; });
        var destStops = destArr.map(stopById).filter(Boolean);
        // Respect flight & car-rental windows for smart default insertion:
        var minIdx = 0, maxIdx = destStops.length;
        if (targetDay === "2027-04-12") {
          var pickIdx = destArr.indexOf("d1-ots-pickup");
          var landIdx = destArr.indexOf("d1-naha-airport-arrival");
          if (pickIdx >= 0) minIdx = pickIdx + 1;
          else if (landIdx >= 0) minIdx = landIdx + 1;
        }
        if (targetDay === "2027-04-17") {
          var retIdx = destArr.indexOf("d6-ots-return");
          var apIdx = destArr.indexOf("d6-naha-airport");
          var flIdx = destArr.indexOf("d6-flight-home");
          if (retIdx >= 0) maxIdx = Math.min(maxIdx, retIdx);
          else if (apIdx >= 0) maxIdx = Math.min(maxIdx, apIdx);
          else if (flIdx >= 0) maxIdx = Math.min(maxIdx, flIdx);
        }
        if (minIdx > maxIdx) minIdx = maxIdx;
        var insertIdx = maxIdx;
        if (tp.inTrip && targetDay === tp.today) {
          // 1. Floor minIdx strictly AFTER all visited stops and all already-ended stops today.
          destStops.forEach(function (st, idx) {
            if (hasVisitRecord(st) || isStopPastByClock(st)) {
              minIdx = Math.max(minIdx, idx + 1);
            }
          });
          if (minIdx > maxIdx) minIdx = maxIdx;
          // 2. Starting at minIdx, avoid colliding into an imminent fixed/deadline stop
          //    (e.g. moving a stop into 4/14 at 14:35 skips past the 14:40/14:50 glass boat).
          var moveDur = Math.max(15, effectiveDurationOf(stop) || 45);
          insertIdx = minIdx;
          while (insertIdx < maxIdx) {
            var nextActiveIdx = -1;
            for (var ni = insertIdx; ni < maxIdx; ni++) {
              if (!isSkipped(destStops[ni])) { nextActiveIdx = ni; break; }
            }
            if (nextActiveIdx < 0) break;
            var nextActive = destStops[nextActiveIdx];
            var isLockedAhead = nextActive.fixed || (nextActive.deadlineMin != null && !isStopMoved(nextActive));
            if (!isLockedAhead) break;
            var prevActive = null;
            for (var pi = insertIdx - 1; pi >= 0; pi--) {
              if (!isSkipped(destStops[pi])) { prevActive = destStops[pi]; break; }
            }
            var availStart = nowMin;
            if (prevActive && !isStopPastByClock(prevActive)) {
              var pSc = preSched && preSched[prevActive.id];
              var pEnd = pSc ? pSc.chainEnd : (prevActive.endMin != null ? prevActive.endMin : prevActive.startMin);
              availStart = Math.max(nowMin, pEnd + travelBetween(prevActive, stop).min);
            }
            var limit = nextActive.deadlineMin != null ? nextActive.deadlineMin : nextActive.startMin;
            if (availStart + moveDur + travelBetween(stop, nextActive).min > limit) {
              insertIdx = nextActiveIdx + 1;
            } else {
              break;
            }
          }
          setMoveFloor(stop.id, targetDay, nowMin);
        } else {
          clearMoveFloor(stop.id);
          // Pre-trip or future day: slot right before the evening hotel return / check-in / car return.
          for (var j = minIdx; j < destStops.length; j++) {
            if (EVENING_ANCHOR_IDS[destStops[j].id]) { insertIdx = j; break; }
          }
        }
        insertIdx = Math.max(minIdx, Math.min(maxIdx, insertIdx));
        destArr.splice(insertIdx, 0, stop.id);
        map[targetDay] = destArr;
        var skipMap = ui.simEnabled ? ui.simSkipped : store.skipped;
        if (skipMap[stop.id]) delete skipMap[stop.id];
        if (!fromPocket) {
          var oldD = delayOf(fromDay);
          if (oldD && oldD.anchorId === stop.id) {
            if (ui.simEnabled) delete ui.simDelays[fromDay];
            else delete store.delays[fromDay];
          }
        }
        commitDayOrder(map);
        ui.day = targetDay;
        ui.openDelayId = null;
        ui.openMoveId = stop.id;
        if (fromPocket) ui.pocketOpen = false;
        ui.planNotice = sameDayRescue
          ? ("已將原略過的「" + stop.title + "」補排到今天稍後（第 " + (insertIdx + 1) + " 站，不早於現在 " + fmt(nowMin) + "）；可用「↑／↓」微調順序。")
          : ("已將「" + stop.title + "」從 " + (fromPocket ? "待排口袋" : fromDay.slice(5).replace("-", "/")) +
             (wasSkipped ? "（原略過）" : "") + " 排入 " + targetDay.slice(5).replace("-", "/") +
             (tp.inTrip && targetDay === tp.today ? "（今天）" : "") +
             " 第 " + (insertIdx + 1) + " 站；可直接使用「↑／↓」微調順序。");
        return true;
      }
      function restoreStopToOriginalDay(stopId) {
        var stop = stopById(stopId);
        var fromPocket = isInPocket(stop);
        if (!stop || stop.custom || (!isStopMoved(stop) && !fromPocket) || hasVisitRecord(stop)) return false;
        if (!fromPocket && isStopPastByClock(stop) && !isSkipped(stop)) return false;
        var fromDay = fromPocket ? "pocket" : stopDayOf(stop);
        var origDay = stop.day;
        var tp = tripPhase();
        var origEndMin = stop.endMin != null ? stop.endMin : stop.startMin;
        var origEndMs = Date.parse(origDay + "T00:00:00+09:00") + origEndMin * 60000;
        var origIsPast = isPastDay(origDay) || (tp.inTrip && origDay === tp.today && origEndMs <= nowMs());
        var map = snapshotDayOrderIds();
        if (fromPocket) {
          var nextPkt = activePocket().filter(function (id) { return id !== stop.id; });
          if (ui.simEnabled) ui.simPocket = nextPkt;
          else store.pocket = nextPkt;
        } else {
          map[fromDay] = (map[fromDay] || []).filter(function (id) { return id !== stop.id; });
        }
        var origArr = (map[origDay] || []).filter(function (id) { return id !== stop.id; });
        var insertIdx = origArr.length;
        for (var i = 0; i < origArr.length; i++) {
          var st = stopById(origArr[i]);
          if (st && st.day === origDay && st.sort > stop.sort) { insertIdx = i; break; }
        }
        origArr.splice(insertIdx, 0, stop.id);
        map[origDay] = origArr;
        clearMoveFloor(stop.id);
        if (origIsPast) {
          var skipMap = ui.simEnabled ? ui.simSkipped : store.skipped;
          skipMap[stop.id] = true;
        }
        var oldD = delayOf(fromDay);
        if (oldD && oldD.anchorId === stop.id) {
          if (ui.simEnabled) delete ui.simDelays[fromDay];
          else delete store.delays[fromDay];
        }
        commitDayOrder(map);
        ui.openDelayId = null;
        ui.openMoveId = null;
        ui.planNotice = origIsPast
          ? ("已將「" + stop.title + "」退回原定 " + origDay.slice(5).replace("-", "/") + " 並恢復「略過」狀態。")
          : ("已將「" + stop.title + "」移回原定日期（" + origDay.slice(5).replace("-", "/") + "）。");
        return true;
      }
      function reorderStopInDay(stopId, delta) {
        var stop = stopById(stopId);
        if (!stop || !canReorderStop(stop, delta)) return false;
        var d = stopDayOf(stop);
        var tp = tripPhase();
        var map = snapshotDayOrderIds();
        var arr = (map[d] || []).slice();
        var idx = arr.indexOf(stop.id);
        var nextIdx = idx + delta;
        arr.splice(idx, 1);
        arr.splice(nextIdx, 0, stop.id);
        map[d] = arr;
        if (tp.inTrip && d === tp.today) {
          setMoveFloor(stop.id, d, nowJstMinOf());
        }
        commitDayOrder(map);
        return true;
      }
      // Dynamic offline travel time between any two stops:
      // exact travelMin if originally consecutive on the same day,
      // otherwise Okinawa Haversine road-tortuosity estimate.
      function travelBetween(a, b) {
        if (!a || !b) return { min: 0, estimated: false, km: null };
        var km = distKm(a, b);
        if (a.day === b.day && b.seq === a.seq + 1 && a.travelMin != null) {
          return { min: a.travelMin, estimated: false, km: km };
        }
        if (km == null) return { min: a.travelMin != null ? a.travelMin : 15, estimated: true, km: null };
        if (km < 0.05) return { min: 0, estimated: true, km: km };
        if (km <= 0.2) return { min: Math.max(2, Math.round(km * 1000 / 70)), estimated: true, km: km };
        var roadKm = km * 1.35;
        var speedKmh = km < 5 ? 24 : km < 20 ? 34 : 46;
        var estMin = Math.max(5, Math.round((roadKm / speedKmh) * 60));
        return { min: estMin, estimated: true, km: km };
      }
      function delayOf(day) {
        if (ui.simEnabled) return ui.simDelays[day] || { fromSort: 0, offsetMin: 0, anchorId: null };
        return store.delays[day] || { fromSort: 0, offsetMin: 0, anchorId: null };
      }
      function isSkipped(stop) {
        return !!(ui.simEnabled ? ui.simSkipped[stop.id] : store.skipped[stop.id]);
      }
      function hasVisitRecord(stop) {
        if (!stop) return false;
        var v = visitOf(stop);
        return !!(v && (v.arrivedAt || v.departedAt));
      }
      function canSkipStop(stop) {
        if (!stop || stop.anchored) return false;
        if (hasVisitRecord(stop)) return false;
        return true;
      }
      function stopPlannedDuration(stop) {
        return effectiveDurationOf(stop);
      }
      // Actual arrival/departure minutes (JST) for a stop, verified against
      // the stop's effective day so wrong-day timestamps never corrupt a day.
      function actualMinOf(stop, forDay) {
        var v = visitOf(stop);
        var expectDay = forDay || stopDayOf(stop);
        function toMinOf(ms) {
          if (!ms) return null;
          if (expectDay && geoJstDay(ms) !== expectDay) return null;
          var d = new Date(ms + 9 * 3600000);
          return d.getUTCHours() * 60 + d.getUTCMinutes();
        }
        return {
          arrival: v ? toMinOf(v.arrivedAt) : null,
          departure: v ? toMinOf(v.departedAt) : null
        };
      }
      // Ripple (連鎖推算) schedule for one day: supports skipped stops,
      // reordered stops, and cross-day moved stops with dynamic travel times.
      function scheduleForDay(day, delayOverride, skippedOverride) {
        if (!delayOverride && !skippedOverride && schedCache[day]) return schedCache[day];
        var stops = dayStops(day);
        var delay = delayOverride || delayOf(day);
        var out = {};
        var prevEnd = null, prevStop = null, skipSaving = 0;
        var offsetActive = !!(delay && delay.offsetMin);
        var anchorIdx = -1;
        if (offsetActive) {
          if (delay.anchorId) {
            for (var ai = 0; ai < stops.length; ai++) {
              if (stops[ai].id === delay.anchorId) { anchorIdx = ai; break; }
            }
          }
          if (anchorIdx < 0 && delay.fromSort != null) {
            for (var aj = 0; aj < stops.length; aj++) {
              if (stops[aj].sort === delay.fromSort && stops[aj].day === day) { anchorIdx = aj; break; }
            }
          }
          if (anchorIdx < 0) offsetActive = false;
        }
        // Precompute original-day sequence inversion flags so reordered stops on the
        // same day flow continuously instead of freezing at their old startMin.
        var minFutureOrigSort = new Array(stops.length);
        var runningMinSort = 999999;
        var origDayFirstStart = null;
        for (var ri = stops.length - 1; ri >= 0; ri--) {
          minFutureOrigSort[ri] = runningMinSort;
          var rs = stops[ri];
          var rSkip = skippedOverride ? !!skippedOverride[rs.id] : isSkipped(rs);
          if (!rSkip && !rs.custom && rs.day === day) {
            if (rs.sort < runningMinSort) runningMinSort = rs.sort;
            if (origDayFirstStart == null || rs.startMin < origDayFirstStart) origDayFirstStart = rs.startMin;
          }
        }
        var tpSched = tripPhase();
        var isTodaySched = tpSched.inTrip && day === tpSched.today;
        var nowMinSched = isTodaySched ? nowJstMinOf() : null;
        var maxOrigSortSeen = -1;
        stops.forEach(function (s, idx) {
          var isCustomStop = !!s.custom;
          var isMovedHere = !isCustomStop && s.day !== day;
          var effDur = effectiveDurationOf(s);
          var duration = (isMovedHere || isCustomStop) ? Math.max(15, effDur || 45) : effDur;
          var plannedEndBase = s.endMin != null ? s.endMin : s.startMin;
          var skipped = skippedOverride ? !!skippedOverride[s.id] : isSkipped(s);
          var actual = actualMinOf(s, day);
          if (skipped) {
            out[s.id] = {
              start: s.startMin, end: plannedEndBase,
              shiftStart: 0, shiftEnd: 0, earliestArrival: null,
              chainEnd: prevEnd != null ? prevEnd : plannedEndBase,
              skipped: true, isMoved: isMovedHere, isReordered: false, duration: duration
            };
            if (!isMovedHere && !isCustomStop) skipSaving += duration + (s.travelMin || 0);
            return;
          }
          var isReordered = !isMovedHere && !isCustomStop && !s.fixed &&
            (s.sort < maxOrigSortSeen || s.sort > minFutureOrigSort[idx]);
          var flowDynamic = isMovedHere || isReordered || isCustomStop;
          if (!isMovedHere && !isCustomStop && s.sort > maxOrigSortSeen) maxOrigSortSeen = s.sort;
          var segTravel = prevStop ? travelBetween(prevStop, s).min : 0;
          var earliest = prevEnd == null ? null : prevEnd + segTravel;
          var isAnchor = offsetActive && idx === anchorIdx;
          var afterAnchor = offsetActive && idx > anchorIdx;
          var start;
          if (s.fixed && !isMovedHere) {
            start = s.startMin;
            skipSaving = 0; // fixed stop resets accumulated skip savings
          } else if (actual.arrival != null) {
            start = actual.arrival;
          } else if (isCustomStop && s.fixedStartMin != null) {
            var cFloor = moveFloorOf(s.id, day);
            start = s.fixedStartMin;
            if (earliest != null) start = Math.max(start, earliest);
            if (cFloor != null) start = Math.max(start, cFloor);
          } else if (flowDynamic) {
            var floorMin = moveFloorOf(s.id, day);
            if (earliest != null) {
              start = floorMin != null ? Math.max(earliest, floorMin) : earliest;
            } else if (origDayFirstStart != null) {
              start = floorMin != null ? Math.max(origDayFirstStart, floorMin) : origDayFirstStart;
            } else {
              var nextOrig = null;
              for (var ni = idx + 1; ni < stops.length; ni++) {
                if (!stops[ni].custom && stops[ni].day === day && !isSkipped(stops[ni])) { nextOrig = stops[ni]; break; }
              }
              var fbStart = nextOrig ? Math.max(420, nextOrig.startMin - duration - travelBetween(s, nextOrig).min) : s.startMin;
              start = floorMin != null ? Math.max(fbStart, floorMin) : fbStart;
            }
          } else {
            var planned = s.startMin - skipSaving;
            if (isTodaySched && skipSaving > 0 && s.startMin > nowMinSched) {
              planned = Math.max(nowMinSched, planned);
            }
            if (isAnchor && s.endMin == null) {
              var targetStart = planned + delay.offsetMin;
              start = delay.offsetMin >= 0
                ? Math.max(targetStart, earliest != null ? earliest : targetStart)
                : (earliest != null ? Math.max(targetStart, Math.min(planned, earliest)) : targetStart);
            } else if (afterAnchor && delay.offsetMin < 0) {
              var pulled = planned + delay.offsetMin;
              start = earliest != null
                ? Math.min(planned, Math.max(pulled, earliest))
                : pulled;
            } else {
              start = earliest != null ? Math.max(planned, earliest) : planned;
            }
          }
          var projectedEnd = start + duration;
          if (isAnchor && (s.endMin != null || flowDynamic)) {
            if (s.fixed) {
              if (delay.offsetMin > 0) projectedEnd = plannedEndBase + delay.offsetMin;
            } else if (flowDynamic) {
              projectedEnd = Math.max(start, start + duration + delay.offsetMin);
            } else {
              var targetEnd = plannedEndBase - skipSaving + delay.offsetMin;
              projectedEnd = delay.offsetMin >= 0
                ? Math.max(start + duration, targetEnd)
                : Math.max(start, targetEnd);
            }
          }
          var end = (actual.departure != null && actual.departure >= start)
            ? actual.departure : projectedEnd;
          var chainEnd = actual.departure != null ? actual.departure : end;
          if (s.fixed && !isMovedHere) {
            offsetActive = false;
            skipSaving = 0;
          }
          out[s.id] = {
            start: start, end: end,
            shiftStart: isMovedHere ? 0 : (start - s.startMin),
            shiftEnd: isMovedHere ? (isAnchor ? delay.offsetMin : 0) : (end - plannedEndBase),
            earliestArrival: earliest, chainEnd: chainEnd, skipped: false,
            isMoved: isMovedHere, isReordered: isReordered, duration: duration
          };
          prevEnd = chainEnd;
          prevStop = s;
        });
        if (!delayOverride && !skippedOverride) schedCache[day] = out;
        return out;
      }
      function schedOf(stop) {
        var d = stopDayOf(stop);
        return scheduleForDay(d)[stop.id] ||
          { start: stop.startMin, end: stop.endMin != null ? stop.endMin : stop.startMin, shiftStart: 0, shiftEnd: 0, skipped: false, isMoved: false, duration: stopPlannedDuration(stop) };
      }
      function adjOf(stop) { return schedOf(stop).shiftStart; }
      function adjEndOf(stop) { return schedOf(stop).shiftEnd; }
      // Would a delay anchored at `stop` change any later stop (or break
      // a fixed/deadline time)? Used to avoid prompting when slack absorbs it.
      function delayHasImpact(stop, offsetMin) {
        var d = stopDayOf(stop);
        var stops = dayStops(d);
        var pos = stopPosOf(stop);
        var withDelay = scheduleForDay(d,
          { anchorId: stop.id, fromSort: stop.sort, offsetMin: offsetMin });
        for (var i = pos + 1; i < stops.length; i++) {
          var s = stops[i];
          if (withDelay[s.id] && withDelay[s.id].shiftStart !== 0) return true;
          if (s.fixed || s.deadlineMin != null) {
            var limit = s.deadlineMin != null ? s.deadlineMin : s.startMin;
            var arrive = withDelay[s.id] ? withDelay[s.id].earliestArrival : null;
            if (arrive != null && arrive > limit) return true;
            if (s.fixed) return false; // fixed stop absorbs the rest
          }
        }
        return false;
      }
      // Built-in fallback (Frankfurter reference rate, 2026-12-15) so the
      // converter and expense totals always work, even if every online
      // source is unreachable (offline, blocked network, Safari quirks).
      // A successful online update or a manual rate replaces it.
      var DEFAULT_RATE = { rate: 0.20458, date: "2026-12-15", source: "default" };
      function currentRate() {
        if (store.manualRate && store.manualRate.rate > 0)
          return { rate: store.manualRate.rate, date: store.manualRate.date, source: "manual" };
        if (store.rate && store.rate.rate > 0)
          return { rate: store.rate.rate, date: store.rate.date, source: store.rate.source || "frankfurter" };
        return { rate: DEFAULT_RATE.rate, date: DEFAULT_RATE.date, source: "default" };
      }
      function toTwd(amount) {
        var r = currentRate().rate;
        return r ? Math.round(amount * r) : null;
      }
      function twdText(n) {
        var t = toTwd(n);
        return t == null ? "" : " ≈ NT$" + t.toLocaleString();
      }
      // Each expense locks the rate at entry time, so later rate moves do
      // not rewrite history (cash vs card reconciliation stays stable).
      function expenseTwd(e) {
        var r = (e && e.rateJpyToTwd > 0) ? e.rateJpyToTwd : currentRate().rate;
        return r ? Math.round(e.amountJpy * r) : null;
      }
      function expenseTwdText(e) {
        var v = expenseTwd(e);
        return v == null ? "" : " ≈ NT$" + v.toLocaleString();
      }
      function expensesTwd(list) {
        var sum = 0, any = false;
        (list || []).forEach(function (e) {
          var v = expenseTwd(e);
          if (v != null) { sum += v; any = true; }
        });
        return any ? sum : null;
      }
      function expensesTwdText(list) {
        var v = expensesTwd(list);
        return v == null ? "" : " ≈ NT$" + v.toLocaleString();
      }
      function paymentTotals(list) {
        var out = { "現金": 0, "刷卡": 0 };
        (list || []).forEach(function (e) {
          var p = e.payment === "刷卡" ? "刷卡" : "現金";
          out[p] += e.amountJpy || 0;
        });
        return out;
      }
      function stopTotal(id) {
        return store.expenses.filter(function (e) { return e.stopId === id; })
          .reduce(function (a, e) { return a + e.amountJpy; }, 0);
      }
      // ---- per-stop wishlist （我的清單）, this device only ----
      function wishItems(stopId) {
        var list = store.wishlist[String(stopId)];
        return Array.isArray(list) ? list : [];
      }
      function wishProgress(stopId) {
        var list = wishItems(stopId);
        return {
          done: list.filter(function (w) { return w.done; }).length,
          total: list.length
        };
      }
      function wishKey(stopId, catKey) { return String(stopId) + "|" + catKey; }
      function wishCatLabel(key) {
        var c = WISH_CATS.filter(function (x) { return x.key === key; })[0];
        return c ? c.label : key;
      }
      function wishItemLabel(w) { return (w && w.text) ? w.text : "（只有照片）"; }
      function wishZoomTitle(item) {
        var firstLine = wishItemLabel(item).split(/\r?\n/)[0].trim();
        return firstLine.length > 24 ? firstLine.slice(0, 24) + "…" : firstLine;
      }
      function wishCountMeta(rawText) {
        var len = String(rawText == null ? "" : rawText).trim().length;
        var cls = "wish-char-count" + (len > WISH_TEXT_MAX ? " is-over" : len >= 850 ? " is-near" : "");
        var text = len + " / " + WISH_TEXT_MAX + " 字";
        if (len > WISH_TEXT_MAX) text += "（超過 " + (len - WISH_TEXT_MAX) + " 字）";
        return { len: len, cls: cls, text: text, over: len > WISH_TEXT_MAX };
      }
      function resizeWishTextarea(ta) {
        if (!ta) return;
        ta.style.height = "auto";
        var next = Math.min(180, Math.max(68, ta.scrollHeight || 68));
        ta.style.height = next + "px";
      }
      function syncWishEditViewport() {
        var backdrop = document.querySelector(".wish-edit-backdrop");
        if (!backdrop) return;
        var vv = window.visualViewport;
        if (vv) {
          backdrop.style.setProperty("--vvh", Math.max(200, Math.round(vv.height)) + "px");
          backdrop.style.setProperty("--vvtop", Math.max(0, Math.round(vv.offsetTop)) + "px");
        } else {
          backdrop.style.removeProperty("--vvh");
          backdrop.style.removeProperty("--vvtop");
        }
      }
      function syncWishTextClamps() {
        if (ui.tab !== "plan" || ui.openListId == null) return;
        app.querySelectorAll("[data-wish-text]").forEach(function (el) {
          var id = el.getAttribute("data-wish-text");
          var btn = app.querySelector('[data-wish-expand="' + id + '"]');
          if (!btn) return;
          var metaRow = btn.closest ? btn.closest(".wish-item-meta") : null;
          var expanded = !!ui.wishExpanded[id];
          var cs = window.getComputedStyle(el);
          var lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.55) || 24;
          var threshold = lh * 3 + 4;
          var overflows;
          if (expanded) {
            el.classList.remove("is-clamped");
            var fullH = el.getBoundingClientRect().height;
            overflows = fullH > threshold;
            if (!overflows) delete ui.wishExpanded[id];
            btn.hidden = !overflows;
            btn.textContent = "收起 ▴";
            btn.setAttribute("aria-expanded", "true");
          } else {
            el.classList.add("is-clamped");
            var clampedH = el.getBoundingClientRect().height;
            el.classList.remove("is-clamped");
            var natH = el.getBoundingClientRect().height;
            el.classList.add("is-clamped");
            overflows = (natH > clampedH + 2) || (natH > threshold);
            btn.hidden = !overflows;
            btn.textContent = "展開全文 ▾";
            btn.setAttribute("aria-expanded", "false");
          }
          if (metaRow) {
            var hasBadge = !!metaRow.querySelector(".wish-photo-count");
            metaRow.hidden = (!overflows && !hasBadge);
          }
        });
      }
      function renderWishEditModal() {
        var ew = ui.editingWish;
        if (!ew || ui.simEnabled) return "";
        var stopId = ew.stopId || ui.openListId;
        var item = wishItems(stopId).filter(function (w) { return w.id === ew.id; })[0];
        if (!item) return "";
        var pids = wishPhotoIdsOf(item);
        var cm = wishCountMeta(ew.text);
        var errText = ew.err || (cm.over ? ("已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + cm.len + " 字），請刪減 " + (cm.len - WISH_TEXT_MAX) + " 字後再儲存。") : "");
        var catLbl = wishCatLabel(ew.cat || item.cat);
        var html = '<div class="wish-edit-backdrop" data-wish-edit-backdrop="1">';
        html += '<div class="wish-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="wish-edit-title">';
        html += '<div class="wish-edit-head">' +
          '<div class="wish-edit-head-text">' +
          '<h2 id="wish-edit-title">編輯「' + esc(catLbl) + '」文字</h2>' +
          '<span id="wish-edit-count" class="' + cm.cls + '" aria-live="polite">' + esc(cm.text) + '</span>' +
          '</div>' +
          '<button type="button" class="map-detail-close" data-wish-cancel="1" aria-label="關閉編輯視窗">✕</button>' +
          '</div>';
        if (pids.length) {
          html += '<div class="wish-edit-refs">' +
            '<span class="tiny dim" style="font-weight:700;flex-shrink:0">參考照片</span>' +
            '<div class="wish-edit-ref-list">';
          pids.forEach(function (pid, pi) {
            var ph = wishPhotoCache[pid];
            if (ph) {
              html += '<button type="button" class="wish-edit-ref-btn" data-wish-photo-zoom="' + item.id +
                '" data-wish-stop-id="' + esc(stopId) + '" data-wish-photo-idx="' + pi +
                '" aria-label="預覽參考照片 ' + (pi + 1) + "/" + pids.length + '">' +
                '<img src="' + esc(photoThumbUrl(ph)) + '" alt="參考照片 ' + (pi + 1) + '"></button>';
            } else {
              html += '<span class="wish-edit-ref-ph">缺圖</span>';
            }
          });
          html += '</div></div>';
        }
        html += '<textarea class="input wish-edit-textarea" id="wish-edit-input" ' +
          'placeholder="' + (pids.length ? "文字可留空，只留照片；可按 Enter 換行分段" : "輸入清單文字；可按 Enter 換行分段") + '" ' +
          'aria-label="編輯清單文字">' + esc(ew.text) + '</textarea>';
        html += '<p id="wish-edit-err" class="wish-error wish-edit-err" role="alert"' +
          (errText ? "" : " hidden") + '>' + (errText ? ("⚠ " + esc(errText)) : "") + '</p>';
        html += '<div id="wish-edit-discard" class="wish-edit-discard" role="alert"' +
          (ew.confirmDiscard ? "" : " hidden") + '>' +
          '<span>尚未儲存變更，要放棄這次修改嗎？</span>' +
          '<div class="wish-edit-discard-btns">' +
          '<button type="button" class="wish-mini" data-wish-discard-keep="1">繼續編輯</button>' +
          '<button type="button" class="wish-mini danger" data-wish-discard-yes="1">放棄修改</button>' +
          '</div></div>';
        html += '<div class="wish-edit-foot">' +
          '<button type="button" class="btn" data-wish-cancel="1">取消</button>' +
          '<button type="button" class="btn primary" data-wish-save="1"' + (cm.over ? " disabled" : "") + '>儲存</button>' +
          '</div>';
        html += '</div></div>';
        return html;
      }
      function expNoteCountMeta(rawText) {
        var maxLen = 500;
        var len = String(rawText == null ? "" : rawText).trim().length;
        var cls = "wish-char-count" + (len > maxLen ? " is-over" : len >= 420 ? " is-near" : "");
        var text = len + " / " + maxLen + " 字" + (len > maxLen ? ("（超過 " + (len - maxLen) + " 字）") : "");
        return { len: len, cls: cls, text: text, over: len > maxLen };
      }
      function syncNoteTextClamps() {
        if (ui.tab !== "plan" && ui.tab !== "map") return;
        app.querySelectorAll("[data-note-text]").forEach(function (el) {
          var key = el.getAttribute("data-note-text");
          var btn = app.querySelector('[data-note-expand="' + key + '"]');
          if (!btn) return;
          var expanded = !!ui.noteExpanded[key];
          var cs = window.getComputedStyle(el);
          var lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.65) || 24;
          var threshold = lh * 3 + 4;
          var overflows;
          if (expanded) {
            el.classList.remove("is-clamped");
            var fullH = el.getBoundingClientRect().height;
            overflows = fullH > threshold;
            if (!overflows) delete ui.noteExpanded[key];
            btn.hidden = !overflows;
            btn.textContent = "收起 ▴";
            btn.setAttribute("aria-expanded", "true");
          } else {
            el.classList.add("is-clamped");
            var clampedH = el.getBoundingClientRect().height;
            el.classList.remove("is-clamped");
            var natH = el.getBoundingClientRect().height;
            el.classList.add("is-clamped");
            overflows = (natH > clampedH + 2) || (natH > threshold);
            btn.hidden = !overflows;
            btn.textContent = "展開全文 ▾";
            btn.setAttribute("aria-expanded", "false");
          }
        });
      }
      function renderStopNoteEditModal() {
        var en = ui.editingNote;
        if (!en || ui.simEnabled) return "";
        var stop = stopById(en.stopId);
        if (!stop) return "";
        var cm = wishCountMeta(en.text);
        var errText = en.err || (cm.over ? ("已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + cm.len + " 字），請刪減 " + (cm.len - WISH_TEXT_MAX) + " 字後再儲存。") : "");
        var canRestoreOrig = !stop.custom && (String(stop.notes || "").trim() !== String(en.text || "").trim());
        var html = '<div class="wish-edit-backdrop" data-note-edit-backdrop="1">';
        html += '<div class="wish-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="note-edit-title">';
        html += '<div class="wish-edit-head">' +
          '<div class="wish-edit-head-text">' +
          '<h2 id="note-edit-title">編輯「' + esc(stop.title) + '」備註</h2>' +
          '<span id="note-edit-count" class="' + cm.cls + '" aria-live="polite">' + esc(cm.text) + '</span>' +
          '</div>' +
          '<button type="button" class="map-detail-close" data-note-cancel="1" aria-label="關閉備註編輯視窗">✕</button>' +
          '</div>';
        if (!stop.custom) {
          html += '<div class="note-edit-orig-bar">' +
            '<span class="tiny dim" style="font-weight:700">僅更新此手機備註，不改動原行程檔</span>' +
            '<button type="button" class="wish-mini" id="note-edit-restore-btn" data-note-restore-modal="1"' +
            (canRestoreOrig ? "" : " hidden") + '>恢復原定說明</button></div>';
        }
        html += '<textarea class="input wish-edit-textarea" id="note-edit-input" ' +
          'placeholder="輸入這一站的行程說明、注意事項或攻略；可按 Enter 換行分段（最多 ' + WISH_TEXT_MAX + ' 字）" ' +
          'aria-label="編輯行程備註">' + esc(en.text) + '</textarea>';
        html += '<p id="note-edit-err" class="wish-error wish-edit-err" role="alert"' +
          (errText ? "" : " hidden") + '>' + (errText ? ("⚠ " + esc(errText)) : "") + '</p>';
        html += '<div id="note-edit-discard" class="wish-edit-discard" role="alert"' +
          (en.confirmDiscard ? "" : " hidden") + '>' +
          '<span>尚未儲存變更，要放棄這次修改嗎？</span>' +
          '<div class="wish-edit-discard-btns">' +
          '<button type="button" class="wish-mini" data-note-discard-keep="1">繼續編輯</button>' +
          '<button type="button" class="wish-mini danger" data-note-discard-yes="1">放棄修改</button>' +
          '</div></div>';
        html += '<div class="wish-edit-foot">' +
          '<button type="button" class="btn" data-note-cancel="1">取消</button>' +
          '<button type="button" class="btn primary" data-note-save="1"' + (cm.over ? " disabled" : "") + '>儲存</button>' +
          '</div>';
        html += '</div></div>';
        return html;
      }
      function wishPhotoIdsOf(w) {
        if (!w || typeof w !== "object") return [];
        var out = [], seen = {};
        if (Array.isArray(w.photoIds)) {
          w.photoIds.forEach(function (pid) {
            if (typeof pid === "string" && pid && !seen[pid]) { seen[pid] = true; out.push(pid); }
          });
        }
        if (typeof w.photoId === "string" && w.photoId && !seen[w.photoId]) {
          seen[w.photoId] = true; out.push(w.photoId);
        }
        return out;
      }
      function setWishPhotoIds(w, ids) {
        var out = [], seen = {};
        (ids || []).forEach(function (pid) {
          if (typeof pid === "string" && pid && !seen[pid]) { seen[pid] = true; out.push(pid); }
        });
        w.photoIds = out;
        w.photoId = out[0] || null;
        return out;
      }

      // ---- checklist photos: Blobs in IndexedDB only ----
      // Canvas re-encode strips EXIF/GPS. Photos (checklist, own/review
      // via checklist, and picked-but-not-added drafts) are stored ONLY
      // as Blobs in IndexedDB, whose quota is far larger than
      // localStorage's ~5MB. localStorage keeps text + tiny metadata
      // (photo ids live in the wishlist items; last-backup date in
      // STORAGE_META_KEY) and NO photo bytes. The previous dual-store
      // design kept a mid-size copy in localStorage; that copy filled
      // the text quota and silently broke saving (2026-12-16), so it
      // is migrated into IndexedDB on open and then deleted. The
      // insurance copy is the exported JSON backup (full photos),
      // restorable via 匯入還原 into IndexedDB.
      var wishPhotoCache = {};   // id -> {full, thumb (object URLs), fullBlob, thumbBlob, w, h, stopId, createdAt}
      var wishPhotosLoaded = false;    // a load attempt has finished
      var wishPhotoLoadOk = false;     // IndexedDB read actually succeeded
      var wishPhotoLoadState = "idle"; // idle|loading|loaded|error
      var wishPhotoLoadPromise = null;
      var wishPhotoDbPromise = null;
      var filePickerTimer = null;
      function markFilePickerOpen(on) {
        if (filePickerTimer) { clearTimeout(filePickerTimer); filePickerTimer = null; }
        ui.filePickerOpen = !!on;
        if (on) {
          filePickerTimer = setTimeout(function () {
            ui.filePickerOpen = false;
            filePickerTimer = null;
          }, 120000);
        }
      }
      var wishStoragePersisted = null; // null = unknown yet
      var photoMigration = { pending: 0, done: false, error: false };
      var storageEstimate = { usage: null, quota: null, at: 0, error: false, loading: false, cacheBytes: null, cacheCount: 0, cacheNamedCount: 0 };
      // Last-backup record, same shape as the MVP version's LastBackup.
      var storageMeta = { lastBackup: null, photoMigratedAt: null };
      try {
        var rawMeta = window.localStorage.getItem(STORAGE_META_KEY);
        if (rawMeta) {
          var parsedMeta = JSON.parse(rawMeta);
          if (parsedMeta && typeof parsedMeta === "object") {
            if (parsedMeta.lastBackup && typeof parsedMeta.lastBackup === "object" &&
                typeof parsedMeta.lastBackup.at === "number") {
              storageMeta.lastBackup = parsedMeta.lastBackup;
            } else if (typeof parsedMeta.lastBackupAt === "number") {
              // Migrate the pre-alignment record shape.
              storageMeta.lastBackup = {
                at: parsedMeta.lastBackupAt,
                kind: parsedMeta.lastBackupKind === "json" ? "json" : "zip",
                stops: STOPS.length, expenses: 0, checklist: 0,
                photos: typeof parsedMeta.lastBackupPhotoCount === "number"
                  ? parsedMeta.lastBackupPhotoCount : 0,
                checklistPhotos: 0, failedPhotos: 0
              };
            }
            if (typeof parsedMeta.photoMigratedAt === "number")
              storageMeta.photoMigratedAt = parsedMeta.photoMigratedAt;
          }
        }
      } catch (e) {}
      function saveStorageMeta() {
        try { window.localStorage.setItem(STORAGE_META_KEY, JSON.stringify(storageMeta)); }
        catch (e) {}
      }
      function wishPhotoNewId() {
        return "wp-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
      }
      function requestPersistentStorage() {
        try {
          if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(null);
          var p = navigator.storage.persisted
            ? navigator.storage.persisted() : Promise.resolve(false);
          return p.then(function (already) {
            if (already) return true;
            return navigator.storage.persist();
          }).then(function (granted) {
            if (typeof granted === "boolean") wishStoragePersisted = granted;
            // No manual 申請儲存保護 button: this runs automatically on
            // open and after photo writes; only the status line in the
            // 備份 tab shows the result.
            if (ui.tab === "backup") renderKeepScroll();
            return wishStoragePersisted;
          }).catch(function () { return wishStoragePersisted; });
        } catch (e) { return Promise.resolve(null); }
      }
      function referencedPhotoIds() {
        var ref = {};
        Object.keys(store.wishlist || {}).forEach(function (sid) {
          (store.wishlist[sid] || []).forEach(function (w) {
            wishPhotoIdsOf(w).forEach(function (pid) { ref[pid] = sid; });
          });
        });
        (store.myPhotos || []).forEach(function (p) {
          if (p && p.photoId) ref[p.photoId] = p.stopId;
        });
        return ref;
      }
      // ---- 每站「我的照片」 (same feature as the MVP version) ----
      function myPhotosOf(stopId) {
        return (store.myPhotos || []).filter(function (p) { return p.stopId === stopId; });
      }
      function myPhotoCount(day) {
        if (!day) return (store.myPhotos || []).length;
        var ids = {};
        dayStops(day).forEach(function (s) { ids[s.id] = true; });
        return (store.myPhotos || []).filter(function (p) { return ids[p.stopId]; }).length;
      }
      function checklistPhotoCount() {
        var n = 0;
        Object.keys(store.wishlist || {}).forEach(function (sid) {
          (store.wishlist[sid] || []).forEach(function (w) { n += wishPhotoIdsOf(w).length; });
        });
        return n;
      }
      function checklistItemCount() {
        var n = 0;
        Object.keys(store.wishlist || {}).forEach(function (sid) {
          n += (store.wishlist[sid] || []).length;
        });
        return n;
      }
      // --- Blob helpers ---
      function dataUrlToBlob(u) {
        var comma = u.indexOf(",");
        var head = u.slice(0, comma);
        var mime = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
        var bin = atob(u.slice(comma + 1));
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      }
      function blobToDataUrl(blob) {
        return new Promise(function (resolve, reject) {
          var r = new FileReader();
          r.onload = function () { resolve(r.result); };
          r.onerror = function () { reject(r.error || new Error("read blob failed")); };
          r.readAsDataURL(blob);
        });
      }
      function toBlob(v) {
        if (!v) return null;
        if (typeof Blob !== "undefined" && v instanceof Blob) return v;
        if (typeof v === "string" && v.indexOf("data:image/") === 0) {
          try { return dataUrlToBlob(v); } catch (e) { return null; }
        }
        return null;
      }
      // Normalise any photo shape (new Blob entry, legacy IDB row with
      // data-URL strings, imported backup entry, legacy LS backup) into
      // a cache entry with object URLs for display + Blobs for storage.
      function normalizePhoto(photo, stopId) {
        if (!photo) return null;
        var fullBlob = toBlob(photo.fullBlob || photo.full);
        if (!fullBlob) return null;
        var thumbBlob = toBlob(photo.thumbBlob || photo.thumb) || fullBlob;
        return {
          full: URL.createObjectURL(fullBlob),
          thumb: thumbBlob === fullBlob ? null : URL.createObjectURL(thumbBlob),
          fullBlob: fullBlob, thumbBlob: thumbBlob,
          w: photo.w || null, h: photo.h || null,
          stopId: stopId || photo.stopId || null,
          createdAt: photo.createdAt || null
        };
      }
      function photoThumbUrl(ph) { return ph.thumb || ph.full; }
      function safeRevoke(url) {
        if (!url || url.indexOf("blob:") !== 0) return;
        if (ui.zoom && (ui.zoom.src === url || (Array.isArray(ui.zoom.gallery) && ui.zoom.gallery.indexOf(url) >= 0))) return;
        try { URL.revokeObjectURL(url); } catch (e) {}
      }
      function setWishPhotoCache(id, entry) {
        var old = wishPhotoCache[id];
        if (old && old !== entry) { safeRevoke(old.full); safeRevoke(old.thumb); }
        wishPhotoCache[id] = entry;
        return entry;
      }
      function photoBytes(ph) {
        if (!ph) return 0;
        var n = ph.fullBlob ? ph.fullBlob.size : 0;
        if (ph.thumbBlob && ph.thumbBlob !== ph.fullBlob) n += ph.thumbBlob.size;
        return n;
      }
      function fmtBytes(n) {
        if (n == null || !isFinite(n)) return "—";
        if (n < 1024) return n + " B";
        if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
        if (n < 1024 * 1024 * 1024) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
        return (n / 1073741824).toFixed(2) + " GB";
      }
      // --- legacy localStorage photo backups (migration source only) ---
      function readLegacyPhotoBackups() {
        try {
          var raw = window.localStorage.getItem(PHOTO_BACKUP_KEY);
          var map = raw ? JSON.parse(raw) : null;
          if (!map || typeof map !== "object" || Array.isArray(map)) return {};
          Object.keys(map).forEach(function (id) {
            var r = map[id];
            if (!r || typeof r.img !== "string" || r.img.indexOf("data:image/") !== 0)
              delete map[id];
          });
          return map;
        } catch (e) { return {}; }
      }
      function legacyPhotoBackupBytes() {
        try {
          var raw = window.localStorage.getItem(PHOTO_BACKUP_KEY);
          return raw ? new Blob([raw]).size : 0;
        } catch (e) { return 0; }
      }
      // --- IndexedDB (sole photo store) ---
      function wishPhotoDb() {
        if (wishPhotoDbPromise) return wishPhotoDbPromise;
        wishPhotoDbPromise = new Promise(function (resolve, reject) {
          if (!window.indexedDB) { reject(new Error("no indexedDB")); return; }
          var settled = false;
          var timer = setTimeout(function () {
            if (!settled) { settled = true; reject(new Error("indexedDB open timeout")); }
          }, 8000);
          var req;
          try { req = window.indexedDB.open("okinawa-github-photos", 1); }
          catch (e) { clearTimeout(timer); reject(e); return; }
          req.onupgradeneeded = function () {
            var db = req.result;
            if (!db.objectStoreNames.contains("photos"))
              db.createObjectStore("photos", { keyPath: "id" });
          };
          req.onsuccess = function () {
            if (settled) { try { req.result.close(); } catch (e) {} return; }
            settled = true;
            clearTimeout(timer);
            var db = req.result;
            db.onversionchange = function () {
              try { db.close(); } catch (e) {}
              wishPhotoDbPromise = null;
            };
            db.onclose = function () {
              wishPhotoDbPromise = null;
            };
            resolve(db);
          };
          req.onerror = function () {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(req.error || new Error("indexedDB open failed"));
            }
          };
          req.onblocked = function () {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(new Error("indexedDB blocked"));
            }
          };
        }).catch(function (e) {
          // Never cache a failed open: the next attempt must retry fresh.
          wishPhotoDbPromise = null;
          throw e;
        });
        return wishPhotoDbPromise;
      }
      function isQuotaError(err) {
        if (!err) return false;
        var name = String(err.name || "");
        var msg = String(err.message || "");
        return name === "QuotaExceededError" || /quota/i.test(name + " " + msg);
      }
      function wishPhotoIdb(mode, run, retried) {
        return wishPhotoDb().then(function (db) {
          return new Promise(function (resolve, reject) {
            var tx, req;
            try {
              tx = db.transaction("photos", mode);
              req = run(tx.objectStore("photos"));
            } catch (e) {
              try { db.close(); } catch (e2) {}
              wishPhotoDbPromise = null;
              reject(e);
              return;
            }
            tx.oncomplete = function () { resolve(req ? req.result : null); };
            tx.onerror = function () {
              var err = tx.error || (req && req.error) || new Error("indexedDB tx failed");
              if (!isQuotaError(err)) {
                try { db.close(); } catch (e2) {}
                wishPhotoDbPromise = null;
              }
              reject(err);
            };
            tx.onabort = function () {
              var err = tx.error || (req && req.error) || new Error("indexedDB tx aborted");
              if (!isQuotaError(err)) {
                try { db.close(); } catch (e2) {}
                wishPhotoDbPromise = null;
              }
              reject(err);
            };
          });
        }).catch(function (err) {
          // On iOS Safari, opening the native file picker or backgrounding
          // often invalidates the cached IDBDatabase handle; reopen fresh and retry once.
          if (!retried && !isQuotaError(err)) {
            wishPhotoDbPromise = null;
            return wishPhotoIdb(mode, run, true);
          }
          throw err;
        });
      }
      // Write one photo as Blobs and read it back in a fresh transaction:
      // resolve only when the stored bytes match. No localStorage copy.
      function wishPhotoPut(id, photo, stopId) {
        var entry = (photo && photo.fullBlob && photo.full &&
            photo.full.indexOf("blob:") === 0)
          ? photo : normalizePhoto(photo, stopId);
        if (!entry) return Promise.reject(new Error("photo data missing"));
        if (stopId) entry.stopId = stopId;
        if (!entry.createdAt) entry.createdAt = Date.now();
        entry.memoryOnly = true;
        setWishPhotoCache(id, entry);
        return wishPhotoIdb("readwrite", function (store) {
          return store.put({ id: id, fullBlob: entry.fullBlob, thumbBlob: entry.thumbBlob,
            w: entry.w, h: entry.h, stopId: entry.stopId || null,
            createdAt: entry.createdAt, bytes: photoBytes(entry) });
        }).then(function () {
          return wishPhotoIdb("readonly", function (store) { return store.get(id); });
        }).then(function (row) {
          if (!row || !row.fullBlob || row.fullBlob.size !== entry.fullBlob.size)
            throw new Error("indexedDB verify failed");
          entry.memoryOnly = false;
          // No Cache API photo copy: it shares the quota bucket with
          // IndexedDB, so it doubles the footprint and hastens the
          // eviction it was meant to survive (2026-12-16 field test:
          // photos and their Cache copies vanished together).
          // Legacy Cache copies are still read once on load, then
          // deleted to reclaim quota (cleanupLegacyPhotoCache).
          requestPersistentStorage();
          refreshStorageEstimate(false);
          return true;
        });
      }
      function wishPhotoDelete(id) {
        if (!id) return Promise.resolve();
        var old = wishPhotoCache[id];
        delete wishPhotoCache[id];
        if (old) { safeRevoke(old.full); safeRevoke(old.thumb); }
        // Also drop any not-yet-migrated legacy copy of the same photo.
        try {
          var map = readLegacyPhotoBackups();
          if (map[id]) {
            delete map[id];
            if (Object.keys(map).length)
              window.localStorage.setItem(PHOTO_BACKUP_KEY, JSON.stringify(map));
            else window.localStorage.removeItem(PHOTO_BACKUP_KEY);
          }
        } catch (e) {}
        return wishPhotoIdb("readwrite", function (store) { return store.delete(id); })
          .then(function () { refreshStorageEstimate(false); })
          .catch(function () {});
      }
      // Reclaim quota from previous versions: delete legacy Cache API
      // photo copies (already restored into IndexedDB above when
      // needed) and any other cache this origin holds (old asset
      // cache), keeping only the tiny text-state mirror cache.
      function cleanupLegacyPhotoCache() {
        // Only legacy share-version caches are removed. The service
        // worker's offline cache (okinawa-github-*) must never be
        // deleted here, or offline opening breaks.
        try {
          if (!window.caches || !window.caches.keys) return;
          window.caches.keys().then(function (names) {
            names.forEach(function (name) {
              if (name.indexOf("okinawa-share-") === 0)
                window.caches.delete(name).catch(function () {});
            });
          }).catch(function () {});
        } catch (e) {}
      }
      function loadWishPhotos(force) {
        if (wishPhotoLoadState === "loading" && wishPhotoLoadPromise)
          return wishPhotoLoadPromise;
        if (wishPhotoLoadOk && !force) return Promise.resolve(wishPhotoCache);
        wishPhotoLoadState = "loading";
        // Legacy copies display immediately while migration runs, so a
        // slow/blocked IndexedDB never looks like 照片遺失.
        var legacy = readLegacyPhotoBackups();
        Object.keys(legacy).forEach(function (id) {
          if (!wishPhotoCache[id]) {
            var r = legacy[id];
            var entry = normalizePhoto({ full: r.img, w: r.w, h: r.h },
              r.stopId ? legacyStopId(r.stopId) : null);
            if (entry) setWishPhotoCache(id, entry);
          }
        });
        wishPhotoLoadPromise = wishPhotoIdb("readonly", function (store) {
          return store.getAll();
        }).then(function (rows) {
          var inDb = {}, rewrite = [];
          (rows || []).forEach(function (r) {
            if (!r || !r.id) return;
            var entry = normalizePhoto(r, r.stopId ? legacyStopId(r.stopId) : null);
            if (!entry) return;
            inDb[r.id] = true;
            setWishPhotoCache(r.id, entry);
            // Rows written by older versions hold data-URL strings:
            // rewrite them as Blobs (smaller, and the only format now).
            if (!r.fullBlob) rewrite.push(r.id);
          });
          wishPhotosLoaded = true;
          wishPhotoLoadOk = true;
          wishPhotoLoadState = "loaded";
          // Migration chain, sequential so a huge legacy set cannot
          // stampede: legacy LS copies + string rows -> Blob rows,
          // verified by wishPhotoPut; only then is the LS copy deleted.
          var chain = Promise.resolve();
          rewrite.forEach(function (pid) {
            chain = chain.then(function () {
              var ph = wishPhotoCache[pid];
              return ph ? wishPhotoPut(pid, ph, ph.stopId).catch(function () {}) : null;
            });
          });
          var remaining = {};
          Object.keys(legacy).forEach(function (pid) {
            chain = chain.then(function () {
              if (inDb[pid]) return null; // already in IndexedDB: LS copy is redundant
              var ph = wishPhotoCache[pid];
              if (!ph) { remaining[pid] = legacy[pid]; return null; }
              return wishPhotoPut(pid, ph, ph.stopId).then(function () {
                inDb[pid] = true;
              }).catch(function () { remaining[pid] = legacy[pid]; });
            });
          });
          return chain.then(function () {
            var left = Object.keys(remaining).length;
            photoMigration.pending = left;
            photoMigration.error = left > 0;
            try {
              if (left === 0) {
                window.localStorage.removeItem(PHOTO_BACKUP_KEY);
                if (Object.keys(legacy).length && !storageMeta.photoMigratedAt) {
                  storageMeta.photoMigratedAt = Date.now();
                  saveStorageMeta();
                }
                photoMigration.done = true;
              } else {
                // Keep only the copies that failed to migrate; retry
                // next open. Deleting them would lose those photos.
                window.localStorage.setItem(PHOTO_BACKUP_KEY, JSON.stringify(remaining));
              }
            } catch (e) {}
            backfillAndCleanOrphans();
            cleanupLegacyPhotoCache();
            refreshStorageEstimate(false);
            return wishPhotoCache;
          });
          function backfillAndCleanOrphans() {
            // Backfill stopId + clean long-orphaned rows (photo put
            // succeeded but the item was never added, e.g. app closed
            // mid-add). 24h grace covers cross-tab races.
            var referenced = referencedPhotoIds();
            Object.keys(referenced).forEach(function (pid) {
              var ph = wishPhotoCache[pid];
              if (ph && ph.stopId !== referenced[pid]) {
                ph.stopId = referenced[pid];
                wishPhotoPut(pid, ph, referenced[pid]).catch(function () {});
              }
            });
            var cutoff = Date.now() - 24 * 3600 * 1000;
            Object.keys(wishPhotoCache).forEach(function (pid) {
              if (referenced[pid] || pid.indexOf("draft|") === 0) return;
              var ph = wishPhotoCache[pid];
              if (ph && ph.createdAt && ph.createdAt < cutoff) wishPhotoDelete(pid);
            });
            refreshStorageEstimate(false);
            return wishPhotoCache;
          }
        }).catch(function () {
          // A failed read is NOT "loaded": UI must say 讀取失敗 (retryable),
          // never 照片遺失. Legacy copies above still display, and stay
          // in localStorage until migration can run.
          wishPhotosLoaded = true;
          wishPhotoLoadOk = false;
          wishPhotoLoadState = "error";
          photoMigration.pending = Object.keys(legacy).length;
          photoMigration.error = photoMigration.pending > 0;
          return wishPhotoCache;
        }).then(function (cache) {
          wishPhotoLoadPromise = null;
          // Restore picked-but-not-added draft photos (multi-photo list).
          ui.wishDraftList = {};
          Object.keys(cache).sort(function (a, b) {
            return ((cache[a] && cache[a].createdAt) || 0) - ((cache[b] && cache[b].createdAt) || 0);
          }).forEach(function (pid) {
            if (pid.indexOf("draft|") !== 0) return;
            if (referencedPhotoIds()[pid]) return; // already a saved item's photo
            var parts = pid.split("|");
            if (parts.length < 3) return;
            var dKey = parts[1] + "|" + parts[2];
            if (!Array.isArray(ui.wishDraftList[dKey])) ui.wishDraftList[dKey] = [];
            ui.wishDraftList[dKey].push({ id: pid, photo: cache[pid], persisted: true });
          });
          if (!ui.filePickerOpen && !ui.myPhotoBusy && !ui.wishPhotoBusy &&
              (ui.openListId != null || ui.tab === "video" ||
               ui.tab === "settle" || ui.tab === "backup")) {
            renderKeepScroll();
          }
          return cache;
        });
        return wishPhotoLoadPromise;
      }
      // --- capacity ---
      function measureCacheStorage() {
        try {
          if (!window.caches || !window.caches.keys)
            return Promise.resolve({ bytes: null, count: 0, namedCount: 0 });
          return window.caches.keys().then(function (names) {
            var targetNames = (names || []).filter(function (n) {
              return n.indexOf("okinawa-") === 0;
            });
            var totalBytes = 0, totalEntries = 0;
            var chain = Promise.resolve();
            targetNames.forEach(function (name) {
              chain = chain.then(function () {
                return window.caches.open(name).then(function (cache) {
                  return cache.keys().then(function (reqs) {
                    totalEntries += reqs.length;
                    var inner = Promise.resolve();
                    reqs.forEach(function (req) {
                      inner = inner.then(function () {
                        return cache.match(req).then(function (res) {
                          if (!res || res.type === "opaque") return null;
                          return res.clone().blob().then(function (b) {
                            totalBytes += b.size || 0;
                          }).catch(function () {});
                        }).catch(function () {});
                      });
                    });
                    return inner;
                  });
                }).catch(function () {});
              });
            });
            return chain.then(function () {
              return { bytes: totalBytes, count: totalEntries, namedCount: targetNames.length };
            });
          }).catch(function () {
            return { bytes: null, count: 0, namedCount: 0 };
          });
        } catch (e) {
          return Promise.resolve({ bytes: null, count: 0, namedCount: 0 });
        }
      }
      function purgeOrphansAndCaches() {
        var referenced = referencedPhotoIds();
        var orphanIds = Object.keys(wishPhotoCache).filter(function (pid) {
          return !referenced[pid] && pid.indexOf("draft|") !== 0;
        });
        var idbTask = wishPhotoIdb("readwrite", function (os) {
          return os.getAllKeys ? os.getAllKeys() : null;
        }).then(function (keys) {
          var targets = Array.isArray(keys)
            ? keys.map(String).filter(function (pid) {
                return !referenced[pid] && pid.indexOf("draft|") !== 0;
              })
            : orphanIds;
          return Promise.all(targets.map(function (pid) {
            return wishPhotoDelete(pid);
          })).then(function () { return targets.length; });
        }).catch(function () {
          return Promise.all(orphanIds.map(function (pid) {
            return wishPhotoDelete(pid);
          })).then(function () { return orphanIds.length; });
        });
        var cacheTask = (function () {
          try {
            if (!window.caches || !window.caches.keys) return Promise.resolve(0);
            return window.caches.keys().then(function (names) {
              var targets = (names || []).filter(function (n) {
                return n.indexOf("okinawa-") === 0;
              });
              return Promise.all(targets.map(function (n) {
                return window.caches.delete(n).catch(function () {});
              })).then(function () { return targets.length; });
            }).catch(function () { return 0; });
          } catch (e) { return Promise.resolve(0); }
        })();
        return Promise.all([idbTask, cacheTask]).then(function (res) {
          storageEstimate.at = 0;
          return refreshStorageEstimate(false).then(function () {
            return { orphanCount: res[0], cacheCount: res[1] };
          });
        });
      }
      function refreshStorageEstimate(rerender) {
        if (storageEstimate.loading) return Promise.resolve(storageEstimate);
        storageEstimate.loading = true;
        var estP = (navigator.storage && navigator.storage.estimate)
          ? navigator.storage.estimate().catch(function () { return null; })
          : Promise.resolve(null);
        return Promise.all([estP, measureCacheStorage()]).then(function (pair) {
          var est = pair[0];
          var cStat = pair[1];
          if (est && typeof est.usage === "number") {
            storageEstimate.usage = est.usage;
            storageEstimate.quota = typeof est.quota === "number" ? est.quota : null;
            storageEstimate.error = false;
          } else {
            storageEstimate.usage = null;
            storageEstimate.quota = null;
            storageEstimate.error = true;
          }
          storageEstimate.cacheBytes = cStat.bytes;
          storageEstimate.cacheCount = cStat.count;
          storageEstimate.cacheNamedCount = cStat.namedCount;
          storageEstimate.at = Date.now();
          storageEstimate.loading = false;
          if (rerender && ui.tab === "backup") {
            renderKeepScroll();
          }
          return storageEstimate;
        }).catch(function () {
          storageEstimate.error = true;
          storageEstimate.at = Date.now();
          storageEstimate.loading = false;
          return storageEstimate;
        });
      }
      function storageStats() {
        var referenced = referencedPhotoIds();
        var photoCount = 0, photoTotal = 0, memoryOnlyCount = 0, memoryOnlyBytes = 0, draftCount = 0, draftTotal = 0, orphanCount = 0, orphanTotal = 0, missing = 0;
        Object.keys(referenced).forEach(function (pid) {
          var ph = wishPhotoCache[pid];
          if (ph && !ph.memoryOnly) { photoCount++; photoTotal += photoBytes(ph); }
          else if (ph && ph.memoryOnly) { memoryOnlyCount++; memoryOnlyBytes += photoBytes(ph); }
          else missing++;
        });
        Object.keys(wishPhotoCache).forEach(function (pid) {
          if (referenced[pid]) return;
          if (pid.indexOf("draft|") === 0) {
            draftCount++;
            draftTotal += photoBytes(wishPhotoCache[pid]);
          } else {
            orphanCount++;
            orphanTotal += photoBytes(wishPhotoCache[pid]);
          }
        });
        var textBytes = 0;
        try {
          [LS_KEY, DRAFT_KEY, STORAGE_META_KEY].forEach(function (k) {
            var v = window.localStorage.getItem(k);
            if (v) textBytes += new Blob([v]).size;
          });
        } catch (e) {}
        return {
          photoCount: photoCount, photoBytes: photoTotal,
          memoryOnlyCount: memoryOnlyCount, memoryOnlyBytes: memoryOnlyBytes,
          myPhotos: myPhotoCount(null),
          checklistPhotos: checklistPhotoCount(),
          draftCount: draftCount, draftBytes: draftTotal,
          orphanCount: orphanCount, orphanBytes: orphanTotal,
          missing: missing, textBytes: textBytes,
          legacyBytes: legacyPhotoBackupBytes()
        };
      }
      function fmtBackupTime(at) {
        return new Intl.DateTimeFormat("zh-TW", {
          month: "numeric", day: "numeric",
          hour: "2-digit", minute: "2-digit", hour12: false
        }).format(new Date(at));
      }
      // Backup-as-insurance reminder — same thresholds as the MVP
      // version: no record with user data, failed photos, a JSON backup
      // while 我的照片 exist, anything added since the last backup, or
      // a backup older than a week.
      function backupReminderText() {
        var last = storageMeta.lastBackup;
        var counts = {
          photos: myPhotoCount(null),
          checklist: checklistItemCount(),
          expenses: store.expenses.length,
          customStops: (store.customStops || []).length,
          stopNotes: Object.keys(store.stopNotes || {}).length
        };
        var hasData = counts.photos + counts.checklist + counts.expenses + counts.customStops + counts.stopNotes > 0;
        if (!last)
          return hasData
            ? "這支手機還沒有備份紀錄（舊版匯出的備份不會被記錄）。建議到「管理」分頁匯出完整 ZIP，存到手機檔案或雲端當保險。"
            : null;
        if (last.failedPhotos > 0)
          return "上次備份（" + fmtBackupTime(last.at) + "）有 " + last.failedPhotos +
            " 張照片沒包進去，連線後請再匯出一次完整備份。";
        // JSON and ZIP are both complete backups (JSON embeds 我的照片
        // as data URLs). Older JSON records stored photos=0, so the
        // new-photos diff below still nudges.
        var parts = [];
        if (counts.customStops - (last.customStops || 0) > 0)
          parts.push("自訂景點 +" + (counts.customStops - (last.customStops || 0)) + " 站");
        if (counts.stopNotes - (last.stopNotes || 0) > 0)
          parts.push("站點備註 +" + (counts.stopNotes - (last.stopNotes || 0)) + " 站");
        if (counts.photos - last.photos > 0)
          parts.push("照片 +" + (counts.photos - last.photos) + " 張");
        if (counts.checklist - last.checklist > 0)
          parts.push("清單 +" + (counts.checklist - last.checklist) + " 項");
        if (counts.expenses - last.expenses > 0)
          parts.push("記帳 +" + (counts.expenses - last.expenses) + " 筆");
        var ageDays = (Date.now() - last.at) / 86400000;
        if (parts.length)
          return "上次備份是 " + fmtBackupTime(last.at) + "，之後新增了" +
            parts.join("、") + "，還沒被備份涵蓋，建議再匯出一次。";
        if (ageDays >= 7 && hasData)
          return "上次備份是 " + fmtBackupTime(last.at) +
            "（已超過一週），建議再匯出一次完整備份當保險。";
        return null;
      }
      function markBackupDone(snapshot) {
        storageMeta.lastBackup = {
          at: Date.now(),
          kind: snapshot.kind,
          stops: snapshot.stops,
          customStops: snapshot.customStops || 0,
          pocket: snapshot.pocket || 0,
          stopNotes: snapshot.stopNotes || 0,
          expenses: snapshot.expenses,
          checklist: snapshot.checklist,
          photos: snapshot.photos,
          checklistPhotos: snapshot.checklistPhotos,
          failedPhotos: snapshot.failedPhotos
        };
        saveStorageMeta();
      }
      function fmtDateTime(ms) {
        if (!ms) return "尚未備份";
        var d = new Date(ms);
        function p2(n) { return String(n).padStart(2, "0"); }
        return d.getFullYear() + "/" + p2(d.getMonth() + 1) + "/" + p2(d.getDate()) +
          " " + p2(d.getHours()) + ":" + p2(d.getMinutes());
      }
      // Capacity card shown only in the 備份 tab (with export/import).
      // Percentages come
      // from navigator.storage.estimate() (whole-origin usage/quota);
      // photo/text sizes are computed locally so they stay meaningful
      // even where estimate() is unavailable.
      function renderStorageCapacity() {
        if (Date.now() - storageEstimate.at > 60000 && !storageEstimate.loading)
          refreshStorageEstimate(true);
        var st = storageStats();
        var est = storageEstimate;
        var pct = (est.usage != null && est.quota)
          ? Math.min(100, est.usage / est.quota * 100) : null;
        var last = storageMeta.lastBackup;
        var reminder = backupReminderText();
        var html = '<section class="card storage-card" aria-label="儲存容量">';
        html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
          "<h2>儲存容量</h2>" +
          '<button type="button" class="btn" data-storage-refresh="1">重新量測</button></div>';
        if (ui.storageMsg)
          html += '<p class="small" style="font-weight:700;color:var(--accent);margin:0.45rem 0 0" role="status">' + esc(ui.storageMsg) + "</p>";
        if (reminder) {
          html += '<p class="storage-alert" role="alert">' + esc(reminder) + "</p>";
        } else if (last) {
          html += '<p class="small" style="margin:0.5rem 0 0;font-weight:700;color:var(--accent)">✓ 上次備份：' +
            esc(fmtBackupTime(last.at)) + "（" +
            (last.kind === "zip"
              ? "完整 ZIP，照片 " + last.photos + " 張、"
              : "JSON，照片 " + last.photos + " 張、") +
            (last.customStops ? "自訂 " + last.customStops + " 站、" : "") +
            (last.stopNotes ? "站點備註 " + last.stopNotes + " 站、" : "") +
            "清單 " + last.checklist + " 項、記帳 " + last.expenses + " 筆）</p>";
        } else {
          html += '<p class="small dim" style="margin:0.5rem 0 0">還沒有備份紀錄；匯出完整 ZIP 存到手機檔案或雲端，就是一份保險。</p>';
        }

        html += '<ul class="storage-rows">' +
          "<li>我的照片 " + st.myPhotos + " 張 · 清單照片 " + st.checklistPhotos + " 張</li>" +
          "<li>我的清單 " + checklistItemCount() + " 項 · 記帳 " + store.expenses.length +
          " 筆 · 行程 " + formatStopCountText(STOPS.length, (store.customStops || []).length, (store.pocket || []).length) +
          (Object.keys(store.stopNotes || {}).length ? " · 站點備註 " + Object.keys(store.stopNotes || {}).length + " 站" : "") + "</li>" +
          "<li>這支手機的照片（IndexedDB 大容量區）：" + st.photoCount + " 張，約 " +
          fmtBytes(st.photoBytes) +
          (st.memoryOnlyCount ? "；⚠ 另有 " + st.memoryOnlyCount + " 張僅在畫面暫存、尚未寫入大容量區（約 " + fmtBytes(st.memoryOnlyBytes) + "）" : "") +
          (st.draftCount ? "；暫存草稿照片 " + st.draftCount + " 張，約 " + fmtBytes(st.draftBytes) : "") +
          (st.orphanCount ? "；待回收未引用檔 " + st.orphanCount + " 張，約 " + fmtBytes(st.orphanBytes) : "") +
          "</li>" +
          "<li>文字資料（localStorage 小容量區，不含照片）：約 " + fmtBytes(st.textBytes) + "</li>" +
          "<li>離線程式與景點快取（Cache API）：" +
          (est.cacheBytes != null ? (est.cacheCount + " 筆，約 " + fmtBytes(est.cacheBytes)) : "量測中…") + "</li>" +
          (est.usage != null && est.quota
            ? "<li>同網域整體估算（含離線快取、瀏覽器回收延遲與同網域其他網頁）：已用 " + fmtBytes(est.usage) + " / 可用約 " +
              fmtBytes(est.quota) + "（" + pct.toFixed(1) + "%）" +
              (wishStoragePersisted === true
                ? " · 已要求系統保留，不易被自動清除"
                : wishStoragePersisted === false
                  ? " · 系統未保證保留，備份更重要" : "") + "</li>"
            : "<li>" + (est.loading || !est.at
                ? "量測中…"
                : "此瀏覽器不提供總容量估計，以上為各區實際量測值。") + "</li>") +
          "</ul>";
        if (pct != null) {
          html += '<div class="storage-bar' + (pct >= 80 ? " bad" : "") +
            '" role="progressbar" aria-label="儲存空間使用率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
            Math.round(pct) + '"><div style="width:' +
            Math.min(100, Math.max(pct, pct > 0 ? 1.5 : 0)).toFixed(1) + '%"></div></div>';
          if (pct >= 80)
            html += '<p class="storage-alert" role="alert">手機儲存空間已用超過 80%，請先匯出完整備份，並考慮刪除不需要的照片。</p>';
        }
        var alerts = [];
        if (photoMigration.pending > 0)
          alerts.push("有 " + photoMigration.pending + " 張舊版照片副本還沒搬進大容量區（可能因瀏覽器限制）；照片仍可顯示，下次開啟會自動再試，也建議先匯出完整備份 ZIP。");
        if (st.missing > 0 && wishPhotoLoadOk)
          alerts.push("有 " + st.missing + " 張照片在這支手機找不到檔案（可能曾用不同開啟方式，或瀏覽器清除了本機資料）；若有備份檔（ZIP／JSON）可在下方「從備份還原」匯入。");
        if (alerts.length)
          html += '<div class="storage-alert" role="alert">' + alerts.map(esc).join("<br>") + "</div>";
        html += helpDetails("storage-diag", "儲存診斷（回報問題時截圖這裡）",
          '<ul class="storage-rows">' +
          "<li>本次開啟時文字區（localStorage）：" +
          (bootDiag.lsHadStore ? "有資料（清單／記帳／照片記錄共 " + bootDiag.lsUserData + " 筆）" : "無資料") + "</li>" +
          "<li>照片區目前讀到：" + Object.keys(wishPhotoCache).length + " 張" +
          (wishPhotoLoadOk ? "" : "（照片區讀取未完成或失敗）") + "</li>" +
          "<li>開啟方式：" + (bootDiag.standalone ? "主畫面圖示（全螢幕）" : "Safari 分頁") +
          "；系統儲存保護：" +
          (wishStoragePersisted === true ? "已核准" : wishStoragePersisted === false ? "未核准" : "未知") + "</li>" +
          "</ul>" +
          "<p>註：刪除照片後 iOS Safari 資料庫空間採背景延遲回收，同網域估算值可能需數分鐘或重開後才下降；只要上方 IndexedDB 照片張數已歸零即代表刪除成功。</p>" +
          (ui.lastUploadDiag
            ? '<p class="small" style="margin:0.45rem 0 0;line-height:1.55"><strong>最近一次選檔紀錄：</strong>' +
              esc(ui.lastUploadDiag) + "</p>"
            : "") +
          '<div class="btnrow" style="margin-top:0.5rem">' +
          '<button type="button" class="btn" data-photo-selftest="1"' +
          (ui.uploadSelfTestBusy ? " disabled" : "") + ">" +
          (ui.uploadSelfTestBusy ? "自測中…" : "🧪 測試寫入 800×600 JPG（本機自測）") + "</button>" +
          '<button type="button" class="btn" data-storage-purge="1"' +
          (ui.storagePurging ? " disabled" : "") + ">" +
          (ui.storagePurging ? "清理中…" : "清理孤兒檔與離線快取") + "</button></div>" +
          (ui.uploadSelfTestMsg
            ? '<p class="small" style="font-weight:700;color:var(--accent);margin:0.45rem 0 0;line-height:1.55" role="status">' +
              esc(ui.uploadSelfTestMsg) + "</p>"
            : "") +
          (ui.storagePurgeMsg
            ? '<p class="small" style="font-weight:700;color:var(--accent);margin:0.45rem 0 0" role="status">' +
              esc(ui.storagePurgeMsg) + "</p>"
            : "") +
          "<p>若資料異常，請截圖這一區給維護者。</p>");
        html += helpDetails("photo-where", "照片存在哪裡？",
          '<p>照片本體存在這支手機的 IndexedDB 大容量區（只存一份、壓縮至最長邊 1280px，避免佔滿瀏覽器空間觸發自動清除），localStorage 小容量區只放文字（清單、記帳、記錄）。儲存保護由程式自動向瀏覽器申請，不需要另外按按鈕；未核准也不影響使用（Safari 常依使用頻率決定）。匯出備份 ZIP 存到手機檔案或雲端，則是程式之外的保險，照片越多越要定期匯出。</p>');
        html += "</section>";
        return html;
      }
      function detectImageMagic(bytes) {
        if (!bytes || bytes.length < 4) return { mime: "", label: "未知" };
        if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
          return { mime: "image/jpeg", label: "JPG" };
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
          return { mime: "image/png", label: "PNG" };
        if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38)
          return { mime: "image/gif", label: "GIF" };
        if (bytes.length >= 12 &&
            bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
            bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)
          return { mime: "image/webp", label: "WebP" };
        if (bytes.length >= 12 &&
            bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
          var brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
          if (/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand))
            return { mime: "image/heic", label: "HEIC" };
          if (/^(avif|avis)$/.test(brand))
            return { mime: "image/avif", label: "AVIF" };
        }
        return { mime: "", label: "未知" };
      }
      function readFileAsArrayBuffer(file) {
        function viaReader() {
          return new Promise(function (resolve, reject) {
            try {
              var r = new FileReader();
              r.onload = function () { resolve(r.result); };
              r.onerror = function () { reject(r.error || new Error("FileReader 讀取失敗")); };
              r.readAsArrayBuffer(file);
            } catch (e) {
              reject(e);
            }
          });
        }
        if (file && typeof file.arrayBuffer === "function") {
          return Promise.resolve().then(function () {
            return file.arrayBuffer();
          }).catch(function () { return viaReader(); });
        }
        return viaReader();
      }
      function wishPhotoDraw(source, sw, sh, maxDim, quality) {
        var scale = Math.min(1, maxDim / Math.max(sw, sh));
        var w = Math.max(1, Math.round(sw * scale));
        var h = Math.max(1, Math.round(sh * scale));
        var canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext("2d");
        if (!ctx) {
          canvas.width = 0; canvas.height = 0;
          return Promise.reject(new Error("瀏覽器畫布記憶體不足，請重試一次。"));
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        try {
          ctx.drawImage(source, 0, 0, w, h);
        } catch (e) {
          canvas.width = 0; canvas.height = 0;
          return Promise.reject(new Error("圖片繪製失敗（" + ((e && e.message) || "drawImage error") + "）"));
        }
        function cleanup() {
          try { canvas.width = 0; canvas.height = 0; } catch (e) {}
        }
        function fallbackDataUrl(resolve, reject) {
          try {
            var du = canvas.toDataURL("image/jpeg", quality);
            cleanup();
            var b = dataUrlToBlob(du);
            if (b && b.size > 0) resolve({ blob: b, w: w, h: h });
            else reject(new Error("畫布轉檔為空，請重試。"));
          } catch (e) {
            cleanup();
            reject(new Error("畫布轉檔失敗（" + ((e && e.message) || "toDataURL error") + "）"));
          }
        }
        return new Promise(function (resolve, reject) {
          if (canvas.toBlob) {
            try {
              canvas.toBlob(function (blob) {
                if (blob && blob.size > 0) {
                  cleanup();
                  resolve({ blob: blob, w: w, h: h });
                } else {
                  fallbackDataUrl(resolve, reject);
                }
              }, "image/jpeg", quality);
            } catch (e) {
              fallbackDataUrl(resolve, reject);
            }
          } else {
            fallbackDataUrl(resolve, reject);
          }
        });
      }
      function processWishPhotoFile(file) {
        if (!file) return Promise.reject(new Error("沒有選到照片"));
        if (file.size === 0)
          return Promise.reject(new Error("檔案大小為 0（可能還在 iCloud 尚未下載完成），請先在相簿點開原圖載入後再選。"));
        if (file.size > 30 * 1024 * 1024)
          return Promise.reject(new Error("照片太大了，請選 30MB 以內的圖片。"));
        function fromSource(source, sw, sh) {
          if (!sw || !sh) return Promise.reject(new Error("無法取得圖片尺寸"));
          // Draw sequentially (full first, then thumbnail) to halve peak canvas
          // memory on iPhone Safari when processing 12MP-48MP camera JPGs.
          function fullDraw() {
            return wishPhotoDraw(source, sw, sh, 1280, 0.78).then(function (part) {
              if (part.blob.size <= 650 * 1024) return part;
              return wishPhotoDraw(source, sw, sh, 1024, 0.72).then(function (p2) {
                if (p2.blob.size <= 650 * 1024) return p2;
                return wishPhotoDraw(source, sw, sh, 800, 0.68);
              });
            });
          }
          var fullPart = null;
          return fullDraw().then(function (part) {
            fullPart = part;
            return wishPhotoDraw(source, sw, sh, 320, 0.72);
          }).then(function (thumbPart) {
            var entry = normalizePhoto({
              fullBlob: fullPart.blob, thumbBlob: thumbPart.blob,
              w: fullPart.w, h: fullPart.h, createdAt: Date.now()
            });
            if (!entry) throw new Error("照片壓縮結果異常");
            return entry;
          });
        }
        function decodeViaImgUrl(url, revokeAfter) {
          return new Promise(function (resolve, reject) {
            var img = new Image();
            var done = false;
            function finish(err, res) {
              if (done) return;
              done = true;
              if (revokeAfter) { try { URL.revokeObjectURL(url); } catch (e) {} }
              if (err) reject(err); else resolve(res);
            }
            img.onload = function () {
              var w = img.naturalWidth || img.width;
              var h = img.naturalHeight || img.height;
              var ready = (typeof img.decode === "function")
                ? img.decode().catch(function () {}) : Promise.resolve();
              ready.then(function () {
                return fromSource(img, w, h);
              }).then(
                function (out) { finish(null, out); },
                function (e) { finish(e || new Error("圖片壓縮失敗")); }
              );
            };
            img.onerror = function () { finish(new Error("瀏覽器圖片解碼失敗")); };
            img.src = url;
          });
        }
        function decodeViaBitmap(blob) {
          if (!window.createImageBitmap)
            return Promise.reject(new Error("瀏覽器不支援 createImageBitmap"));
          function tryBmp(withOpts) {
            try {
              var p = withOpts
                ? createImageBitmap(blob, { imageOrientation: "from-image" })
                : createImageBitmap(blob);
              return p.then(function (bmp) {
                return fromSource(bmp, bmp.width, bmp.height).then(
                  function (out) { if (bmp && bmp.close) try { bmp.close(); } catch (e) {} return out; },
                  function (err) { if (bmp && bmp.close) try { bmp.close(); } catch (e) {} throw err; }
                );
              });
            } catch (e) {
              return Promise.reject(e);
            }
          }
          return tryBmp(true).catch(function () { return tryBmp(false); });
        }
        // Snapshot the File into an in-memory Blob with magic-byte-verified MIME
        // first so iOS Safari cannot invalidate the File handle or choke on
        // missing/non-standard MIME types (e.g. "" or "image/jpg").
        return readFileAsArrayBuffer(file).then(function (buf) {
          var bytes = new Uint8Array(buf);
          if (!bytes.length)
            throw new Error("檔案內容為空（可能尚未從 iCloud 下載完成），請先在相簿點開原圖後再選。");
          var magic = detectImageMagic(bytes);
          var rawType = (file.type || "").toLowerCase();
          if (rawType === "image/jpg") rawType = "image/jpeg";
          var mime = magic.mime || rawType || "image/jpeg";
          var cleanBlob = new Blob([bytes], { type: mime });
          var lastErr = null;
          return decodeViaImgUrl(URL.createObjectURL(cleanBlob), true)
            .catch(function (e1) {
              lastErr = e1;
              return blobToDataUrl(cleanBlob).then(function (du) {
                return decodeViaImgUrl(du, false);
              });
            })
            .catch(function (e2) {
              lastErr = e2 || lastErr;
              return decodeViaBitmap(cleanBlob);
            })
            .catch(function (e3) {
              var errMsg = (e3 && e3.message) || (lastErr && lastErr.message) || "解碼失敗";
              if (magic.label === "HEIC") {
                throw new Error("檔案實際格式為 HEIC（即使副檔名寫 .jpg），此瀏覽器無法解碼；請先截圖或轉存標準 JPG／PNG。");
              }
              throw new Error("無法處理（格式 " + magic.label + "、" + fmtBytes(bytes.length) + "：" + errMsg + "）");
            });
        });
      }
      function describeFilesBrief(files) {
        if (!files || !files.length) return "0 個檔案";
        var f = files[0];
        var base = (f.name || "未命名") + "（" + fmtBytes(f.size) + "、" + (f.type || "無MIME") + "）";
        return files.length > 1 ? (files.length + " 個檔案，首張 " + base) : base;
      }
      function handleWishPhotoFiles(target, files) {
        markFilePickerOpen(false);
        var nowStr = fmtDateTime(Date.now());
        if (ui.simEnabled) {
          ui.wishError = SIM_BLOCK_MSG;
          ui.wishNotice = null;
          renderKeepScroll();
          return;
        }
        if (!files || !files.length) {
          ui.lastUploadDiag = nowStr + " 清單選檔回傳 0 個檔案（files=0）";
          ui.wishNotice = null;
          ui.wishError = "選檔視窗已回傳，但未收到任何檔案（files=0）；請確認照片權限或改從「檔案」App 選取。";
          renderKeepScroll();
          return;
        }
        var brief = describeFilesBrief(files);
        ui.lastUploadDiag = nowStr + " 清單收到 " + brief;
        ui.wishPhotoBusy = true;
        ui.wishError = null;
        ui.wishNotice = "已收到 " + brief + "，處理中…";
        renderKeepScroll();
        if (target.type === "draft") {
          var dKey = wishKey(target.stopId, target.cat);
          if (!Array.isArray(ui.wishDraftList[dKey])) ui.wishDraftList[dKey] = [];
          var added = 0, persistFailed = 0, readFailed = 0, readErrReason = "";
          var chain = Promise.resolve();
          files.forEach(function (file, idx) {
            chain = chain.then(function () {
              return processWishPhotoFile(file).then(function (photo) {
                var draftId = "draft|" + dKey + "|" +
                  Date.now().toString(36) + "-" + idx + "-" + Math.random().toString(36).slice(2, 7);
                var entry = { id: draftId, photo: photo, persisted: false };
                ui.wishDraftList[dKey].push(entry);
                added++;
                return wishPhotoPut(draftId, photo, target.stopId).then(function () {
                  entry.persisted = true;
                }).catch(function () {
                  persistFailed++;
                });
              }).catch(function (err) {
                readFailed++;
                if (!readErrReason && err && err.message) readErrReason = err.message;
              });
            });
          });
          chain.then(function () {
            ui.wishPhotoBusy = false;
            var totalDrafts = (ui.wishDraftList[dKey] || []).length;
            if (added && !persistFailed) {
              ui.wishNotice = "已選好 " + totalDrafts + " 張照片並暫存在這支手機：可不填文字直接按「新增」" +
                (totalDrafts > 1 ? "（會合併存成同一筆項目）" : "加入清單") +
                "；不需要某張可按縮圖右上角「✕」移除。";
              ui.lastUploadDiag += " → 成功暫存 " + added + " 張";
            } else if (added && persistFailed) {
              ui.wishNotice = null;
              ui.wishError = "照片已選好（共 " + totalDrafts + " 張），但有 " + persistFailed +
                " 張暫存失敗（空間可能不足）；請不要關閉程式，直接按「新增」加入清單，並到「管理」分頁看儲存容量。";
              ui.lastUploadDiag += " → IndexedDB 暫存失敗 " + persistFailed + " 張";
            } else {
              ui.wishNotice = null;
            }
            if (readFailed) {
              var rMsg = "有 " + readFailed + " 張照片無法讀取：" + (readErrReason || "請改選標準 JPG／PNG，或先截圖再選。");
              ui.wishError = ui.wishError ? (ui.wishError + " " + rMsg) : rMsg;
              ui.lastUploadDiag += " → 讀取失敗：" + (readErrReason || "未知");
            }
            renderKeepScroll();
          });
          return;
        }
        var item = wishItems(target.stopId).filter(function (w) { return w.id === target.id; })[0];
        if (!item) { ui.wishPhotoBusy = false; renderKeepScroll(); return; }
        var addedIds = [], putFailed = 0, readFailed2 = 0, readErrReason2 = "";
        var itemChain = Promise.resolve();
        files.forEach(function (file) {
          itemChain = itemChain.then(function () {
            return processWishPhotoFile(file).then(function (photo) {
              var newId = wishPhotoNewId();
              return wishPhotoPut(newId, photo, target.stopId).then(function () {
                addedIds.push(newId);
              }).catch(function () {
                putFailed++;
              });
            }).catch(function (err) {
              readFailed2++;
              if (!readErrReason2 && err && err.message) readErrReason2 = err.message;
            });
          });
        });
        itemChain.then(function () {
          ui.wishPhotoBusy = false;
          if (addedIds.length) {
            var nextIds = wishPhotoIdsOf(item).concat(addedIds);
            setWishPhotoIds(item, nextIds);
            var savedOk = save();
            ui.wishNotice = savedOk
              ? ("已為這個項目加入 " + addedIds.length + " 張照片並儲存（共 " + nextIds.length + " 張，點照片可放大）。")
              : null;
            ui.wishError = savedOk ? null
              : "照片已存入大容量區，但文字儲存失敗；請到「管理」分頁匯出完整備份 ZIP。";
            ui.lastUploadDiag += " → 成功加入 " + addedIds.length + " 張";
          } else {
            ui.wishNotice = null;
          }
          if (putFailed) {
            var pMsg = "有 " + putFailed + " 張照片存不進這支手機的大容量區（空間可能不足）；請到「管理」分頁看儲存容量。";
            ui.wishError = ui.wishError ? (ui.wishError + " " + pMsg) : pMsg;
            ui.lastUploadDiag += " → IndexedDB 寫入失敗 " + putFailed + " 張";
          }
          if (readFailed2) {
            var rMsg2 = "有 " + readFailed2 + " 張照片無法讀取：" + (readErrReason2 || "請改選標準 JPG／PNG，或先截圖再選。");
            ui.wishError = ui.wishError ? (ui.wishError + " " + rMsg2) : rMsg2;
            ui.lastUploadDiag += " → 讀取失敗：" + (readErrReason2 || "未知");
          }
          renderKeepScroll();
        });
      }

      // ---- 我的照片 upload/delete (direct native <input type="file"> per button) ----
      function addMyPhotos(stopId, files) {
        markFilePickerOpen(false);
        var nowStr = fmtDateTime(Date.now());
        if (ui.simEnabled) {
          ui.myPhotoMsg[stopId] = "模擬模式中不能上傳照片；請先結束模擬（上方橫幅或「管理」分頁）。";
          renderKeepScroll();
          return;
        }
        if (!files || !files.length) {
          ui.lastUploadDiag = nowStr + " 我的照片（" + stopId + "）回傳 0 個檔案（files=0）";
          ui.myPhotoMsg[stopId] = "選檔視窗已回傳，但未收到任何檔案（files=0）；請確認相簿權限或改從「檔案」App 選取。";
          renderKeepScroll();
          return;
        }
        var caption = (ui.myPhotoCaptions[stopId] || "").trim();
        if (caption) {
          var hits = sensitiveLabelsIn([caption]);
          if (hits.length) {
            ui.myPhotoMsg[stopId] = "照片說明看起來含有" + hits.join("、") +
              "，這支手機的資料任何拿到連結的人都可能看到；請改掉再上傳。";
            renderKeepScroll();
            return;
          }
        }
        var brief = describeFilesBrief(files);
        ui.lastUploadDiag = nowStr + " 我的照片收到 " + brief;
        ui.myPhotoBusy = true;
        ui.myPhotoMsg[stopId] = "已收到 " + brief + "，處理中…";
        renderKeepScroll();
        var added = 0, failed = 0, failReason = "";
        var chain = Promise.resolve();
        files.forEach(function (file) {
          chain = chain.then(function () {
            return processWishPhotoFile(file).then(function (photo) {
              var photoId = wishPhotoNewId();
              return wishPhotoPut(photoId, photo, stopId).then(function () {
                store.myPhotos.push({
                  id: "mp-" + Date.now().toString(36) + "-" +
                    Math.random().toString(36).slice(2, 8),
                  stopId: stopId, caption: caption,
                  createdAt: Date.now(), photoId: photoId
                });
                added++;
              }, function (err) {
                failed++;
                if (!failReason) failReason = "存入手機大容量區失敗（" + ((err && err.message) || "空間可能不足") + "）";
              });
            }, function (err) {
              failed++;
              if (!failReason) failReason = (err && err.message) || "圖片解碼失敗";
            });
          });
        });
        chain.then(function () {
          ui.myPhotoBusy = false;
          var savedOk = save();
          ui.myPhotoMsg[stopId] =
            (added ? "已加入 " + added + " 張照片，存在這支手機。" : "") +
            (failed ? "有 " + failed + " 張處理失敗：" + (failReason || "請改選標準 JPG／PNG 或先截圖再選。") : "") +
            (!savedOk ? "文字儲存失敗，請到「管理」分頁匯出完整備份 ZIP。" : "");
          ui.lastUploadDiag += added
            ? (" → 成功加入 " + added + " 張" + (failed ? "、失敗 " + failed + " 張（" + failReason + "）" : ""))
            : (" → 失敗：" + (failReason || "未知"));
          if (added) ui.myPhotoCaptions[stopId] = "";
          renderKeepScroll();
        });
      }
      // On-device 800x600 baseline JPEG self-test (tests Canvas -> File ->
      // processWishPhotoFile -> IndexedDB write + read-back -> cleanup).
      function runPhotoSelfTest() {
        if (ui.uploadSelfTestBusy) return;
        ui.uploadSelfTestBusy = true;
        ui.uploadSelfTestMsg = "正在產生 800×600 標準 JPG 並測試壓縮與寫入 IndexedDB…";
        renderKeepScroll();
        var t0 = Date.now();
        var testId = "selftest-" + t0.toString(36);
        var stage = "建立測試畫布";
        Promise.resolve().then(function () {
          var c = document.createElement("canvas");
          c.width = 800; c.height = 600;
          var ctx = c.getContext("2d");
          if (!ctx) throw new Error("無法取得 2D 畫布");
          ctx.fillStyle = "#214fe0";
          ctx.fillRect(0, 0, 800, 600);
          ctx.fillStyle = "#ffd400";
          ctx.fillRect(100, 100, 600, 400);
          return new Promise(function (resolve, reject) {
            if (c.toBlob) {
              c.toBlob(function (b) {
                c.width = 0; c.height = 0;
                if (b && b.size > 0) resolve(b);
                else reject(new Error("測試畫布 toBlob 回傳空值"));
              }, "image/jpeg", 0.85);
            } else {
              var b = dataUrlToBlob(c.toDataURL("image/jpeg", 0.85));
              c.width = 0; c.height = 0;
              resolve(b);
            }
          });
        }).then(function (rawBlob) {
          stage = "processWishPhotoFile 解碼與壓縮";
          var testFile;
          try { testFile = new File([rawBlob], "selftest-800x600.jpg", { type: "image/jpeg" }); }
          catch (e) { rawBlob.name = "selftest-800x600.jpg"; testFile = rawBlob; }
          return processWishPhotoFile(testFile).then(function (photo) {
            return { rawBytes: rawBlob.size, photo: photo };
          });
        }).then(function (res) {
          stage = "wishPhotoPut 寫入 IndexedDB 與回讀驗證";
          return wishPhotoPut(testId, res.photo, "d1-naha-airport-arrival").then(function () {
            stage = "清理測試檔";
            return wishPhotoDelete(testId).then(function () { return res; });
          });
        }).then(function (res) {
          var ms = Date.now() - t0;
          ui.uploadSelfTestBusy = false;
          ui.uploadSelfTestMsg = "✓ 本機自測通過（" + ms + " ms）：產出 800×600 JPG（" +
            fmtBytes(res.rawBytes) + "）→ 解碼壓縮（" + fmtBytes(photoBytes(res.photo)) +
            "）→ IndexedDB 寫入與回讀驗證成功。代表站內 JPG 處理與儲存管線完全正常！";
          renderKeepScroll();
        }).catch(function (err) {
          wishPhotoDelete(testId);
          ui.uploadSelfTestBusy = false;
          ui.uploadSelfTestMsg = "✗ 本機自測失敗（卡在「" + stage + "」）：" +
            ((err && err.message) || String(err));
          renderKeepScroll();
        });
      }
      function renderAnchorMyPhotos(stopId) {
        var sel = '[data-myphotos-box="' + stopId + '"]';
        var prevBox = stopId ? app.querySelector(sel) : null;
        var prevTop = prevBox ? prevBox.getBoundingClientRect().top : null;
        var y = window.scrollY;
        render();
        var box = stopId ? app.querySelector(sel) : null;
        if (!box) { window.scrollTo(0, y); return; }
        // Keep exact visual position if 「我的照片」 is already clearly visible;
        // otherwise pull viewport cleanly back to it (64px clears iPhone status bar).
        var desiredTop = (prevTop != null && prevTop >= 56 && prevTop <= window.innerHeight * 0.65)
          ? prevTop : 64;
        var nextY = Math.max(0, Math.round(box.getBoundingClientRect().top + window.scrollY - desiredTop));
        window.scrollTo(0, nextY);
      }
      function deleteMyPhoto(stopId, id) {
        if (ui.simEnabled) {
          ui.myPhotoMsg[stopId] = "模擬模式中不能刪除照片；請先結束模擬（上方橫幅或「管理」分頁）。";
          renderAnchorMyPhotos(stopId);
          return;
        }
        var target = (store.myPhotos || []).filter(function (p) { return p.id === id; })[0];
        if (!target) return;
        store.myPhotos = store.myPhotos.filter(function (p) { return p.id !== id; });
        save();
        if (target.photoId) wishPhotoDelete(target.photoId);
        ui.myPhotoConfirmDelete = null;
        if (ui.myPhotoExpanded === id) ui.myPhotoExpanded = null;
        ui.myPhotoMsg[stopId] = "已刪除這張照片。";
        renderAnchorMyPhotos(stopId);
      }
      function renderMyPhotos(s) {
        var photos = myPhotosOf(s.id);
        var capKey = "myphoto-cap-" + s.id;
        var capText = ui.myPhotoCaptions[s.id] || "";
        var capOpen = !!(ui.helpOpen[capKey] || capText.trim());
        var html = '<div class="myphotos" data-myphotos-box="' + esc(s.id) + '" aria-label="我的照片">';
        html += '<div class="myphotos-bar">' +
          '<div class="myphotos-head"><h3>我的照片</h3>' +
          '<span class="badge-fixed myphotos-count' + (photos.length ? "" : " is-zero") + '">' +
          photos.length + " 張</span></div>" +
          '<button type="button" class="myphotos-cap-toggle" data-myphoto-cap-toggle="' + esc(s.id) +
          '" aria-expanded="' + capOpen + '">' +
          (capOpen ? "收起說明 ▴" : "+ 加說明") + "</button></div>";
        if (ui.simEnabled) {
          html += '<div class="myphotos-actions">' +
            '<button type="button" class="btn primary myphotos-btn" data-myphoto-simblock="' + esc(s.id) + '">拍照上傳</button>' +
            '<button type="button" class="btn myphotos-btn" data-myphoto-simblock="' + esc(s.id) + '">從相簿選照片</button></div>';
        } else {
          html += '<div class="myphotos-actions">' +
            '<span class="btn primary myphotos-btn file-btn' + (ui.myPhotoBusy ? " disabled" : "") + '">拍照上傳' +
            '<input type="file" class="file-input-overlay" accept="image/*" capture="environment" ' +
            'data-myphoto-file="camera" data-stop-id="' + esc(s.id) + '" aria-label="拍照上傳：' + esc(s.title) + '"' +
            (ui.myPhotoBusy ? " disabled" : "") + "></span>" +
            '<span class="btn myphotos-btn file-btn' + (ui.myPhotoBusy ? " disabled" : "") + '">從相簿選照片' +
            '<input type="file" class="file-input-overlay" accept="image/*" multiple ' +
            'data-myphoto-file="album" data-stop-id="' + esc(s.id) + '" aria-label="從相簿選照片：' + esc(s.title) + '"' +
            (ui.myPhotoBusy ? " disabled" : "") + "></span></div>";
        }
        if (capOpen) {
          html += '<label class="field myphotos-cap-field">照片說明（可空，套用到這批上傳）' +
            '<input type="text" class="input" maxlength="100" data-myphoto-caption="' +
            esc(s.id) + '" placeholder="例如：孩子在心形岩前" value="' +
            esc(capText) + '" /></label>';
        }
        if (ui.myPhotoMsg[s.id])
          html += '<p class="small" style="margin:0.45rem 0 0;font-weight:700" role="status">' +
            esc(ui.myPhotoMsg[s.id]) + "</p>";
        if (photos.length) {
          html += '<div class="myphotos-grid">';
          photos.forEach(function (p) {
            var entry = wishPhotoCache[p.photoId];
            var src = entry ? (entry.thumb || entry.full) : null;
            html += '<button type="button" class="myphotos-thumb" data-myphoto-expand="' +
              esc(p.id) + '" data-stop-id="' + esc(s.id) + '" aria-label="' +
              esc(p.caption || s.title) + '">';
            html += src
              ? '<img src="' + esc(src) + '" alt="' + esc(p.caption || s.title) + '" />'
              : '<span class="small dim">照片載入中</span>';
            html += "</button>";
          });
          html += "</div>";
          var expanded = photos.filter(function (p) {
            return p.id === ui.myPhotoExpanded;
          })[0];
          if (expanded) {
            var eEntry = wishPhotoCache[expanded.photoId];
            html += '<div class="myphotos-expanded">';
            if (eEntry && eEntry.full)
              html += '<img src="' + esc(eEntry.full) + '" alt="' +
                esc(expanded.caption || s.title) + '" />';
            html += '<p class="small dim" style="margin:0.25rem 0 0">' +
              (expanded.caption ? esc(expanded.caption) + " · " : "") +
              esc(fmtDateTime(expanded.createdAt)) + "</p>";
            if (ui.myPhotoConfirmDelete === expanded.id) {
              html += '<p class="small" style="margin:0.5rem 0 0;font-weight:700">確定刪除這張照片？刪除後無法復原（除非有備份）。</p>' +
                '<div class="btnrow">' +
                '<button type="button" class="btn danger" data-myphoto-delete="' +
                esc(expanded.id) + '" data-stop-id="' + esc(s.id) + '">確定刪除</button>' +
                '<button type="button" class="btn" data-myphoto-delete-cancel="1">取消</button></div>';
            } else {
              html += '<div class="btnrow"><button type="button" class="btn danger" ' +
                'data-myphoto-delete-ask="' + esc(expanded.id) + '">刪除這張照片</button>' +
                '<button type="button" class="btn" data-myphoto-close="' + esc(s.id) + '">收起預覽</button></div>';
            }
            html += "</div>";
          }
        }
        html += "</div>";
        return html;
      }

      // Late warnings, same rules as the MVP version: fixed stops warn
      // on earliest reachable arrival vs the meeting deadline; deadline
      // stops warn on projected arrival/departure vs the deadline.
      // A departed stop no longer warns; an actual late arrival warns
      // while the visit is open.
      function warningsFor(stops) {
        var warnings = {};
        if (!stops.length) return warnings;
        var day = stopDayOf(stops[0]);
        var sched = scheduleForDay(day);
        var active = stops.filter(function (s) { return !isSkipped(s); });
        active.forEach(function (s, i) {
          if (isStopMoved(s)) return; // moved-in stop has no deadline from its old day
          var kind = s.deadlineMin != null ? (s.deadlineKind || "arrive")
            : s.fixed ? "arrive" : null;
          var limit = s.deadlineMin != null ? s.deadlineMin
            : s.fixed ? s.startMin : null;
          if (kind == null || limit == null) return;
          var actual = actualMinOf(s, day);
          if (actual.departure != null) return;
          var sc = sched[s.id] || {};
          var prev = i > 0 ? active[i - 1] : null;
          var prevDrive = prev ? travelBetween(prev, s).min : 0;
          var limitLabel = (s.fixed && s.deadlineMin != null)
            ? "集合時間 " + fmt(limit)
            : s.fixed ? "固定時間 " + fmt(limit)
            : fmt(limit) + " 前" + (kind === "depart" ? "離開" : "抵達") + "的期限";
          if (kind === "depart") {
            var projected = sc.end != null ? sc.end
              : (s.endMin != null ? s.endMin : s.startMin);
            if (projected > limit)
              warnings[s.id] = "依目前推算，預估 " + fmt(projected) + " 才離開，比" +
                limitLabel + "晚 " + (projected - limit) + " 分！請提早完成退房／離開。";
            return;
          }
          if (actual.arrival != null) {
            if (actual.arrival > limit)
              warnings[s.id] = "實際 " + fmt(actual.arrival) + " 才抵達，比" +
                limitLabel + "晚 " + (actual.arrival - limit) + " 分！後續行程請留意順延。";
            return;
          }
          var candidates = [];
          if (sc.earliestArrival != null) candidates.push(sc.earliestArrival);
          if (!s.fixed) candidates.push(sc.start != null ? sc.start : s.startMin);
          if (!candidates.length) return;
          var proj = Math.max.apply(null, candidates);
          if (proj > limit) {
            warnings[s.id] = "依目前推算，預估 " + fmt(proj) + " 才抵達，比" +
              limitLabel + "晚 " + (proj - limit) + " 分！" +
              (prev
                ? "最晚 " + fmt(limit - prevDrive) +
                  " 要從「" + prev.title + "」出發。"
                : "後續行程會順延。");
          }
        });
        // Car-availability boundary alerts on arrival/departure days
        if (day === "2027-04-12") {
          var pickPos = -1;
          active.forEach(function (st, idx) { if (st.id === "d1-ots-pickup") pickPos = idx; });
          if (pickPos > 0) {
            active.slice(0, pickPos).forEach(function (st) {
              if (!isSkeletonStop(st) && st.id !== "d1-airport-lunch" && !warnings[st.id]) {
                warnings[st.id] = "此站排在「OTS 租車取車」之前，尚未取車；請確認是否下移到取車之後，或改期到其他天。";
              }
            });
          }
        } else if (day === "2027-04-17") {
          var retPos = -1;
          active.forEach(function (st, idx) { if (st.id === "d6-ots-return") retPos = idx; });
          if (retPos >= 0) {
            active.slice(retPos + 1).forEach(function (st) {
              if (!isSkeletonStop(st) && !warnings[st.id]) {
                warnings[st.id] = "此站排在「OTS 還車」之後，已無自駕車輛；請確認是否上移到還車之前，或改期到其他天。";
              }
            });
          }
        }
        return warnings;
      }

      var app = document.getElementById("app");

      // ---- exchange rate (multi-source, client-side) ----
      // Tried in order; each is CORS-open and needs no key. A single
      // source failing on one phone/network (e.g. Safari "Load failed")
      // must not leave the page without a rate: fall through to the next
      // source, and finally to the last stored / built-in default rate.
      var RATE_SOURCES = [
        {
          source: "frankfurter",
          url: "https://api.frankfurter.dev/v2/rate/JPY/TWD",
          parse: function (d) {
            return d && typeof d.rate === "number" && d.date
              ? { rate: d.rate, date: String(d.date).slice(0, 10) } : null;
          }
        },
        {
          source: "erapi",
          url: "https://open.er-api.com/v6/latest/JPY",
          parse: function (d) {
            var r = d && d.rates ? Number(d.rates.TWD) : NaN;
            if (!(r > 0)) return null;
            var date = d.time_last_update_unix
              ? new Date(d.time_last_update_unix * 1000).toISOString().slice(0, 10) : "";
            return { rate: r, date: date };
          }
        },
        {
          source: "currencyapi",
          url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/jpy.json",
          parse: function (d) {
            var r = d && d.jpy ? Number(d.jpy.twd) : NaN;
            return r > 0 ? { rate: r, date: d.date ? String(d.date).slice(0, 10) : "" } : null;
          }
        }
      ];
      function fetchRateFrom(src) {
        var opts = { cache: "no-store", credentials: "omit" };
        var timer = null;
        if (typeof AbortController !== "undefined") {
          var ctrl = new AbortController();
          opts.signal = ctrl.signal;
          timer = setTimeout(function () { ctrl.abort(); }, 6000);
        }
        return fetch(src.url, opts)
          .then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
          })
          .then(function (data) {
            var parsed = src.parse(data);
            // Sanity range rejects inverted/garbage payloads (JPY->TWD ~0.2).
            if (!parsed || !(parsed.rate > 0.01 && parsed.rate < 2))
              throw new Error("bad payload");
            return { rate: parsed.rate, date: parsed.date, source: src.source };
          })
          .then(function (v) { if (timer) clearTimeout(timer); return v; },
                function (e) { if (timer) clearTimeout(timer); throw e; });
      }
      // No manual "更新匯率" button: entering the 記帳 tab refreshes the
      // rate automatically (auto=true). Auto refresh never overrides a
      // manual rate and stays silent in simulation mode. Returns true
      // when a refresh started (and already rendered), so callers do not
      // render twice.
      function refreshRate(auto) {
        if (ui.simEnabled) {
          if (!auto) { ui.moneyError = SIM_BLOCK_MSG; renderKeepScroll(); }
          return false;
        }
        if (auto && store.manualRate) return false;
        if (ui.rateRefreshing) return false;
        ui.rateRefreshing = true;
        var shouldPaintNow = !auto || ui.tab === "money" || ui.tab === "settle";
        if (shouldPaintNow) renderKeepScroll();
        var chain = Promise.reject(new Error("start"));
        RATE_SOURCES.forEach(function (src) {
          chain = chain.catch(function () { return fetchRateFrom(src); });
        });
        chain
          .then(function (got) {
            store.rate = got;
            ui.rateError = null;
            save();
          })
          .catch(function () {
            // Keep whatever currentRate() falls back to; explain in plain
            // words instead of surfacing a raw browser error.
            ui.rateError = store.rate
              ? "目前連不上匯率來源，沿用上次匯率；稍後再點一次「記帳」會自動重試，或輸入手動匯率。"
              : "目前連不上匯率來源，先用內建參考匯率換算；稍後再點一次「記帳」會自動重試，或輸入手動匯率。";
          })
          .then(function () {
            ui.rateRefreshing = false;
            if (auto && ui.tab !== "money" && ui.tab !== "settle") return;
            // The refresh runs in the background while the user may
            // already be typing an amount/note; keep their focus, caret
            // and scroll position instead of jumping on re-render.
            var ae = document.activeElement;
            var fid = ae && ae.id ? ae.id : null;
            var selStart = null, selEnd = null;
            try { selStart = ae.selectionStart; selEnd = ae.selectionEnd; } catch (e) {}
            renderKeepScroll();
            if (fid) {
              var el = document.getElementById(fid);
              if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
                try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
                if (selStart != null) {
                  try { el.setSelectionRange(selStart, selEnd); } catch (e) {}
                }
              }
            }
          });
        return true;
      }
      function maybeRefreshOnOpen() {
        if (store.manualRate) return;
        var stale = !store.rate || !store.rate.date ||
          (Date.now() - new Date(store.rate.date + "T00:00:00").getTime() > 36 * 3600 * 1000);
        if (stale) refreshRate(true);
      }

      // ---- FunPASS / medical info (from itinerary document images) ----
      var FUNPASS_TICKETS = [
        "美麗海水族館（超值系列不包含）", "古宇利海洋塔", "沖繩水果樂園", "名護鳳梨園",
        "名護動植物園", "DINO恐龍園亞熱帶森林", "琉球村", "東南植物樂園",
        "沖繩世界（玉泉洞）", "沖繩兒童王國", "DMM水族館", "沖繩Triple Marine",
        "沖繩首里城公園", "萬座毛", "勝連城跡", "沖繩南城南條飯店"
      ];
      var FUNPASS_FOOD = [
        "古宇利島うみんちゅ Seafood", "燒肉どうらく", "回転寿司北海素材", "WaGyu-Cafe KAPUKA",
        "Hawaiian-Cafe KAPUKA", "牛骨琉球", "Blue Seal（北谷店）", "Duc Mom",
        "Blue Seal（豐崎店）", "Zootons漢堡（那霸店）", "MIL COMIDAS", "VAMOS",
        "Zootons漢堡（首里店）", "Yanbaru Gelato and Macaron", "Shop La Vous",
        "琉球村（餐飲）", "東南植物樂園（餐飲）", "沖繩世界（餐飲）",
        "Yanbaru Gelato Aeon Mall Okinawa Rycom（來客夢內）", "Yanbaru Gelato iias",
        "Yanbaru Gelato Daisekirinzan", "Yanbaru Gelato Urasoe Parco City",
        "Yanbaru Gelato HANASAKI MARCHE", "Cafe R", "本部水產",
        "Blue Seal（名護店）", "Blue Seal（牧港本店）"
      ];
      var FUNPASS_SHOP = [
        "Marine Club UMI", "唐吉訶德（宜野灣店）", "DEGU藥妝", "札幌藥妝（國際通）",
        "唐吉訶德（國際通大道店）", "御菓子御殿", "Dreamレンタカー租車", "牧志下町屋台村",
        "沖繩國際通物產公社", "Washita Shop", "沖繩行腳租車", "完美行（機場取貨）",
        "drug eleven（免稅店鋪適用）", "Alpen（全店鋪適用）", "iias",
        "沖繩DTS租車", "Kojima X Bic Camera（免稅店鋪適用）"
      ];
      // Keywords marking a FunPASS list item as part of this itinerary
      // (same as MVP; the Don Quijote dinners are the Tsubogawa store in
      // the hotel building, not the Kokusai-dori store in the list).
      var FUNPASS_ITINERARY_KEYS = ["古宇利海洋塔", "名護鳳梨園", "沖繩世界", "首里城"];
      var HOSPITALS = [
        { group: "北部（本部・古宇利・名護一帶）", items: [
          { name: "沖繩県立北部病院", area: "名護近郊", tel: "0980-52-2719", h24: true,
            note: "北部地區 24 小時急診醫院（第 1–2 天在本部町、古宇利一帶時最近）。", nav: "沖縄県立北部病院" },
          { name: "北部地区医師会病院", area: "名護近郊", tel: "0980-54-1111", h24: true,
            note: "24 小時急診醫院。", nav: "北部地区医師会病院" }
        ]},
        { group: "中部（伊計島・來客夢一帶）", items: [
          { name: "德洲会病院", area: "北谷・北中城（來客夢對面）", tel: "098-932-1110", h24: true,
            note: "24 小時急診醫院，永旺夢樂城沖繩來客夢對面。", nav: "中部徳洲会病院" }
        ]},
        { group: "那霸（飯店・南部行程）", items: [
          { name: "沖繩協同病院", area: "那霸近郊", tel: "098-853-1200", h24: true,
            note: "那霸一帶 24 小時急診醫院。", nav: "沖縄協同病院" },
          { name: "又吉小児科", area: "那霸市區・小兒科", tel: "098-861-5110",
            note: "12 歲以下 OK。上午 09:00–13:00、下午 15:00–18:00；週日休息。", nav: "又吉小児科 那覇" },
          { name: "宮城小児科", area: "那霸市區・小兒科", tel: "098-863-8811",
            note: "上午 09:30–12:00、下午 14:00–18:00；週六 09:30–12:00；週日、國定假日休診。", nav: "宮城小児科 那覇" },
          { name: "赤嶺耳鼻喉科", area: "那霸市區・耳鼻喉科", tel: "098-858-5678", lang: "中文醫生",
            note: "有會說中文的日本醫生；12 歲以下不受理。每天 09:00–19:00、週日 09:00–12:30；週四休息、國定假日休診。", nav: "赤嶺耳鼻咽喉科 那覇" },
          { name: "ひろ耳鼻科・皮膚科・形成外科", area: "那霸市區・耳鼻科／皮膚科", tel: "098-861-1010",
            note: "每天 09:00–12:00、14:30–18:00；週六 09:00–13:00；週日、國定假日休診。", nav: "ひろ耳鼻科皮膚科形成外科 那覇" }
        ]}
      ];
      var PHRASES_COMMON = [
        ["薬を買いたいです", "在藥局想要買藥時"],
        ["病院を探しています", "請人幫忙找醫院時"],
        ["受診したいです", "在醫院掛號看診時"],
        ["診断書が欲しいです", "請醫生開診斷書時"],
        ["〜に行きたいです", "跟計程車司機說「請帶我去〜」"]
      ];
      var PHRASES = [
        ["熱がある", "發燒"], ["鼻づまり", "鼻塞"], ["頭痛", "頭痛"], ["寒気がする", "發冷"],
        ["喉が痛い", "喉嚨痛"], ["痰が出る", "有痰"], ["咳が出る", "咳嗽"], ["耳が詰まる", "耳朵塞住"],
        ["下痢", "拉肚子"], ["お腹が痛い", "肚子痛"], ["血が出る", "流血"], ["吐いた", "吐了"],
        ["ぶつかった", "撞到"], ["ケガをした", "受傷"], ["転んだ", "摔倒"], ["火傷した", "燙傷"],
        ["かぶれた", "起疹子"], ["虫に刺された", "被蟲咬"], ["痺れた", "麻麻的"], ["痛みがある", "感到疼痛"]
      ];

      function infoImage(src, caption, alt) {
        return '<figure class="info-photo"><button type="button" data-zoom="' + esc(src) +
          '" data-zoom-title="' + esc(caption) + '" aria-label="放大圖片：' + esc(caption) + '">' +
          '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async"></button>' +
          "<figcaption>" + esc(caption) + " · 取自行程檔</figcaption></figure>";
      }
      function telHref(tel) { return "tel:+81" + tel.replace(/^0/, "").replace(/-/g, ""); }
      function hospNavUrl(h) {
        return "https://www.google.com/maps/dir/?api=1&destination=" +
          encodeURIComponent(h.nav) + "&travelmode=driving";
      }

      var FUNPASS_GROUPS = [
        { key: "funpass-tickets", label: "景點門票", unit: "項", items: FUNPASS_TICKETS },
        { key: "funpass-food", label: "美食餐飲", unit: "處", items: FUNPASS_FOOD },
        { key: "funpass-shop", label: "購物折扣", unit: "處", items: FUNPASS_SHOP }
      ];
      function funpassFilterGroup(g, rawQuery) {
        var q = (rawQuery || "").trim();
        var fq = q.toLowerCase();
        var shown = g.items.filter(function (t) {
          return !fq || t.toLowerCase().indexOf(fq) >= 0;
        });
        var title = fq
          ? (g.label + "（符合 " + shown.length + " / " + g.items.length + " " + g.unit + "）")
          : (g.label + "（" + g.items.length + " " + g.unit + "）");
        var bodyHtml;
        if (!shown.length) {
          bodyHtml = '<p class="small dim" style="margin:0.5rem 0 0">沒有符合「' +
            esc(q) + '」的店家。</p>';
        } else {
          var out = '<ol class="info-list">';
          shown.forEach(function (t) {
            var hit = FUNPASS_ITINERARY_KEYS.some(function (k) {
              return t.indexOf(k) >= 0;
            });
            out += '<li' + (hit ? ' class="hit"' : "") + ">" + esc(t) +
              (hit ? ' <span class="badge-fixed">本行程有排</span>' : "") + "</li>";
          });
          bodyHtml = out + "</ol>";
        }
        return { shown: shown, title: title, bodyHtml: bodyHtml };
      }
      function funpassSearchStat(rawQuery) {
        var q = (rawQuery || "").trim();
        if (!q) return "";
        var fq = q.toLowerCase();
        var total = 0;
        FUNPASS_GROUPS.forEach(function (g) {
          g.items.forEach(function (t) {
            if (t.toLowerCase().indexOf(fq) >= 0) total++;
          });
        });
        return total > 0
          ? ("找到 " + total + " 處符合「" + q + "」的店家")
          : ("找不到符合「" + q + "」的店家。");
      }
      // Update FunPASS search results strictly in place: never rebuild app.innerHTML
      // or re-focus the input, so iOS Safari never auto-scrolls or interrupts Zhuyin IME.
      function updateFunpassSearchDom() {
        var rawQuery = ui.funpassQuery || "";
        var hasQuery = !!rawQuery.trim();
        var statEl = document.getElementById("funpass-search-stat");
        if (statEl) {
          var msg = funpassSearchStat(rawQuery);
          statEl.textContent = msg;
          statEl.hidden = !msg;
        }
        FUNPASS_GROUPS.forEach(function (g) {
          var det = app.querySelector('details[data-help-key="' + g.key + '"]');
          if (!det) return;
          var res = funpassFilterGroup(g, rawQuery);
          var sum = det.querySelector("summary");
          var body = det.querySelector(".help-body");
          if (sum) sum.textContent = res.title;
          if (body) body.innerHTML = res.bodyHtml;
          if (hasQuery) {
            var shouldOpen = res.shown.length > 0;
            ui.helpOpen[g.key] = shouldOpen;
            det.open = shouldOpen;
          }
        });
      }

      function renderInfo() {
        var html = "";
        // Storage capacity / backup live only in the 備份 tab (MVP layout);
        // 資訊 keeps reference info only.
        // FunPASS
        html += '<h2 class="info-h">沖繩 FunPASS 適用範圍</h2>';
        html += helpDetails("funpass-notes", "FunPASS 購買與使用注意事項",
          '<p>記得<strong>出發前 28 天買沖繩 FunPASS 五合一方案</strong>，效期為預訂後 28 天內有效。' +
          '注意：<strong>FunPASS 超值系列不包含美麗海水族館門票</strong>。適用店家與優惠內容可能變動，使用前請以官方公告為準：' +
          '<a href="https://okinawa.funpass.app/" target="_blank" rel="noopener noreferrer">okinawa.funpass.app</a></p>');
        html += infoImage("assets/funpass-map.png", "OKINAWA FunPASS 好好玩沖繩護照使用地圖",
          "FunPASS 使用地圖：景點門票、美食餐飲、購物折扣適用位置總覽");
        html += '<h3 class="info-sub">本行程會用到的</h3>';
        html += '<ul class="per-stop">';
        STOPS.filter(function (st) { return st.funpass; }).forEach(function (st) {
          html += "<li><span>" + esc(st.day.slice(5).replace("-", "/")) + " " + fmt(st.startMin) + " " +
            esc(st.title) + '</span><span class="small dim">' + esc(st.funpass) + "</span></li>";
        });
        html += "</ul>";
        html += '<label class="field" style="margin-top:0.75rem">搜尋 FunPASS 適用店家' +
          '<input class="input" type="search" data-funpass-search="1" autocomplete="off" autocorrect="off" spellcheck="false" ' +
          'placeholder="例如：唐吉訶德、Blue Seal" value="' +
          esc(ui.funpassQuery || "") + '" aria-label="搜尋 FunPASS 適用店家"></label>';
        var fpStat = funpassSearchStat(ui.funpassQuery || "");
        html += '<p id="funpass-search-stat" class="small" style="margin:0.35rem 0 0;font-weight:700"' +
          (fpStat ? "" : " hidden") + ' role="status">' + esc(fpStat) + "</p>";
        FUNPASS_GROUPS.forEach(function (g) {
          var res = funpassFilterGroup(g, ui.funpassQuery || "");
          html += helpDetails(g.key, res.title, res.bodyHtml);
        });

        // Medical
        html += '<h2 class="info-h">醫療資訊・緊急求助</h2>';
        html += '<div class="emergency-row">' +
          '<a href="tel:119"><span class="num mono">119</span>救護車・消防</a>' +
          '<a class="police" href="tel:110"><span class="num mono">110</span>警察</a></div>';
        html += helpDetails("hospital-notes", "醫院清單使用說明",
          '<p>緊急先撥 <strong>119</strong>（救護車／消防）；交通事故／治安撥 <strong>110</strong>（警察）。以下醫院依行程區域分組，點「撥打電話」可直接打，點「Google 導航」開路線。診療時間整理自行程檔圖卡，可能變動，就醫前請先電話確認。</p>');
        HOSPITALS.forEach(function (g, gi) {
          var cards = "";
          g.items.forEach(function (h) {
            cards += '<article class="hosp-card" style="color:var(--text)"><div class="hosp-head"><div>' +
              '<p class="hosp-name">' + esc(h.name) + '</p><p class="hosp-area">' + esc(h.area) + "</p></div>";
            if (h.h24) cards += '<span class="badge-24h">24 小時急診</span>';
            else if (h.lang) cards += '<span class="badge-lang">' + esc(h.lang) + "</span>";
            cards += '</div><p class="hosp-note">' + esc(h.note) + "</p>";
            cards += '<div class="btnrow"><a class="btn primary" href="' + telHref(h.tel) + '">撥打 ' + esc(h.tel) + "</a>" +
              '<a class="btn" href="' + esc(hospNavUrl(h)) + '" target="_blank" rel="noopener noreferrer">Google 導航</a></div>';
            cards += "</article>";
          });
          html += helpDetails("hosp-group-" + gi, g.group + "（" + g.items.length + " 間）", cards);
        });
        html += helpDetails("hosp-raw-img", "查看原始就醫圖卡",
          infoImage("assets/hospitals.png", "沖繩就醫圖卡（醫院電話與診療時間）",
            "沖繩醫院圖卡：協同病院、德洲会病院、北部病院等電話與診療時間"));

        // Symptoms
        html += '<h2 class="info-h">症狀說明・日文指認卡</h2>';
        html += '<p class="small" style="margin:0.5rem 0 0">點卡片放大日文，拿給醫生、藥師或路人看。</p>';
        html += '<div class="phrase-common">';
        PHRASES_COMMON.forEach(function (ph) {
          html += '<button type="button" class="phrase-card" data-phrase-jp="' + esc(ph[0]) +
            '" data-phrase-zh="' + esc(ph[1]) + '"><span class="jp">' + esc(ph[0]) +
            '</span><span class="zh">' + esc(ph[1]) + "</span></button>";
        });
        html += '</div><div class="phrase-grid">';
        PHRASES.forEach(function (ph) {
          html += '<button type="button" class="phrase-card" data-phrase-jp="' + esc(ph[0]) +
            '" data-phrase-zh="' + esc(ph[1]) + '"><span class="jp">' + esc(ph[0]) +
            '</span><span class="zh">' + esc(ph[1]) + "</span></button>";
        });
        html += "</div>";
        html += '<p class="small dim" style="margin:0.75rem 0 0">搭計程車時：司機先生，請帶我去＿＿。→「＿＿に行きたいです。」</p>';
        html += helpDetails("sym-raw-img", "查看原始症狀圖卡",
          infoImage("assets/symptoms.png", "症狀說明圖卡（日文／中文對照）",
            "症狀說明圖卡：發燒、鼻塞、頭痛等日文說法對照"));

        return html;
      }

      function renderOverlays() {
        var html = "";
        if (ui.zoom) {
          var zGal = Array.isArray(ui.zoom.gallery) && ui.zoom.gallery.length > 1 ? ui.zoom.gallery : null;
          var zIdx = zGal ? Math.max(0, Math.min(zGal.length - 1, ui.zoom.idx || 0)) : 0;
          var zTitle = zGal ? (ui.zoom.title + "（" + (zIdx + 1) + "/" + zGal.length + "）") : ui.zoom.title;
          var zSrc = zGal ? zGal[zIdx] : ui.zoom.src;
          html += '<div class="overlay zoom-on-top" role="dialog" aria-modal="true" aria-label="' + esc(zTitle) + '">' +
            '<div class="overlay-bar"><span class="t">' + esc(zTitle) + "</span>" +
            '<span><button type="button" data-zoom-toggle="1">' + (ui.zoom.big ? "縮小" : "再放大") + "</button> " +
            '<button type="button" data-overlay-close="1">關閉 ✕</button></span></div>' +
            '<div class="lb-scroll"><img src="' + esc(zSrc) + '" alt="' + esc(zTitle) +
            '" style="width:' + (ui.zoom.big ? "220vw" : "100%") + '"></div>' +
            (zGal
              ? '<div class="show-bar"><button type="button" data-zoom-step="-1">‹ 上一張</button>' +
                '<button type="button" data-zoom-step="1">下一張 ›</button></div>'
              : "") +
            '<p class="lb-hint">可上下左右滑動看細節；按「再放大」看得更清楚。</p></div>';
        }
        if (ui.editingWish) {
          html += renderWishEditModal();
        }
        if (ui.editingNote) {
          html += renderStopNoteEditModal();
        }
        if (ui.sensitiveWarn && ui.sensitiveWarn.length) {
          html += '<div class="sensitive-backdrop"><div class="sensitive-dialog" role="alertdialog" aria-modal="true" aria-labelledby="sensitive-title" aria-describedby="sensitive-desc">';
          html += '<h2 id="sensitive-title">⚠ 這看起來像敏感資料</h2>';
          html += '<p id="sensitive-desc">你輸入的文字可能包含：</p><ul>';
          ui.sensitiveWarn.forEach(function (f) {
            html += "<li>" + esc(f.label) +
              (f.masked ? ' <span class="masked">（' + esc(f.masked) + "）</span>" : "") + "</li>";
          });
          html += "</ul>";
          html += "<p>建議不要把訂位／預約代號、護照、身分證、電話、Email、信用卡號或密碼存進旅遊助手：備份檔外流、截圖分享或手機遺失時都可能被看到。請改存 iPhone「備忘錄」上鎖或 Apple Wallet。</p>";
          html += '<p class="small dim">偵測是格式比對，可能誤判，也可能漏掉；照片裡的文字偵測不到，請一併留意不要拍到證件或訂位畫面。</p>';
          html += '<div class="sensitive-actions">' +
            '<button type="button" class="btn primary" data-sensitive-cancel="1">取消，回去修改</button>' +
            '<button type="button" class="btn warn-btn" data-sensitive-confirm="1">仍要儲存</button></div>';
          html += "</div></div>";
        }
        if (ui.phrase) {
          html += '<div class="overlay" role="dialog" aria-modal="true" aria-label="日文指認卡" data-overlay-close="1">' +
            '<div class="phrase-big"><p class="jp">' + esc(ui.phrase.jp) + '</p>' +
            '<p class="zh">' + esc(ui.phrase.zh) + "</p>" +
            '<p class="lb-hint" style="margin-top:2rem">拿給對方看即可，點畫面任意處關閉</p></div></div>';
        }
        return html;
      }


      // ---- delay / distance / now-next helpers ----
      function delayText(offsetMin) {
        if (offsetMin > 0) return "延誤 " + offsetMin + " 分鐘";
        if (offsetMin < 0) return "提早 " + (-offsetMin) + " 分鐘";
        return "準時（無延誤）";
      }
      function distKm(a, b) {
        if (a.lat == null || b.lat == null) return null;
        var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
        var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) *
          Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * R * Math.asin(Math.sqrt(h));
      }
      function fmtKm(km) { return km < 1 ? Math.round(km * 1000) + " 公尺" : (Math.round(km * 10) / 10) + " 公里"; }
      // Segment description between consecutive stops (MVP segmentLabel).
      function segmentLabel(a, b) {
        var tb = travelBetween(a, b);
        var km = tb.km;
        var travel = tb.min;
        if (km != null && km < 0.05) {
          if (b.title.indexOf("唐吉訶德") >= 0)
            return "同一棟（飯店 1–2 樓，搭電梯下樓即可，不用開車）";
          return travel > 0
            ? "同一地點，移動約 " + travel + " 分（不用開車）"
            : "同一地點，不用開車";
        }
        if (km != null && km <= 0.2 && travel <= 10)
          return "步行約 " + Math.round(km * 1000) + " 公尺 · 約 " + travel + " 分";
        var parts = [];
        if (km != null) parts.push("直線約 " + fmtKm(km));
        if (travel != null)
          parts.push((tb.estimated ? "預估車程約 " + travel + " 分（距離估算）" : "車程約 " + travel + " 分"));
        return parts.join(" · ");
      }
      function distFromMeKm(s) {
        var fix = ui.geoLastFix || (ui.mapLocActive ? ui.mapLocFix : null);
        if (!fix || s.lat == null) return null;
        return distKm({ lat: fix.lat, lng: fix.lng }, s);
      }
      // Absolute instant (ms) of a stop's adjusted start/end on its effective day (JST).
      function stopInstant(stop, useEnd) {
        var sc = schedOf(stop);
        var mins = useEnd ? sc.end : sc.start;
        return Date.parse(stopDayOf(stop) + "T00:00:00+09:00") + mins * 60000;
      }
      // Countdown baseline = Day 1 first stop (2027-04-12 12:10 JST),
      // same as the MVP version.
      var TRIP_START = Date.parse("2027-04-12T12:10:00+09:00");
      function fmtCountdown(ms) {
        if (ms <= 0) return "現在";
        var totalMin = Math.floor(ms / 60000);
        var d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
        if (d > 0) return d + " 天 " + h + " 小時 " + m + " 分";
        if (h > 0) return h + " 小時 " + m + " 分";
        return m + " 分鐘";
      }
      function fmtDurationMin(mins) {
        var m = Math.max(0, Math.round(mins || 0));
        var h = Math.floor(m / 60), r = m % 60;
        if (h > 0 && r > 0) return h + " 小時 " + r + " 分";
        if (h > 0) return h + " 小時";
        return r + " 分鐘";
      }
      // Actual check-in record for a stop (simulation records stay in
      // memory and never touch the real ones).
      function visitOf(stop) {
        return ui.simEnabled ? (ui.simVisits[stop.id] || null) : geoVisit(stop.id);
      }
      // Day-scoped progress engine: during trip days, tracks ONLY today's
      // effective schedule (including stops moved into today), so check-ins
      // on other days can never jump past today's itinerary.
      function nowNext() {
        var now = nowMs();
        var effToday = effectiveTodayStr();
        var isTripDay = DAYS.some(function (d) { return d.day === effToday; });
        var sorted = [];
        DAYS.forEach(function (d) {
          dayStops(d.day).forEach(function (s) {
            if (!isSkipped(s)) sorted.push(s);
          });
        });
        if (!isTripDay) {
          var firstUpcoming = sorted.filter(function (s) { return stopInstant(s) > now; })[0] || null;
          return { now: now, current: null, next: firstUpcoming, prevDone: null, sorted: sorted };
        }
        var todayList = dayStops(effToday).filter(function (s) { return !isSkipped(s); });
        var current = null, next = null, open = null, lastDoneIdx = -1, prevDone = null;
        todayList.forEach(function (s, i) {
          var v = visitOf(s);
          if (!v) return;
          if (v.departedAt) {
            if (i > lastDoneIdx) { lastDoneIdx = i; prevDone = s; }
          } else if (v.arrivedAt && (!open || v.arrivedAt > visitOf(open).arrivedAt)) {
            open = s;
          }
        });
        if (open) {
          current = open;
        } else {
          todayList.forEach(function (s, i) {
            if (i <= lastDoneIdx) return;
            var start = stopInstant(s);
            var end = (s.endMin != null || isStopMoved(s)) ? stopInstant(s, true)
              : (todayList[i + 1] ? stopInstant(todayList[i + 1]) : start + 3600000);
            if (start <= now && now < end) current = s;
          });
        }
        if (current) {
          var curIdx = todayList.indexOf(current);
          for (var i = curIdx + 1; i < todayList.length && !next; i++) {
            var cv = visitOf(todayList[i]);
            if (!(cv && cv.departedAt)) next = todayList[i];
          }
        } else {
          for (var k = lastDoneIdx + 1; k < todayList.length && !next; k++) {
            var kv = visitOf(todayList[k]);
            if (kv && kv.departedAt) continue;
            if (stopInstant(todayList[k]) > now) next = todayList[k];
          }
          if (!next) {
            for (var j = lastDoneIdx + 1; j < todayList.length && !next; j++) {
              var jv = visitOf(todayList[j]);
              if (!(jv && jv.departedAt)) next = todayList[j];
            }
          }
        }
        // If today's stops are all finished, preview the first stop of the next day.
        if (!next) {
          var di = -1;
          DAYS.forEach(function (d, idx) { if (d.day === effToday) di = idx; });
          if (di >= 0 && di + 1 < DAYS.length) {
            next = dayStops(DAYS[di + 1].day).filter(function (s) { return !isSkipped(s); })[0] || null;
          }
        }
        return { now: now, current: current, next: next, prevDone: prevDone, sorted: sorted };
      }
      function dayLabel(day) {
        var d = DAYS.filter(function (x) { return x.day === day; })[0];
        return d ? d.label + "（" + d.short + "）" : day;
      }
      function stopTimeRange(s) {
        var sc = schedOf(s);
        return fmt(sc.start) + (s.endMin != null ? " – " + fmt(sc.end) : "");
      }

      // ---- automatic geolocation arrival / departure (this device only) ----
      // Three layers sharing one persisted state (geoTrack / geoVisits):
      // 1) Intermittent sampling: one fix on page open / return to foreground.
      //    First-seen inside a stop is persisted; a later sample >=10 min on
      //    still inside confirms arrival backdated to first-seen. Confirmed
      //    arrival then found outside (or inside a later stop) queues a
      //    yes/no confirmation with a wheel to adjust the departure time.
      // 2) Manual big 「我到了」/「我離開了」 buttons (work even if auto is off).
      // 3) Continuous watchPosition while the page is open: >=10 min inside
      //    confirms arrival, >=5 min outside radius+buffer confirms departure.
      // Opt-in for location; nothing is uploaded. Fixes with accuracy worse
      // than 100 m are ignored. Stops are judged in itinerary order so
      // neighbouring stops with overlapping radii do not steal each other.
      var GEO_DWELL_MS = 10 * 60 * 1000;
      var GEO_EXIT_MS = 5 * 60 * 1000;
      var GEO_MAX_ACC_M = 100;
      var GEO_GAP_MS = 10 * 60 * 1000; // longer silence = intermittent sample
      var GEO_MAX_CANDIDATE_SPEED = 4.5; // m/s (~16 km/h): driving past, not visiting
      function geoMovingFast(fix) {
        return !!(fix && fix.speed != null && isFinite(fix.speed) && fix.speed > GEO_MAX_CANDIDATE_SPEED);
      }
      // Per-stop judging radius (metres), sized to the place: large parks
      // 400-600, beaches / capes / streets 250-350, hotels / airport 150-200,
      // shops / restaurants 75-100. User-adjustable per stop (geoRadius).
      function geoRadiusFor(stop) {
        var override = Number(store.geoRadius[String(stop.id)]);
        if (override > 0) return override;
        if (stop.radius) return stop.radius;
        var t = stop.title;
        if (/機場/.test(t)) return 200;
        if (/城|世界|鳳梨園|夢樂城/.test(t)) return 500;
        if (/海灘|沙灘|岬|國際通/.test(t)) return 300;
        if (/入住|STAY|Marine|退房/.test(t)) return 150;
        if (/神社|寺|塔/.test(t)) return 200;
        if (/餐|飯|カフェ|店|唐吉訶德/.test(t)) return 100;
        return 150;
      }
      function geoBufferM(radius) {
        return Math.max(40, Math.min(150, Math.round(radius * 0.25)));
      }
      function geoExitRadiusFor(stop) {
        var r = geoRadiusFor(stop);
        return r + geoBufferM(r);
      }
      function geoDistM(fix, stop) {
        if (stop.lat == null || stop.lng == null) return null;
        var km = distKm({ lat: fix.lat, lng: fix.lng }, stop);
        return km == null ? null : km * 1000;
      }
      function geoFmtDist(m) {
        if (m == null) return "";
        return m < 1000 ? Math.round(m) + " 公尺" : (Math.round(m / 100) / 10) + " 公里";
      }
      function geoStopById(id) {
        return stopById(id);
      }
      function geoVisit(stopId) {
        var v = store.geoVisits[String(stopId)];
        return (v && typeof v === "object") ? v : null;
      }
      function geoEnsureVisit(stopId) {
        var key = String(stopId);
        if (!store.geoVisits[key] || typeof store.geoVisits[key] !== "object")
          store.geoVisits[key] = { arrivedAt: null, departedAt: null, source: "auto" };
        return store.geoVisits[key];
      }
      function geoJstDay(ms) {
        return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date(ms));
      }
      function geoOriginalInstant(stop, useEnd) {
        var d = stopDayOf(stop);
        if (isStopMoved(stop)) {
          var sc = schedOf(stop);
          return Date.parse(d + "T00:00:00+09:00") + (useEnd ? sc.end : sc.start) * 60000;
        }
        var mins = (useEnd && stop.endMin != null) ? stop.endMin : stop.startMin;
        return Date.parse(d + "T00:00:00+09:00") + mins * 60000;
      }
      function geoRenderKeepScroll() {
        renderKeepScroll();
      }
      function geoUpdateStatusDom() {
        var el = document.getElementById("geo-status-text");
        if (el) el.innerHTML = geoStatusHtml();
        var meta = document.getElementById("geo-meta-text");
        if (meta) meta.textContent = geoMetaText();
      }
      function geoStatusHtml() {
        if (ui.simEnabled)
          return '<span class="st-title">模擬模式</span>：自動定位判定暫停，請用「我到了／我離開了」演練。';
        if (ui.geoError)
          return '<span class="st-title">定位暫時無法使用</span>：' + esc(ui.geoError);
        if (!store.geoEnabled)
          return '<span class="st-title">自動定位記錄：關閉</span>。手動「我到了／我離開了」仍可記錄。';
        var track = store.geoTrack;
        var fix = ui.geoLastFix;
        if (track) {
          var stop = geoStopById(track.stopId);
          if (stop) {
            var dist = fix ? geoDistM(fix, stop) : null;
            var distText = dist != null ? "（距判定中心約 " + geoFmtDist(dist) + "）" : "";
            if (track.phase === "candidate") {
              var stayed = fix ? Math.max(0, Math.floor((fix.at - track.enteredAt) / 60000)) : 0;
              return '<span class="st-title">已進入「' + esc(stop.title) + '」判定範圍</span>' + esc(distText) +
                "，首次發現 " + jstTime(new Date(track.enteredAt)) +
                "；停留滿 10 分鐘記錄抵達（目前約 " + stayed + " 分鐘）。";
            }
            if (track.phase === "exiting") {
              if (geoPendingConfirm(stop.id))
                return '<span class="st-title">你似乎已離開「' + esc(stop.title) + '」</span>' + esc(distText) +
                  "，請在上方確認視窗核對離開時間。";
              var out = fix ? Math.max(0, Math.floor((fix.at - track.exitSince) / 60000)) : 0;
              return '<span class="st-title">已離開「' + esc(stop.title) + '」判定範圍</span>' + esc(distText) +
                "，持續 5 分鐘未返回將記錄離開（已離開約 " + out + " 分鐘，離開時間回溯至 " +
                jstTime(new Date(track.exitSince)) + "）。";
            }
            var v = geoVisit(stop.id);
            return '<span class="st-title">正在「' + esc(stop.title) + '」</span>' + esc(distText) +
              (v && v.arrivedAt ? "，實際抵達 " + jstTime(new Date(v.arrivedAt)) : "") +
              "。離開判定範圍持續 5 分鐘後，自動記錄離開。";
          }
        }
        if (!fix) return '<span class="st-title">自動定位記錄：開啟</span>，正在取得目前位置…';
        if (geoMovingFast(fix) && !track)
          return '<span class="st-title">移動中</span>（時速約 ' + Math.round(fix.speed * 3.6) +
            ' 公里），不會建立抵達判定。';
        var today = geoJstDay(fix.at);
        var isTripDay = DAYS.some(function (d) { return d.day === today; });
        if (!isTripDay)
          return '<span class="st-title">自動定位記錄：開啟</span>，今天不在行程日（4/12–4/17），不會記錄。';
        if (ui.geoExpectedId != null) {
          var exp = geoStopById(ui.geoExpectedId);
          if (exp)
            return '<span class="st-title">自動定位記錄：開啟</span>，尚未進入下一站「' + esc(exp.title) +
              '」判定範圍' +
              (ui.geoExpectedDist != null ? "（目前距離約 " + geoFmtDist(ui.geoExpectedDist) + "）" : "") + "。";
        }
        return '<span class="st-title">自動定位記錄：開啟</span>，今日行程點已判定完畢或不在判定時段內。';
      }
      function geoMetaText() {
        var parts = [];
        if (store.geoEnabled && ui.geoLastFix) {
          parts.push("最後定位 " + jstTime(new Date(ui.geoLastFix.at)) +
            "（精度約 ±" + Math.round(ui.geoLastFix.acc || 0) + " 公尺）");
          if (ui.geoIgnoredAcc != null)
            parts.push("最近一筆精度 ±" + Math.round(ui.geoIgnoredAcc) + " 公尺超過 100 公尺，已忽略不判定");
        }
        return parts.length ? parts.join("。") + "。" : "";
      }
      function renderGeoCard() {
        var html = '<section class="card geo-card" aria-label="自動定位記錄">';
        html += '<div class="geo-head"><h2>自動定位記錄抵達／離開</h2>';
        html += '<button type="button" class="btn geo-toggle' + (store.geoEnabled ? "" : " primary") +
          '" data-geo-toggle="1" aria-pressed="' + store.geoEnabled + '"' +
          (ui.simEnabled ? " disabled" : "") + ">" +
          (ui.simEnabled ? "模擬中暫停定位設定" : store.geoEnabled ? "關閉自動定位" : "開啟自動定位") + "</button></div>";
        html += '<div class="geo-status" role="status"><span id="geo-status-text">' + geoStatusHtml() + "</span>" +
          '<p class="geo-meta" id="geo-meta-text">' + esc(geoMetaText()) + "</p></div>";
        if (ui.geoNotice) {
          html += '<div class="geo-notice" role="status">' + esc(ui.geoNotice) +
            ' <button type="button" class="visit-mini" data-geo-notice-close="1">知道了</button></div>';
        }
        html += helpDetails("geo-how", "判定方式與隱私（開啟前先看）",
          '<p class="geo-explain">三層判定：<strong>①間歇判定</strong>——每次打開程式定位一次，在某站範圍內先記「首次發現」時間，關掉程式沒關係，<strong>10 分鐘</strong>後再開仍在範圍內就確認抵達並回溯到首次發現（開車經過不會誤判）；已抵達後再開程式發現已離開範圍，會跳確認讓你核對離開時間。<strong>②手動按鈕</strong>——「現在」頁與每站卡片有「我到了／我離開了」大按鈕，按下即記錄，不開定位也能用。<strong>③持續判定</strong>——程式開著時停留滿 10 分鐘記錄抵達、離開範圍加緩衝持續 <strong>5 分鐘</strong>記錄離開。判定半徑依地點大小逐站設定（首里城、沖繩世界等大園區 450–600 公尺，海灘 250–350 公尺，餐廳小店 75–100 公尺，飯店機場 150–200 公尺），可在每站「延誤調整」裡微調。時速超過約 16 公里時視為開車經過，不會建立抵達判定。記錄離開後可一按順延後續行程；手動捲輪調整照常保留。</p>' +
          '<p>打開程式或回到前景時會定位一次補判；程式開著、螢幕亮著時持續判定，鎖屏或關閉即停止。首次在某站範圍內被發現後可以關掉程式，10 分鐘後再開仍在範圍內也會確認抵達。定位與記錄只存在這支手機，不會上傳。關閉自動定位時仍可用「我到了／我離開了」手動記錄；模擬模式中自動判定暫停，不會寫入真實抵達／離開。</p>');
        html += "</section>";
        return html;
      }
      function geoPendingConfirm(stopId) {
        return store.geoPrompts.filter(function (p) {
          return p.stopId === stopId && p.kind && p.kind !== "delay";
        })[0] || null;
      }
      function geoRound5(ms) { return Math.round(ms / 300000) * 300000; }
      function geoClampMs(ms, lo, hi) { return Math.max(lo, Math.min(hi, ms)); }
      function geoQueueConfirm(prompt) {
        if (geoPendingConfirm(prompt.stopId)) return false;
        prompt.createdAt = Date.now();
        store.geoPrompts.push(prompt);
        return true;
      }
      // Intermittent sample found the user outside a stop they had arrived
      // at (or first-seen >=10 min ago): do not guess the departure time.
      // Queue a confirmation showing last-inside / first-outside, with a
      // wheel to adjust and an option to shift later stops.
      function geoQueueDepartureConfirm(stop, opts) {
        var lastInsideAt = opts.lastInsideAt || opts.arrivedAt || opts.firstOutsideAt;
        var minAt = Math.max(lastInsideAt, opts.arrivedAt || 0);
        var maxAt = Math.max(minAt, opts.firstOutsideAt);
        var plannedEnd = stop.endMin != null ? geoOriginalInstant(stop, true) : null;
        var suggested;
        if (plannedEnd != null && plannedEnd >= minAt && plannedEnd <= maxAt) suggested = plannedEnd;
        else if (opts.laterStop) suggested = opts.firstOutsideAt - travelBetween(stop, opts.laterStop).min * 60000;
        else suggested = minAt + (maxAt - minAt) / 2;
        suggested = geoClampMs(geoRound5(suggested), minAt, maxAt);
        return geoQueueConfirm({
          kind: "departure-confirm", stopId: stop.id, day: stopDayOf(stop),
          arrivedAt: opts.arrivedAt || null,
          candidateLeft: !!opts.candidateLeft,
          lastInsideAt: lastInsideAt, firstOutsideAt: opts.firstOutsideAt,
          laterStopId: opts.laterStop ? opts.laterStop.id : null,
          laterTitle: opts.laterStop ? opts.laterStop.title : null,
          suggestedAt: suggested, minAt: minAt, maxAt: maxAt
        });
      }
      function geoPromptOffsetMin(stop, departedAt) {
        if (stop.endMin == null && !isStopMoved(stop)) return null;
        if (departedAt < geoOriginalInstant(stop, false)) return null; // left before it began: no pull
        var d = stopDayOf(stop);
        if (stopPosOf(stop) + 1 >= dayStops(d).length) return null;
        var offsetMin = Math.round((departedAt - geoOriginalInstant(stop, true)) / 60000);
        if (Math.abs(offsetMin) < 3 || Math.abs(offsetMin) > 360) return null;
        var current = delayOf(d);
        if (current.offsetMin === offsetMin && current.anchorId === stop.id) return null;
        return offsetMin;
      }
      function renderGeoPrompts() {
        if (ui.simEnabled) return ""; // real prompts wait until simulation ends
        if (!store.geoPrompts.length) return "";
        var p = store.geoPrompts[0];
        var stop = geoStopById(p.stopId);
        if (!stop) return "";
        // Corrupt/imported prompts must never crash the whole page.
        if (p.kind === "departure-confirm" && !(p.suggestedAt && p.minAt && p.maxAt && p.firstOutsideAt)) return "";
        if (p.kind === "arrival-confirm" && !(p.firstSeenAt && p.foundAt)) return "";
        if ((!p.kind || p.kind === "delay") && !p.departedAt) return "";
        var kind = p.kind || "delay";
        var more = store.geoPrompts.length > 1
          ? '<p class="small">另有 ' + (store.geoPrompts.length - 1) + " 筆記錄待確認。</p>" : "";
        if (kind === "arrival-confirm") {
          var ah = '<section class="geo-prompt" role="alertdialog" aria-label="抵達確認">';
          ah += "<h2>你還在「" + esc(stop.title) + "」嗎？</h2>";
          ah += "<p>系統在 <strong class=\"mono\">" + jstTime(new Date(p.firstSeenAt)) +
            "</strong> 首次發現你在這一站範圍內，剛才 <strong class=\"mono\">" +
            jstTime(new Date(p.foundAt)) + "</strong> 定位仍在範圍內，但中間隔了很久，" +
            "不確定你是否中途離開又回來。要把抵達時間記為首次發現的 " +
            jstTime(new Date(p.firstSeenAt)) + " 嗎？</p>";
          ah += '<div class="btnrow"><button type="button" class="btn warn-btn" data-geo-prompt-action="arrival-yes">是，抵達記 ' +
            jstTime(new Date(p.firstSeenAt)) + "</button>" +
            '<button type="button" class="btn" data-geo-prompt-action="arrival-no">不是，重新判定</button></div>';
          ah += more + "</section>";
          return ah;
        }
        if (kind === "departure-confirm") {
          var key = kind + ":" + p.stopId + ":" + (p.createdAt || p.firstOutsideAt);
          if (ui.geoPromptKey !== key) {
            ui.geoPromptKey = key;
            var parts = jstTime(new Date(p.suggestedAt)).split(":");
            ui.geoPromptHour = Number(parts[0]) % 24;
            ui.geoPromptMin = Math.round(Number(parts[1]) / 5) * 5 % 60;
          }
          var chosen = geoClampMs(geoPromptChosenAt(p), p.minAt, p.maxAt);
          var offsetMin = geoPromptOffsetMin(stop, chosen);
          var hourOpts = [], minOpts = [], h, m;
          for (h = 0; h < 24; h++) hourOpts.push({ value: h, label: String(h).padStart(2, "0"), aria: h + "時" });
          for (m = 0; m < 60; m += 5) minOpts.push({ value: m, label: String(m).padStart(2, "0"), aria: m + "分" });
          var dh = '<section class="geo-prompt" role="alertdialog" aria-label="離開確認">';
          dh += "<h2>" + (p.candidateLeft
            ? "你曾停留「" + esc(stop.title) + "」並已離開嗎？"
            : "你已離開「" + esc(stop.title) + "」嗎？") + "</h2>";
          dh += "<p>" + (p.candidateLeft
            ? "系統在 <strong class=\"mono\">" + jstTime(new Date(p.arrivedAt)) + "</strong> 首次發現你在這一站範圍內，"
            : "上次定位在範圍內是 <strong class=\"mono\">" + jstTime(new Date(p.lastInsideAt)) + "</strong>，") +
            "這次 <strong class=\"mono\">" + jstTime(new Date(p.firstOutsideAt)) + "</strong> 定位" +
            (p.laterTitle ? "已在下一站「" + esc(p.laterTitle) + "」範圍內" : "已在這一站範圍外") +
            "。實際離開時間系統無法確定，請核對（可在 " + jstTime(new Date(p.minAt)) + "–" +
            jstTime(new Date(p.maxAt)) + " 之間捲輪微調，5 分鐘一格）。</p>";
          dh += '<div class="wheel-row"><div><p class="cap" style="text-align:center;font-size:0.75rem;font-weight:600;margin:0">時</p>' +
            wheelHtml("prompt-hour", hourOpts, ui.geoPromptHour, "實際離開小時捲輪：" + stop.title, false) + "</div>" +
            '<span class="mono" style="padding-top:5.5rem;font-size:1.25rem;font-weight:700" aria-hidden="true">:</span>' +
            '<div><p class="cap" style="text-align:center;font-size:0.75rem;font-weight:600;margin:0">分</p>' +
            wheelHtml("prompt-min", minOpts, ui.geoPromptMin, "實際離開分鐘捲輪：" + stop.title, false) + "</div></div>";
          dh += '<p class="wheel-preview" aria-live="polite">實際離開 <strong class="mono" id="geo-prompt-preview">' +
            jstTime(new Date(chosen)) + "</strong>" +
            (stop.endMin != null ? "，原定 " + fmt(stop.endMin) + '，<span class="big" id="geo-prompt-diff">' +
              delayText(Math.round((chosen - geoOriginalInstant(stop, true)) / 60000)) + "</span>" : "") + "</p>";
          dh += '<div class="btnrow">';
          if (offsetMin != null && !delayHasImpact(stop, offsetMin)) {
            dh += '<button type="button" class="btn warn-btn" data-geo-prompt-action="departure-shift">確認離開（延誤被空檔吸收，後續不變）</button>';
          } else if (offsetMin != null) {
            dh += '<button type="button" class="btn warn-btn" id="geo-prompt-shift-btn" data-geo-prompt-action="departure-shift">確認離開並連鎖推算後續行程</button>' +
              '<button type="button" class="btn" data-geo-prompt-action="departure-only">只記錄離開，不順延</button>';
          } else {
            dh += '<button type="button" class="btn warn-btn" data-geo-prompt-action="departure-only">確認離開</button>';
          }
          dh += '<button type="button" class="btn" data-geo-prompt-action="departure-reject">' +
            (p.candidateLeft ? "沒有停留，不記錄" : "還沒離開／定位誤判") + "</button></div>";
          dh += more + "</section>";
          return dh;
        }
        var planned = stop.endMin != null ? fmt(stop.endMin) : fmt(stop.startMin);
        var html = '<section class="geo-prompt" role="alertdialog" aria-label="自動定位離開確認">';
        html += "<h2>已記錄離開「" + esc(stop.title) + "」</h2>";
        html += "<p>實際離開 <strong class=\"mono\">" + jstTime(new Date(p.departedAt)) + "</strong>，原定 " +
          planned + "，" + esc(delayText(p.offsetMin)) + "。套用後後續行程連鎖推算" +
          (p.offsetMin > 0 ? "順延" : "提前") + "；中間的空檔與不可提早離開站會吸收延誤，期限型站會跟著順延，趕不上集合／期限時間會紅字警示。</p>";
        html += '<div class="btnrow"><button type="button" class="btn warn-btn" data-geo-prompt-apply="1">套用' +
          (p.offsetMin > 0 ? "順延" : "提前") + " " + Math.abs(p.offsetMin) + ' 分鐘</button>' +
          '<button type="button" class="btn" data-geo-prompt-dismiss="1">不套用</button></div>';
        html += more + "</section>";
        return html;
      }
      function geoPromptChosenAt(p) {
        var baseDay = geoJstDay(p.suggestedAt);
        return Date.parse(baseDay + "T00:00:00+09:00") +
          (ui.geoPromptHour * 60 + ui.geoPromptMin) * 60000;
      }
      function geoQueueDeparturePrompt(stop, departedAt) {
        var offsetMin = geoPromptOffsetMin(stop, departedAt);
        if (offsetMin == null) return false;
        // Slack / a fixed stop ahead absorbs this delay: no prompt needed.
        if (!delayHasImpact(stop, offsetMin)) return false;
        store.geoPrompts = store.geoPrompts.filter(function (p) {
          return !(p.stopId === stop.id && (!p.kind || p.kind === "delay"));
        });
        store.geoPrompts.push({
          kind: "delay", stopId: stop.id, day: stopDayOf(stop), departedAt: departedAt,
          offsetMin: offsetMin, fromSort: stop.sort, anchorId: stop.id, createdAt: Date.now()
        });
        return true;
      }
      function geoApplyPrompt(action) {
        var p = store.geoPrompts.shift();
        if (!p) return;
        ui.geoPromptKey = null;
        var stop = geoStopById(p.stopId);
        var kind = p.kind || "delay";
        if (kind === "delay") {
          if (action === true || action === "apply") {
            store.delays[p.day] = {
              fromSort: p.fromSort, anchorId: p.anchorId || p.stopId,
              offsetMin: Math.max(-180, Math.min(600, p.offsetMin))
            };
            ui.geoNotice = "已套用：「" + (stop ? stop.title : "") + "」離開" +
              delayText(p.offsetMin) + "，後續行程已連鎖推算（空檔與不可提早離開站會吸收延誤）。";
          } else {
            ui.geoNotice = "未套用順延，實際離開時間已保留在該站卡片上，可隨時用延誤調整手動套用。";
          }
          save();
          return;
        }
        if (!stop) { save(); return; }
        if (kind === "arrival-confirm") {
          if (action === "arrival-yes") {
            geoConfirmArrival(stop, p.firstSeenAt, "intermittent", p.foundAt);
          } else {
            store.geoTrack = {
              phase: "candidate", stopId: stop.id, enteredAt: p.foundAt,
              lastSeenAt: p.foundAt, lastInsideAt: p.foundAt
            };
            ui.geoNotice = "已重新判定「" + stop.title + "」：從 " +
              jstTime(new Date(p.foundAt)) + " 起停留滿 10 分鐘才記錄抵達。";
            save();
          }
          return;
        }
        if (kind === "departure-confirm") {
          if (action === "departure-reject") {
            if (p.candidateLeft) {
              if (store.geoTrack && store.geoTrack.stopId === stop.id) store.geoTrack = null;
              ui.geoNotice = "未記錄「" + stop.title + "」的抵達／離開。";
            } else {
              var v0 = geoVisit(stop.id);
              store.geoTrack = {
                phase: "inside", stopId: stop.id,
                enteredAt: v0 && v0.arrivedAt ? v0.arrivedAt : p.lastInsideAt,
                lastSeenAt: Math.max(Date.now(), p.firstOutsideAt),
                lastInsideAt: p.lastInsideAt,
                manualHoldUntil: Math.max(Date.now(), p.firstOutsideAt) + 30 * 60000
              };
              ui.geoNotice = "已取消離開判定，仍視為在「" + stop.title +
                "」；30 分鐘內不會再跳離開確認，離開時可按「我離開了」。";
            }
            save();
            return;
          }
          var chosen = geoClampMs(geoPromptChosenAt(p), p.minAt, p.maxAt);
          var v = geoEnsureVisit(stop.id);
          if (p.arrivedAt && !v.arrivedAt) {
            v.arrivedAt = p.arrivedAt;
            v.firstSeenAt = p.arrivedAt;
            v.arrivedSource = "intermittent";
          }
          v.departedAt = chosen;
          v.departedSource = "intermittent-confirm";
          v.source = "intermittent-confirm";
          v.lastInsideAt = p.lastInsideAt;
          if (store.geoTrack && store.geoTrack.stopId === stop.id) store.geoTrack = null;
          var offsetMin = geoPromptOffsetMin(stop, chosen);
          if (action === "departure-shift" && offsetMin != null) {
            store.delays[stopDayOf(stop)] = {
              fromSort: stop.sort, anchorId: stop.id,
              offsetMin: Math.max(-180, Math.min(600, offsetMin))
            };
            ui.geoNotice = "已記錄離開「" + stop.title + "」" + jstTime(new Date(chosen)) +
              "，後續行程已" + (offsetMin > 0 ? "順延" : "提前") + " " +
              Math.abs(offsetMin) + " 分鐘。";
          } else {
            ui.geoNotice = "已記錄離開「" + stop.title + "」" + jstTime(new Date(chosen)) +
              (offsetMin != null ? "，未順延後續行程，可用延誤調整套用。" : "。");
          }
          save();
        }
      }
      function geoConfirmArrival(stop, enteredAt, source, lastInsideAt) {
        var v = geoEnsureVisit(stop.id);
        if (!v.arrivedAt || enteredAt < v.arrivedAt) v.arrivedAt = enteredAt;
        if (!v.firstSeenAt || enteredAt < v.firstSeenAt) v.firstSeenAt = enteredAt;
        v.arrivedSource = source || "auto";
        v.lastInsideAt = lastInsideAt || enteredAt;
        if (v.source !== "manual") v.source = source || "auto";
        store.geoTrack = {
          phase: "inside", stopId: stop.id, enteredAt: v.arrivedAt,
          lastSeenAt: lastInsideAt || enteredAt, lastInsideAt: lastInsideAt || enteredAt
        };
        ui.geoNotice = (source === "manual-button" ? "已記錄抵達「" :
          source === "intermittent" ? "間歇判定確認抵達「" : "已自動記錄抵達「") +
          stop.title + "」" + jstTime(new Date(v.arrivedAt)) +
          (source === "manual-button" ? "。" : "（停留滿 10 分鐘，時間回溯至首次發現）。");
        save();
      }
      function geoConfirmDeparture(stop, departedAt, source) {
        var v = geoEnsureVisit(stop.id);
        v.departedAt = departedAt;
        v.departedSource = source || "auto";
        if (v.source !== "manual") v.source = source || "auto";
        if (store.geoTrack && store.geoTrack.stopId === stop.id) store.geoTrack = null;
        // Same-place activity switches use the next stop's start as the
        // boundary, so they must not queue a delay prompt by themselves.
        var queued = source === "transition" ? false : geoQueueDeparturePrompt(stop, departedAt);
        ui.geoNotice = (source === "manual-button" ? "已記錄離開「" :
          source === "intermittent" ? "間歇判定記錄離開「" : "已自動記錄離開「") +
          stop.title + "」" + jstTime(new Date(departedAt)) +
          (queued ? "，請確認是否順延後續行程。" : "。");
        save();
        return queued;
      }
      // Manual big buttons: work whether or not automatic location is on.
      function geoVisitWindowOpen(stop, now) {
        if (ui.simEnabled) return true;
        var v = geoVisit(stop.id);
        if (v && v.arrivedAt && !v.departedAt) return true;
        var start = geoOriginalInstant(stop, false) - 12 * 3600000;
        var end = geoOriginalInstant(stop, true) + 18 * 3600000;
        return now >= start && now <= end;
      }
      // Pressing arrive far ahead of schedule is usually a mis-tap
      // (e.g. recording OTS pickup, scheduled 14:50, at 12:20): pause
      // behind a confirmation showing the planned time and how early
      // this is. Departing after a stop has started is normal even if
      // well before its planned end, so that never prompts; departing
      // before it has even started does — for fixed stops (glass boat,
      // return flight) leaving before the fixed time is normally
      // impossible, so those prompt from 10 minutes early with that
      // explanation. Deadline stops (airport arrival, car pickup /
      // return, checkout) never prompt on early departure: finishing
      // early is normal there, only arriving late warns. Other stops
      // prompt from an hour early.
      var EARLY_VISIT_MIN = 60;
      function earlyVisitInfo(stop, action, now) {
        var startMs = stopInstant(stop);
        var earlyMin = Math.round((startMs - now) / 60000);
        if (action === "depart") {
          if (stop.fixed && earlyMin > 10)
            return { plannedMs: startMs, earlyMin: earlyMin, fixed: true };
          if (stop.deadlineStop) return null;
          if (earlyMin >= EARLY_VISIT_MIN)
            return { plannedMs: startMs, earlyMin: earlyMin, fixed: false };
          return null;
        }
        return earlyMin >= EARLY_VISIT_MIN
          ? { plannedMs: startMs, earlyMin: earlyMin, fixed: !!stop.fixed } : null;
      }
      function geoManualVisit(stop, action, atMs, confirmedEarly) {
        var now = atMs || nowMs();
        if (isSkipped(stop)) {
          ui.geoNotice = "「" + stop.title + "」已略過，不記錄抵達／離開；取消略過後才能打卡。";
          return false;
        }
        var existing = visitOf(stop);
        if (!confirmedEarly && !(existing && existing.departedAt)) {
          var early = earlyVisitInfo(stop, action, now);
          if (early) {
            ui.pendingEarlyVisit = {
              stopId: stop.id, action: action, atMs: now,
              plannedMs: early.plannedMs, earlyMin: early.earlyMin,
              fixed: !!early.fixed
            };
            ui.geoNotice = null;
            return false;
          }
        }
        ui.pendingEarlyVisit = null;
        if (ui.simEnabled) {
          var sv = ui.simVisits[stop.id] || (ui.simVisits[stop.id] = { arrivedAt: null, departedAt: null });
          if (action === "arrive") {
            if (sv.departedAt) { ui.geoNotice = "模擬模式：「" + stop.title + "」已記錄離開；清除模擬記錄後可重演。"; return false; }
            sv.arrivedAt = now;
            ui.geoNotice = "模擬模式：已記錄抵達「" + stop.title + "」" + jstTime(new Date(now)) + "（模擬記錄，不寫入真實資料）。";
            return true;
          }
          if (action === "depart") {
            if (sv.departedAt) { ui.geoNotice = "模擬模式：「" + stop.title + "」已記錄離開。"; return false; }
            sv.departedAt = now;
            var simOffset = ((stop.endMin != null || isStopMoved(stop)) && now >= geoOriginalInstant(stop, false))
              ? Math.round((now - geoOriginalInstant(stop, true)) / 60000) : null;
            if (simOffset != null && Math.abs(simOffset) >= 3 && Math.abs(simOffset) <= 360) {
              ui.simDelays[stopDayOf(stop)] = { fromSort: stop.sort, anchorId: stop.id, offsetMin: simOffset };
              ui.geoNotice = "模擬模式：已記錄離開「" + stop.title + "」" + jstTime(new Date(now)) +
                "，" + delayText(simOffset) + "，模擬時間軸已連鎖推算（空檔與不可提早離開站吸收延誤）。";
            } else {
              ui.geoNotice = "模擬模式：已記錄離開「" + stop.title + "」" + jstTime(new Date(now)) +
                (now < geoOriginalInstant(stop, false)
                  ? "；這一站尚未開始，不套用提前順延（避免後續行程被大幅拉早）。"
                  : "（模擬記錄）。");
            }
            return true;
          }
          return false;
        }
        var v = geoVisit(stop.id);
        if (action === "arrive") {
          if (v && v.departedAt) {
            ui.geoNotice = "「" + stop.title + "」已記錄離開 " +
              jstTime(new Date(v.departedAt)) + "；如需重記，請先在卡片上清除記錄。";
            return false;
          }
          var track = store.geoTrack;
          var arriveAt = now;
          if (track && track.stopId === stop.id && track.phase === "candidate" &&
              now - track.enteredAt >= 0 && now - track.enteredAt <= 2 * 3600000)
            arriveAt = track.enteredAt; // first-seen is the truer arrival
          store.geoPrompts = store.geoPrompts.filter(function (p) {
            return !(p.stopId === stop.id && p.kind && p.kind !== "delay");
          });
          geoConfirmArrival(stop, arriveAt, "manual-button", now);
          return true;
        }
        if (action === "depart") {
          if (v && v.departedAt) {
            ui.geoNotice = "「" + stop.title + "」已記錄離開 " +
              jstTime(new Date(v.departedAt)) + "。";
            return false;
          }
          store.geoPrompts = store.geoPrompts.filter(function (p) {
            return !(p.stopId === stop.id && p.kind && p.kind !== "delay");
          });
          geoConfirmDeparture(stop, now, "manual-button");
          return true;
        }
        return false;
      }
      function renderEarlyVisitConfirm() {
        var p = ui.pendingEarlyVisit;
        if (!p) return "";
        var stop = geoStopById(p.stopId);
        if (!stop) return "";
        var actionText = p.action === "depart" ? "離開" : "抵達";
        var h = Math.floor(p.earlyMin / 60), m = p.earlyMin % 60;
        var earlyText = (h ? h + " 小時" : "") + (m ? (h ? " " : "") + m + " 分鐘" : "");
        var html = '<section class="geo-prompt early-visit-prompt" role="alertdialog" aria-label="提早打卡確認">';
        if (p.fixed && p.action === "depart") {
          html += "<h2>這一站不可提早離開，確定要記錄離開嗎？</h2>";
          html += "<p>「" + esc(stop.title) + "」原定 " + esc(dayLabel(stop.day)) + " " +
            stopTimeRange(stop) + "（固定時間），現在" + (ui.simEnabled ? "（模擬）" : "") +
            "是 <strong class=\"mono\">" + jstTime(new Date(p.atMs)) + "</strong>，距離原定開始還有約 " +
            earlyText + "。只有玻璃船與回程航班屬不可提早離開，通常無法提早離開，除非特例放行或已提前辦完；確定才按確認，誤按請取消，不會留下記錄。</p>";
        } else {
          html += "<h2>這一站還沒到預定時間，確定要記錄" + actionText + "嗎？</h2>";
          html += "<p>「" + esc(stop.title) + "」原定 " + esc(dayLabel(stop.day)) + " " +
            stopTimeRange(stop) + stopTimeTag(stop) + "，現在" +
            (ui.simEnabled ? "（模擬）" : "") +
            "是 <strong class=\"mono\">" + jstTime(new Date(p.atMs)) + "</strong>，提早了約 " +
            earlyText + "。" + (p.fixed ? "固定時間站提早抵達可能需要在現場等候。" : "") +
            "真的已經" + actionText + "才按確認；誤按請取消，不會留下記錄。</p>";
        }
        html += '<div class="btnrow"><button type="button" class="btn warn-btn" data-early-visit-confirm="1">確定，記錄' +
          actionText + " " + jstTime(new Date(p.atMs)) + "</button>" +
          '<button type="button" class="btn" data-early-visit-cancel="1">取消，不記錄</button></div>';
        html += "</section>";
        return html;
      }
      function geoFocusStop() {
        // The stop the big manual button acts on. A live location
        // candidate/inside track wins (so the user can confirm it),
        // unless that stop is already recorded departed; otherwise it
        // follows nowNext(), which already puts an arrived-not-departed
        // stop first and never returns a departed stop.
        if (!ui.simEnabled && store.geoTrack) {
          var tracked = geoStopById(store.geoTrack.stopId);
          if (tracked && !isSkipped(tracked)) {
            var tv = geoVisit(tracked.id);
            if (!(tv && tv.departedAt)) return tracked;
          }
        }
        var nn = nowNext();
        return nn.current || nn.next || STOPS[STOPS.length - 1];
      }
      // Single check-in button, same model as the MVP version: before
      // arrival it reads 我到了， while the visit is open 我離開了；
      // departed/skipped stops show status text instead of a button.
      // On a day that is not today the first tap asks for confirmation.
      function renderVisitActions(s, big) {
        var v = ui.simEnabled ? (ui.simVisits[s.id] || null) : geoVisit(s.id);
        var html = '<div class="visit-actions">';
        if (isSkipped(s)) {
          html += '<p class="visit-hint">已略過此站（取消略過後才能打卡）</p>';
        } else if (v && v.departedAt) {
          html += '<p class="visit-hint" aria-live="polite">已完成：' +
            (v.arrivedAt ? jstTime(new Date(v.arrivedAt)) + " 抵達 · " : "未記錄抵達 · ") +
            jstTime(new Date(v.departedAt)) + " 離開" +
            '<span class="dim">（改時間或清除在「行程」分頁卡片上）</span></p>';
        } else {
          var isDeparture = !!(v && v.arrivedAt);
          var isToday = ui.simEnabled || effectiveTodayStr() === stopDayOf(s);
          var confirming = ui.visitConfirmId === s.id && !isToday;
          html += '<button type="button" class="btn-visit' + (isDeparture ? " leave" : "") +
            '" data-visit-manual="' + (isDeparture ? "depart" : "arrive") +
            '" data-stop-id="' + esc(s.id) + '" aria-label="' +
            (confirming ? "確定記錄現在時間：" + esc(s.title)
              : (isDeparture ? "我離開了：" : "我到了：") + esc(s.title)) + '">' +
            (confirming
              ? "這不是今天的行程，確定記錄現在時間到「" + esc(s.title) + "」？再按一次確定"
              : (isDeparture ? "我離開了" : "我到了") +
                (big ? "（" + esc(s.title) + "）" : "")) + "</button>";
          if (confirming)
            html += '<button type="button" class="btn" data-visit-confirm-cancel="1" aria-label="取消記錄：' +
              esc(s.title) + '">取消</button>';
          var track = ui.simEnabled ? null : store.geoTrack;
          if (!isDeparture && track && track.stopId === s.id && track.phase === "candidate")
            html += '<p class="visit-hint">定位首次發現 ' + jstTime(new Date(track.enteredAt)) +
              "，按「我到了」以此為抵達時間；或等滿 10 分鐘自動確認。</p>";
          else if (isDeparture)
            html += '<p class="visit-hint">實際抵達 ' + jstTime(new Date(v.arrivedAt)) + "；離開時按一下。</p>";
        }
        html += "</div>";
        return html;
      }
      // Inline planning drawer for rescheduling across valid days & reordering within day
      function renderMovePanel(s) {
        var effDay = stopDayOf(s);
        var ed = editableDays();
        var tp = tripPhase();
        var skipped = isSkipped(s);
        var pastByClock = isStopPastByClock(s);
        var pastRescue = pastByClock && skipped;
        var canUp = canReorderStop(s, -1);
        var canDown = canReorderStop(s, 1);
        var moved = isStopMoved(s);
        var origEndMin = s.endMin != null ? s.endMin : s.startMin;
        var origPast = isPastDay(s.day) || (tp.inTrip && s.day === tp.today &&
          (Date.parse(s.day + "T00:00:00+09:00") + origEndMin * 60000) <= nowMs());
        var html = '<section class="move-panel" data-move-panel="' + esc(s.id) + '" aria-label="改期與調整順序：' + esc(s.title) + '">';
        html += '<div class="move-panel-head"><h4>' +
          (pastRescue ? "補排這站到今天稍後或後續幾天" : "改期或調整順序") + '</h4>' +
          '<button type="button" class="visit-mini" data-move-close="1">收起 ▴</button></div>';
        html += '<p class="small dim" style="margin:0.25rem 0 0">選擇要改排的日期' +
          (tp.inTrip ? "（限今天 " + esc(tp.today.slice(5).replace("-", "/")) + " 至 04/17，不會早於現在 " + fmt(nowJstMinOf()) + "）"
                     : "（4/12–4/17 皆可自由調整）") +
          "：</p>";
        html += '<div class="move-day-grid">';
        DAYS.forEach(function (d) {
          if (ed.indexOf(d.day) < 0) return;
          var isToday = tp.inTrip && d.day === tp.today;
          var isCur = d.day === effDay && !(pastRescue && isToday);
          var btnText = esc(d.label) +
            (isCur ? "（目前）"
             : (pastRescue && isToday && d.day === effDay) ? "（今日稍後）"
             : isToday ? "（今天）" : "");
          html += '<button type="button" class="btn move-day-btn' +
            (isCur ? " current" : isToday ? " is-today" : "") + '" data-move-day="' + esc(d.day) +
            '" data-stop-id="' + esc(s.id) + '"' + (isCur ? " disabled" : "") + ">" +
            btnText + "</button>";
        });
        html += "</div>";
        if (!pastRescue && !skipped) {
          var curDur = effectiveDurationOf(s) || 45;
          var origDur = origDurationOf(s);
          html += '<div class="move-dur-row">' +
            '<span class="small" style="font-weight:700">預計停留：<strong class="mono">' + curDur + ' 分</strong>' +
            (hasCustomDuration(s) ? ' <span class="dim">（原 ' + origDur + ' 分）</span>' : "") + "</span>" +
            '<div class="move-dur-chips">';
          [30, 45, 60, 90, 120].forEach(function (m) {
            html += '<button type="button" class="visit-mini' + (curDur === m ? " dur-on" : "") +
              '" data-dur-set="' + m + '" data-stop-id="' + esc(s.id) + '">' + m + '分</button>';
          });
          html += '<button type="button" class="visit-mini" data-dur-delta="-15" data-stop-id="' + esc(s.id) + '" aria-label="減少15分鐘">−15</button>' +
            '<button type="button" class="visit-mini" data-dur-delta="15" data-stop-id="' + esc(s.id) + '" aria-label="增加15分鐘">+15</button>' +
            (hasCustomDuration(s)
              ? '<button type="button" class="visit-mini danger" data-dur-reset="' + esc(s.id) + '">恢復原停留</button>'
              : "") + "</div></div>";
          html += '<div class="move-order-row">' +
            '<span class="small" style="font-weight:700">同天順序：</span>' +
            '<button type="button" class="visit-mini" data-move-order="-1" data-stop-id="' + esc(s.id) + '"' +
            (!canUp ? " disabled" : "") + '>↑ 提前一站</button>' +
            '<button type="button" class="visit-mini" data-move-order="1" data-stop-id="' + esc(s.id) + '"' +
            (!canDown ? " disabled" : "") + '>↓ 延後一站</button>' +
            (moved
              ? '<button type="button" class="visit-mini danger" data-move-restore="' + esc(s.id) + '">' +
                (origPast ? "退回 " + esc(s.day.slice(5).replace("-", "/")) + "（恢復略過）"
                          : "移回原定 " + esc(s.day.slice(5).replace("-", "/"))) + "</button>"
              : "") + "</div>";
        }
        html += '<div class="move-order-row">' +
          '<button type="button" class="visit-mini" data-move-pocket="' + esc(s.id) + '">🎒 移入待排口袋</button>';
        if (s.custom) {
          html += '<button type="button" class="visit-mini" data-custom-edit="' + esc(s.id) + '">✎ 編輯此站</button>';
          if (ui.confirmDelCustomId === s.id) {
            html += '<button type="button" class="visit-mini danger" data-custom-del="' + esc(s.id) + '">確定刪除</button>' +
              '<button type="button" class="visit-mini" data-custom-del-cancel="1">取消</button>';
          } else {
            html += '<button type="button" class="visit-mini danger" data-custom-del-ask="' + esc(s.id) + '">刪除自訂站</button>';
          }
        }
        html += "</div>";
        html += '<p class="small dim" style="margin:0.45rem 0 0;line-height:1.5">調整後會自動依新順序與停留分鐘重算時間與車程，並受航班起降邊界保護；移入待排口袋可保留備案不佔當天時間。</p>';
        html += "</section>";
        return html;
      }
      // Unified stop action bar for 行程 cards:
      // - Planning (改期／調序): available pre-trip (4/12–4/17) and in-trip (today..4/17, plus past skipped stops)
      // - Execution (我到了／我離開了／略過): strictly today in-trip (or sim), never pre-trip
      function renderStopActions(s) {
        var skipped = isSkipped(s);
        var v = visitOf(s);
        var tp = tripPhase();
        var effDay = stopDayOf(s);
        var isTodayStop = tp.inTrip && effDay === tp.today;
        var moved = isStopMoved(s);
        var canPlan = canRescheduleStop(s);
        var moveOpen = ui.openMoveId === s.id;
        var pastDaySkip = skipped && isPastDay(effDay);
        var pastSkipped = skipped && isStopPastByClock(s);
        var html = '<div class="stop-actions">';
        var hintHtml = "";
        if (skipped) {
          hintHtml = pastSkipped
            ? '<p class="visit-hint">此站原已略過；可按「補排改期」排進今天或後續幾天。</p>'
            : '<p class="visit-hint">已略過此站，後續已提早；可按「改期」移到後面幾天，或「取消略過」恢復。</p>';
        } else if (isTodayStop && !(v && v.departedAt)) {
          var isDeparture = !!(v && v.arrivedAt);
          html += '<button type="button" class="btn-visit stop-act-visit' +
            (isDeparture ? " leave" : "") +
            '" data-visit-manual="' + (isDeparture ? "depart" : "arrive") +
            '" data-stop-id="' + esc(s.id) + '" aria-label="' +
            (isDeparture ? "我離開了：" : "我到了：") + esc(s.title) + '">' +
            (isDeparture ? "我離開了" : "我到了") + "</button>";
          var track = ui.simEnabled ? null : store.geoTrack;
          if (!isDeparture && track && track.stopId === s.id && track.phase === "candidate")
            hintHtml = '<p class="visit-hint">定位首次發現 ' + jstTime(new Date(track.enteredAt)) +
              "，按「我到了」以此為抵達時間；或等滿 10 分鐘自動確認。</p>";
          else if (isDeparture) {
            var scNow = schedOf(s);
            var endMs = stopInstant(s, true);
            var rem = Math.round((endMs - nowMs()) / 60000);
            if (scNow.duration > 0) {
              hintHtml = rem < 0
                ? '<p class="visit-hint" style="color:var(--warn-text);font-weight:700">⚠ 已超過預計停留時間 ' +
                  (-rem) + " 分鐘（原建議 " + fmt(scNow.end) + " 離開），離開時按「我離開了」。</p>"
                : '<p class="visit-hint">預計停留 ' + scNow.duration + " 分（建議 " + fmt(scNow.end) +
                  " 前離開，還剩 " + rem + " 分鐘）。</p>";
            } else {
              hintHtml = '<p class="visit-hint">離開時按一下「我離開了」。</p>';
            }
          }
        }
        html += '<a class="btn stop-act-nav" href="' + esc(navUrl(s)) +
          '" target="_blank" rel="noopener noreferrer" aria-label="Google 導航到此站：' + esc(s.title) + '">Google 導航</a>';
        if (skipped) {
          if (canPlan) {
            html += '<button type="button" class="btn stop-act-move' + (moveOpen ? " active" : "") +
              '" data-move-toggle="' + esc(s.id) + '" aria-expanded="' + moveOpen +
              '" aria-label="改期補排：' + esc(s.title) + '">' +
              (pastSkipped ? "補排改期" : "改期") + " " + (moveOpen ? "▴" : "▾") + "</button>";
          }
          if (!pastDaySkip || tp.beforeTrip) {
            html += '<button type="button" class="btn stop-act-skip warn-btn" data-skip-toggle="' + esc(s.id) +
              '" aria-pressed="true" aria-label="取消略過：' + esc(s.title) + '">取消略過</button>';
          }
        } else {
          if (isTodayStop && canSkipStop(s)) {
            html += '<button type="button" class="btn stop-act-skip" data-skip-toggle="' + esc(s.id) +
              '" aria-pressed="false" aria-label="略過此站：' + esc(s.title) + '">略過</button>';
          }
          if (canPlan) {
            var moveLabel = isTodayStop ? "改期" : "改期／調序";
            html += '<button type="button" class="btn stop-act-move' + (moveOpen ? " active" : "") +
              '" data-move-toggle="' + esc(s.id) + '" aria-expanded="' + moveOpen +
              '" aria-label="' + moveLabel + '：' + esc(s.title) + '">' +
              moveLabel + " " + (moveOpen ? "▴" : "▾") + "</button>";
          }
        }
        if (moved && !hasVisitRecord(s) && !moveOpen && !isStopPastByClock(s)) {
          var canUpBar = canReorderStop(s, -1);
          var canDownBar = canReorderStop(s, 1);
          var origPastBar = isPastDay(s.day);
          html += '<div class="stop-move-bar">' +
            '<span class="small dim" style="font-weight:700">從 ' + esc(s.day.slice(5).replace("-", "/")) + " 移來</span>" +
            '<button type="button" class="visit-mini" data-move-order="-1" data-stop-id="' + esc(s.id) + '"' +
            (!canUpBar ? " disabled" : "") + ' aria-label="提前一站">↑ 上移</button>' +
            '<button type="button" class="visit-mini" data-move-order="1" data-stop-id="' + esc(s.id) + '"' +
            (!canDownBar ? " disabled" : "") + ' aria-label="延後一站">↓ 下移</button>' +
            '<button type="button" class="visit-mini danger" data-move-restore="' + esc(s.id) +
            '" aria-label="移回原定日期">' +
            (origPastBar ? "退回 " + esc(s.day.slice(5).replace("-", "/")) + "（略過）"
                         : "移回 " + esc(s.day.slice(5).replace("-", "/"))) + "</button></div>";
        }
        if (hintHtml) html += hintHtml;
        html += "</div>";
        return html;
      }
      // A later stop (same day, in order) the user is already inside of.
      function geoLaterStopWithin(fix, currentStop, at, phase) {
        // Later stops the same day, plus the immediately following stop
        // when it is the next morning at the same place (check-in ->
        // breakfast), which is the one cross-day switch that matters.
        var curDay = stopDayOf(currentStop);
        var curPos = stopPosOf(currentStop);
        var later = allStops().filter(function (s) {
          if (isInPocket(s)) return false;
          if (isSkipped(s)) return false;
          if (geoVisit(s.id) && geoVisit(s.id).departedAt) return false;
          if (stopDayOf(s) === curDay) return stopPosOf(s) > curPos;
          return s.seq === currentStop.seq + 1;
        });
        for (var i = 0; i < later.length; i++) {
          var b = later[i];
          if (stopDayOf(b) !== curDay) {
            var centerKm = distKm(currentStop, b);
            if (centerKm == null || centerKm * 1000 > 150) continue;
          }
          var dist = geoDistM(fix, b);
          if (dist == null || dist > geoRadiusFor(b)) continue;
          if (phase === "exiting") return b; // already left A and reached B
          if (stopInstant(b) <= at) return b; // B's scheduled time has come
        }
        return null;
      }
      function geoTransitionToLater(fix, currentStop, laterStop, phase, intermittent) {
        var at = fix.at;
        var centerDist = distKm(currentStop, laterStop);
        var centerM = centerDist == null ? 99999 : centerDist * 1000;
        var laterVisit = geoVisit(laterStop.id);
        var track = store.geoTrack;
        function startLater() {
          if (laterVisit && laterVisit.arrivedAt && !laterVisit.departedAt) {
            store.geoTrack = { phase: "inside", stopId: laterStop.id, enteredAt: laterVisit.arrivedAt, lastSeenAt: at, lastInsideAt: at };
          } else if (geoMovingFast(fix)) {
            store.geoTrack = null; // still driving; judge again when stopped
          } else {
            store.geoTrack = { phase: "candidate", stopId: laterStop.id, enteredAt: at, lastSeenAt: at, lastInsideAt: at };
          }
        }
        if (phase === "candidate") {
          // First-seen at A >=10 min ago and now inside B: A may have been a
          // real visit. Ask instead of silently discarding or recording.
          if (centerM > 150 && track && at - track.enteredAt >= GEO_DWELL_MS) {
            geoQueueDepartureConfirm(currentStop, {
              arrivedAt: track.enteredAt, candidateLeft: true,
              lastInsideAt: track.lastInsideAt || track.enteredAt,
              firstOutsideAt: at, laterStop: laterStop
            });
            startLater();
            save();
            return "prompt-candidate-left:" + currentStop.id;
          }
          // Never confirmed at A; start judging B from now.
          startLater();
          save();
          return "transition:" + laterStop.id;
        }
        if (phase === "exiting") {
          if (geoPendingConfirm(currentStop.id)) {
            startLater();
            save();
            return "prompt-pending:" + currentStop.id;
          }
          var exitSince = track.exitSince || at;
          geoConfirmDeparture(currentStop, exitSince, intermittent ? "intermittent" : "auto");
          startLater();
          save();
          return "transition:" + laterStop.id;
        }
        // phase === "inside"
        if (centerM <= 150) {
          // Same place, next activity (e.g. check-in -> breakfast, shrine ->
          // neighbouring shrine): boundary is the next stop's start time.
          var boundary = Math.min(at, Math.max(stopInstant(laterStop), geoVisit(currentStop.id) && geoVisit(currentStop.id).arrivedAt || 0));
          if (boundary <= 0) boundary = at;
          geoConfirmDeparture(currentStop, boundary, "transition");
          var v = geoEnsureVisit(laterStop.id);
          if (!v.arrivedAt) { v.arrivedAt = boundary; v.arrivedSource = "transition"; v.firstSeenAt = boundary; }
          if (v.source !== "manual") v.source = "transition";
          store.geoTrack = { phase: "inside", stopId: laterStop.id, enteredAt: boundary, lastSeenAt: at, lastInsideAt: at };
          ui.geoNotice = "已切換到同地點的下一站「" + laterStop.title + "」，離開時會自動記錄並可順延後續行程。";
          save();
          return "transition:" + laterStop.id;
        }
        if (intermittent) {
          // Reopened the app already inside a later stop: previous
          // departure time is unknown, so ask with last-inside shown.
          var curV = geoVisit(currentStop.id);
          geoQueueDepartureConfirm(currentStop, {
            lastInsideAt: (track && track.lastInsideAt) || (curV && curV.lastInsideAt) ||
              (curV && curV.arrivedAt) || at,
            firstOutsideAt: at, laterStop: laterStop
          });
          startLater();
          save();
          return "prompt-departure:" + currentStop.id;
        }
        // Continuous watch reached a farther later stop while still inside
        // A's wide radius (e.g. Shuri Castle -> Daruma Temple): departure is
        // estimated as arrival here minus the planned travel time from A.
        var departedAt = at - travelBetween(currentStop, laterStop).min * 60000;
        var curVisit = geoVisit(currentStop.id);
        if (curVisit && curVisit.arrivedAt && departedAt < curVisit.arrivedAt) departedAt = at;
        geoConfirmDeparture(currentStop, departedAt, "auto");
        startLater();
        save();
        return "transition:" + laterStop.id;
      }
      function geoIdleEvaluate(fix, intermittent) {
        var at = fix.at;
        var today = geoJstDay(at);
        ui.geoExpectedId = null;
        ui.geoExpectedDist = null;
        if (!DAYS.some(function (d) { return d.day === today; })) return false;
        var stops = dayStops(today);
        var i, s, dist, v;
        // Resume a stop already recorded as arrived (e.g. page was closed).
        for (i = 0; i < stops.length; i++) {
          s = stops[i]; v = geoVisit(s.id);
          if (isSkipped(s) || !v || !v.arrivedAt || v.departedAt) continue;
          dist = geoDistM(fix, s);
          if (dist != null && dist <= geoExitRadiusFor(s)) {
            v.lastInsideAt = at;
            store.geoTrack = { phase: "inside", stopId: s.id, enteredAt: v.arrivedAt, lastSeenAt: at, lastInsideAt: at };
            save();
            return true;
          }
        }
        // Intermittent sample with no track but an open arrival elsewhere:
        // found outside that stop, so queue its departure confirmation,
        // then keep evaluating where the user is now.
        if (intermittent) {
          var openStops = stops.filter(function (x) {
            var vv = geoVisit(x.id);
            return !isSkipped(x) && vv && vv.arrivedAt && !vv.departedAt && !geoPendingConfirm(x.id) &&
              at - vv.arrivedAt >= GEO_DWELL_MS;
          }).sort(function (a, b) { return geoVisit(b.id).arrivedAt - geoVisit(a.id).arrivedAt; });
          if (openStops.length) {
            var openStop = openStops[0];
            var ov = geoVisit(openStop.id);
            var odist = geoDistM(fix, openStop);
            if (odist != null && odist > geoExitRadiusFor(openStop)) {
              geoQueueDepartureConfirm(openStop, {
                lastInsideAt: ov.lastInsideAt || ov.arrivedAt, firstOutsideAt: at
              });
              save();
            }
          }
        }
        // Earliest stop in its judging window that the user is inside of.
        // This first-seen sample is persisted as a candidate, so closing
        // the app and reopening >=10 min later still inside confirms it.
        var expected = null;
        for (i = 0; i < stops.length; i++) {
          s = stops[i]; v = geoVisit(s.id);
          if (isSkipped(s) || (v && (v.departedAt || v.arrivedAt))) continue;
          var windowStart = stopInstant(s) - 180 * 60000;
          var windowEnd = ((s.endMin != null || isStopMoved(s)) ? stopInstant(s, true) : stopInstant(s)) + 180 * 60000;
          if (at < windowStart || at > windowEnd) continue;
          if (!expected) expected = s;
          dist = geoDistM(fix, s);
          if (dist != null && dist <= geoRadiusFor(s)) {
            // Driving through a wide radius (e.g. opening the page in the
            // car) must not create a candidate that later prompts
            // "did you stay and leave?".
            if (geoMovingFast(fix)) {
              ui.geoExpectedId = s.id;
              ui.geoExpectedDist = dist;
              return false;
            }
            store.geoTrack = { phase: "candidate", stopId: s.id, enteredAt: at, lastSeenAt: at, lastInsideAt: at };
            save();
            return true;
          }
        }
        if (!expected) {
          // Next upcoming stop today, for the status line.
          for (i = 0; i < stops.length; i++) {
            if (!isSkipped(stops[i]) && stopInstant(stops[i]) > at && !(geoVisit(stops[i].id) && geoVisit(stops[i].id).departedAt)) {
              expected = stops[i];
              break;
            }
          }
        }
        if (expected) {
          ui.geoExpectedId = expected.id;
          ui.geoExpectedDist = geoDistM(fix, expected);
        }
        return false;
      }
      // Main state machine. fix = {lat, lng, acc, at(ms)}; opts.sample is
      // "open" / "foreground" for intermittent one-shot samples, otherwise
      // continuous watch. A long gap since the last fix also counts as
      // intermittent. Returns a short result string (simulation checks).
      function geoProcessFix(fix, opts) {
        if (ui.simEnabled) return "simulation";
        if (!store.geoEnabled || !fix) return "off";
        ui.geoLastFix = fix;
        ui.geoError = null;
        if (ui.mapLocActive && ui.tab === "map") applyMapUserFix(fix, !mapLocCentered);
        if (fix.acc != null && fix.acc > GEO_MAX_ACC_M) {
          ui.geoIgnoredAcc = fix.acc;
          geoUpdateStatusDom();
          return "ignored-accuracy";
        }
        ui.geoIgnoredAcc = null;
        var at = fix.at;
        var sample = opts && opts.sample;
        var intermittentSample = sample === "open" || sample === "foreground" || sample === "toggle";
        var track = store.geoTrack;
        var transitioned = false;
        var gap = 0;
        if (track) {
          var stop = geoStopById(track.stopId);
          if (!stop) { store.geoTrack = null; track = null; }
          else {
            gap = track.lastSeenAt ? at - track.lastSeenAt : 0;
            // A candidate first-seen more than 18h ago is too stale to
            // confirm or prompt about; start fresh from this sample.
            if (track.phase === "candidate" && gap > 18 * 3600000) {
              store.geoTrack = null;
              track = null;
              save();
            }
          }
        }
        var intermittent = intermittentSample || gap > GEO_GAP_MS;
        if (track) {
          var cur = geoStopById(track.stopId);
          var later = geoLaterStopWithin(fix, cur, at, track.phase);
          if (later) {
            var tresult = geoTransitionToLater(fix, cur, later, track.phase, intermittent);
            geoRenderKeepScroll();
            return tresult;
          }
          var dist = geoDistM(fix, cur);
          var exitR = geoExitRadiusFor(cur);
          track.lastSeenAt = at;
          if (track.phase === "candidate") {
            if (dist != null && dist <= exitR) {
              if (geoMovingFast(fix)) {
                // Driving through/around the radius must not mature the
                // dwell clock: restart first-seen at this fast fix.
                track.enteredAt = at;
                track.lastSeenAt = at;
                track.lastInsideAt = at;
                save();
                geoUpdateStatusDom();
                return "moving:" + cur.id;
              }
              if (dist > geoRadiusFor(cur)) {
                // In the exit buffer but outside the judging radius:
                // keep the candidate, do not confirm arrival yet.
                save();
                geoUpdateStatusDom();
                return "candidate-buffer:" + cur.id;
              }
              track.lastInsideAt = at;
              if (geoPendingConfirm(cur.id)) {
                save();
                geoUpdateStatusDom();
                return "prompt-pending:" + cur.id;
              }
              if (at - track.enteredAt >= GEO_DWELL_MS) {
                var curEffDay = stopDayOf(cur);
                if (gap > 4 * 3600000 || geoJstDay(track.enteredAt) !== curEffDay) {
                  geoQueueConfirm({
                    kind: "arrival-confirm", stopId: cur.id, day: curEffDay,
                    firstSeenAt: track.enteredAt, foundAt: at
                  });
                  save();
                  geoRenderKeepScroll();
                  return "prompt-arrival:" + cur.id;
                }
                geoConfirmArrival(cur, track.enteredAt,
                  intermittent ? "intermittent" : "auto", at);
                geoRenderKeepScroll();
                return "arrived:" + cur.id;
              }
              save();
              geoUpdateStatusDom();
              return "candidate:" + cur.id;
            }
            if (at - track.enteredAt >= GEO_DWELL_MS && gap <= 6 * 3600000) {
              // First-seen >=10 min ago, now outside: may have visited and
              // left while the app was closed. Ask, do not guess.
              geoQueueDepartureConfirm(cur, {
                arrivedAt: track.enteredAt, candidateLeft: true,
                lastInsideAt: track.lastInsideAt || track.enteredAt,
                firstOutsideAt: at
              });
              store.geoTrack = null;
              save();
              geoIdleEvaluate(fix, intermittent);
              geoRenderKeepScroll();
              return "prompt-candidate-left:" + cur.id;
            }
            // Left before 10 minutes: passing through, record nothing.
            store.geoTrack = null;
            save();
            transitioned = true;
          } else if (track.phase === "inside") {
            if (dist != null && dist <= exitR) {
              track.lastInsideAt = at;
              track.manualHoldUntil = null;
              var iv = geoVisit(cur.id);
              if (iv) iv.lastInsideAt = at;
              save();
              geoUpdateStatusDom();
              return "inside:" + cur.id;
            }
            if (track.manualHoldUntil && track.manualHoldUntil > at) {
              save();
              geoUpdateStatusDom();
              return "hold:" + cur.id;
            }
            track.phase = "exiting";
            track.exitSince = at;
            track.exitMinDist = dist;
            if (intermittent) {
              // Reopened already outside: departure time is unknown
              // between last-inside and now, so confirm with the user.
              var cv = geoVisit(cur.id);
              geoQueueDepartureConfirm(cur, {
                lastInsideAt: track.lastInsideAt || (cv && cv.lastInsideAt) ||
                  (cv && cv.arrivedAt) || at,
                firstOutsideAt: at
              });
              save();
              geoRenderKeepScroll();
              return "prompt-departure:" + cur.id;
            }
            save();
            geoUpdateStatusDom();
            return "exiting:" + cur.id;
          } else if (track.phase === "exiting") {
            if (dist != null && dist <= exitR) {
              var hadPrompt = !!geoPendingConfirm(cur.id);
              store.geoPrompts = store.geoPrompts.filter(function (p) {
                return !(p.stopId === cur.id && p.kind && p.kind !== "delay");
              });
              track.phase = "inside";
              track.exitSince = null;
              track.exitMinDist = null;
              track.lastInsideAt = at;
              if (hadPrompt) {
                ui.geoNotice = "定位顯示你已回到「" + cur.title + "」範圍內，已取消離開確認。";
                save();
                geoRenderKeepScroll();
              } else {
                save();
                geoUpdateStatusDom();
              }
              return "returned:" + cur.id;
            }
            if (geoPendingConfirm(cur.id)) {
              save();
              geoUpdateStatusDom();
              return "prompt-pending:" + cur.id;
            }
            if (dist != null && track.exitMinDist != null &&
                dist < track.exitMinDist - Math.max(50, fix.acc || 0)) {
              // Heading back towards the stop: restart the 5-minute clock.
              track.exitSince = at;
              track.exitMinDist = dist;
              save();
              geoUpdateStatusDom();
              return "approaching:" + cur.id;
            }
            if (dist != null && (track.exitMinDist == null || dist < track.exitMinDist))
              track.exitMinDist = dist;
            if (at - track.exitSince >= GEO_EXIT_MS) {
              var departedAt = track.exitSince;
              geoConfirmDeparture(cur, departedAt, intermittent ? "intermittent" : "auto");
              geoIdleEvaluate(fix, intermittent);
              geoRenderKeepScroll();
              return "departed:" + cur.id;
            }
            save();
            geoUpdateStatusDom();
            return "exiting:" + cur.id;
          }
        }
        var started = geoIdleEvaluate(fix, intermittent);
        if (started || transitioned || store.geoPrompts.length) geoRenderKeepScroll();
        else geoUpdateStatusDom();
        return started ? "candidate:" + store.geoTrack.stopId : "idle";
      }
      var geoWatchId = null;
      function geoStartWatch() {
        if (!store.geoEnabled || geoWatchId != null) return;
        if (!navigator.geolocation) {
          ui.geoError = "此瀏覽器不支援定位，請改用 Safari 開啟本頁，或使用「我到了／我離開了」按鈕。";
          return;
        }
        geoWatchId = navigator.geolocation.watchPosition(
          function (pos) {
            geoProcessFix({
              lat: pos.coords.latitude, lng: pos.coords.longitude,
              acc: pos.coords.accuracy, speed: pos.coords.speed,
              at: pos.timestamp || Date.now()
            });
          },
          function (err) {
            if (err && err.code === 1) {
              // Permission denied: turn the opt-in off so reopening the page
              // does not keep asking; the user can re-enable after allowing
              // location for this site in Safari settings.
              store.geoEnabled = false;
              save();
              if (geoWatchId != null && navigator.geolocation) {
                navigator.geolocation.clearWatch(geoWatchId);
                geoWatchId = null;
              }
              ui.geoError = "定位權限被拒絕，自動定位已關閉。請在 iPhone「設定 → Safari → 位置」或網站設定允許定位後，再按開啟自動定位；「我到了／我離開了」按鈕與手動延誤調整不受影響。";
              geoRenderKeepScroll();
            } else {
              ui.geoError = "目前抓不到位置（室內或訊號弱），會持續重試；也可以先按「我到了／我離開了」。";
              geoUpdateStatusDom();
            }
          },
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
        );
      }
      function geoStopWatch() {
        if (geoWatchId != null && navigator.geolocation) {
          navigator.geolocation.clearWatch(geoWatchId);
          geoWatchId = null;
        }
      }
      // Intermittent layer: one fresh fix when the page opens or returns
      // to the foreground, even if the user closes it again right away.
      // First-seen / last-inside state is persisted, so the next open can
      // confirm arrival (>=10 min still inside) or prompt for departure.
      var geoLastSampleAt = 0;
      function geoSampleNow(reason) {
        if (!store.geoEnabled || !navigator.geolocation) return;
        var now = Date.now();
        if (now - geoLastSampleAt < 8000) return;
        geoLastSampleAt = now;
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            geoProcessFix({
              lat: pos.coords.latitude, lng: pos.coords.longitude,
              acc: pos.coords.accuracy, speed: pos.coords.speed,
              at: pos.timestamp || Date.now()
            }, { sample: reason || "open" });
          },
          function (err) {
            if (err && err.code === 1) {
              store.geoEnabled = false;
              save();
              geoStopWatch();
              ui.geoError = "定位權限被拒絕，自動定位已關閉。請在 iPhone「設定 → Safari → 位置」或網站設定允許定位後，再按開啟自動定位；「我到了／我離開了」按鈕與手動延誤調整不受影響。";
              geoRenderKeepScroll();
            } else {
              ui.geoError = "目前抓不到位置（室內或訊號弱），會持續重試；也可以先按「我到了／我離開了」。";
              geoUpdateStatusDom();
            }
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
        );
      }
      function geoVisitSourceLabel(source) {
        if (source === "manual") return "手動修正";
        if (source === "manual-button") return "手動按鈕";
        if (source === "intermittent") return "間歇定位";
        if (source === "intermittent-confirm") return "間歇定位確認";
        if (source === "transition") return "同地點切換";
        return "自動定位";
      }
      function geoVisitSourceText(v) {
        if (!v) return "";
        var parts = [];
        if (v.arrivedAt) parts.push("抵達：" + geoVisitSourceLabel(v.arrivedSource || v.source));
        if (v.departedAt) parts.push("離開：" + geoVisitSourceLabel(v.departedSource || v.source));
        return parts.length ? parts.join("・") : geoVisitSourceLabel(v.source);
      }
      function geoVisitRows() {
        var rows = [];
        allStops().forEach(function (s) {
          var v = geoVisit(s.id);
          var track = store.geoTrack && store.geoTrack.stopId === s.id ? store.geoTrack : null;
          if ((!v || (!v.arrivedAt && !v.departedAt)) && !track) return;
          rows.push({
            day: s.day, stop: s.title, stopId: s.id,
            arrivedAtMs: v && v.arrivedAt ? v.arrivedAt : null,
            departedAtMs: v && v.departedAt ? v.departedAt : null,
            firstSeenAtMs: v && v.firstSeenAt ? v.firstSeenAt : null,
            lastInsideAtMs: v && v.lastInsideAt ? v.lastInsideAt : null,
            firstSeen: v && v.firstSeenAt ? jstTime(new Date(v.firstSeenAt))
              : track && track.phase === "candidate" ? jstTime(new Date(track.enteredAt)) : "",
            arrived: v && v.arrivedAt ? jstTime(new Date(v.arrivedAt)) : "",
            departed: v && v.departedAt ? jstTime(new Date(v.departedAt)) : "",
            lastInside: v && v.lastInsideAt ? jstTime(new Date(v.lastInsideAt))
              : track && track.lastInsideAt ? jstTime(new Date(track.lastInsideAt)) : "",
            source: v ? geoVisitSourceText(v) : "間歇定位判定中",
            status: v && v.departedAt ? "已離開"
              : v && v.arrivedAt ? "已抵達"
              : track ? track.phase : "",
            radiusM: geoRadiusFor(s)
          });
        });
        return rows;
      }
      function geoSaveVisitEdit(stopId, arrivedText, departedText) {
        var stop = geoStopById(stopId);
        if (!stop) return "找不到行程點";
        var editDay = stopDayOf(stop);
        function parse(text) {
          if (!text) return null;
          var p = text.split(":");
          if (p.length !== 2) return NaN;
          var hh = Number(p[0]), mm = Number(p[1]);
          if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return NaN;
          var mins = hh * 60 + mm;
          if (!isFinite(mins)) return NaN;
          return Date.parse(editDay + "T00:00:00+09:00") + mins * 60000;
        }
        var arrivedAt = parse(arrivedText);
        var departedAt = parse(departedText);
        if (isNaN(arrivedAt) || isNaN(departedAt)) return "時間格式不正確";
        if (arrivedAt && departedAt && departedAt < arrivedAt) return "離開時間不能早於抵達時間";
        if (!arrivedAt && !departedAt) return "請至少填抵達或離開時間，或按清除記錄";
        var prev = geoVisit(stopId) || {};
        store.geoVisits[String(stopId)] = {
          arrivedAt: arrivedAt, departedAt: departedAt, source: "manual",
          arrivedSource: arrivedAt ? "manual" : null,
          departedSource: departedAt ? "manual" : null,
          firstSeenAt: prev.firstSeenAt || arrivedAt,
          lastInsideAt: prev.lastInsideAt || null
        };
        store.geoPrompts = store.geoPrompts.filter(function (p) {
          return !(p.stopId === stopId && p.kind && p.kind !== "delay");
        });
        if (departedAt && store.geoTrack && store.geoTrack.stopId === stopId)
          store.geoTrack = null;
        else if (arrivedAt && store.geoTrack && store.geoTrack.stopId === stopId &&
            store.geoTrack.phase === "candidate") {
          store.geoTrack.phase = "inside";
          store.geoTrack.enteredAt = arrivedAt;
        }
        save();
        return null;
      }

      // 現在 tab — same structure as the MVP version's NowTab: one card
      // with 沖繩時間， countdown / current / next, the single big
      // check-in button, navigation/delay/day actions and spend chips.
      function renderNow() {
        var nn = nowNext();
        var now = nn.now;
        var tp = tripPhase();
        var today = tp.today;
        var beforeTrip = tp.beforeTrip;
        var afterTrip = tp.afterTrip;
        var current = tp.inTrip ? nn.current : null;
        var next = beforeTrip
          ? (dayStops("2027-04-12").filter(function (s) { return !isSkipped(s); })[0] || STOPS[0])
          : afterTrip ? null : nn.next;
        function plannedRange(s) {
          return fmt(s.startMin) + (s.endMin != null ? " – " + fmt(s.endMin) : "");
        }
        function projectedRange(s) {
          var sc = schedOf(s);
          return fmt(sc.start) + ((s.endMin != null || sc.isMoved) ? " – " + fmt(sc.end) : "");
        }
        var grandTotal = store.expenses.reduce(function (a, e) { return a + e.amountJpy; }, 0);
        var html = '<div class="stack">';
        html += '<section class="card" aria-label="現在與下一個行程">';
        html += '<p class="small dim" style="margin:0">沖繩時間 ' +
          esc(today.slice(5).replace("-", "/")) + " " + jstTime(new Date(now)) +
          (beforeTrip ? " · 旅行尚未開始" : "") +
          (afterTrip ? " · 旅行已結束" : "") +
          (ui.simEnabled ? " · 模擬模式（不寫入真實記錄）" : "") +
          (tp.inTrip && !current && next ? " · 移動／空檔中" : "") + "</p>";
        if (beforeTrip) {
          var first = next || STOPS[0];
          html += '<h2 style="margin-top:0.5rem">距離出發還有 ' +
            fmtCountdown(TRIP_START - now) + "</h2>";
          html += '<p class="small dim" style="margin:0.35rem 0 0;line-height:1.7">2027/4/12 第一天第一站：<strong>' +
            esc(first.title) + "</strong> " + fmt(schedOf(first).start) + "（日本時間）</p>";
          html += '<div class="btnrow" style="margin-top:0.9rem">' +
            '<a class="btn stop-act-nav" style="flex:none" href="' + esc(navUrl(first)) +
            '" target="_blank" rel="noopener noreferrer">Google 導航到第一站</a>' +
            '<button type="button" class="btn" data-open-sim="1">出發前模擬演練</button></div>';
          html += helpDetails("now-manual-how", "旅行當天會怎麼運作？",
            '<p>2027/4/12 起，這裡會自動切換為即時行車儀表板：顯示目前停留倒數／超時警示、下一站預估車程與建議出發時間，並解鎖「我到了／我離開了」與跨天「移到今天」調度功能。</p>' +
            '<p>出發前想預演完整流程，點上方「出發前模擬演練」（只存記憶體，不影響真實資料）。</p>');
        } else if (afterTrip) {
          html += '<h2 style="margin-top:0.5rem">沖繩之旅已結束</h2>';
          html += '<p class="small dim" style="margin:0.35rem 0 0;line-height:1.7">全程花費 ' +
            jpy(grandTotal) + esc(expensesTwdText(store.expenses)) +
            "，我的照片 " + myPhotoCount(null) +
            " 張。可到「結算」回顧旅程足跡與花費、「影音」播放回顧、「管理」匯出保存。</p>";
          html += '<div class="btnrow" style="margin-top:0.85rem">' +
            '<button type="button" class="btn primary" data-goto-footprint="1">查看旅程足跡</button>' +
            '<button type="button" class="btn" data-goto-tab="video">播放影音回顧</button></div>';
        } else {
          if (!current && next)
            html += '<p style="margin:0.5rem 0 0;font-weight:700">移動／空檔中，下一站如下。</p>';
          if (current) {
            var cv = visitOf(current);
            var csc = schedOf(current);
            var cEndMs = stopInstant(current, true);
            var cRemainMin = Math.round((cEndMs - now) / 60000);
            html += '<p class="small dim" style="margin:0.5rem 0 0;font-weight:700">現在' +
              (csc.isMoved ? ' <span class="badge-moved">原定 ' + esc(current.day.slice(5).replace("-", "/")) + "</span>" : "") + "</p>";
            html += '<h2 style="margin-top:0.25rem">' + esc(current.title) + "</h2>";
            if (cv && cv.arrivedAt) {
              var arrMin = actualMinOf(current, today).arrival;
              html += '<p class="mono" style="margin:0.3rem 0 0;font-weight:700">實際抵達 ' +
                jstTime(new Date(cv.arrivedAt)) +
                (!csc.isMoved && arrMin != null && arrMin < current.startMin
                  ? "（比原定早 " + (current.startMin - arrMin) + " 分）" : "") +
                (!csc.isMoved && arrMin != null && arrMin > current.startMin
                  ? "（比原定晚 " + (arrMin - current.startMin) + " 分）" : "") + "</p>";
              if (!csc.isMoved)
                html += '<p class="mono small dim" style="margin:0.2rem 0 0">原定 ' + plannedRange(current) + "</p>";
            } else {
              html += '<p class="mono" style="margin:0.3rem 0 0;font-weight:700">' + projectedRange(current) + "</p>";
              if (!csc.isMoved && projectedRange(current) !== plannedRange(current))
                html += '<p class="mono small dim" style="margin:0.2rem 0 0">原定 ' +
                  plannedRange(current) +
                  (csc.shiftStart !== 0
                    ? "（含延誤調整 " + (csc.shiftStart > 0 ? "+" : "") + csc.shiftStart + " 分）"
                    : "") + "</p>";
            }
            // Prominent stay-duration pace & OVERTIME alert (never goes silent!)
            if (csc.duration > 0) {
              if (cRemainMin < 0) {
                html += '<p class="alert" role="alert" style="margin:0.55rem 0 0">⚠ 已超過預計停留時間 ' +
                  (-cRemainMin) + " 分鐘（原預計停留 " + csc.duration + " 分，建議 " + fmt(csc.end) +
                  " 離開），繼續停留會壓縮後面行程！</p>";
              } else if (cRemainMin === 0) {
                html += '<p class="alert" role="status" style="margin:0.55rem 0 0">⏰ 預計停留 ' +
                  csc.duration + " 分已到時間（建議現在 " + fmt(csc.end) + " 準備離開）。</p>";
              } else {
                html += '<p class="pace-line" style="margin:0.45rem 0 0">預計停留 <strong>' + csc.duration +
                  ' 分</strong> · 建議 <strong class="mono">' + fmt(csc.end) +
                  "</strong> 前離開（還剩 <strong>" + fmtDurationMin(cRemainMin) + "</strong>）</p>";
              }
            }
          } else {
            html += '<h2 style="margin-top:0.5rem">' +
              (next ? "移動／空檔中" : "今天行程已結束") + "</h2>";
          }
          if (next) {
            var nextDay = stopDayOf(next);
            var nsc = schedOf(next);
            var fromStop = current || nn.prevDone || null;
            var tb = (fromStop && nextDay === today) ? travelBetween(fromStop, next) : null;
            html += '<div class="now-next-box">';
            html += '<p class="small dim" style="margin:0;font-weight:700">下一站' +
              (nextDay !== today ? "（" + esc(dayLabel(nextDay)) + "）" : "") +
              (nsc.isMoved ? ' <span class="badge-moved">原定 ' + esc(next.day.slice(5).replace("-", "/")) + "</span>" : "") + "</p>";
            html += '<p style="margin:0.25rem 0 0;font-size:1.25rem;font-weight:800;line-height:1.35">' +
              esc(next.title) + "</p>";
            html += '<p class="mono" style="margin:0.25rem 0 0">' +
              (nsc.isMoved ? "推算 " + projectedRange(next) + "（預計停留 " + nsc.duration + " 分）" : "原定 " + plannedRange(next)) +
              (next.fixed ? ' <span class="badge-fixed">不可提早離開</span>' : "") +
              (!next.fixed && !nsc.isMoved && next.deadlineMin != null
                ? ' <span class="badge-fixed badge-deadline">' + esc(deadlineBadge(next)) + "</span>"
                : "") + "</p>";
            if (!nsc.isMoved && projectedRange(next) !== plannedRange(next))
              html += '<p class="mono" style="margin:0.25rem 0 0;font-weight:700">調整後 ' +
                projectedRange(next) + "</p>";
            if (nextDay === today) {
              var nextInMin = Math.round((stopInstant(next) - now) / 60000);
              html += '<p style="margin:0.5rem 0 0;font-weight:700">' +
                (nextInMin > 0 ? "距離下一站開始還有 " + fmtCountdown(nextInMin * 60000)
                  : nextInMin === 0 ? "下一站開始時間到了"
                  : "下一站預定開始時間已過 " + (-nextInMin) + " 分鐘") + "</p>";
              if (tb) {
                var samePlace = tb.km != null && tb.km < 0.05;
                var driveLabel = samePlace
                  ? (tb.min > 0 ? "同一地點，移動約 " + tb.min + " 分（不用開車）" : "同一地點，不用開車")
                  : (tb.estimated ? "預估車程約 " + tb.min + " 分（距離估算）" : "車程約 " + tb.min + " 分");
                if (current) {
                  var departBy = nsc.start - tb.min;
                  var departByMs = Date.parse(today + "T00:00:00+09:00") + departBy * 60000;
                  var departDiff = Math.round((departByMs - now) / 60000);
                  if (samePlace && tb.min === 0) {
                    html += '<p class="small" style="margin:0.35rem 0 0;font-weight:700">🚗 ' + driveLabel + "</p>";
                  } else if (departDiff > 0) {
                    html += '<p class="small" style="margin:0.35rem 0 0;font-weight:700">🚗 ' + driveLabel +
                      "，建議 <span class=\"mono\">" + fmt(departBy) + "</span> 前出發（還剩 " + fmtDurationMin(departDiff) + "）</p>";
                  } else if (departDiff === 0) {
                    html += '<p class="small" style="margin:0.35rem 0 0;font-weight:800;color:var(--warn-text)">🚗 ' + driveLabel +
                      "，建議現在（" + fmt(departBy) + "）就出發！</p>";
                  } else {
                    html += '<p class="small" style="margin:0.35rem 0 0;font-weight:800;color:var(--warn-text)">⚠ ' + driveLabel +
                      "，已超過建議出發時間 " + (-departDiff) + " 分鐘（原建議 " + fmt(departBy) + " 出發）！</p>";
                  }
                } else if (nn.prevDone) {
                  var etaMs = now + tb.min * 60000;
                  html += '<p class="small" style="margin:0.35rem 0 0;font-weight:700">🚗 從「' + esc(nn.prevDone.title) +
                    "」前往：" + driveLabel + " · 現在出發約 <span class=\"mono\">" + jstTime(new Date(etaMs)) + "</span> 抵達</p>";
                }
              }
            }
            if (next.deadlineMin != null && !nsc.isMoved && nextDay === today) {
              var dlMs = Date.parse(nextDay + "T00:00:00+09:00") + next.deadlineMin * 60000;
              html += '<p style="margin:0.5rem 0 0;font-weight:800;color:var(--warn-text)">⚠ ' +
                (next.fixed
                  ? "集合期限 " + fmt(next.deadlineMin) + "（比原定開始早 " +
                    (next.startMin - next.deadlineMin) + " 分）"
                  : "期限型：" + fmt(next.deadlineMin) + " 前" +
                    (next.deadlineKind === "depart" ? "離開" : "抵達") +
                    "（可提早離開，遲到警示）") +
                (dlMs > now
                  ? "，距離期限還有 " + Math.round((dlMs - now) / 60000) + " 分鐘"
                  : "，已超過期限時間！") + "</p>";
            }
            if (next.mapcode)
              html += '<p class="small dim" style="margin:0.5rem 0 0">' +
                (next.mapcodeNote ? esc(next.mapcodeNote) + " " : "") +
                'MapCode：<span class="mono" style="font-weight:800;color:var(--text)">' +
                esc(next.mapcode) + "</span></p>";
            if (next.tel)
              html += '<p class="small dim" style="margin:0.25rem 0 0">電話：<a href="' +
                esc(telHref(next.tel)) + '" aria-label="撥打電話 ' + esc(next.tel) +
                '" class="mono" style="font-weight:800">' + esc(next.tel) + "</a></p>";
            html += "</div>";
          } else {
            html += '<p style="margin:0.75rem 0 0;font-weight:700">今天後面沒有行程了，好好休息。</p>';
          }
        }
        var manualTarget = null;
        if (tp.inTrip) {
          var curV = current ? visitOf(current) : null;
          if (current && !(curV && curV.departedAt)) manualTarget = current;
          else if (next && stopDayOf(next) === today) manualTarget = next;
        }
        if (manualTarget) {
          html += '<div style="margin-top:1rem">' + renderVisitActions(manualTarget, true);
          var mv = visitOf(manualTarget);
          if (mv && mv.arrivedAt && !mv.departedAt)
            html += '<p class="small dim" style="margin:0.25rem 0 0" aria-live="polite">已記錄 ' +
              jstTime(new Date(mv.arrivedAt)) + " 抵達「" + esc(manualTarget.title) + "」</p>";
          else
            html += '<p class="small dim" style="margin:0.25rem 0 0" aria-live="polite">按了記錄現在時間（' +
              jstTime(new Date(now)) + "）為抵達</p>";
          html += "</div>";
        }
        if (tp.inTrip && next) {
          html += '<div class="btnrow" style="margin-top:1rem">' +
            '<a class="btn stop-act-nav" style="flex:none" href="' + esc(navUrl(next)) +
            '" target="_blank" rel="noopener noreferrer">Google 導航到下一站</a></div>';
        }
        html += "</section>";
        if (tp.inTrip) {
          var warnings = warningsFor(dayStops(today));
          Object.keys(warnings).forEach(function (id) {
            html += '<p class="alert" role="alert">⚠ ' + esc(warnings[id]) + "</p>";
          });
        }
        html += "</div>";
        return html;
      }

      // ---- 影音綜整 (same player as the MVP SlideshowTab) ----
      function buildSlides() {
        var source = ui.reviewMode || "mixed";
        var dayFilter = ui.reviewDay || "all";
        var out = [];
        allStops().forEach(function (s) {
          if (isInPocket(s)) return;
          if (dayFilter !== "all" && stopDayOf(s) !== dayFilter) return;
          if (source !== "mine") {
            if (s.photo) {
              var info = PHOTOS[s.photo] || {};
              out.push({
                src: info.url || ("assets/photos/" + s.photo + ".jpg"),
                fallbackSrc: info.fallbackUrl || null,
                title: s.title,
                sub: dayLabel(s.day) + " " + fmt(s.startMin) + " · " + (info.caption || s.title),
                day: s.day, mine: false
              });
            }
            (s.extras || []).forEach(function (k) {
              var einfo = PHOTOS[k] || {};
              out.push({
                src: einfo.url || ("assets/photos/" + k + ".jpg"),
                fallbackSrc: einfo.fallbackUrl || null,
                title: einfo.caption || s.title,
                sub: dayLabel(s.day) + " " + s.title + " · 細項照片",
                day: s.day, mine: false
              });
            });
          }
          if (source !== "stops") {
            wishItems(s.id).forEach(function (w) {
              var pids = wishPhotoIdsOf(w);
              pids.forEach(function (pid, pi) {
                var photo = wishPhotoCache[pid];
                if (!photo || !photo.full) return;
                out.push({
                  src: photo.full,
                  title: (w.text || s.title) + (pids.length > 1 ? "（" + (pi + 1) + "/" + pids.length + "）" : ""),
                  sub: dayLabel(s.day) + " " + s.title + " · 我的清單照片（" +
                    wishCatLabel(w.cat) + "）",
                  day: s.day, mine: true
                });
              });
            });
            myPhotosOf(s.id).forEach(function (p) {
              var entry = wishPhotoCache[p.photoId];
              if (!entry || !entry.full) return;
              out.push({
                src: entry.full, title: p.caption || s.title,
                sub: dayLabel(s.day) + " " + s.title + " · 我的照片",
                day: s.day, mine: true
              });
            });
          }
        });
        return out.filter(function (slide, i) {
          if (slide.mine || i === 0) return true;
          var prev = out[i - 1];
          return !(prev && !prev.mine && prev.src === slide.src && prev.day === slide.day);
        });
      }
      var reviewTimer = null;
      function stopReviewTimer() {
        if (reviewTimer) { clearTimeout(reviewTimer); reviewTimer = null; }
      }
      function scheduleReview() {
        stopReviewTimer();
        if (ui.tab === "video" && ui.reviewPlaying) {
          reviewTimer = setTimeout(function () {
            var slides = buildSlides();
            if (slides.length > 1) {
              ui.reviewIndex = (ui.reviewIndex + 1) % slides.length;
              renderKeepScroll();
            }
          }, (ui.reviewSeconds || 3) * 1000);
        }
      }
      function videoRecorderSupported() {
        return typeof window.MediaRecorder !== "undefined" &&
          typeof HTMLCanvasElement !== "undefined" &&
          "captureStream" in HTMLCanvasElement.prototype;
      }
      var videoCancel = false;
      function exportReviewVideo() {
        var slides = buildSlides().slice(0, 60);
        if (!videoRecorderSupported() || !slides.length || ui.videoExporting) return;
        videoCancel = false;
        ui.videoError = null;
        ui.videoMsg = null;
        var seconds = ui.reviewSeconds || 3;
        var W = 1280, H = 720;
        var canvas = document.createElement("canvas");
        canvas.width = W; canvas.height = H;
        var ctx = canvas.getContext("2d");
        if (!ctx) {
          ui.videoError = "影片匯出失敗：此裝置無法建立影片畫布。幻燈片播放仍可正常使用。";
          renderKeepScroll();
          return;
        }
        var stream = canvas.captureStream(30);
        function cleanupStream() {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        }
        // Prefer MP4 on iOS/iPadOS so Photos app can save & play natively
        var mimeCandidates = isIOSLike()
          ? ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
          : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4;codecs=avc1", "video/mp4"];
        var mime = mimeCandidates.filter(function (m) {
          try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; }
        })[0];
        var recorder;
        try {
          recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        } catch (e) {
          cleanupStream();
          ui.videoError = "影片匯出失敗：裝置不支援。幻燈片播放仍可正常使用；" +
            "iPhone Safari 對網頁錄影支援有限，建議改用電腦瀏覽器匯出，或用 iPhone 相簿的回憶功能剪輯。";
          renderKeepScroll();
          return;
        }
        var chunks = [];
        recorder.ondataavailable = function (e) { if (e.data.size > 0) chunks.push(e.data); };
        var stopped = new Promise(function (resolve) { recorder.onstop = resolve; });
        recorder.start(250);
        function loadImage(slide) {
          var src = slide.src;
          var ownedUrl = null;
          var prep = src.indexOf("data:") === 0 || src.indexOf("blob:") === 0
            ? Promise.resolve(src)
            : fetch(src).then(function (res) {
                if (!res.ok) throw new Error("照片載入失敗 HTTP " + res.status);
                return res.blob();
              }).then(function (blob) { ownedUrl = URL.createObjectURL(blob); return ownedUrl; });
          return prep.then(function (url) {
            return new Promise(function (resolve, reject) {
              var img = new Image();
              img.onload = function () { resolve({ img: img, ownedUrl: ownedUrl }); };
              img.onerror = function () {
                if (ownedUrl) { try { URL.revokeObjectURL(ownedUrl); } catch (e) {} }
                reject(new Error("照片解碼失敗"));
              };
              img.src = url;
            });
          });
        }
        var chain = Promise.resolve();
        slides.forEach(function (slide, i) {
          chain = chain.then(function () {
            if (videoCancel) return null;
            ui.videoExporting = "錄製中 " + (i + 1) + "/" + slides.length + "：" + slide.title;
            renderKeepScroll();
            return loadImage(slide).catch(function () { return { img: null, ownedUrl: null }; }).then(function (loaded) {
              var img = loaded.img;
              var draw = function () {
                ctx.fillStyle = "#0c1d22";
                ctx.fillRect(0, 0, W, H);
                if (img) {
                  var scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
                  var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
                  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
                }
                var grad = ctx.createLinearGradient(0, H - 180, 0, H);
                grad.addColorStop(0, "rgba(0,0,0,0)");
                grad.addColorStop(1, "rgba(0,0,0,0.78)");
                ctx.fillStyle = grad;
                ctx.fillRect(0, H - 180, W, 180);
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 44px sans-serif";
                ctx.fillText(slide.title.slice(0, 30), 48, H - 84, W - 96);
                ctx.font = "30px sans-serif";
                ctx.fillStyle = "rgba(255,255,255,0.85)";
                ctx.fillText(slide.sub.slice(0, 42), 48, H - 38, W - 96);
              };
              var startAt = performance.now();
              return new Promise(function (resolve) {
                var done = false;
                function finishSlide() {
                  if (done) return;
                  done = true;
                  if (loaded.ownedUrl) { try { URL.revokeObjectURL(loaded.ownedUrl); } catch (e) {} }
                  resolve();
                }
                // Guard timeout prevents rAF stall if phone locks screen mid-export
                var guard = setTimeout(finishSlide, seconds * 1000 + 400);
                var frame = function () {
                  if (done) return;
                  draw();
                  if (performance.now() - startAt >= seconds * 1000 || videoCancel) {
                    clearTimeout(guard);
                    finishSlide();
                  } else {
                    requestAnimationFrame(frame);
                  }
                };
                frame();
              });
            });
          });
        });
        chain.then(function () {
          try { if (recorder.state !== "inactive") recorder.stop(); } catch (e) {}
          return stopped;
        }).then(function () {
          cleanupStream();
          ui.videoExporting = null;
          if (videoCancel) {
            ui.videoMsg = "已取消錄製，沒有產生影片檔。";
            renderKeepScroll();
            return;
          }
          var type = recorder.mimeType || mime || "video/webm";
          var ext = type.indexOf("mp4") >= 0 ? "mp4" : "webm";
          setPendingExport("video",
            "沖繩旅遊回顧_" + exportStamp() + "." + ext,
            new Blob(chunks, { type: type }), type.split(";")[0],
            { summary: "回顧影片內容：" + slides.length + " 張、每張 " + seconds +
              " 秒，" + ext.toUpperCase() + " 格式。" });
          renderKeepScroll();
        }).catch(function (e) {
          cleanupStream();
          ui.videoExporting = null;
          ui.videoError = "影片匯出失敗：" + ((e && e.message) || "裝置不支援") +
            "。幻燈片播放仍可正常使用；" +
            "iPhone Safari 對網頁錄影支援有限，建議改用電腦瀏覽器匯出，或用 iPhone 相簿的回憶功能剪輯。";
          renderKeepScroll();
        });
      }
      function renderVideo() {
        var slides = buildSlides();
        if (ui.reviewIndex >= slides.length) ui.reviewIndex = 0;
        var slide = slides[ui.reviewIndex] || null;
        var html = '<div class="stack">';
        html += '<section class="card" aria-label="影音綜整"><h2>旅程影音綜整</h2>';
        html += '<p class="small dim" style="margin:0.25rem 0 0">共 ' + slides.length +
          " 張，依行程順序播放。" +
          (myPhotoCount(null) === 0 ? "還沒上傳自己的照片，先播放景點照片。" : "") + "</p>";
        html += '<div class="review-mode" role="group" aria-label="照片來源">';
        [["mixed", "混合"], ["mine", "只看我的實拍"], ["stops", "景點照片"]].forEach(function (pair) {
          html += '<button type="button" class="btn' +
            (ui.reviewMode === pair[0] ? " primary" : "") +
            '" data-review-mode="' + pair[0] + '" aria-pressed="' +
            (ui.reviewMode === pair[0]) + '">' + pair[1] + "</button>";
        });
        html += '<label class="small" style="font-weight:700">日期 ' +
          '<select class="input" style="width:auto;display:inline-block" data-review-day="1" aria-label="影音日期篩選">' +
          '<option value="all"' + (ui.reviewDay === "all" ? " selected" : "") + ">全部六天</option>";
        DAYS.forEach(function (d) {
          html += '<option value="' + d.day + '"' +
            (ui.reviewDay === d.day ? " selected" : "") + ">" +
            esc(d.short) + " " + esc(d.label) + "</option>";
        });
        html += '</select></label><label class="small" style="font-weight:700">每張 ' +
          '<select class="input" style="width:auto;display:inline-block" data-review-seconds="1" aria-label="每張播放秒數">';
        [2, 3, 5].forEach(function (s) {
          html += '<option value="' + s + '"' +
            (ui.reviewSeconds === s ? " selected" : "") + ">" + s + " 秒</option>";
        });
        html += "</select></label></div>";
        if (slide) {
          html += '<div class="review-player" id="review-player">' +
            '<img src="' + esc(slide.src) + '"' + (slide.src.indexOf("https://upload.wikimedia.org/") === 0 ? ' crossorigin="anonymous"' : '') + (slide.fallbackSrc ? (' data-fb="' + esc(slide.fallbackSrc) + '" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb)this.src=this.dataset.fb;"') : "") + ' alt="' + esc(slide.title) + '" />' +
            '<div class="review-caption"><p class="review-title">' + esc(slide.title) +
            '</p><p class="review-sub">' + esc(slide.sub) + "</p></div>" +
            '<span class="review-count mono">' + (ui.reviewIndex + 1) + "/" +
            slides.length + "</span></div>";
          html += '<div class="btnrow">' +
            '<button type="button" class="btn" data-review-step="-1" aria-label="上一張">← 上一張</button>' +
            '<button type="button" class="btn primary" data-review-play="1" aria-label="' +
            (ui.reviewPlaying ? "暫停播放" : "播放幻燈片") + '">' +
            (ui.reviewPlaying ? "暫停" : "播放") + "</button>" +
            '<button type="button" class="btn" data-review-step="1" aria-label="下一張">下一張 →</button>' +
            '<button type="button" class="btn" data-review-fullscreen="1" aria-label="全螢幕播放">全螢幕</button></div>';
        } else {
          html += '<p style="margin:1rem 0 0;font-weight:700">這個篩選沒有照片。' +
            (ui.reviewMode === "mine"
              ? "先到行程卡「我的照片」上傳，或切換到「景點照片」。" : "") + "</p>";
        }
        var videoExpOpen = !!(ui.helpOpen["video-export-section"] || ui.videoExporting ||
          (ui.pendingExport && ui.pendingExport.kind === "video") || ui.videoMsg || ui.videoError);
        html += '<div style="margin-top:1.1rem;border-top:2px dashed var(--border);padding-top:0.75rem">' +
          '<details class="help-details sun-details" data-help-key="video-export-section"' +
          (videoExpOpen ? " open" : "") + '><summary><h3>匯出回顧影片</h3></summary>';
        if (videoRecorderSupported()) {
          html += helpDetails("video-export-how", "影片匯出說明",
            '<p>最多前 60 張、每張 ' + ui.reviewSeconds +
            ' 秒，錄製時保持畫面開啟。錄製完成後，還要按「分享／儲存影片檔」才算存到手機。</p>' +
            '<p>在這支裝置上即時錄製幻燈片成影片，格式依瀏覽器支援為 WebM 或 MP4。iPhone Safari 支援度不一，若失敗請改用電腦瀏覽器開啟本頁匯出。</p>');
          html += '<div class="btnrow"><button type="button" class="btn warn-btn" data-video-export="1"' +
            (ui.videoExporting || !slides.length ? " disabled" : "") + ">" +
            (ui.videoExporting ? "錄製中…" : "匯出影片") + "</button>" +
            (ui.videoExporting
              ? '<button type="button" class="btn" data-video-cancel="1">取消錄製</button>' : "") +
            "</div>";
          if (ui.videoExporting)
            html += '<p class="small" style="margin:0.5rem 0 0;font-weight:700" aria-live="polite">' +
              esc(ui.videoExporting) + "</p>";
          if (ui.pendingExport && ui.pendingExport.kind === "video")
            html += renderPendingExport();
          if (ui.videoMsg)
            html += '<p class="small" style="margin:0.5rem 0 0;font-weight:700;color:var(--accent)" aria-live="polite">' +
              esc(ui.videoMsg) + "</p>";
        } else {
          html += '<p class="small dim" style="margin:0.25rem 0 0">此瀏覽器不支援網頁錄影，無法直接匯出影片；播放與全螢幕仍可使用。</p>';
          html += helpDetails("video-export-how", "影片匯出說明",
            '<p>想做成影片：用電腦 Chrome 開啟本頁匯出，或把「管理」分頁匯出的照片用 iPhone 相簿「回憶」剪輯。</p>');
        }
        if (ui.videoError)
          html += '<p role="alert" class="small" style="margin:0.5rem 0 0;font-weight:700;color:var(--warn-text)">' +
            esc(ui.videoError) + "</p>";
        html += "</details></div></section></div>";
        return html;
      }

      // ---- expense export ----
      function exportRows() {
        return store.expenses.slice().sort(function (a, b) {
          return a.day < b.day ? -1 : a.day > b.day ? 1 : a.id - b.id;
        }).map(function (e) {
          var stop = stopById(e.stopId);
          return {
            day: e.day, category: e.category, stop: stop ? stop.title : "",
            stopId: e.stopId || null,
            amountJpy: e.amountJpy,
            amountTwd: expenseTwd(e),
            payment: e.payment === "刷卡" ? "刷卡" : "現金",
            taxMode: e.taxMode === "excl" ? "excl" : "incl",
            rateJpyToTwd: e.rateJpyToTwd || null,
            note: e.note || ""
          };
        });
      }
      function wishlistRows(withPhotoData, photoDataMap) {
        var rows = [];
        allStops().forEach(function (s) {
          wishItems(s.id).forEach(function (w) {
            var pids = wishPhotoIdsOf(w);
            var row = {
              day: s.day, stop: s.title, stopId: s.id, category: wishCatLabel(w.cat),
              cat: w.cat, itemId: w.id,
              text: w.text || "", done: !!w.done,
              hasPhoto: pids.length > 0, photoCount: pids.length,
              photoId: pids[0] || null, photoIds: pids
            };
            if (withPhotoData) {
              row.photoDataUrls = pids.map(function (pid) {
                return (photoDataMap && photoDataMap[pid]) || null;
              });
              row.photoDataUrl = row.photoDataUrls[0] || null;
              if (pids.some(function (pid) { return !(photoDataMap && photoDataMap[pid]); }))
                row.photoMissing = true;
            }
            rows.push(row);
          });
        });
        return rows;
      }
      // ---- ZIP backup (same shape as the MVP version) ----
      // Primary backup = ZIP holding backup.json + checklist-photos/
      // photo files + CSVs; restore accepts that ZIP directly (no
      // manual unzip) or a plain JSON backup. Store-only writer and
      // store/deflate reader, no dependency, so it also works offline.
      var CRC_TABLE = (function () {
        var table = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
          var c = n;
          for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
          table[n] = c >>> 0;
        }
        return table;
      })();
      function crc32(data) {
        var c = 0xffffffff;
        for (var i = 0; i < data.length; i++)
          c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
      }
      function blobToBytes(blob) {
        if (blob.arrayBuffer) return blob.arrayBuffer().then(function (buf) {
          return new Uint8Array(buf);
        });
        return new Promise(function (resolve, reject) {
          var r = new FileReader();
          r.onload = function () { resolve(new Uint8Array(r.result)); };
          r.onerror = function () { reject(r.error || new Error("read blob failed")); };
          r.readAsArrayBuffer(blob);
        });
      }
      function zipStore(files) {
        var enc = new TextEncoder();
        var chunks = [], central = [], offset = 0;
        files.forEach(function (f) {
          var nameBytes = enc.encode(f.name);
          var crc = crc32(f.data);
          var local = new DataView(new ArrayBuffer(30));
          local.setUint32(0, 0x04034b50, true);
          local.setUint16(4, 20, true);
          local.setUint16(6, 0x0800, true); // UTF-8 filename
          local.setUint16(8, 0, true); // store
          local.setUint32(14, crc, true);
          local.setUint32(18, f.data.length, true);
          local.setUint32(22, f.data.length, true);
          local.setUint16(26, nameBytes.length, true);
          chunks.push(new Uint8Array(local.buffer), nameBytes, f.data);
          var cen = new DataView(new ArrayBuffer(46));
          cen.setUint32(0, 0x02014b50, true);
          cen.setUint16(4, 20, true);
          cen.setUint16(6, 20, true);
          cen.setUint16(8, 0x0800, true);
          cen.setUint32(16, crc, true);
          cen.setUint32(20, f.data.length, true);
          cen.setUint32(24, f.data.length, true);
          cen.setUint16(28, nameBytes.length, true);
          cen.setUint32(42, offset, true);
          central.push(new Uint8Array(cen.buffer), nameBytes);
          offset += 30 + nameBytes.length + f.data.length;
        });
        var centralSize = central.reduce(function (a, c) { return a + c.length; }, 0);
        var end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true);
        end.setUint16(8, files.length, true);
        end.setUint16(10, files.length, true);
        end.setUint32(12, centralSize, true);
        end.setUint32(16, offset, true);
        return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]),
          { type: "application/zip" });
      }
      function normalizeZipName(name) {
        return String(name || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
      }
      function listZipEntries(bytes) {
        var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        var eocd = -1;
        var minPos = Math.max(0, bytes.length - 22 - 0xffff);
        for (var i = bytes.length - 22; i >= minPos; i--) {
          if (view.getUint32(i, true) !== 0x06054b50) continue;
          if (i + 22 + view.getUint16(i + 20, true) === bytes.length) { eocd = i; break; }
        }
        if (eocd < 0)
          throw new Error("這個檔案不是完整的 ZIP 備份檔（找不到目錄），請確認檔案有完整下載。");
        var count = view.getUint16(eocd + 10, true);
        var centralOffset = view.getUint32(eocd + 16, true);
        if (count > 5000) throw new Error("ZIP 內檔案太多，不像本程式的備份檔。");
        if (centralOffset >= bytes.length)
          throw new Error("ZIP 備份檔損壞（目錄位置不正確）。");
        var decoder = new TextDecoder("utf-8");
        var entries = [], pos = centralOffset, total = 0;
        for (var n = 0; n < count; n++) {
          if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50)
            throw new Error("ZIP 備份檔損壞（目錄讀取失敗）。");
          var method = view.getUint16(pos + 10, true);
          var crc = view.getUint32(pos + 16, true);
          var compressedSize = view.getUint32(pos + 20, true);
          var size = view.getUint32(pos + 24, true);
          var nameLen = view.getUint16(pos + 28, true);
          var extraLen = view.getUint16(pos + 30, true);
          var commentLen = view.getUint16(pos + 32, true);
          var localOffset = view.getUint32(pos + 42, true);
          if (compressedSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff)
            throw new Error("這個 ZIP 太大（ZIP64 格式），本程式無法直接讀取；請先解壓後選 backup.json 還原文字與清單（照片需選原 ZIP）。");
          if (size > 256 * 1024 * 1024)
            throw new Error("ZIP 內有單一檔案過大，不像本程式的備份檔。");
          total += size;
          if (total > 512 * 1024 * 1024)
            throw new Error("ZIP 內容總量過大，無法在手機上直接還原。");
          var name = normalizeZipName(decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen)));
          pos += 46 + nameLen + extraLen + commentLen;
          if (!name || name.slice(-1) === "/" || name.indexOf("__MACOSX/") === 0) continue;
          entries.push({ name: name, method: method, crc: crc,
            compressedSize: compressedSize, size: size, localOffset: localOffset });
        }
        return entries;
      }
      function extractZipEntry(bytes, entry) {
        var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        var pos = entry.localOffset;
        if (pos + 30 > bytes.length || view.getUint32(pos, true) !== 0x04034b50)
          return Promise.reject(new Error("ZIP 內檔案損壞：" + entry.name));
        var nameLen = view.getUint16(pos + 26, true);
        var extraLen = view.getUint16(pos + 28, true);
        var start = pos + 30 + nameLen + extraLen;
        var compressed = bytes.subarray(start, start + entry.compressedSize);
        if (compressed.length !== entry.compressedSize)
          return Promise.reject(new Error("ZIP 內檔案不完整：" + entry.name));
        var dataP;
        if (entry.method === 0) {
          dataP = Promise.resolve(new Uint8Array(compressed));
        } else if (entry.method === 8) {
          if (typeof DecompressionStream === "undefined")
            return Promise.reject(new Error("這支手機的瀏覽器不支援直接解壓 ZIP，請先解壓後選 backup.json 還原文字與清單。"));
          var stream = new Blob([compressed]).stream()
            .pipeThrough(new DecompressionStream("deflate-raw"));
          dataP = new Response(stream).arrayBuffer().then(function (buf) {
            return new Uint8Array(buf);
          });
        } else {
          return Promise.reject(new Error("ZIP 內檔案用了不支援的壓縮方式：" + entry.name + "，請先解壓後選 backup.json 還原。"));
        }
        return dataP.then(function (data) {
          if (data.length !== entry.size || crc32(data) !== entry.crc)
            throw new Error("ZIP 內檔案損壞（校驗不符）：" + entry.name);
          return data;
        });
      }
      function photoExt(blob) {
        var t = (blob && blob.type) || "";
        if (t.indexOf("png") >= 0) return "png";
        if (t.indexOf("webp") >= 0) return "webp";
        return "jpg";
      }
      function mimeForName(name) {
        if (/\.png$/i.test(name)) return "image/png";
        if (/\.webp$/i.test(name)) return "image/webp";
        return "image/jpeg";
      }
      function exportStamp() {
        return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date());
      }
      // Two-step export (same as MVP): step 1 only generates the file and
      // shows its name/size/counts; nothing is downloaded and the last-
      // backup time is NOT recorded yet. Step 2 hands the file out via
      // the system share sheet （分享／儲存備份檔） or the visible download
      // link; only a completed handoff records the backup. Cancelling
      // the share sheet keeps the panel and the backup reminder.
      function clearPendingExport() {
        if (ui.pendingExport && ui.pendingExport.url) {
          try { URL.revokeObjectURL(ui.pendingExport.url); } catch (e) {}
        }
        ui.pendingExport = null;
      }
      function isIOSLike() {
        var ua = navigator.userAgent || "";
        return /iP(hone|ad|od)/.test(ua) ||
          (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      }
      function setPendingExport(kind, name, content, type, meta) {
        clearPendingExport();
        ui.backupText = null; // a fresh file supersedes any older text copy
        var blob = (typeof Blob !== "undefined" && content instanceof Blob)
          ? content : new Blob([content], { type: type });
        // File type must be a bare MIME type: "application/json;charset=…"
        // makes iOS Safari's canShare() reject the file, hiding the
        // share/save button. ZIP stays application/zip.
        var fileType = String(type || blob.type || "application/octet-stream").split(";")[0].trim();
        var file = null;
        try { file = new File([blob], name, { type: fileType }); } catch (e) { file = null; }
        ui.pendingExport = {
          kind: kind, name: name, blob: blob, file: file, fileType: fileType,
          url: URL.createObjectURL(blob), size: blob.size,
          expenseCount: meta.expenseCount || 0,
          wishlistCount: meta.wishlistCount || 0,
          photoCount: meta.photoCount || 0,
          missingCount: meta.missingCount || 0,
          summary: meta.summary || null,
          snapshot: meta.snapshot || null,
          handedOff: false, sharing: false,
          awaitingConfirm: false, shareFailed: false
        };
        ui.exportMsg = null;
      }
      // Variants of the same kept File/blob, tried in order, in case
      // iOS rejects the Chinese file name or one ZIP MIME spelling.
      function shareFileVariants(p) {
        var out = [];
        function add(file) {
          if (file && !out.some(function (f) { return f.name === file.name && f.type === file.type; }))
            out.push(file);
        }
        add(p.file);
        var ext = p.kind === "zip" ? "zip" : p.kind === "json" ? "json" : "csv";
        var asciiName = "okinawa-backup_" + exportStamp() + "." + ext;
        try { add(new File([p.blob], asciiName, { type: p.fileType })); } catch (e) {}
        if (p.kind === "zip") {
          try { add(new File([p.blob], asciiName, { type: "application/x-zip-compressed" })); } catch (e) {}
        }
        return out;
      }
      function pickShareFile(p) {
        var variants = shareFileVariants(p);
        if (navigator.canShare) {
          for (var i = 0; i < variants.length; i++) {
            try {
              if (navigator.canShare({ files: [variants[i]] })) return variants[i];
            } catch (e) {}
          }
          return null;
        }
        return variants[0] || null;
      }
      function canSharePendingExport() {
        var p = ui.pendingExport;
        if (!p || !p.file || !navigator.share) return false;
        return !!pickShareFile(p);
      }
      // The share/save button is offered only when the browser says
      // this file can actually be shared. Inside the shared-link
      // embedded view (wife's iPhone, 2026-12-16) navigator.share
      // exists but the tap is rejected — the outer page does not
      // delegate the web-share permission — so presenting it as the
      // primary red button sent her into a dead end. When canShare()
      // says no, or a tap already failed (shareFailed), the panel
      // promotes the routes that work in this view instead: open the
      // file in a new tab and save it from Safari there, or copy the
      // complete backup as text into Notes.
      function shareOffered() {
        var p = ui.pendingExport;
        if (!p || !p.file || !navigator.share || p.shareFailed) return false;
        return canSharePendingExport();
      }
      function markExportHandedOff(how) {
        var p = ui.pendingExport;
        if (!p) return;
        p.handedOff = true;
        p.awaitingConfirm = false;
        var isBackup = p.kind === "zip" || p.kind === "json";
        if (isBackup && p.snapshot) markBackupDone(p.snapshot);
        ui.exportMsg = how === "share"
          ? "✓ 已完成分享：" + p.name + "（" + fmtBytes(p.size) + "）。" +
            (isBackup ? "已記錄為上次備份；若剛才選的是「儲存到檔案」，可到「檔案」App 確認。" : "")
          : how === "confirm"
          ? "✓ 已確認存好：" + p.name + "（" + fmtBytes(p.size) + "）。" +
            (isBackup ? "已記錄為上次備份。" : "")
          : "✓ 已觸發下載：" + p.name + "（" + fmtBytes(p.size) + "）。" +
            (isBackup ? "已記錄為上次備份；請到下載清單或「檔案」App 確認真的存好了，沒存成請再按一次。" : "請到下載清單確認。");
      }
      function sharePendingExport() {
        var p = ui.pendingExport;
        if (!p || p.sharing) return;
        if (!navigator.share || !p.file) {
          p.shareFailed = true;
          ui.exportMsg = "這個瀏覽器不支援分享檔案，備份檔還沒儲存、上次備份時間未更新。請改按下方紅色「在新分頁開啟備份檔」，在新分頁用 Safari 分享選「儲存到檔案」；或按「改用複製備份文字」貼到備忘錄。存好後回本頁按「我已確認存好了」。";
          render();
          return;
        }
        // navigator.share must run synchronously inside the tap:
        // no render() (which replaces the tapped button) before it,
        // and files only — adding title can make iOS reject the share.
        var file = pickShareFile(p) || p.file;
        p.sharing = true;
        var sharePromise;
        try {
          sharePromise = navigator.share({ files: [file] });
        } catch (err) {
          p.sharing = false;
          p.shareFailed = true;
          ui.exportMsg = "分享選單打不開，備份檔還沒儲存、上次備份時間未更新。請改按下方紅色「在新分頁開啟備份檔」，在新分頁用 Safari 分享選「儲存到檔案」；或按「改用複製備份文字」貼到備忘錄。存好後回本頁按「我已確認存好了」。";
          render();
          return;
        }
        Promise.resolve(sharePromise).then(function () {
          p.sharing = false;
          if (ui.pendingExport === p) markExportHandedOff("share");
          render();
        }).catch(function (err) {
          p.sharing = false;
          if (ui.pendingExport !== p) { render(); return; }
          if (err && err.name === "AbortError") {
            ui.exportMsg = "已取消分享，備份檔還沒儲存，上次備份時間未更新、備份提醒會保留。請再按「分享／儲存備份檔」選「儲存到檔案」。";
          } else {
            p.shareFailed = true;
            ui.exportMsg = "分享選單打不開，備份檔還沒儲存、上次備份時間未更新（不是你按錯）。請改按下方紅色「在新分頁開啟備份檔」，在新分頁用 Safari 分享選「儲存到檔案」；或按「改用複製備份文字」貼到備忘錄。存好後回本頁按「我已確認存好了」。";
          }
          render();
        });
      }
      function downloadPendingExportClicked() {
        // The visible <a download> performs the download itself.
        // On iPhone/iPad Safari inside the shared-link view that click
        // can silently do nothing (no file in Files), so it must NOT
        // record a backup: wait for share completion or the explicit
        // 「我已確認存好了」 confirmation instead.
        var p = ui.pendingExport;
        if (!p) return;
        if (isIOSLike()) {
          p.awaitingConfirm = true;
          setTimeout(function () {
            if (ui.pendingExport !== p || p.handedOff) return;
            ui.exportMsg = "已嘗試下載，但 iPhone 不一定會真的存檔，上次備份尚未記錄。請到「檔案」App 確認有沒有 " + p.name + "；沒有的話，長按「在新分頁開啟備份檔」選「下載連結的檔案」，或先按「分享／儲存備份檔」選「儲存到檔案」。確定存好後按「我已確認存好了」。";
            render();
          }, 600);
          return;
        }
        setTimeout(function () {
          if (ui.pendingExport === p) { markExportHandedOff("download"); render(); }
        }, 600);
      }
      function openPendingExportClicked() {
        var p = ui.pendingExport;
        if (!p || p.handedOff) return;
        p.awaitingConfirm = true;
        setTimeout(function () {
          if (ui.pendingExport !== p || p.handedOff) return;
          ui.exportMsg = "備份檔已在新分頁開啟（若沒跳出，請長按該連結選「下載連結的檔案」）。在新分頁用 Safari 分享選「儲存到檔案」存好後，回本頁按「我已確認存好了」，才會記錄上次備份。";
          render();
        }, 600);
      }
      function confirmPendingExportSaved() {
        var p = ui.pendingExport;
        if (!p || p.handedOff) return;
        markExportHandedOff("confirm");
        render();
      }
      function closePendingExport() {
        var p = ui.pendingExport;
        if (!p) return;
        var wasHandedOff = p.handedOff;
        clearPendingExport();
        if (!wasHandedOff)
          ui.exportMsg = "備份檔已關閉、尚未確認儲存，上次備份時間未更新、備份提醒會保留。需要時請重新按「匯出完整備份 ZIP」產生，存好後記得按「我已確認存好了」或用分享選「儲存到檔案」。";
        render();
      }
      function renderPendingExport() {
        var p = ui.pendingExport;
        if (!p) return "";
        var canShare = shareOffered();
        var ios = isIOSLike();
        var showOpen = ios || p.shareFailed || !canShare;
        // Share sheet unavailable in this view (canShare said no, or a
        // tap already failed): the new-tab route becomes the primary
        // action and the dead share button disappears.
        var shareBlocked = !canShare && !p.handedOff && (ios || p.shareFailed);
        var isBackupFile = p.kind === "zip" || p.kind === "json";
        var html = '<div class="export-ready" role="status" aria-label="備份檔已產生">' +
          "<h3>" + (p.handedOff ? "✓ 檔案已交出"
            : p.awaitingConfirm ? "⚠ 備份檔尚未確認存好"
            : "✓ 備份檔已產生，尚未儲存") + "</h3>" +
          "<p>" + (p.summary ? esc(p.summary)
            : p.kind === "zip"
            ? "完整備份 ZIP 內容：記帳 " + p.expenseCount + " 筆、我的清單 " + p.wishlistCount +
              " 項、清單照片 " + p.photoCount + " 張（backup.json＋照片檔＋CSV）。之後在下方「從備份還原」直接選這份 ZIP 即可還原，不必解壓。"
            : p.kind === "json"
            ? "JSON 備份內容：記帳 " + p.expenseCount + " 筆、我的清單 " + p.wishlistCount +
              " 項、清單照片 " + p.photoCount + " 張。"
            : "CSV 內容：記帳 " + p.expenseCount + " 筆、我的清單 " + p.wishlistCount + " 項（不含完整照片）。") +
          (p.missingCount > 0
            ? "<br><strong>⚠ 有 " + p.missingCount + " 張照片讀不到、未包含在備份中，請先按「重新讀取照片」或檢查開啟方式。</strong>"
            : "") + "</p>" +
          "<p><strong>" + esc(p.name) + "（" + fmtBytes(p.size) + "）</strong></p>" +
          (p.handedOff
            ? "<p>若剛才選的是「儲存到檔案」，可到「檔案」App 確認；需要再存一份可再按下方按鈕。</p>"
            : shareBlocked
            ? "<p><strong>分享選單打不開</strong>，請改這樣存：① 按下方紅色「在新分頁開啟備份檔」；② 在新分頁用 Safari 的分享選「儲存到檔案」（或長按該按鈕選「下載連結的檔案」）；③ 回本頁按「我已確認存好了」。新分頁也存不了時，按「改用複製備份文字」，把完整備份貼到「備忘錄」保存，之後可在下方「貼上備份文字還原」救回。只按「下載備份檔」不一定會真的存檔，所以不會記錄上次備份。</p>"
            : ios
            ? "<p>iPhone 請優先按「分享／儲存備份檔」，在分享選單選「儲存到檔案」。若分享選單沒出現，改按「在新分頁開啟備份檔」，在新分頁用 Safari 分享選「儲存到檔案」；或按「改用複製備份文字」貼到備忘錄。只按「下載備份檔」在這個開啟方式下可能不會真的存檔，所以不會記錄上次備份；確定在「檔案」App 看到檔案後，再按「我已確認存好了」。</p>"
            : "<p>請按下方「" + (canShare ? "分享／儲存備份檔" : "下載備份檔") + "」" +
              (canShare ? "，選「儲存到檔案」" : "") +
              "才算備份完成；只產生檔案不會記錄上次備份，取消分享備份提醒也會保留。</p>") +
          '<div class="btnrow">' +
          (canShare
            ? '<button type="button" class="btn primary" data-export-share="1"' +
              (p.sharing ? " disabled" : "") + ">" +
              (p.sharing ? "開啟分享選單中…" : p.handedOff ? "再分享／儲存備份檔一次" : "分享／儲存備份檔") + "</button>"
            : "") +
          (showOpen
            ? '<a class="btn' + (canShare ? "" : " primary") + '" data-export-open="1" href="' +
              esc(p.url) + '" target="_blank" rel="noopener">在新分頁開啟備份檔</a>'
            : "") +
          '<a class="btn' + (canShare || showOpen ? "" : " primary") + '" data-export-download="1" href="' +
          esc(p.url) + '" download="' + esc(p.name) + '">' +
          (p.handedOff ? "再次下載檔案" : "下載備份檔") + "</a>" +
          // Copy-as-text route for views where both the share sheet
          // and downloads are blocked: the complete backup (photos
          // embedded) goes to Notes and restores via paste below.
          (isBackupFile && !p.handedOff && (ios || p.shareFailed)
            ? '<button type="button" class="btn" data-export-text="1"' +
              (ui.exportBusy ? " disabled" : "") + ">改用複製備份文字</button>"
            : "") +
          // Always offer the explicit confirmation on iOS (and after
          // opening the fallback link elsewhere): a long-press save
          // may not fire click, so gating this on awaitingConfirm
          // could leave a saved file with no way to record it. It is
          // the primary (red) button only after a save route was
          // actually attempted, so two red buttons never compete.
          ((ios || p.awaitingConfirm || p.shareFailed) && !p.handedOff
            ? '<button type="button" class="btn' + (p.awaitingConfirm ? " primary" : "") +
              '" data-export-confirm-saved="1">我已確認存好了</button>'
            : "") +
          '<button type="button" class="btn" data-export-close="1">關閉</button>' +
          "</div></div>";
        return html;
      }
      // Complete backup as copyable text: the fallback that needs no
      // share sheet and no download permission. The user copies it
      // into Notes (or a cloud doc) and restores later by pasting it
      // into 「貼上備份文字還原」 below. Copying alone does not record
      // the backup — only the explicit 「我已貼上存好了」 does, same
      // rule as the file routes.
      function renderBackupText() {
        var t = ui.backupText;
        if (!t) return "";
        return '<div class="export-ready" role="status" aria-label="備份文字已產生">' +
          "<h3>" + (t.copied ? "✓ 已複製，還差貼上保存" : "完整備份文字（約 " + fmtBytes(t.size) + "，含照片）") + "</h3>" +
          "<p>① 按「全選複製備份文字」；② 開「備忘錄」新增一則、長按貼上，標題可寫「沖繩備份 " +
          esc(exportStamp()) + "」；③ 回本頁按「我已貼上存好了」，才會記錄上次備份。" +
          "之後要還原時，把備忘錄裡整段文字複製回來，貼到下方「貼上備份文字還原」即可。" +
          (t.missingCount > 0
            ? "<br><strong>⚠ 有 " + t.missingCount + " 張照片讀不到、未包含在這份文字備份中。</strong>"
            : "") + "</p>" +
          '<textarea class="input" id="backup-text" readonly rows="5" aria-label="完整備份文字" ' +
          'style="font-size:0.75rem;line-height:1.5;word-break:break-all">' + esc(t.text) + "</textarea>" +
          '<div class="btnrow">' +
          '<button type="button" class="btn' + (t.copied ? "" : " primary") +
          '" data-backup-text-copy="1">全選複製備份文字</button>' +
          '<button type="button" class="btn' + (t.copied ? " primary" : "") +
          '" data-backup-text-confirm="1">我已貼上存好了</button>' +
          '<button type="button" class="btn" data-backup-text-close="1">關閉</button>' +
          "</div></div>";
      }
      function copyBackupText() {
        var t = ui.backupText;
        var ta = document.getElementById("backup-text");
        if (!t || !ta) return;
        // Synchronous select+copy inside the tap: the async clipboard
        // API is permission-gated in the shared-link embedded view,
        // and a copy attempted after async packing loses the gesture.
        ta.focus();
        ta.select();
        try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        if (ok) {
          t.copied = true;
          ui.exportMsg = "✓ 已複製完整備份文字（約 " + fmtBytes(t.size) +
            "）。請現在開「備忘錄」貼上保存，貼好後回本頁按「我已貼上存好了」；還沒貼上之前不要複製其他東西。";
          render();
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t.text).then(function () {
            t.copied = true;
            ui.exportMsg = "✓ 已複製完整備份文字（約 " + fmtBytes(t.size) +
              "）。請現在開「備忘錄」貼上保存，貼好後回本頁按「我已貼上存好了」。";
            render();
          }, function () {
            ui.exportMsg = "自動複製被這個開啟方式擋下了，上次備份未記錄。請長按上方文字框選「全選」再選「複製」，貼到備忘錄後按「我已貼上存好了」。";
            render();
          });
          return;
        }
        ui.exportMsg = "自動複製被這個開啟方式擋下了，上次備份未記錄。請長按上方文字框選「全選」再選「複製」，貼到備忘錄後按「我已貼上存好了」。";
        render();
      }
      function confirmBackupTextSaved() {
        var t = ui.backupText;
        if (!t) return;
        if (t.snapshot) markBackupDone(t.snapshot);
        var p = ui.pendingExport;
        if (p && (p.kind === "zip" || p.kind === "json")) {
          p.handedOff = true;
          p.awaitingConfirm = false;
        }
        ui.backupText = null;
        ui.exportMsg = "✓ 已確認備份文字貼上存好（約 " + fmtBytes(t.size) +
          "，含照片），已記錄為上次備份。還原時把那段文字貼到下方「貼上備份文字還原」。";
        render();
      }
      function doExport(kind) {
        if (ui.exportBusy) return;
        if (ui.simEnabled) { ui.exportMsg = SIM_BLOCK_MSG; render(); return; }
        if (!wishPhotosLoaded || !wishPhotoLoadOk) {
          ui.exportMsg = "正在讀取清單照片，稍等一下…";
          render();
          loadWishPhotos().then(function () { doExportNow(kind); });
          return;
        }
        doExportNow(kind);
      }
      function csvCell(v) {
        var t = String(v == null ? "" : v);
        if (/^\s*[=+\-@\t\r]/.test(t)) t = "'" + t; // spreadsheet formula guard
        return '"' + t.replace(/"/g, '""') + '"';
      }
      // CSV builders — same headers as the MVP version （待同步 column is
      // always blank here: the share version has no sync queue).
      function toCsvText(rows) {
        return "\ufeff" + rows.map(function (r) {
          return r.map(csvCell).join(",");
        }).join("\r\n");
      }
      function expensesCsvText() {
        var rows = [["日期", "行程點", "分類", "金額(日圓)", "含稅/未稅", "付款方式", "鎖定匯率", "備註", "待同步"]];
        exportRows().forEach(function (r) {
          rows.push([r.day, r.stop, r.category, r.amountJpy,
            r.taxMode === "excl" ? "未稅" : "含稅", r.payment,
            r.rateJpyToTwd == null ? "" : r.rateJpyToTwd, r.note, ""]);
        });
        return toCsvText(rows);
      }
      function epochJstText(ms) {
        if (ms == null) return "";
        return new Intl.DateTimeFormat("zh-TW", {
          timeZone: "Asia/Tokyo", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", hour12: false
        }).format(new Date(ms));
      }
      function itineraryCsvText() {
        var rows = [["日期", "順序", "永久代碼", "開始", "結束", "行程點", "MapCode",
          "MapCode說明", "電話", "電話說明", "停車場導航", "停車場MapCode", "期限",
          "期限類型", "可壓縮緩衝(分)", "略過", "FunPASS", "不可提早離開", "車程(分)",
          "緯度", "經度", "定位判定半徑(公尺)", "實際抵達", "實際離開",
          "首次發現(間歇判定)", "最後在範圍內(間歇判定)", "備註"]];
        DAYS.forEach(function (d) {
          var dList = dayStops(d.day);
          dList.forEach(function (s, idx) {
            var sc = schedOf(s);
            var actual = actualMinOf(s, d.day);
            var v = geoVisit(s.id) || {};
            var nextS = idx + 1 < dList.length ? dList[idx + 1] : null;
            var segMin = nextS ? travelBetween(s, nextS).min : (s.travelMin == null ? "" : s.travelMin);
            rows.push([d.day, idx + 1, s.id, fmt(sc.start),
              (s.endMin != null || sc.isMoved || s.custom || hasCustomDuration(s)) ? fmt(sc.end) : "",
              s.title + (s.custom ? "（自訂景點）" : sc.isMoved ? "（原定 " + s.day.slice(5).replace("-", "/") + "）" : ""),
              s.mapcode || "", s.mapcodeNote || "", s.tel || "", s.telNote || "",
              s.parkNavQuery || "", s.parkMapcode || "",
              s.deadlineMin != null ? fmt(s.deadlineMin) : "",
              s.deadlineMin != null
                ? (s.fixed ? "集合" : s.deadlineKind === "depart" ? "期限前離開" : "期限前抵達")
                : "",
              s.bufferAfterMin || 0, isSkipped(s) ? "是" : "", s.funpass || "",
              s.fixed ? "是" : "", segMin,
              s.lat == null ? "" : s.lat, s.lng == null ? "" : s.lng,
              geoRadiusFor(s),
              actual.arrival != null ? fmt(actual.arrival) : "",
              actual.departure != null ? fmt(actual.departure) : "",
              epochJstText(v.firstSeenAt), epochJstText(v.lastInsideAt),
              effectiveNotesOf(s)]);
          });
        });
        activePocket().forEach(function (pid, pi) {
          var ps = stopById(pid);
          if (!ps) return;
          rows.push(["待排口袋", pi + 1, ps.id, "", "",
            ps.title + (ps.custom ? "（自訂景點）" : "（原定 " + ps.day.slice(5).replace("-", "/") + "）"),
            ps.mapcode || "", ps.mapcodeNote || "", ps.tel || "", ps.telNote || "",
            ps.parkNavQuery || "", ps.parkMapcode || "", "", "", 0, "", ps.funpass || "", "", "",
            ps.lat == null ? "" : ps.lat, ps.lng == null ? "" : ps.lng,
            geoRadiusFor(ps), "", "", "", "", effectiveNotesOf(ps)]);
        });
        return toCsvText(rows);
      }
      function checklistCsvText() {
        var rows = [["日期", "行程點", "分類", "項目", "有照片", "已完成", "待同步"]];
        wishlistRows().forEach(function (r) {
          rows.push([r.day, r.stop, r.category, r.text || "（只有照片）",
            r.photoCount > 1 ? (r.photoCount + " 張") : r.hasPhoto ? "是" : "", r.done ? "是" : "", ""]);
        });
        return toCsvText(rows);
      }
      function combinedCsvText() {
        return ["【記帳】", expensesCsvText().replace(/^\ufeff/, ""), "",
          "【我的清單】", checklistCsvText().replace(/^\ufeff/, ""), "",
          "【行程與實際時間】", itineraryCsvText().replace(/^\ufeff/, "")]
          .join("\r\n");
      }
      function actualStopCount() {
        return allStops().filter(function (s) {
          var v = geoVisit(s.id);
          return v && (v.arrivedAt || v.departedAt);
        }).length;
      }
      function doExportNow(kind) {
        var rows = exportRows();
        var csCount = (store.customStops || []).length;
        var pktCount = (store.pocket || []).length;
        var snCount = Object.keys(store.stopNotes || {}).length;
        var stopSummary = formatStopCountText(STOPS.length, csCount, pktCount);
        var csvKinds = {
          "combined-csv": ["沖繩行程合併_", combinedCsvText,
            "合併 CSV 內容：記帳 " + store.expenses.length + " 筆、清單 " +
              checklistItemCount() + " 項、行程 " + stopSummary +
              "與實際時間，同一份檔案分段呈現。"],
          "expenses-csv": ["沖繩記帳_", expensesCsvText,
            "記帳 CSV 內容：" + store.expenses.length + " 筆記帳。"],
          "itinerary-csv": ["沖繩行程_", itineraryCsvText,
            "行程 CSV 內容：" + stopSummary + "。"],
          "checklist-csv": ["沖繩我的清單_", checklistCsvText,
            "清單 CSV 內容：我的清單 " + checklistItemCount() + " 項。"]
        };
        if (csvKinds[kind]) {
          var spec = csvKinds[kind];
          setPendingExport(kind, spec[0] + exportStamp() + ".csv",
            spec[1](), "text/csv;charset=utf-8", { summary: spec[2] });
          render();
          return;
        }
        // Backup (ZIP primary, JSON secondary): full photos read out of
        // IndexedDB. Referenced photos that cannot be read are counted
        // and reported, never silently dropped.
        var referenced = referencedPhotoIds();
        var allIds = Object.keys(referenced);
        var ids = allIds.filter(function (pid) {
          return wishPhotoCache[pid] && wishPhotoCache[pid].fullBlob;
        });
        var missingIds = allIds.filter(function (pid) { return ids.indexOf(pid) < 0; });
        var missingCount = missingIds.length;
        ui.exportBusy = true;
        ui.exportMsg = "正在打包備份（含 " + ids.length + " 張完整照片）…";
        render();
        var missNote = missingCount > 0
          ? "有 " + missingCount + " 張照片未包含，詳見 ZIP 內說明；連線後請再匯出一次。"
          : "";
        var myPhotoIds = {};
        (store.myPhotos || []).forEach(function (p) { myPhotoIds[p.photoId] = p; });
        var packedChecklist = ids.filter(function (pid) { return !myPhotoIds[pid]; }).length;
        var packedMine = ids.length - packedChecklist;
        function backupSnapshot(kind) {
          return {
            kind: kind, failedPhotos: missingCount,
            stops: STOPS.length + csCount, customStops: csCount, pocket: pktCount, stopNotes: snCount,
            expenses: store.expenses.length, checklist: checklistItemCount(),
            photos: myPhotoCount(null), checklistPhotos: checklistPhotoCount()
          };
        }
        function basePayload(photoMap, wishRows, photoTotalBytes) {
          return {
            trip: "沖繩自駕 2027-04-12–2027-04-17（行程與記帳備份）",
            app: "okinawa-trip-assistant-github",
            version: 4,
            exportedAt: new Date().toISOString(),
            rateJpyToTwd: currentRate().rate,
            // Full raw state for 匯入還原 (stable stop ids), plus the
            // human-readable rows below for inspection / older tools.
            // Internal _rev/_savedAt are this device's save
            // bookkeeping, not backup content.
            store: (function () {
              var copy = JSON.parse(JSON.stringify(store));
              delete copy._rev; delete copy._savedAt;
              return copy;
            })(),
            photos: photoMap,
            photoCount: ids.length,
            photoBytes: photoTotalBytes,
            photosComplete: missingCount === 0,
            delays: store.delays,
            expenses: rows,
            wishlist: wishRows,
            geoVisits: geoVisitRows(),
            geoTrack: store.geoTrack,
            geoPendingPrompts: store.geoPrompts
          };
        }
        function failPack() {
          ui.exportBusy = false;
          ui.exportMsg = "備份打包失敗，照片可能讀取異常；請重新開啟程式後再試，或先截圖保存重要清單。";
          render();
        }
        if (kind === "zip") {
          // backup.json references the photo files by path (no base64
          // duplication, so the ZIP stays close to the raw photo size);
          // restore reads the files back out of the ZIP.
          var enc = new TextEncoder();
          var manifest = {}, photoFiles = [], zipPhotoBytes = 0;
          var zipChain = Promise.resolve();
          ids.forEach(function (pid, idx) {
            zipChain = zipChain.then(function () {
              var ph = wishPhotoCache[pid];
              zipPhotoBytes += photoBytes(ph);
              var stop = stopById(ph.stopId || referenced[pid]);
              var mine = myPhotoIds[pid] || null;
              var safe = ((stop && stop.title) || "checklist").replace(/[\\/:*?"<>|]/g, "_");
              var base = ((stop && stop.day) || "unknown") + "_" +
                String(idx + 1).padStart(3, "0") + "_" + safe;
              var dir = mine ? "photos/" : "checklist-photos/";
              var fileName = dir + base + "." + photoExt(ph.fullBlob);
              var thumbName = (ph.thumbBlob && ph.thumbBlob !== ph.fullBlob)
                ? dir + "thumbs/" + base + "." + photoExt(ph.thumbBlob) : null;
              return blobToBytes(ph.fullBlob).then(function (bytes) {
                photoFiles.push({ name: fileName, data: bytes });
                manifest[pid] = { file: fileName, thumbFile: thumbName,
                  w: ph.w || null, h: ph.h || null,
                  stopId: ph.stopId || referenced[pid] || null,
                  createdAt: ph.createdAt || null,
                  kind: mine ? "mine" : "checklist",
                  caption: mine ? (mine.caption || "") : null };
                if (!thumbName) return null;
                return blobToBytes(ph.thumbBlob).then(function (thumbBytes) {
                  photoFiles.push({ name: thumbName, data: thumbBytes });
                });
              });
            });
          });
          zipChain.then(function () {
            var wishRows = wishlistRows(false);
            wishRows.forEach(function (r) {
              var filesForRow = (r.photoIds || []).map(function (pid) {
                return manifest[pid] ? manifest[pid].file : null;
              }).filter(Boolean);
              if (filesForRow.length) {
                r.photoFiles = filesForRow;
                r.photoFile = filesForRow[0];
              }
            });
            var payload = basePayload(manifest, wishRows, zipPhotoBytes);
            var files = [
              { name: "backup.json", data: enc.encode(JSON.stringify(payload, null, 2)) },
              { name: "expenses.csv", data: enc.encode(expensesCsvText()) },
              { name: "itinerary.csv", data: enc.encode(itineraryCsvText()) },
              { name: "checklist.csv", data: enc.encode(checklistCsvText()) }
            ].concat(photoFiles);
            if (missingCount > 0) {
              var missingLines = missingIds.map(function (pid) {
                var stop = stopById(referenced[pid]);
                var label = (stop && stop.title) || "行程點";
                return myPhotoIds[pid]
                  ? label + "（" + (myPhotoIds[pid].caption || "無說明") + "）"
                  : "清單照片：" + label;
              });
              files.push({ name: "未包含的照片.txt",
                data: enc.encode("以下 " + missingCount + " 張照片讀不到、未包含在這份備份中，請連線後再匯出一次：\n" +
                  missingLines.join("\n")) });
            }
            ui.exportBusy = false;
            // Step 1 only: generate + show the file. markBackupDone runs
            // in markExportHandedOff after share/download actually happens.
            setPendingExport("zip", "沖繩行程備份_" + exportStamp() + ".zip",
              zipStore(files), "application/zip",
              { summary: "完整備份 ZIP 內容：行程 " + stopSummary + "、記帳 " +
                  store.expenses.length + " 筆、我的清單 " + checklistItemCount() +
                  " 項（清單照片 " + packedChecklist + "/" + checklistPhotoCount() +
                  " 張）、自動定位實際時間 " + actualStopCount() + " 站、我的照片 " +
                  packedMine + "/" + myPhotoCount(null) +
                  " 張。之後在下方「從備份還原」直接選這份 ZIP 即可還原，不必解壓。" + missNote,
                snapshot: backupSnapshot("zip"), missingCount: 0 });
            render();
          }).catch(failPack);
          return;
        }
        // JSON / copy: photos embedded as data URLs so the single file
        // restores on its own.
        var photoMap = {}, photoDataMap = {}, photoTotalBytes = 0;
        var chain = Promise.resolve();
        ids.forEach(function (pid) {
          chain = chain.then(function () {
            var ph = wishPhotoCache[pid];
            photoTotalBytes += photoBytes(ph);
            return blobToDataUrl(ph.fullBlob).then(function (fullUrl) {
              photoDataMap[pid] = fullUrl;
              var thumbP = (ph.thumbBlob && ph.thumbBlob !== ph.fullBlob)
                ? blobToDataUrl(ph.thumbBlob) : Promise.resolve(fullUrl);
              return thumbP.then(function (thumbUrl) {
                photoMap[pid] = { full: fullUrl, thumb: thumbUrl,
                  w: ph.w || null, h: ph.h || null,
                  stopId: ph.stopId || referenced[pid] || null,
                  createdAt: ph.createdAt || null,
                  kind: myPhotoIds[pid] ? "mine" : "checklist",
                  caption: myPhotoIds[pid] ? (myPhotoIds[pid].caption || "") : null };
              });
            });
          });
        });
        chain.then(function () {
          var payload = basePayload(photoMap, wishlistRows(true, photoDataMap), photoTotalBytes);
          var text = JSON.stringify(payload, null, 2);
          ui.exportBusy = false;
          if (kind === "text" || kind === "copy") {
            // Show the text for a tap-to-copy instead of copying here:
            // packing is async, so a copy attempted now has lost the
            // user gesture and iOS may silently refuse it while the
            // old code still recorded a backup. The panel's copy
            // button runs synchronously inside its own tap, and the
            // backup is recorded only after the user confirms the
            // paste was saved.
            ui.backupText = {
              text: text, size: new Blob([text]).size, copied: false,
              snapshot: backupSnapshot("json"), missingCount: missingCount
            };
            ui.exportMsg = null;
            render();
            return;
          }
          setPendingExport("json", "沖繩行程備份_" + exportStamp() + ".json",
            text, "application/json;charset=utf-8",
            { summary: "完整備份 JSON 內容：行程 " + stopSummary + "、記帳 " +
                store.expenses.length + " 筆、我的清單 " + checklistItemCount() +
                " 項（清單照片 " + packedChecklist + "/" + checklistPhotoCount() +
                " 張）、我的照片 " + packedMine + "/" + myPhotoCount(null) +
                " 張（內嵌在檔案裡）。照片多時檔案會很大，保險副本仍建議用 ZIP。" +
                (missingCount
                  ? "有 " + missingCount + " 張照片讀不到未包含，請連線後再匯出一次。" : ""),
              snapshot: backupSnapshot("json"), missingCount: 0 });
          render();
        }).catch(failPack);
      }

      // ---- backup import / restore ----
      function stopIdByDayTitle(day, title) {
        var hit = STOPS.filter(function (s) { return s.day === day && s.title === title; })[0];
        return hit ? hit.id : null;
      }
      // zipPhotoBlobs: { normalized path -> Blob } read out of a ZIP
      // backup; null for a plain JSON backup (photos embedded as data
      // URLs there). A backup.json taken out of its ZIP references
      // photo files that are not present: those count as missing and
      // the preview warns instead of silently dropping them.
      function parseImportPayload(text, zipPhotoBlobs) {
        var data;
        try { data = JSON.parse(text); }
        catch (e) { throw new Error("檔案不是有效的備份檔，請選之前匯出的備份 ZIP 或 JSON。"); }
        if (!data || typeof data !== "object" || Array.isArray(data))
          throw new Error("備份格式不正確。");
        var isMvpBackup = !data.store && Array.isArray(data.stops) &&
          (data.app === "okinawa-trip-assistant" || Array.isArray(data.checklist) ||
           Array.isArray(data.expenses));
        var photos = {};
        var missingPhotoFiles = 0;
        var storeData = null;
        function zipBlobFor(ref) {
          if (!zipPhotoBlobs || typeof ref !== "string") return null;
          return zipPhotoBlobs[normalizeZipName(ref)] || null;
        }
        if (data.store && typeof data.store === "object" && !Array.isArray(data.store)) {
          // v2 full backup
          storeData = JSON.parse(JSON.stringify(data.store));
          if (data.photos && typeof data.photos === "object") {
            Object.keys(data.photos).forEach(function (pid) {
              var ph = data.photos[pid];
              if (!ph || typeof ph !== "object") return;
              var meta = { w: ph.w || null, h: ph.h || null,
                stopId: ph.stopId ? legacyStopId(ph.stopId) : null,
                createdAt: typeof ph.createdAt === "number" ? ph.createdAt : null };
              if (typeof ph.full === "string" && ph.full.indexOf("data:image/") === 0) {
                photos[pid] = Object.assign({ full: ph.full,
                  thumb: (typeof ph.thumb === "string" && ph.thumb.indexOf("data:image/") === 0) ? ph.thumb : ph.full }, meta);
              } else if (typeof ph.file === "string") {
                var fullBlob = zipBlobFor(ph.file);
                if (fullBlob) {
                  photos[pid] = Object.assign({ fullBlob: fullBlob,
                    thumbBlob: zipBlobFor(ph.thumbFile) || fullBlob }, meta);
                } else missingPhotoFiles++;
              }
            });
          }
        } else if (isMvpBackup) {
          // MVP-version backup: map numeric stop ids back through
          // stableKey (fallback day+title) onto this itinerary; user
          // data carries over, itinerary content stays this version's.
          var idToStop = {};
          (data.stops || []).forEach(function (ms) {
            if (!ms || typeof ms !== "object") return;
            var hit = (ms.stableKey && stopById(legacyStopId(ms.stableKey))) ||
              stopById(stopIdByDayTitle(ms.day, ms.title));
            if (hit && typeof ms.id === "number") idToStop[ms.id] = hit;
          });
          function mvpStop(numId) { return idToStop[numId] || null; }
          storeData = {
            schemaVersion: 2, delays: {}, expenses: [],
            rate: store.rate || null, manualRate: store.manualRate || null,
            wishlist: {}, geoEnabled: !!store.geoEnabled,
            geoVisits: {}, geoTrack: null, geoPrompts: [],
            geoRadius: {}, skipped: {}, myPhotos: []
          };
          (data.expenses || []).forEach(function (e, i) {
            if (!e || !(Number(e.amountJpy) > 0)) return;
            var st = mvpStop(e.stopId);
            storeData.expenses.push({
              id: Date.now() + i, day: e.day,
              stopId: st && st.day === e.day ? st.id : null,
              amountJpy: Math.round(Number(e.amountJpy)),
              category: CATEGORIES.indexOf(e.category) >= 0 ? e.category : "其他",
              payment: e.paymentMethod === "刷卡" ? "刷卡" : "現金",
              taxMode: e.taxMode === "excl" ? "excl" : "incl",
              rateJpyToTwd: Number(e.rateLocked) > 0 ? Number(e.rateLocked) : null,
              note: typeof e.note === "string" ? e.note : ""
            });
          });
          var sortedChecklist = (Array.isArray(data.checklist) ? data.checklist : [])
            .slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
          sortedChecklist.forEach(function (c, i) {
            if (!c) return;
            var st = mvpStop(c.stopId);
            if (!st) return;
            var photoId = null;
            if (typeof c.photoDataUrl === "string" &&
                c.photoDataUrl.indexOf("data:image/") === 0) {
              photoId = "wp-import-" + i + "-" + Date.now().toString(36);
              photos[photoId] = { full: c.photoDataUrl, thumb: c.photoDataUrl,
                w: c.photoWidth || null, h: c.photoHeight || null, stopId: st.id };
            } else if (c.photoFile && zipBlobFor(c.photoFile)) {
              photoId = "wp-import-" + i + "-" + Date.now().toString(36);
              var zb = zipBlobFor(c.photoFile);
              photos[photoId] = { fullBlob: zb, thumbBlob: zb,
                w: c.photoWidth || null, h: c.photoHeight || null, stopId: st.id };
            } else if (c.photoFile || c.photoDataUrl) {
              missingPhotoFiles++;
            }
            if (!Array.isArray(storeData.wishlist[st.id])) storeData.wishlist[st.id] = [];
            storeData.wishlist[st.id].push({
              id: Date.now() + 1000 + i,
              cat: ["do", "eat", "buy", "special"].indexOf(c.category) >= 0
                ? c.category : "special",
              text: typeof c.text === "string" ? c.text : "",
              done: !!c.done, photoId: photoId
            });
          });
          (Array.isArray(data.delays) ? data.delays : []).forEach(function (d) {
            if (!d || !d.day || !Number(d.offsetMin)) return;
            var anchor = dayStops(d.day).filter(function (s) {
              return s.sort === Number(d.fromSort);
            })[0];
            storeData.delays[d.day] = {
              fromSort: Number(d.fromSort) || 0,
              offsetMin: Math.round(Number(d.offsetMin)),
              anchorId: anchor ? anchor.id : null
            };
          });
          (data.stops || []).forEach(function (ms) {
            var st = mvpStop(ms && ms.id);
            if (!st) return;
            if (ms.skipped) storeData.skipped[st.id] = true;
            var radius = Number(ms.geofenceRadiusM);
            if (radius >= 50 && radius <= 1000 && radius !== (st.radius || 150))
              storeData.geoRadius[st.id] = Math.round(radius);
            function minToMs(min) {
              return typeof min === "number"
                ? Date.parse(st.day + "T00:00:00+09:00") + min * 60000 : null;
            }
            var arrivedAt = minToMs(ms.actualArrivalMin);
            var departedAt = minToMs(ms.actualDepartureMin);
            if (arrivedAt || departedAt || ms.geoFirstSeenAt || ms.geoLastInsideAt) {
              storeData.geoVisits[st.id] = {
                arrivedAt: arrivedAt, departedAt: departedAt, source: "import",
                arrivedSource: arrivedAt ? "import" : null,
                departedSource: departedAt ? "import" : null,
                firstSeenAt: Number(ms.geoFirstSeenAt) > 0
                  ? Number(ms.geoFirstSeenAt) : arrivedAt,
                lastInsideAt: Number(ms.geoLastInsideAt) > 0
                  ? Number(ms.geoLastInsideAt) : null
              };
            }
          });
          var manifest = Array.isArray(data.photos) ? data.photos : null;
          if (manifest) {
            var manifestMissing = 0;
            manifest.forEach(function (p, i) {
              if (!p) return;
              var st = mvpStop(p.stopId);
              if (!st) { manifestMissing++; return; }
              var photoId = "wp-import-mine-" + i + "-" + Date.now().toString(36);
              if (typeof p.dataUrl === "string" &&
                  p.dataUrl.indexOf("data:image/") === 0) {
                photos[photoId] = { full: p.dataUrl, thumb: p.dataUrl,
                  w: p.width || null, h: p.height || null, stopId: st.id };
              } else if (p.file && zipBlobFor(p.file)) {
                var mb = zipBlobFor(p.file);
                photos[photoId] = { fullBlob: mb, thumbBlob: mb,
                  w: p.width || null, h: p.height || null, stopId: st.id };
              } else { manifestMissing++; return; }
              storeData.myPhotos.push({
                id: "mp-import-" + i + "-" + Date.now().toString(36),
                stopId: st.id,
                caption: typeof p.caption === "string" ? p.caption.slice(0, 100) : "",
                createdAt: Date.now(), photoId: photoId
              });
            });
            if (manifestMissing > 0) missingPhotoFiles += manifestMissing;
            // Incomplete manifest merges with current 我的照片 instead
            // of replacing, so a restore never deletes uncarried photos.
            storeData._photosMode =
              (data.photosComplete === false || manifestMissing > 0)
                ? "merge" : "replace";
          } else {
            storeData._photosMode = "keep";
          }
          storeData._sourceApp = "mvp";
        } else if (Array.isArray(data.expenses) || Array.isArray(data.wishlist) || data.delays) {
          // v1 human-readable backup: rebuild raw state from rows.
          storeData = {
            schemaVersion: 2, delays: data.delays || {}, expenses: [],
            rate: data.rateJpyToTwd ? { rate: data.rateJpyToTwd, date: (data.exportedAt || "").slice(0, 10), source: "backup" } : null,
            manualRate: null, wishlist: {}, geoEnabled: false,
            geoVisits: {}, geoTrack: data.geoTrack || null,
            geoPrompts: data.geoPendingPrompts || [], geoRadius: {}, skipped: {}
          };
          (data.expenses || []).forEach(function (r, i) {
            if (!r || !(Number(r.amountJpy) > 0)) return;
            storeData.expenses.push({
              id: Date.now() + i,
              day: r.day,
              stopId: r.stopId ? legacyStopId(r.stopId) : stopIdByDayTitle(r.day, r.stop),
              amountJpy: Math.round(Number(r.amountJpy)),
              category: CATEGORIES.indexOf(r.category) >= 0 ? r.category : "其他",
              payment: (r.payment || r.paymentMethod) === "刷卡" ? "刷卡" : "現金",
              taxMode: r.taxMode === "excl" ? "excl" : "incl",
              rateJpyToTwd: r.rateJpyToTwd || r.rateLocked || data.rateJpyToTwd || null,
              note: r.note || ""
            });
          });
          var catByLabel = {};
          WISH_CATS.forEach(function (c) { catByLabel[c.label] = c.key; });
          (data.wishlist || []).forEach(function (r, i) {
            if (!r) return;
            var sid = r.stopId ? legacyStopId(r.stopId) : stopIdByDayTitle(r.day, r.stop);
            if (!sid) return;
            var photoId = null;
            if (r.photoDataUrl && typeof r.photoDataUrl === "string" &&
                r.photoDataUrl.indexOf("data:image/") === 0) {
              photoId = r.photoId || ("wp-import-" + i + "-" + Date.now().toString(36));
              photos[photoId] = { full: r.photoDataUrl, thumb: r.photoDataUrl, w: null, h: null };
            } else if (r.photoFile && zipBlobFor(r.photoFile)) {
              photoId = r.photoId || ("wp-import-" + i + "-" + Date.now().toString(36));
              var zipFull = zipBlobFor(r.photoFile);
              photos[photoId] = { fullBlob: zipFull, thumbBlob: zipFull, w: null, h: null };
            } else if (r.photoId) {
              photoId = r.photoId; // photo bytes missing; item kept, marked missing in UI
              if (r.photoFile) missingPhotoFiles++;
            }
            if (!Array.isArray(storeData.wishlist[sid])) storeData.wishlist[sid] = [];
            storeData.wishlist[sid].push({
              id: r.itemId || (Date.now() + 1000 + i),
              cat: r.cat || catByLabel[r.category] || "special",
              text: r.text || "", done: !!r.done, photoId: photoId
            });
          });
          (data.geoVisits || []).forEach(function (r) {
            if (!r) return;
            var sid = r.stopId ? legacyStopId(r.stopId) : stopIdByDayTitle(r.day, r.stop);
            if (!sid) return;
            function toMs(hhmm, raw) {
              if (raw) return raw;
              if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
              return Date.parse(r.day + "T" + hhmm + ":00+09:00");
            }
            var arrivedAt = toMs(r.arrived, r.arrivedAtMs);
            var departedAt = toMs(r.departed, r.departedAtMs);
            if (!arrivedAt && !departedAt) return;
            storeData.geoVisits[sid] = {
              arrivedAt: arrivedAt, departedAt: departedAt, source: "import",
              arrivedSource: arrivedAt ? "import" : null,
              departedSource: departedAt ? "import" : null,
              firstSeenAt: toMs(r.firstSeen, r.firstSeenAtMs) || arrivedAt,
              lastInsideAt: toMs(r.lastInside, r.lastInsideAtMs) || null
            };
          });
        } else {
          throw new Error("找不到備份資料，請確認選的是本程式匯出的備份 ZIP 或 JSON。");
        }
        var photosMode = storeData._photosMode || "replace";
        var sourceApp = storeData._sourceApp ||
            (data.app === "okinawa-trip-assistant-github" ? "github"
             : data.app === "okinawa-trip-assistant-share" ? "share" : "github");
        delete storeData._photosMode;
        delete storeData._sourceApp;
        migrateStoreData(storeData);
        sanitizeStoreData(storeData);
        delete storeData._migrated;
        var wishCount = 0;
        var referencedMissing = {};
        Object.keys(storeData.wishlist || {}).forEach(function (k) {
          (storeData.wishlist[k] || []).forEach(function (w) {
            wishCount++;
            wishPhotoIdsOf(w).forEach(function (pid) {
              if (!photos[pid]) referencedMissing[pid] = true;
            });
          });
        });
        missingPhotoFiles = Math.max(missingPhotoFiles,
          Object.keys(referencedMissing).length);
        return {
          storeData: storeData,
          photos: photos,
          photosMode: photosMode,
          sourceApp: sourceApp,
          summary: {
            expenses: (storeData.expenses || []).length,
            wishlist: wishCount,
            photos: Object.keys(photos).length,
            checklistPhotos: Object.keys(photos).filter(function (pid) {
              return !(storeData.myPhotos || []).some(function (p) {
                return p.photoId === pid;
              });
            }).length,
            myPhotos: (storeData.myPhotos || []).length,
            customStops: (storeData.customStops || []).length,
            pocket: (storeData.pocket || []).length,
            stopNotes: Object.keys(storeData.stopNotes || {}).length,
            missingPhotos: missingPhotoFiles,
            visits: Object.keys(storeData.geoVisits || {}).length,
            exportedAt: data.exportedAt || ""
          }
        };
      }
      // Read a chosen backup file: ZIP (backup.json + photo files, no
      // manual unzip) or plain JSON. Resolves to the parsed import
      // plus sourceKind/fileName/warnings for the preview; nothing is
      // applied until the user confirms the preview counts.
      function parseImportFile(file) {
        return blobToBytes(file).then(function (bytes) {
          var isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
            ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
             (bytes[2] === 0x05 && bytes[3] === 0x06) ||
             (bytes[2] === 0x07 && bytes[3] === 0x08));
          if (!isZip) {
            var parsedJson = parseImportPayload(new TextDecoder("utf-8").decode(bytes), null);
            parsedJson.sourceKind = "json";
            parsedJson.fileName = file.name || "";
            parsedJson.warnings = [];
            if (parsedJson.summary.missingPhotos > 0)
              parsedJson.warnings.push("這份 JSON 有 " + parsedJson.summary.missingPhotos +
                " 張清單照片只有記錄、沒有照片檔案本身（可能是從 ZIP 取出的 backup.json）；要還原照片請直接選那份 ZIP。");
            return parsedJson;
          }
          var entries = listZipEntries(bytes);
          var byName = {};
          entries.forEach(function (e) { byName[e.name] = e; });
          var jsonEntry = null;
          entries.forEach(function (e) {
            if (e.name === "backup.json" || /\/backup\.json$/.test(e.name)) {
              if (!jsonEntry || e.name.length < jsonEntry.name.length) jsonEntry = e;
            }
          });
          if (!jsonEntry) {
            var jsonEntries = entries.filter(function (e) { return /\.json$/i.test(e.name); });
            if (jsonEntries.length === 1) jsonEntry = jsonEntries[0];
          }
          if (!jsonEntry)
            throw new Error("ZIP 裡找不到 backup.json，這不像本程式匯出的完整備份 ZIP。");
          var prefix = jsonEntry.name.slice(0, jsonEntry.name.length -
            jsonEntry.name.split("/").pop().length);
          return extractZipEntry(bytes, jsonEntry).then(function (jsonBytes) {
            var text = new TextDecoder("utf-8").decode(jsonBytes);
            // First pass only to learn which photo files are referenced;
            // the real parse runs again with the extracted Blobs.
            var probe;
            try { probe = JSON.parse(text); }
            catch (e) { throw new Error("ZIP 裡的 backup.json 損壞，無法還原；請改選另一份備份。"); }
            var refs = {};
            if (probe && probe.photos && typeof probe.photos === "object") {
              Object.keys(probe.photos).forEach(function (pid) {
                var ph = probe.photos[pid];
                if (ph && typeof ph.file === "string") refs[normalizeZipName(ph.file)] = true;
                if (ph && typeof ph.thumbFile === "string") refs[normalizeZipName(ph.thumbFile)] = true;
              });
            }
            (Array.isArray(probe && probe.wishlist) ? probe.wishlist : []).forEach(function (r) {
              if (!r) return;
              if (typeof r.photoFile === "string") refs[normalizeZipName(r.photoFile)] = true;
              if (Array.isArray(r.photoFiles)) r.photoFiles.forEach(function (pf) {
                if (typeof pf === "string") refs[normalizeZipName(pf)] = true;
              });
            });
            (Array.isArray(probe && probe.checklist) ? probe.checklist : []).forEach(function (r) {
              if (r && typeof r.photoFile === "string") refs[normalizeZipName(r.photoFile)] = true;
            });
            (Array.isArray(probe && probe.photos) ? probe.photos : []).forEach(function (r) {
              if (r && typeof r.file === "string") refs[normalizeZipName(r.file)] = true;
            });
            var warnings = [];
            var blobs = {};
            var chain = Promise.resolve();
            Object.keys(refs).forEach(function (ref) {
              chain = chain.then(function () {
                var entry = byName[prefix + ref] || byName[ref];
                if (!entry) return null; // counted as missing in the parse
                return extractZipEntry(bytes, entry).then(function (data) {
                  blobs[ref] = new Blob([data], { type: mimeForName(ref) });
                }).catch(function () {
                  warnings.push("ZIP 裡有一張清單照片檔案損壞（" + ref + "），該張無法還原，其餘照常。");
                });
              });
            });
            return chain.then(function () {
              var parsed = parseImportPayload(text, blobs);
              parsed.sourceKind = "zip";
              parsed.fileName = file.name || "";
              if (probe && probe.photosComplete === false)
                warnings.unshift(parsed.sourceApp === "mvp"
                  ? "這份 ZIP 匯出時有照片沒包進去，「我的照片」會與目前照片合併保留、不刪除目前照片。"
                  : "這份 ZIP 匯出時有照片沒包進去（詳見 ZIP 內的「未包含的照片.txt」），還原後那些項目會顯示照片遺失。");
              parsed.warnings = warnings;
              return parsed;
            });
          });
        });
      }
      function wishPhotoClearAll() {
        Object.keys(wishPhotoCache).forEach(function (pid) {
          safeRevoke(wishPhotoCache[pid].full);
          safeRevoke(wishPhotoCache[pid].thumb);
        });
        wishPhotoCache = {};
        try { window.localStorage.removeItem(PHOTO_BACKUP_KEY); } catch (e) {}
        photoMigration.pending = 0;
        return wishPhotoIdb("readwrite", function (os) { return os.clear(); })
          .then(function () { refreshStorageEstimate(false); })
          .catch(function () {});
      }
      function applyImport(parsed) {
        var next = parsed.storeData;
        // 我的照片 modes: replace (complete backup), merge (incomplete
        // backup — never delete current photos), keep (backup has no
        // 我的照片, e.g. an old JSON).
        var currentMyPhotos = (store.myPhotos || []).slice();
        var prevRev = (typeof store._rev === "number") ? store._rev : 0;
        if (parsed.photosMode === "keep") {
          next.myPhotos = currentMyPhotos;
        } else if (parsed.photosMode === "merge") {
          var seenMp = {};
          next.myPhotos = currentMyPhotos.concat(next.myPhotos || []).filter(function (p) {
            if (!p) return false;
            var k = p.photoId || p.id;
            if (k && seenMp[k]) return false;
            if (k) seenMp[k] = true;
            return true;
          });
        }
        // Fill defaults so a partial backup cannot break rendering.
        var fresh = {
          schemaVersion: 2, delays: {}, expenses: [], rate: null, manualRate: null,
          wishlist: {}, geoEnabled: false, geoVisits: {}, geoTrack: null,
          geoPrompts: [], geoRadius: {}, skipped: {}, dayOrder: {}, moveFloors: {}, customStops: [], pocket: [], stopDurations: {}, stopNotes: {}, myPhotos: []
        };
        store = Object.assign(fresh, next);
        if (!Array.isArray(store.expenses)) store.expenses = [];
        if (!store.wishlist || typeof store.wishlist !== "object") store.wishlist = {};
        if (!store.geoVisits || typeof store.geoVisits !== "object") store.geoVisits = {};
        if (!store.geoRadius || typeof store.geoRadius !== "object") store.geoRadius = {};
        if (!store.skipped || typeof store.skipped !== "object") store.skipped = {};
        if (!store.dayOrder || typeof store.dayOrder !== "object" || Array.isArray(store.dayOrder)) store.dayOrder = {};
        if (!store.moveFloors || typeof store.moveFloors !== "object" || Array.isArray(store.moveFloors)) store.moveFloors = {};
        if (!Array.isArray(store.customStops)) store.customStops = [];
        if (!Array.isArray(store.pocket)) store.pocket = [];
        if (!store.stopDurations || typeof store.stopDurations !== "object" || Array.isArray(store.stopDurations)) store.stopDurations = {};
        if (!store.stopNotes || typeof store.stopNotes !== "object" || Array.isArray(store.stopNotes)) store.stopNotes = {};
        if (!store.delays || typeof store.delays !== "object") store.delays = {};
        if (!Array.isArray(store.geoPrompts)) store.geoPrompts = [];
        if (!Array.isArray(store.myPhotos)) store.myPhotos = [];
        store.geoEnabled = !!store.geoEnabled;
        // Carry the revision forward so the imported state is newer
        // than any stale tab's copy.
        store._rev = Math.max(store._rev || 0, prevRev) + 1;
        save();
        ui.wishInputs = {};
        ui.wishDraftList = {};
        ui.expAmount = "";
        ui.expNote = "";
        saveDrafts();
        ui.openListId = null;
        ui.openDelayId = null;
        ui.openMoveId = null;
        ui.openVisitEditId = null;
        ui.editingWish = null;
        ui.editingNote = null;
        ui.wishExpanded = {};
        ui.noteExpanded = {};
        ui.editingExpenseId = null;
        ui.addStopOpen = false;
        ui.stopForm = null;
        ui.stopFormErr = null;
        ui.confirmDelCustomId = null;
        ui.mapSelectedId = null;
        ui.planNotice = null;
        ui.geoNotice = null;
        ui.wishNotice = null;
        ui.wishError = null;
        ui.myPhotoMsg = {};
        ui.resetNotice = null;
        ui.pendingImport = null;
        var ids = Object.keys(parsed.photos);
        var importPhotoFailed = 0;
        var importPhotoQuotaErr = false;
        var importPhotoErrDetail = "";
        // Delete only blobs the restored state no longer references, so
        // kept/merged 我的照片 survive the restore. Await deletes before writes.
        var keepIds = referencedPhotoIds();
        var doomed = Object.keys(wishPhotoCache).filter(function (pid) {
          return !keepIds[pid] && ids.indexOf(pid) < 0;
        });
        return Promise.all(doomed.map(function (pid) { return wishPhotoDelete(pid); })).then(function () {
          var chain = Promise.resolve();
          ids.forEach(function (pid) {
            chain = chain.then(function () {
              // Restored photos go into IndexedDB as Blobs (never LS).
              return wishPhotoPut(pid, parsed.photos[pid],
                parsed.photos[pid].stopId || null).catch(function (err) {
                importPhotoFailed++;
                if (isQuotaError(err)) importPhotoQuotaErr = true;
                if (!importPhotoErrDetail && err) {
                  importPhotoErrDetail = (err.name ? err.name + ": " : "") + (err.message || String(err));
                }
                var cur = wishPhotoCache[pid];
                if (cur) {
                  cur.memoryOnly = true;
                } else {
                  var entry = normalizePhoto(parsed.photos[pid], parsed.photos[pid].stopId || null);
                  if (entry) { entry.memoryOnly = true; setWishPhotoCache(pid, entry); }
                }
              });
            });
          });
          return chain;
        }).then(function () {
          wishPhotosLoaded = true;
          wishPhotoLoadOk = true;
          wishPhotoLoadState = "loaded";
          if (importPhotoFailed) {
            ui.lastUploadDiag = fmtDateTime(Date.now()) + " 還原寫入 IndexedDB 失敗 " +
              importPhotoFailed + " 張（" + (importPhotoErrDetail || "未知錯誤") + "）";
          }
          var exportedMs = parsed.summary.exportedAt
            ? Date.parse(parsed.summary.exportedAt) : NaN;
          if (isFinite(exportedMs)) {
            storageMeta.lastBackup = {
              at: exportedMs,
              kind: parsed.sourceKind === "json" ? "json" : "zip",
              stops: STOPS.length + (parsed.summary.customStops || 0),
              customStops: parsed.summary.customStops || 0,
              pocket: parsed.summary.pocket || 0,
              expenses: parsed.summary.expenses,
              checklist: parsed.summary.wishlist,
              photos: parsed.summary.myPhotos || 0,
              checklistPhotos: parsed.summary.checklistPhotos || 0,
              failedPhotos: parsed.summary.missingPhotos || 0
            };
            saveStorageMeta();
          }
          refreshStorageEstimate(false);
          ui.importMsg = "還原完成：行程 " +
            formatStopCountText(STOPS.length, parsed.summary.customStops || 0, parsed.summary.pocket || 0) +
            "（實際抵達／離開 " +
            parsed.summary.visits + " 站）、記帳 " + parsed.summary.expenses +
            " 筆、我的清單 " + parsed.summary.wishlist + " 項（清單照片 " +
            (parsed.summary.checklistPhotos || 0) + " 張）、我的照片共 " +
            myPhotoCount(null) + " 張" +
            (parsed.photosMode === "keep"
              ? "（這份備份不含「我的照片」，目前照片保留）。"
              : parsed.photosMode === "merge"
                ? "（備份不完整，與目前照片合併保留）。"
                : "（本次從備份還原 " + (parsed.summary.myPhotos || 0) + " 張）。") +
            (parsed.summary.missingPhotos
              ? "⚠ 備份裡有 " + parsed.summary.missingPhotos + " 張清單照片沒有檔案，對應項目會顯示照片遺失，可按「換照片」重選。"
              : "") +
            (importPhotoFailed
              ? ("⚠ 其中 " + importPhotoFailed + " 張照片寫入大容量區失敗" +
                 (importPhotoQuotaErr
                   ? "（瀏覽器空間不足）"
                   : (importPhotoErrDetail ? "（" + importPhotoErrDetail + "）" : "（瀏覽器資料庫暫時中斷）")) +
                 "，目前僅暫存於畫面記憶體、關閉後可能消失；請重新匯入一次或展開上方「儲存診斷」確認。")
              : "");
          ui.exportMsg = null;
          clearPendingExport();
          if (store.geoEnabled) { geoStartWatch(); geoSampleNow("open"); } else { geoStopWatch(); }
          render();
        });
      }

      // ---- one-tap reset (test cleanup) ----
      // Trip reset clears only movement/test records (actual arrival/
      // departure, delays, skipped stops, geo tracking, simulation) and
      // keeps checklist, checklist photos, expenses and rates. A session-
      // only snapshot lets an accidental tap be undone until page reload.
      // Full reset wipes everything on this device, photos included.
      var resetUndoSnapshot = null;
      function resetCounts() {
        var wish = 0, photos = 0;
        Object.keys(store.wishlist || {}).forEach(function (k) {
          (store.wishlist[k] || []).forEach(function (w) {
            wish++;
            photos += wishPhotoIdsOf(w).length;
          });
        });
        return {
          myPhotos: myPhotoCount(null),
          visits: Object.keys(store.geoVisits || {}).length,
          delayDays: Object.keys(store.delays || {}).filter(function (d) {
            return store.delays[d] && store.delays[d].offsetMin;
          }).length,
          skipped: Object.keys(store.skipped || {}).length,
          reordered: (isDayOrderCustomFor(store.dayOrder) || (store.pocket || []).length || Object.keys(store.stopDurations || {}).length) ? 1 : 0,
          customStops: (store.customStops || []).length,
          pocket: (store.pocket || []).length,
          expenses: (store.expenses || []).length,
          wishlist: wish,
          photos: photos
        };
      }
      function hasTripRecords() {
        var c = resetCounts();
        return !!(c.visits || c.delayDays || c.skipped || c.reordered || store.geoTrack ||
          (store.geoPrompts || []).length || ui.simEnabled ||
          Object.keys(ui.simVisits).length || Object.keys(ui.simDelays).length ||
          Object.keys(ui.simSkipped).length || Object.keys(ui.simOrder).length);
      }
      function clearSimAndGeoUi() {
        ui.simEnabled = false;
        ui.simStartedAtReal = null;
        ui.simVisits = {};
        ui.pendingEarlyVisit = null;
        ui.simDelays = {};
        ui.simSkipped = {};
        ui.simOrder = {};
        ui.simMoveFloors = {};
        ui.simCustomStops = [];
        ui.simPocket = [];
        ui.simStopDurations = {};
        ui.addStopOpen = false;
        ui.stopForm = null;
        ui.stopFormErr = null;
        ui.confirmDelCustomId = null;
        ui.planNotice = null;
        ui.geoNotice = null;
        ui.geoError = null;
        ui.geoLastFix = null;
        ui.geoExpectedId = null;
        ui.geoExpectedDist = null;
        ui.geoIgnoredAcc = null;
        ui.geoPromptKey = null;
        ui.openDelayId = null;
        ui.openMoveId = null;
        ui.openVisitEditId = null;
        ui.visitError = null;
      }
      var failedStopPhotos = {};
      var pendingScrollAnchorRaf = null;
      function cancelPendingScrollAnchor() {
        if (pendingScrollAnchorRaf != null && window.cancelAnimationFrame) {
          try { window.cancelAnimationFrame(pendingScrollAnchorRaf); } catch (e) {}
          pendingScrollAnchorRaf = null;
        }
      }
      function captureTopVisibleStop() {
        if (ui.tab !== "plan" || window.scrollY < 40) return null;
        var cards = app.querySelectorAll("[data-stop-card]");
        var vh = window.innerHeight || 800;
        for (var i = 0; i < cards.length; i++) {
          var rect = cards[i].getBoundingClientRect();
          if (rect.bottom > 16 && rect.top < vh) {
            return { stopId: cards[i].getAttribute("data-stop-card"), top: rect.top };
          }
        }
        return null;
      }
      function renderKeepScroll() {
        cancelPendingScrollAnchor();
        var y = window.scrollY || 0;
        var anchor = captureTopVisibleStop();
        render();
        if (anchor && anchor.stopId) {
          var el = app.querySelector('[data-stop-card="' + anchor.stopId + '"]');
          if (el) {
            var nextY = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - anchor.top));
            window.scrollTo(0, nextY);
            return;
          }
        }
        window.scrollTo(0, y);
      }
      function renderAnchorStop(stopId, opts) {
        cancelPendingScrollAnchor();
        var o = opts || {};
        var align = o.align === "top" ? "top" : "keep";
        var topGap = typeof o.topGap === "number" ? o.topGap : 12;
        var y = window.scrollY || 0;
        var prevEl = stopId ? app.querySelector('[data-stop-card="' + stopId + '"]') : null;
        var prevTop = prevEl ? prevEl.getBoundingClientRect().top : null;
        render();
        var el = stopId ? app.querySelector('[data-stop-card="' + stopId + '"]') : null;
        if (!el) { window.scrollTo(0, y); return; }
        var vh = window.innerHeight || 800;
        var desiredTop = align === "top"
          ? topGap
          : (prevTop != null && prevTop >= topGap && prevTop <= vh * 0.75 ? prevTop : topGap);
        function applySnap() {
          var target = stopId ? app.querySelector('[data-stop-card="' + stopId + '"]') : null;
          if (!target) return;
          var nextY = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - desiredTop));
          window.scrollTo(0, nextY);
        }
        applySnap();
        // Verify once on next frame for iOS Safari post-layout clamping (cancelled on touch/wheel)
        if (window.requestAnimationFrame) {
          pendingScrollAnchorRaf = window.requestAnimationFrame(function () {
            pendingScrollAnchorRaf = null;
            var target = stopId ? app.querySelector('[data-stop-card="' + stopId + '"]') : null;
            if (!target) return;
            var curTop = target.getBoundingClientRect().top;
            if (Math.abs(curTop - desiredTop) > 4) applySnap();
          });
        }
      }
      function resetTripRecords() {
        var c = resetCounts();
        ui.resetConfirmTrip = false;
        if (!hasTripRecords()) {
          resetUndoSnapshot = null;
          ui.resetConfirmFull = false;
          ui.resetNotice = "目前沒有實際記錄，行程已經是原狀；清單、照片與記帳都保留。";
          renderKeepScroll();
          return;
        }
        resetUndoSnapshot = JSON.parse(JSON.stringify({
          geoVisits: store.geoVisits, delays: store.delays, skipped: store.skipped,
          dayOrder: store.dayOrder, moveFloors: store.moveFloors, pocket: store.pocket, stopDurations: store.stopDurations, geoTrack: store.geoTrack, geoPrompts: store.geoPrompts,
          sim: {
            enabled: ui.simEnabled,
            atMs: ui.simEnabled ? nowMs() : ui.simAtMs,
            input: ui.simInput,
            visits: ui.simVisits, delays: ui.simDelays, skipped: ui.simSkipped, order: ui.simOrder, moveFloors: ui.simMoveFloors, customStops: ui.simCustomStops, pocket: ui.simPocket, stopDurations: ui.simStopDurations
          }
        }));
        store.geoVisits = {};
        store.delays = {};
        store.skipped = {};
        store.dayOrder = {};
        store.moveFloors = {};
        store.pocket = [];
        store.stopDurations = {};
        store.geoTrack = null;
        store.geoPrompts = [];
        clearSimAndGeoUi();
        ui.simNotice = null;
        ui.resetConfirmFull = false;
        save();
        ui.resetNotice = "已恢復行程原狀：清除 " + c.visits + " 站實際抵達／離開、" +
          c.delayDays + " 天延誤、" + c.skipped + " 站略過標記" +
          (c.reordered ? "與跨天調度順序" : "") + "，並結束模擬。清單、記帳與照片都保留。";
        renderKeepScroll();
      }
      function undoResetTripRecords() {
        if (!resetUndoSnapshot) return;
        store.geoVisits = resetUndoSnapshot.geoVisits || {};
        store.delays = resetUndoSnapshot.delays || {};
        store.skipped = resetUndoSnapshot.skipped || {};
        store.dayOrder = resetUndoSnapshot.dayOrder || {};
        store.moveFloors = resetUndoSnapshot.moveFloors || {};
        store.pocket = resetUndoSnapshot.pocket || [];
        store.stopDurations = resetUndoSnapshot.stopDurations || {};
        store.geoTrack = resetUndoSnapshot.geoTrack || null;
        store.geoPrompts = resetUndoSnapshot.geoPrompts || [];
        var sim = resetUndoSnapshot.sim || {};
        ui.simEnabled = !!sim.enabled;
        ui.simAtMs = sim.atMs || ui.simAtMs;
        ui.simInput = sim.input || ui.simInput;
        ui.simVisits = sim.visits || {};
        ui.simDelays = sim.delays || {};
        ui.simSkipped = sim.skipped || {};
        ui.simOrder = sim.order || {};
        ui.simMoveFloors = sim.moveFloors || {};
        ui.simCustomStops = sim.customStops || [];
        ui.simPocket = sim.pocket || [];
        ui.simStopDurations = sim.stopDurations || {};
        ui.simStartedAtReal = ui.simEnabled ? Date.now() : null;
        if (ui.simEnabled) ui.helpOpen["sim-section"] = true;
        resetUndoSnapshot = null;
        save();
        if (store.geoEnabled) geoStartWatch();
        ui.resetNotice = "已復原重置前的記錄：" + Object.keys(store.geoVisits).length +
          " 站實際時間／略過標記、" +
          Object.keys(store.delays).filter(function (d) {
            return store.delays[d] && store.delays[d].offsetMin;
          }).length + " 天延誤。";
        renderKeepScroll();
      }
      function resetEverything() {
        var c = resetCounts();
        var checklistPhotoIds = [];
        Object.keys(store.wishlist || {}).forEach(function (k) {
          (store.wishlist[k] || []).forEach(function (w) {
            wishPhotoIdsOf(w).forEach(function (pid) { checklistPhotoIds.push(pid); });
          });
        });
        store = {
          schemaVersion: 2, _rev: (store._rev || 0) + 1, _savedAt: Date.now(),
          delays: {}, expenses: [],
          rate: store.rate || null, manualRate: store.manualRate || null,
          wishlist: {}, geoEnabled: !!store.geoEnabled, geoVisits: {},
          geoTrack: null, geoPrompts: [],
          geoRadius: store.geoRadius || {}, skipped: {}, dayOrder: {}, moveFloors: {}, customStops: [], pocket: [], stopDurations: {}, stopNotes: {},
          myPhotos: store.myPhotos || []
        };
        clearSimAndGeoUi();
        resetUndoSnapshot = null;
        sensitiveApprovedTexts = {};
        ui.openListId = null;
        ui.editingWish = null;
        ui.editingNote = null;
        ui.wishExpanded = {};
        ui.noteExpanded = {};
        ui.wishInputs = {};
        ui.wishDraftList = {};
        try { window.localStorage.removeItem(DRAFT_KEY); } catch (e) {}
        ui.wishNotice = null;
        ui.wishError = null;
        ui.editingExpenseId = null;
        ui.expAmount = "";
        ui.expNote = "";
        ui.expCategory = "餐飲";
        ui.expPayment = "現金";
        ui.expStopId = "";
        ui.taxFreeOpen = false;
        ui.taxFreeMode = "incl";
        ui.exclTaxRate = "10";
        ui.exclTaxUserSet = false;
        clearTaxConversion();
        ui.manualInput = "";
        ui.moneyError = null;
        ui.rateError = null;
        ui.exportMsg = null;
        clearPendingExport();
        ui.importMsg = null;
        ui.pendingImport = null;
        ui.simNotice = null;
        ui.resetConfirmFull = false;
        ui.resetConfirmTrip = false;
        ui.resetStep = 1;
        save();
        checklistPhotoIds.forEach(function (pid) { wishPhotoDelete(pid); });
        ui.resetNotice = "已全部重置：清除 " + c.visits + " 站實際抵達／離開、" +
          c.delayDays + " 天延誤、" + c.skipped + " 站略過標記、清單 " +
          c.wishlist + " 項、記帳 " + c.expenses + " 筆，並結束模擬。每站「我的照片」保留。";
        renderKeepScroll();
      }

      // ---- rendering ----

      function photoFigure(key, small) {
        var p = PHOTOS[key];
        if (!p) return "";
        if (failedStopPhotos[key]) return "";
        var imgSrc = p.url ? p.url : ("assets/photos/" + key + ".jpg");
        var fbAttr = p.fallbackUrl ? (' data-fb="' + esc(p.fallbackUrl) + '"') : "";
        var expanded = !!ui.expandedPhotos[key + (small ? "-s" : "")];
        return '<figure class="photo' + (expanded ? " expanded" : "") + '">' +
          '<button type="button" data-photo="' + esc(key) + '" data-small="' + (small ? "1" : "") + '"' +
          ' aria-expanded="' + expanded + '" aria-label="' + (expanded ? "縮小" : "放大") + "照片：" + esc(p.caption) + '">' +
          '<img src="' + esc(imgSrc) + '" data-photo-key="' + esc(key) + '"' + (imgSrc.indexOf("https://upload.wikimedia.org/") === 0 ? ' crossorigin="anonymous"' : '') + fbAttr + ' alt="' + esc(p.caption) + '" loading="lazy" decoding="async" width="800" height="500" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb){this.src=this.dataset.fb;return;}var f=this.closest(&quot;figure&quot;);if(f)f.classList.add(&quot;photo-missing&quot;);">' +
          "</button>" +
          "<figcaption>" + esc(p.caption) +
          (p.sourceUrl
            ? ' · 照片來源：<a href="' + esc(p.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(p.sourceHost || p.sourceUrl) + "</a>"
            : (p.sourceHost ? " · 照片來源：" + esc(p.sourceHost) : "")) +
          "</figcaption></figure>";
      }

      function stopPhotos(stop) {
        var html = "";
        if (stop.photo) html += photoFigure(stop.photo, false);
        if (stop.extras && stop.extras.length) {
          html += '<div class="extras">' + stop.extras.map(function (k) { return photoFigure(k, true); }).join("") + "</div>";
        }
        return html;
      }

      function render() {
        clearSchedCache();
        if (ui.tab !== "map" && (ui.mapLocActive || mapLocWatchId != null)) deactivateMapLocation();
        var day = ui.day;
        var stops = dayStops(day);
        var delay = delayOf(day);
        var dayExpenses = store.expenses.filter(function (e) { return e.day === day; });
        var dayTotal = dayExpenses.reduce(function (a, e) { return a + e.amountJpy; }, 0);
        var grandTotal = store.expenses.reduce(function (a, e) { return a + e.amountJpy; }, 0);

        // Hero and the 現在 tab share one nowNext() judgement, so the
        // header can never say "still at the previous stop" while the
        // card below says "移動／空檔中".
        var effToday = effectiveTodayStr();
        var isTripToday = DAYS.some(function (d) { return d.day === effToday; });
        var nn = nowNext();
        var currentStop = isTripToday ? nn.current : null;
        var nextStop = isTripToday ? nn.next : (stops.filter(function (s) { return !isSkipped(s); })[0] || stops[0] || null);
        var inGap = isTripToday && !currentStop && !!nextStop;

        // Hero scope: on 現在 it follows the (simulated) clock, not the
        // date selector left over from 行程／地圖／記帳.
        var heroDay = ui.tab === "now"
          ? (isTripToday ? effToday : "2027-04-12") : day;
        var heroDelay = delayOf(heroDay);
        var heroExpenses = store.expenses.filter(function (e) { return e.day === heroDay; });
        var heroTotal = heroExpenses.reduce(function (a, e) { return a + e.amountJpy; }, 0);
        var html = "";
        // Hero (with v2.0 version badge + 🔄 更新版本 hard reload button)
        html += '<header class="hero">';
        html += '<div class="hero-top">' +
          '<p class="sub">沖繩自駕 2027/4/12–4/17 · ' + esc((DAYS.filter(function (d) { return d.day === heroDay; })[0] || {}).short || "") + "</p>" +
          '<span class="hero-util">' +
          '<span class="ver-pill" aria-label="程式版本">' + esc(APP_VERSION) + '</span>' +
          '<button type="button" class="btn-reload" id="force-hard-reload" aria-label="穿透快取更新至最新版本">🔄 更新版本</button>' +
          '</span></div>';
        if (currentStop) {
          var csc = schedOf(currentStop);
          html += '<p class="now-label">' + (ui.simEnabled ? "模擬現在" : "現在") + "</p>" + heroTitle(currentStop.title);
          html += '<p class="hero-time mono">' + fmt(csc.start);
          if (currentStop.endMin != null || csc.isMoved) {
            html += " – " + fmt(csc.end);
            var remainMin = Math.round((stopInstant(currentStop, true) - nn.now) / 60000);
            if (remainMin > 0) html += "（剩 " + remainMin + " 分）";
            else if (remainMin < 0) html += "（已超時 " + (-remainMin) + " 分）";
          }
          html += "</p>";
        } else if (inGap) {
          html += '<p class="now-label">' + (ui.simEnabled ? "模擬現在" : "現在") + "</p>" + heroTitle("移動／空檔中");
          html += '<p class="hero-time">下一站 ' + esc(nextStop.title) + ' <span class="mono">' +
            stopTimeRange(nextStop) + "</span></p>";
        } else {
          html += '<p class="now-label">' + (isTripToday ? "下一個行程" : "本日第一站（預覽）") + "</p>";
          html += heroTitle(nextStop ? nextStop.title : (isTripToday ? "行程結束" : "本日無行程"));
          if (nextStop) html += '<p class="hero-time mono">' + stopTimeRange(nextStop) + "</p>";
        }
        if (currentStop && nextStop) {
          html += '<p class="next-line">下一站：' + esc(nextStop.title) + " " + fmt(schedOf(nextStop).start) +
            stopTimeTag(nextStop) + "</p>";
        }
        html += '<div class="chips">';
        if (ui.simEnabled)
          html += '<span class="chip test">模擬模式 ' + esc(effToday.slice(5).replace("-", "/")) + " " +
            jstTime(new Date(nowMs())) + "</span>";
        if (nowMs() < TRIP_START)
          html += '<span class="chip">距離出發還有 ' + fmtCountdown(TRIP_START - nowMs()) + "</span>";
        html += '<span class="chip">本日已花 ' + jpy(heroTotal) + esc(expensesTwdText(heroExpenses)) + "</span>";
        html += '<span class="chip">全程 ' + jpy(grandTotal) + esc(expensesTwdText(store.expenses)) + "</span>";
        if (heroDelay.offsetMin !== 0)
          html += '<span class="chip delay">已延誤調整 ' + (heroDelay.offsetMin > 0 ? "+" : "") + heroDelay.offsetMin + " 分</span>";
        if (store.geoEnabled)
          html += '<span class="chip">自動定位記錄中</span>';
        html += "</div></header>";

        // Tabs first, same 8-tab architecture/order as the MVP version,
        // so the tab bar stays put when switching. The date selector is
        // a sub-filter of 行程／地圖／記帳 only and appears under the tabs
        // on those tabs, nowhere else （現在 follows the real clock,
        // 結算／影音／備份／資訊 cover the whole trip). ui.day is left
        // untouched, so the chosen date is preserved on return.
        html += '<div class="tabs" role="tablist" aria-label="功能">';
        [["now", "現在"], ["plan", "行程"], ["map", "地圖"], ["money", "記帳"],
         ["settle", "結算"], ["video", "影音"], ["backup", "管理"], ["info", "資訊"]].forEach(function (t) {
          html += '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (ui.tab === t[0]) + '">' + t[1] + "</button>";
        });
        html += "</div>";
        if (ui.tab === "plan" || ui.tab === "map" || ui.tab === "money") {
          html += '<nav class="days" aria-label="選擇日期">';
          DAYS.forEach(function (d) {
            html += '<button type="button" data-day="' + d.day + '" aria-pressed="' + (day === d.day) + '">' + esc(d.label) + "</button>";
          });
          html += "</nav>";
        }

        if (ui.simEnabled) {
          html += '<p class="sim-banner" role="status">模擬演練模式：假想日本時間 ' +
            esc(effToday) + " " + jstTime(new Date(nowMs())) +
            '。模擬操作不會動到真實資料。' +
            ' <button type="button" class="btn" data-sim-exit="1">結束模擬</button></p>';
        }
        if (ui.tab !== "backup" && !ui.backupReminderDismissed) {
          var backupReminderMsg = backupReminderText();
          if (backupReminderMsg) {
            html += '<p class="backup-banner" role="status">' +
              esc(backupReminderMsg) +
              '<span class="btnrow"><button type="button" class="btn primary" data-goto-tab="backup">到「管理」備份</button>' +
              '<button type="button" class="btn" data-backup-reminder-dismiss="1">稍後再說</button></span></p>';
          }
        }
        html += renderGeoPrompts();
        html += renderEarlyVisitConfirm();
        html += "<main>";
        if (ui.tab === "now") html += renderNow();
        else if (ui.tab === "plan") html += renderPlan(stops, delay);
        else if (ui.tab === "map") html += renderMap(stops);
        else if (ui.tab === "money") html += renderMoney(stops, dayExpenses, dayTotal, grandTotal);
        else if (ui.tab === "settle") html += renderSettle(grandTotal);
        else if (ui.tab === "video") html += renderVideo();
        else if (ui.tab === "backup") html += renderBackup();
        else html += renderInfo();
        html += "<footer>" +
          helpDetails("footer-storage", "資料儲存與照片來源說明",
            '<p>記帳、延誤調整、我的清單、每站「我的照片」與實際抵達／離開記錄皆存在這支手機本機（不會跨裝置同步，也不會上傳定位）；儲存容量、備份匯出與還原都在「管理」分頁。</p>' +
            '<p>每站照片為網路公開照片，點圖可放大，來源見圖下連結；「資訊」分頁圖卡取自行程檔。</p>') +
          "</footer>";
        html += "</main>";
        html += renderOverlays();

        if (dayMapHandle && dayMapHandle.destroy) {
          try { dayMapHandle.destroy(); } catch (e) {}
        }
        dayMapHandle = null;
        app.innerHTML = html;
        bindEvents(stops);
        if (ui.tab === "map") {
          mountDayMap(stops);
          syncNoteTextClamps();
        }
        if (ui.tab === "plan") {
          syncNoteTextClamps();
          if (ui.openListId != null) syncWishTextClamps();
          app.querySelectorAll(".wish-add-ta").forEach(resizeWishTextarea);
        }
        if (ui.tab === "money") {
          app.querySelectorAll(".wish-add-ta").forEach(resizeWishTextarea);
        }
        if (ui.editingWish || ui.editingNote) syncWishEditViewport();
        scheduleReview();
      }


      // Entering 備份 silently re-requests storage protection and
      // refreshes the capacity estimate; no manual button needed.
      function enterTabHooks() {
        if (ui.tab !== "plan" && ui.editingWish) ui.editingWish = null;
        if (ui.tab !== "plan" && ui.tab !== "map" && ui.editingNote) ui.editingNote = null;
        if (ui.tab === "backup") {
          requestPersistentStorage();
          refreshStorageEstimate(true);
        }
      }

      function wheelHtml(kind, options, value, ariaLabel, wide) {
        var html = '<div class="wheel-col' + (wide ? " wide" : "") + '"><div class="wheel-wrap">' +
          '<div class="wheel-band" aria-hidden="true"></div>' +
          '<div class="wheel" role="listbox" tabindex="0" data-wheel="' + kind + '" aria-label="' + esc(ariaLabel) + '">' +
          '<div class="wheel-inner">';
        options.forEach(function (o) {
          html += '<div class="wheel-item' + (o.value === value ? " selected" : "") + '" role="option" aria-selected="' +
            (o.value === value) + '" aria-label="' + esc(o.aria || o.label) + '" data-wheel-value="' + o.value + '">' +
            esc(o.label) + "</div>";
        });
        html += "</div></div></div></div>";
        return html;
      }
      function minuteWheelOptions() {
        var opts = [];
        for (var v = -60; v <= 180; v += 5)
          opts.push({ value: v, label: v < 0 ? "提早 " + (-v) + " 分" : v === 0 ? "準時" : "延誤 " + v + " 分" });
        return opts;
      }
      function clockDiffOf(s) {
        var planned = s.endMin != null ? s.endMin : s.startMin;
        var diff = ui.clockHour * 60 + ui.clockMin - planned;
        if (diff > 720) diff -= 1440;
        if (diff < -720) diff += 1440;
        return Math.max(-180, Math.min(600, diff));
      }
      function renderDelayPanel(s, delay, delayFromStop) {
        var planned = s.endMin != null ? s.endMin : s.startMin;
        var html = '<section class="delay-panel" data-delay-panel="' + esc(s.id) + '" aria-label="從' + esc(s.title) + '起延誤調整">';
        var thisShift = schedOf(s).shiftEnd;
        html += '<p class="small" style="margin:0">目前離開時間：<strong class="mono">' +
          (thisShift > 0 ? "延誤 +" + thisShift + " 分" : thisShift < 0 ? "提早 " + (-thisShift) + " 分" : "準時") + "</strong>";
        if (delay.offsetMin !== 0 && delay.anchorId !== s.id)
          html += '<span class="dim">（原從「' + esc(delayFromStop ? delayFromStop.title : "") + "」起；套用後改從此站算）</span>";
        html += "</p>";
        if (delay.offsetMin !== 0 && delay.anchorId === s.id && !delayHasImpact(s, delay.offsetMin))
          html += '<p class="sub" style="font-weight:700;color:var(--accent)">目前延誤已被後面的空檔或不可提早離開站吸收，後續行程時間不變。</p>';
        // Primary quick actions first
        html += '<div class="btnrow">';
        [10, 20, 30].forEach(function (n) {
          html += '<button type="button" class="btn warn-btn" data-delay-quick="' + n +
            '" aria-label="從' + esc(s.title) + "起延誤加 " + n + ' 分鐘">延誤 +' + n + " 分</button>";
        });
        html += '<button type="button" class="btn" data-delay-quick="-10" aria-label="從' + esc(s.title) + '起提早 10 分鐘">提早 10 分</button>';
        html += '<button type="button" class="btn" data-delay-reset="1" aria-label="從' + esc(s.title) + '起延誤歸零">歸零</button>';
        html += "</div>";
        // Collapsible fine-tune wheels
        var hourOpts = [], minOpts = [], h, m;
        for (h = 0; h < 24; h++) hourOpts.push({ value: h, label: String(h).padStart(2, "0"), aria: h + "時" });
        for (m = 0; m < 60; m += 5) minOpts.push({ value: m, label: String(m).padStart(2, "0"), aria: m + "分" });
        var cd = clockDiffOf(s);
        var wheelsBody =
          '<div><h4 style="margin-top:0.25rem">捲動選延誤分鐘</h4>' +
          '<p class="sub">滑動捲輪選分鐘（5 分鐘一格）</p>' +
          '<div class="wheel-row">' + wheelHtml("min", minuteWheelOptions(), ui.wheelMin, "延誤分鐘捲輪：" + s.title, true) + "</div>" +
          '<p class="wheel-preview" aria-live="polite">離開這站 <span class="big" id="wheel-min-preview">' +
          delayText(ui.wheelMin) + "</span></p>" +
          '<button type="button" class="btn warn-btn full-btn" id="apply-wheel-min" aria-label="套用捲輪選擇">套用' +
          (ui.wheelMin === 0 ? "（準時）" : " " + delayText(ui.wheelMin)) + "</button></div>" +
          '<div class="wheel-block"><h4>捲動選實際出發時間</h4>' +
          '<p class="sub">這站原定' + (s.endMin != null ? "結束／出發" : "開始") + " " + fmt(planned) +
          "，捲到實際離開時間自動算延誤</p>" +
          '<div class="wheel-row"><div><p class="cap" style="text-align:center;font-size:0.75rem;font-weight:600;color:var(--dim);margin:0">時</p>' +
          wheelHtml("hour", hourOpts, ui.clockHour, "實際出發小時捲輪：" + s.title, false) + "</div>" +
          '<span class="mono" style="padding-top:5.5rem;font-size:1.25rem;font-weight:700" aria-hidden="true">:</span>' +
          '<div><p class="cap" style="text-align:center;font-size:0.75rem;font-weight:600;color:var(--dim);margin:0">分</p>' +
          wheelHtml("clockmin", minOpts, ui.clockMin, "實際出發分鐘捲輪：" + s.title, false) + "</div></div>" +
          '<p class="wheel-preview" aria-live="polite">實際出發 <strong class="mono" id="clock-preview">' +
          fmt(ui.clockHour * 60 + ui.clockMin) + "</strong>，原定 " + fmt(planned) +
          '，<span class="big" id="clock-diff-preview">' + delayText(cd) + "</span></p>" +
          '<button type="button" class="btn warn-btn full-btn" id="apply-clock" aria-label="套用實際出發時間">套用' +
          (cd === 0 ? "（準時）" : " " + delayText(cd)) + "</button></div>";
        html += helpDetails("delay-wheels", "捲輪自訂分鐘／實際出發時間", wheelsBody);
        // Collapsible per-stop geofence radius & actual times
        var visit = ui.simEnabled ? (ui.simVisits[s.id] || null) : geoVisit(s.id);
        var radius = geoRadiusFor(s);
        var override = Number(store.geoRadius[String(s.id)]) || 0;
        var geoBody = '<p class="sub" style="margin-top:0">判定半徑 <strong>' + radius +
          " 公尺</strong>；停留滿 10 分鐘記抵達，離開超過 " + geoExitRadiusFor(s) +
          " 公尺持續 5 分鐘記離開。" + (store.geoEnabled ? "" : "目前自動定位關閉，可在「管理」分頁開啟。") + "</p>";
        if (visit && (visit.arrivedAt || visit.departedAt)) {
          geoBody += '<p class="small" style="margin:0.4rem 0 0">實際' +
            (visit.arrivedAt ? "抵達 <strong class=\"mono\">" + jstTime(new Date(visit.arrivedAt)) + "</strong>" : "") +
            (visit.arrivedAt && visit.departedAt ? "・" : "") +
            (visit.departedAt ? "離開 <strong class=\"mono\">" + jstTime(new Date(visit.departedAt)) + "</strong>" : "") +
            ' <span class="dim">（' + esc(ui.simEnabled ? "模擬記錄" : geoVisitSourceText(visit)) + "）</span></p>";
        }
        geoBody += '<div class="geo-radius-row"><label for="geo-radius-' + s.id + '">判定半徑微調</label>' +
          '<select id="geo-radius-' + s.id + '" data-geo-radius="' + esc(s.id) + '" aria-label="判定半徑微調：' + esc(s.title) + '"' + (ui.simEnabled ? " disabled" : "") + ">" +
          '<option value="0"' + (override === 0 ? " selected" : "") + ">建議值 " + (s.radius || radius) + " 公尺</option>";
        [75, 100, 150, 200, 250, 300, 350, 450, 550, 600].forEach(function (r) {
          geoBody += '<option value="' + r + '"' + (override === r ? " selected" : "") + ">" + r + " 公尺</option>";
        });
        geoBody += "</select></div>";
        html += helpDetails("delay-geo", "此站自動定位半徑微調（" + radius + " 公尺）", geoBody);
        // Collapsible rule explanation (including per-stop constraint note)
        var stopRuleText = s.fixed
          ? "這一站不可提早離開（固定場次／航班），延誤調整不會移動它；提早按「我離開了」會跳確認，趕不上會紅字警示。"
          : s.deadlineStop
            ? "這一站是期限型：" + fmt(s.deadlineMin) + " 前" +
              (s.deadlineKind === "depart" ? "離開" : "抵達") +
              "。可提早離開、不跳確認；推算會遲到時紅字警示，延誤會順延後續行程。"
            : "調整的是離開這一站的時間；後續連鎖推算，空檔與不可提早離開站會吸收延誤。";
        if (!isHardBoundaryStop(s) && !s.fixed && !hasVisitRecord(s) && !isSkipped(s) &&
            !isStopPastByClock(s) && editableDays().indexOf(stopDayOf(s)) >= 0) {
          var origPastD = isPastDay(s.day);
          var orderBody = '<p class="sub" style="margin-top:0">想先逛後面的點或調整順序，都在這裡調（受航班邊界保護，一鍵恢復原狀可復原）。</p>' +
            '<div class="btnrow">' +
            '<button type="button" class="btn" data-move-order="-1" data-stop-id="' + esc(s.id) + '"' +
            (!canReorderStop(s, -1) ? " disabled" : "") + ">↑ 提前一站</button>" +
            '<button type="button" class="btn" data-move-order="1" data-stop-id="' + esc(s.id) + '"' +
            (!canReorderStop(s, 1) ? " disabled" : "") + ">↓ 延後一站</button>" +
            (isStopMoved(s)
              ? '<button type="button" class="btn danger" data-move-restore="' + esc(s.id) + '">' +
                (origPastD ? "退回 " + esc(s.day.slice(5).replace("-", "/")) + "（恢復略過）"
                           : "移回原定 " + esc(s.day.slice(5).replace("-", "/"))) + "</button>"
              : "") + "</div>";
          html += helpDetails("delay-order", "調整本站順序（同天上移／下移）", orderBody);
        }
        html += helpDetails("delay-ripple", "延誤推算說明",
          "<p>" + esc(stopRuleText) + "</p>" +
          '<p>連鎖推算：後續站依「前站結束＋車程」逐站推算，空檔與不可提早離開站（玻璃船、回程航班）會吸收延誤（趕上玻璃船後，後面不再被多延）；期限型站（取車、還車、退房、抵達機場）會跟著順延，推算遲到會紅字警示，提早離開不跳確認。</p>');
        html += "</section>";
        return html;
      }

      function renderWishPanel(s) {
        var items = wishItems(s.id);
        var prog = wishProgress(s.id);
        var simLock = !!ui.simEnabled;
        var simDis = simLock ? " disabled" : "";
        var html = '<section class="wish-panel' + (simLock ? " is-sim" : "") + '" data-wish-panel="' + esc(s.id) + '" aria-label="我的清單：' + esc(s.title) + '">';
        if (simLock) {
          html += '<div class="wish-sim-banner" role="status">' +
            '<span>模擬演練中：我的清單目前為唯讀，所有新增、勾選與編輯已停用（照片仍可點開放大）。</span>' +
            '<button type="button" class="visit-mini" data-sim-exit="1">結束模擬</button></div>';
        }
        html += helpDetails("wish-storage",
          "我的清單說明" + (prog.total ? "（已完成 " + prog.done + "/" + prog.total + "）" : ""),
          '<p>在這一站想做、想吃、想買・收集或特別想記的事；可只放照片，點照片放大。請勿輸入訂位代號等敏感資料。</p>' +
          (saveState.failed ? "" : saveStatusHtml()) +
          '<p>按「新增」即自動儲存，不需再按儲存；還沒按新增的文字與已選照片也會先暫存在這支手機，關閉程式重開會還原。</p>' +
          '<p>按「加照片」可<strong>一次勾選多張照片</strong>，也可以只放照片、不填文字。照片會壓縮並移除定位資訊，存在這支手機的大容量區（IndexedDB），與文字分開存放，照片再多也不會擠掉文字；不會同步到其他裝置。請固定用同一個網址（或主畫面圖示）開啟；換其他瀏覽器或 LINE 內建瀏覽器開啟資料不互通，看起來會像照片遺失，也不要用無痕模式。容量與上次備份時間可在「管理」分頁看；建議定期在「管理」分頁匯出完整備份 ZIP（含完整照片）當保險。請勿輸入訂位代號、護照、電話、Email 等敏感資料，偵測到會跳警示。</p>' +
          '<p><strong>iPhone 小提醒：</strong>若之前授權 Safari「限制取用照片」，點加照片時 iOS 會先跳出管理授權畫面，此時按右上角藍色「✓」會把已授權的那張照片直接送出；建議到 iPhone「設定 → App → Safari → 照片」改為「完整取用」，即可一次自由勾選多張照片，按取消也不會誤送出。</p>' +
          (wishStoragePersisted === true
            ? '<p>本機儲存保護：已啟用。</p>'
            : wishStoragePersisted === false
              ? '<p>本機儲存保護：瀏覽器未核准，更建議定期匯出完整備份 ZIP當保險。</p>'
              : ""),
          "sun-details");
        if (saveState.failed) html += saveStatusHtml();
        if (ui.wishPhotoBusy) html += '<p class="wish-notice" role="status">照片處理中…</p>';
        if (ui.wishNotice) html += '<p class="wish-notice" role="status">' + esc(ui.wishNotice) + "</p>";
        if (ui.wishError) html += '<p class="wish-error" role="alert">' + esc(ui.wishError) + "</p>";
        WISH_CATS.forEach(function (cat) {
          var catItems = items.filter(function (w) { return w.cat === cat.key; });
          html += '<div class="wish-cat"><h5>' + esc(cat.label) + "</h5>";
          if (catItems.length) {
            html += '<ul class="wish-items">';
            catItems.forEach(function (w) {
              var label = wishItemLabel(w);
              var pids = wishPhotoIdsOf(w);
              var hasMissing = false;
              html += '<li class="wish-card-item">';
              // 1. 單一文字標題（支援換行、超過 3 行自動折疊＋獨立「展開全文」鈕；編輯改由專注彈窗處理）
              var isExp = !!ui.wishExpanded[String(w.id)];
              var chkId = "wish-chk-" + esc(w.id);
              html += '<div class="wish-item-row">' +
                '<input type="checkbox" id="' + chkId + '" data-wish-check="' + esc(w.id) + '"' +
                (w.done ? " checked" : "") + simDis + ' aria-label="標記完成：' + esc(wishZoomTitle(w)) + '">' +
                '<div class="wish-item-body">' +
                '<label for="' + chkId + '" class="wish-item-text-wrap">' +
                '<span class="wish-item-text' + (isExp ? "" : " is-clamped") + (w.done ? " done-text" : "") +
                '" data-wish-text="' + esc(w.id) + '">' + esc(label) + '</span></label>' +
                '<div class="wish-item-meta"' + (pids.length > 1 ? "" : " hidden") + '>' +
                '<button type="button" class="wish-expand-btn" data-wish-expand="' + esc(w.id) +
                '" aria-expanded="' + isExp + '" hidden>' + (isExp ? "收起 ▴" : "展開全文 ▾") + '</button>' +
                (pids.length > 1 ? '<span class="wish-photo-count">' + pids.length + ' 張照片</span>' : "") +
                '</div></div></div>';
              // 2. 照片整齊網格排列（單張自適應、多張並排方格，每張右上角獨立 ✕ 移除、點擊可放大切換）
              if (pids.length) {
                html += '<div class="wish-thumb-grid' + (pids.length === 1 ? " single" : "") + '">';
                pids.forEach(function (pid, pi) {
                  var photo = wishPhotoCache[pid];
                  html += '<div class="wish-thumb-cell">';
                  if (photo) {
                    html += '<button type="button" class="wish-thumb-btn" data-wish-photo-zoom="' + w.id +
                      '" data-wish-photo-idx="' + pi + '" aria-label="放大照片 ' + (pi + 1) + "/" + pids.length + "：" + esc(label) + '">' +
                      '<img src="' + esc(photoThumbUrl(photo)) + '"' + (photo.w && photo.h ? (' width="' + photo.w + '" height="' + photo.h + '"') : "") + ' alt="清單照片 ' + (pi + 1) + "：" + esc(wishZoomTitle(w)) + '"></button>';
                  } else {
                    hasMissing = true;
                    html += '<span class="wish-thumb-ph">' +
                      (wishPhotoLoadOk ? "照片遺失"
                        : wishPhotoLoadState === "error" ? "照片讀取失敗" : "照片載入中…") +
                      "</span>";
                  }
                  html += '<button type="button" class="wish-draft-x" data-wish-photo-remove-one="' + w.id +
                      '" data-photo-id="' + esc(pid) + '"' + simDis + ' aria-label="移除這張照片：' + esc(wishZoomTitle(w)) + '">✕</button>';
                  html += "</div>";
                });
                html += "</div>";
                if (hasMissing && wishPhotoLoadOk) {
                  html += '<p class="wish-missing-note">這支手機找不到部分照片的檔案。可能曾用不同開啟方式（其他瀏覽器／LINE 等資料不互通），或瀏覽器清除了本機照片。點「+ 加照片」可補選原圖，或到「管理」分頁「從備份還原」。</p>' +
                    '<span class="wish-actions"><button type="button" class="wish-mini wish-photo-btn" data-wish-photo-retry="1">重新讀取照片</button></span>';
                } else if (hasMissing && wishPhotoLoadState === "error") {
                  html += '<p class="wish-missing-note">照片暫時讀不出來，不一定遺失。按「重新讀取照片」再試；若仍失敗，請固定用同一個網址（或主畫面圖示）開啟。</p>' +
                    '<span class="wish-actions"><button type="button" class="wish-mini wish-photo-btn" data-wish-photo-retry="1">重新讀取照片</button></span>';
                }
              }
              // 3. 單一精簡操作列（整個項目共用一組按鈕）
              html += '<span class="wish-actions">' +
                  (simLock
                    ? '<button type="button" class="wish-mini wish-photo-btn" disabled aria-label="模擬中已停用加照片">+ 加照片</button>'
                    : '<span class="wish-mini wish-photo-btn file-btn' + (ui.wishPhotoBusy ? " disabled" : "") + '">+ 加照片' +
                      '<input type="file" class="file-input-overlay" accept="image/*" multiple ' +
                      'data-wish-item-file="' + w.id + '" data-stop-id="' + esc(s.id) + '" aria-label="加照片到此項目：' + esc(label) + '"' +
                      (ui.wishPhotoBusy ? " disabled" : "") + "></span>") +
                  '<button type="button" class="wish-mini" data-wish-edit="' + w.id + '"' + simDis +
                  ' aria-label="編輯：' + esc(label) + '">編輯</button>' +
                  '<button type="button" class="wish-mini danger" data-wish-del="' + w.id + '"' + simDis +
                  ' aria-label="刪除整個項目：' + esc(wishZoomTitle(w)) + '">刪除</button></span>';
              html += "</li>";
            });
            html += "</ul>";
          }
          var drafts = ui.wishDraftList[wishKey(s.id, cat.key)] || [];
          if (drafts.length) {
            html += '<div class="wish-draft"><span class="t">已選好 <strong>' + drafts.length +
              '</strong> 張照片，可不填文字直接按「新增」' +
              (drafts.length > 1 ? '（將合併存成同一筆項目）' : '') + '。</span>' +
              '<div class="wish-draft-grid">';
            drafts.forEach(function (d, di) {
              html += '<div class="wish-draft-item">' +
                '<img src="' + esc(photoThumbUrl(d.photo)) + '" alt="已選的清單照片預覽 ' + (di + 1) + '">' +
                '<button type="button" class="wish-draft-x" data-wish-draft-remove-one="' + cat.key +
                '" data-draft-idx="' + di + '"' + simDis + ' aria-label="移除第 ' + (di + 1) + ' 張已選照片">✕</button></div>';
            });
            html += '</div><span class="wish-actions">' +
              (simLock
                ? '<button type="button" class="wish-mini wish-photo-btn" disabled aria-label="模擬中已停用加照片">+ 再加照片</button>'
                : '<span class="wish-mini wish-photo-btn file-btn' + (ui.wishPhotoBusy ? " disabled" : "") + '">+ 再加照片' +
                  '<input type="file" class="file-input-overlay" accept="image/*" multiple ' +
                  'data-wish-draft-file="' + cat.key + '" data-stop-id="' + esc(s.id) + '" aria-label="繼續加選照片：' + esc(cat.label) + '"' +
                  (ui.wishPhotoBusy ? " disabled" : "") + "></span>") +
              '<button type="button" class="wish-mini danger" data-wish-draft-remove="' + cat.key + '"' + simDis +
              ' aria-label="移除全部已選照片：' + esc(cat.label) + '">' +
              (drafts.length > 1 ? '全部移除' : '移除') + '</button></span></div>';
          }
          var addVal = ui.wishInputs[wishKey(s.id, cat.key)] || "";
          var addCm = wishCountMeta(addVal);
          var addOverMsg = addCm.over ? ("已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + addCm.len + " 字），請刪減 " + (addCm.len - WISH_TEXT_MAX) + " 字後再新增。") : "";
          html += '<div class="wish-add">' +
            '<textarea class="input wish-add-ta" rows="2" data-wish-input="' + cat.key + '"' + simDis +
            ' placeholder="' + esc(simLock ? "模擬中唯讀，結束模擬後可輸入" : (cat.hint + "（可換行，最多 " + WISH_TEXT_MAX + " 字）")) +
            '" aria-label="新增' + esc(cat.label) + '項目：' + esc(s.title) + '">' + esc(addVal) + '</textarea>' +
            '<div class="wish-add-bar"><div class="wish-add-btns">' +
            (drafts.length ? "" :
              (simLock
                ? '<button type="button" class="btn wish-photo-btn" disabled aria-label="模擬中已停用加照片">加照片</button>'
                : '<span class="btn wish-photo-btn file-btn' + (ui.wishPhotoBusy ? " disabled" : "") + '">加照片' +
                  '<input type="file" class="file-input-overlay" accept="image/*" multiple ' +
                  'data-wish-draft-file="' + cat.key + '" data-stop-id="' + esc(s.id) + '" aria-label="為' + esc(cat.label) + '項目加照片"' +
                  (ui.wishPhotoBusy ? " disabled" : "") + "></span>")) +
            '<button type="button" class="btn primary" data-wish-add="' + cat.key + '"' +
            ((simLock || addCm.over) ? " disabled" : "") +
            ' aria-label="新增' + esc(cat.label) + '項目">' +
            (drafts.length > 1 ? ('新增 (' + drafts.length + '張)') : '新增') + '</button></div>' +
            '<span class="' + addCm.cls + '" data-wish-count="' + cat.key + '"' +
            (addCm.len > 0 ? "" : " hidden") + '>' + esc(addCm.text) + '</span></div>' +
            '<p class="wish-error wish-add-err" data-wish-add-err="' + cat.key + '" role="alert"' +
            (addOverMsg ? "" : " hidden") + '>' + (addOverMsg ? ("⚠ " + esc(addOverMsg)) : "") + '</p></div>';
          html += "</div>";
        });
        html += "</section>";
        return html;
      }

      function renderVisitLine(s) {
        if (ui.simEnabled) {
          var sv = ui.simVisits[s.id];
          if (!sv || (!sv.arrivedAt && !sv.departedAt)) return "";
          return '<div class="visit-line"><span class="v-main">模擬實際' +
            (sv.arrivedAt ? "抵達 " + jstTime(new Date(sv.arrivedAt)) : "") +
            (sv.arrivedAt && sv.departedAt ? "・" : "") +
            (sv.departedAt ? "離開 " + jstTime(new Date(sv.departedAt)) : "") +
            '</span><span class="v-src">模擬記錄，不寫入真實資料</span>' +
            '<button type="button" class="visit-mini danger" data-visit-clear="' + esc(s.id) +
            '" aria-label="清除模擬抵達離開記錄：' + esc(s.title) + '">清除</button></div>';
        }
        var v = geoVisit(s.id);
        var track = store.geoTrack;
        var html = "";
        if (v && (v.arrivedAt || v.departedAt)) {
          html += '<div class="visit-line"><span class="v-main">實際' +
            (v.arrivedAt ? "抵達 " + jstTime(new Date(v.arrivedAt)) : "") +
            (v.arrivedAt && v.departedAt ? "・" : "") +
            (v.departedAt ? "離開 " + jstTime(new Date(v.departedAt)) : "") + "</span>" +
            '<span class="v-src">' + esc(geoVisitSourceText(v)) +
            (v.firstSeenAt && v.arrivedAt && v.firstSeenAt !== v.arrivedAt
              ? "・首次發現 " + jstTime(new Date(v.firstSeenAt)) : "") + "</span>" +
            '<button type="button" class="visit-mini" data-visit-edit="' + s.id +
            '" aria-label="編輯實際抵達離開時間：' + esc(s.title) + '">編輯</button>' +
            '<button type="button" class="visit-mini danger" data-visit-clear="' + s.id +
            '" aria-label="清除實際抵達離開記錄：' + esc(s.title) + '">清除</button></div>';
        } else if (track && track.stopId === s.id) {
          html += '<div class="visit-line"><span class="v-main">' +
            (geoPendingConfirm(s.id) ? "待確認：請在上方視窗核對抵達／離開時間" :
             track.phase === "candidate"
               ? "間歇判定中：首次發現 " + jstTime(new Date(track.enteredAt)) +
                 "，滿 10 分鐘確認抵達"
               : track.phase === "exiting" ? "定位判定中：離開持續 5 分鐘記錄離開"
               : "定位判定中：正在這一站") +
            '</span>' + (store.geoEnabled ? "" :
              '<span class="v-src">自動定位目前關閉，可按下方「我到了」</span>') + "</div>";
        } else if (geoPendingConfirm(s.id)) {
          html += '<div class="visit-line"><span class="v-main">待確認：請在上方視窗核對抵達／離開時間</span></div>';
        }
        if (ui.openVisitEditId === s.id) {
          html += '<section class="visit-edit" aria-label="編輯實際時間：' + esc(s.title) + '">';
          html += "<h4>編輯實際抵達／離開（日本時間）</h4>";
          html += '<p class="sub" style="margin:0.25rem 0 0;font-size:0.875rem;color:var(--dim)">留空表示未記錄；修正後請再用延誤調整順延。</p>';
          html += '<div class="grid2" style="margin-top:0.5rem">';
          html += '<label class="field">實際抵達<input class="input" type="time" id="visit-arrived" value="' +
            esc(ui.visitEdit.arrived) + '" aria-label="實際抵達時間：' + esc(s.title) + '"></label>';
          html += '<label class="field">實際離開<input class="input" type="time" id="visit-departed" value="' +
            esc(ui.visitEdit.departed) + '" aria-label="實際離開時間：' + esc(s.title) + '"></label>';
          html += "</div>";
          if (ui.visitError) html += '<p class="error" role="alert">' + esc(ui.visitError) + "</p>";
          html += '<div class="btnrow"><button type="button" class="btn primary" data-visit-save="' + esc(s.id) + '">儲存實際時間</button>' +
            '<button type="button" class="btn" data-visit-cancel="1">取消</button></div>';
          html += "</section>";
        }
        return html;
      }

      function renderPlanTools() {
        var ed = editableDays();
        var pktIds = activePocket();
        var pktStops = pktIds.map(stopById).filter(Boolean);
        var tp = tripPhase();
        if (!ed.length && !pktStops.length) return "";
        var html = '<section class="plan-tools" aria-label="行程規劃工具">';
        html += '<div class="plan-toolbar">';
        if (ed.length) {
          html += '<button type="button" class="btn plan-tool-btn' + (ui.addStopOpen ? " active" : " primary") +
            '" data-add-stop-toggle="1" aria-expanded="' + (!!ui.addStopOpen) + '">' +
            (ui.addStopOpen ? "收起新增表單 ▴" : "+ 新增臨時行程點") + "</button>";
        }
        html += '<button type="button" class="btn plan-tool-btn' + (ui.pocketOpen ? " active" : "") +
          '" data-pocket-toggle="1" aria-expanded="' + (!!ui.pocketOpen) + '">🎒 待排口袋' +
          ' <span class="badge-fixed pocket-badge' + (pktStops.length ? "" : " is-zero") + '">' +
          pktStops.length + "</span></button>";
        html += "</div>";

        if (ui.addStopOpen && ui.stopForm && ed.length) {
          var f = ui.stopForm;
          var isEdit = !!f.editingId;
          var targetIsDay = f.targetDay && f.targetDay !== "pocket" && ed.indexOf(f.targetDay) >= 0;
          var slotInfo = targetIsDay ? validAfterSlotsForDay(f.targetDay, f.editingId) : null;
          var bounds = targetIsDay ? dayFlightBounds(f.targetDay) : null;
          var timeHint = "留空則依插入位置自動銜接前站車程";
          if (targetIsDay) {
            var hints = [];
            if (f.targetDay === "2027-04-12" && bounds && bounds.minLabel) hints.push("不可早於 " + bounds.minLabel);
            if (f.targetDay === "2027-04-17" && bounds && bounds.maxLabel) hints.push("結束不可晚於 " + bounds.maxLabel);
            if (tp.inTrip && f.targetDay === tp.today) hints.push("不可早於現在 " + fmt(nowJstMinOf()));
            if (hints.length) timeHint = "邊界限制：" + hints.join("；") + "（留空自動銜接）";
          }
          html += '<section class="card add-stop-panel" aria-label="' + (isEdit ? "編輯自訂行程點" : "新增臨時行程點") + '">';
          html += '<h3>' + (isEdit ? "✎ 編輯自訂行程點" : "+ 新增臨時行程點") + "</h3>";
          if (ui.stopFormErr) {
            html += '<p class="alert" role="alert" style="margin:0.5rem 0 0">⚠ ' + esc(ui.stopFormErr) + "</p>";
          }
          html += '<label class="field">行程點名稱（必填）' +
            '<input type="text" class="input" id="sf-title" maxlength="60" placeholder="例如：暖暮拉麵那霸牧志店、幸福鬆餅" value="' +
            esc(f.title || "") + '"></label>';
          html += '<div class="grid2" style="margin-top:0.65rem">' +
            '<label class="field">排入哪一天<select class="input" id="sf-day">';
          ed.forEach(function (dKey) {
            var dObj = DAYS.filter(function (x) { return x.day === dKey; })[0];
            var isT = tp.inTrip && dKey === tp.today;
            html += '<option value="' + esc(dKey) + '"' + (f.targetDay === dKey ? " selected" : "") + ">" +
              esc(dObj ? dObj.label : dKey) + (isT ? "（今天）" : "") + "</option>";
          });
          html += '<option value="pocket"' + (f.targetDay === "pocket" ? " selected" : "") + '>🎒 先放待排口袋</option></select></label>';
          html += '<label class="field">預計停留（分鐘）' +
            '<input type="number" class="input" id="sf-dur" min="10" max="480" step="5" inputmode="numeric" value="' +
            esc(f.durationMin || "45") + '"></label></div>';
          html += '<div class="move-dur-chips" style="margin-top:0.45rem">';
          [30, 45, 60, 90, 120].forEach(function (m) {
            html += '<button type="button" class="visit-mini' + (Number(f.durationMin) === m ? " dur-on" : "") +
              '" data-sf-dur="' + m + '">' + m + '分</button>';
          });
          html += "</div>";
          if (targetIsDay && slotInfo) {
            html += '<label class="field">插入位置<select class="input" id="sf-after">' +
              '<option value="AUTO"' + (f.afterId === "AUTO" ? " selected" : "") + ">自動排入合適位置（避開航班與已過站）</option>";
            slotInfo.slots.forEach(function (sl) {
              html += '<option value="' + esc(sl.value) + '"' + (f.afterId === sl.value ? " selected" : "") + ">" +
                esc(sl.label) + "</option>";
            });
            html += "</select></label>";
            html += '<label class="field">指定開始時間（選填，HH:MM）' +
              '<input type="time" class="input" id="sf-time" value="' + esc(f.fixedStart || "") + '">' +
              '<span class="tiny dim" style="display:block;margin-top:0.2rem">' + esc(timeHint) + "</span></label>";
          }
          var coordPreview = parseCoordInput(f.coordText);
          var coordHintText = coordPreview.empty
            ? "填座標後即可在地圖頁顯示編號標記、計算直線距離並參與車程估算（Google Maps 長按地點即可複製座標）"
            : coordPreview.error
              ? ("⚠ " + coordPreview.error)
              : ("✓ 已解析座標：" + coordPreview.lat + ", " + coordPreview.lng + "（將顯示於地圖頁並參與車程估算）");
          var coordHintColor = coordPreview.empty ? "var(--dim)" : coordPreview.error ? "var(--warn-text)" : "var(--accent)";
          var extraOpen = !!(f.coordText || f.mapcode || f.tel || f.navQuery || f.notes || ui.helpOpen["sf-extra"]);
          html += '<details class="help-details" data-help-key="sf-extra"' + (extraOpen ? " open" : "") + '>' +
            '<summary>選填：Google Maps 座標、MapCode、電話、導航與備註</summary><div class="help-body">' +
            '<label class="field">Google Maps 座標（選填，可貼座標或完整地圖網址）' +
            '<input type="text" class="input" id="sf-coord" maxlength="260" placeholder="例如：26.2153, 127.6887" value="' + esc(f.coordText || "") + '">' +
            '<span id="sf-coord-hint" class="tiny" style="display:block;margin-top:0.25rem;font-weight:700;color:' + coordHintColor + '">' + esc(coordHintText) + '</span></label>' +
            '<div class="grid2" style="margin-top:0.55rem">' +
            '<label class="field">MapCode<input type="text" class="input" id="sf-mapcode" maxlength="40" placeholder="例如：33 002 605*00" value="' + esc(f.mapcode || "") + '"></label>' +
            '<label class="field">日本電話<input type="tel" class="input" id="sf-tel" maxlength="30" placeholder="例如：098-851-0009" value="' + esc(f.tel || "") + '"></label>' +
            '</div>' +
            '<label class="field">Google 導航關鍵字（留空：有座標用座標導航，無座標用名稱＋沖繩）' +
            '<input type="text" class="input" id="sf-nav" maxlength="120" placeholder="例如：幸せのパンケーキ ウミカジテラス" value="' + esc(f.navQuery || "") + '"></label>' +
            (function () {
              var sfCm = wishCountMeta(f.notes || "");
              return '<label class="field">備註（可換行，最多 ' + WISH_TEXT_MAX + ' 字）' +
                '<textarea class="input wish-add-ta" id="sf-notes" rows="2" placeholder="例如：雨天備案、先抽號碼牌">' + esc(f.notes || "") + '</textarea>' +
                '<span id="sf-notes-count" class="' + sfCm.cls + '" style="display:block;margin-top:0.2rem"' + (sfCm.len > 0 ? "" : " hidden") + '>' + esc(sfCm.text) + '</span></label>';
            })() +
            '</div></details>';
          html += '<div class="btnrow">' +
            '<button type="button" class="btn primary" data-sf-save="1">' + (isEdit ? "儲存修改" : "新增行程點") + "</button>" +
            '<button type="button" class="btn" data-sf-cancel="1">取消</button></div>';
          html += "</section>";
        }

        if (ui.pocketOpen) {
          html += '<section class="card pocket-panel" aria-label="待排口袋">';
          html += '<div class="move-panel-head"><h3>🎒 待排口袋（' + pktStops.length + ' 站）</h3>' +
            '<button type="button" class="visit-mini" data-pocket-toggle="1">收起 ▴</button></div>';
          if (!pktStops.length) {
            html += '<p class="small dim" style="margin:0.45rem 0 0;line-height:1.6">目前是空的。你可以從任何彈性景點的「改期／調序」按「🎒 移入待排口袋」暫存，或按「+ 新增臨時行程點」先存雨天備案／口袋美食。</p>';
          } else {
            html += '<p class="small dim" style="margin:0.35rem 0 0">點日期即可直接排入該天（自動避開航班邊界與已過去時段）：</p>';
            html += '<ul class="pocket-list">';
            pktStops.forEach(function (ps) {
              var origPastP = !ps.custom && isPastDay(ps.day);
              html += '<li class="pocket-item"><div class="pocket-item-head">' +
                '<strong>' + esc(ps.title) + '</strong>' +
                '<span class="badge-fixed ' + (ps.custom ? "badge-custom" : "badge-moved") + '">' +
                (ps.custom ? "自訂景點" : "原定 " + esc(ps.day.slice(5).replace("-", "/"))) + "</span>" +
                '<span class="small dim">預計 ' + effectiveDurationOf(ps) + " 分</span></div>";
              var psNote = effectiveNotesOf(ps);
              if (psNote) {
                var pktKey = "pkt-" + ps.id;
                var pktExp = !!ui.noteExpanded[pktKey];
                html += '<div class="stop-notes-box pocket-notes-box">' +
                  '<p class="small dim stop-note-text' + (pktExp ? "" : " is-clamped") +
                  '" style="margin:0;white-space:pre-wrap;line-height:1.55" data-note-text="' + esc(pktKey) + '">' + esc(psNote) + "</p>" +
                  '<button type="button" class="wish-expand-btn" data-note-expand="' + esc(pktKey) +
                  '" aria-expanded="' + pktExp + '" hidden>' + (pktExp ? "收起 ▴" : "展開全文 ▾") + '</button></div>';
              }
              if (ed.length) {
                html += '<div class="pocket-days">';
                ed.forEach(function (dKey) {
                  var dObj = DAYS.filter(function (x) { return x.day === dKey; })[0];
                  var isT = tp.inTrip && dKey === tp.today;
                  html += '<button type="button" class="visit-mini' + (isT ? " dur-on" : "") +
                    '" data-move-day="' + esc(dKey) + '" data-stop-id="' + esc(ps.id) + '">排入 ' +
                    esc(dObj ? dObj.label : dKey) + "</button>";
                });
                html += "</div>";
              }
              html += '<div class="pocket-ops">' +
                '<a class="visit-mini" style="text-decoration:none" href="' + esc(navUrl(ps)) +
                '" target="_blank" rel="noopener noreferrer">Google 導航</a>' +
                '<button type="button" class="visit-mini" data-note-edit="' + esc(ps.id) + '"' + (ui.simEnabled ? " disabled" : "") + '>' +
                (psNote ? "✎ 編輯備註" : "+ 備註") + '</button>';
              if (!ps.custom && !origPastP) {
                html += '<button type="button" class="visit-mini" data-move-restore="' + esc(ps.id) + '">移回原定 ' +
                  esc(ps.day.slice(5).replace("-", "/")) + "</button>";
              }
              if (ps.custom) {
                html += '<button type="button" class="visit-mini" data-custom-edit="' + esc(ps.id) + '">✎ 編輯</button>';
                if (ui.confirmDelCustomId === ps.id) {
                  html += '<button type="button" class="visit-mini danger" data-custom-del="' + esc(ps.id) + '">確定刪除</button>' +
                    '<button type="button" class="visit-mini" data-custom-del-cancel="1">取消</button>';
                } else {
                  html += '<button type="button" class="visit-mini danger" data-custom-del-ask="' + esc(ps.id) + '">刪除</button>';
                }
              }
              html += "</div></li>";
            });
            html += "</ul>";
          }
          html += "</section>";
        }
        html += "</section>";
        return html;
      }

      function renderPlan(stops, delay) {
        var warnings = warningsFor(stops);
        var html = renderSunTide(ui.day);
        html += renderPlanTools();
        if (ui.planNotice) {
          html += '<div class="geo-notice" role="status">' + esc(ui.planNotice) +
            ' <button type="button" class="visit-mini" data-plan-notice-close="1">知道了</button></div>';
        }
        var delayFromStop = delay.anchorId ? stopById(delay.anchorId)
          : stops.filter(function (s) { return s.sort === delay.fromSort; })[0];
        if (delay.offsetMin !== 0) {
          html += '<section class="card delay-summary" aria-label="延誤調整摘要">' +
            "<p>目前<strong>" + (delay.offsetMin > 0 ? "延誤 +" + delay.offsetMin : "提早 " + (-delay.offsetMin)) +
            " 分</strong>，離開「" + esc(delayFromStop ? delayFromStop.title : "指定行程點") +
            '」起連鎖推算</p>' +
            '<button type="button" class="btn" data-delay-reset-all="1">歸零</button></section>';
        }

        html += '<ol class="timeline">';
        stops.forEach(function (s, i) {
          var sc = schedOf(s);
          var skipped = isSkipped(s);
          var spent = stopTotal(s.id);
          html += '<li class="card' + (skipped ? " stop-skipped" : "") + '" data-stop-card="' + esc(s.id) + '"><div class="stop-head"><div>';
          var customDur = hasCustomDuration(s);
          html += '<p class="stop-time mono">' + fmt(sc.start);
          if (s.endMin != null || sc.isMoved || s.custom || customDur) html += '<span class="end"> – ' + fmt(sc.end) + "</span>";
          html += "</p>";
          if (s.custom) {
            html += '<p class="small" style="margin:0.15rem 0 0;font-weight:700;color:var(--accent)">自訂景點 · 預計停留 ' +
              sc.duration + " 分" + (s.fixedStartMin != null ? "（指定 " + fmt(s.fixedStartMin) + "）" : "") + "</p>";
          } else if (sc.isMoved) {
            html += '<p class="small" style="margin:0.15rem 0 0;font-weight:700;color:var(--accent)">原定 ' +
              esc(s.day.slice(5).replace("-", "/")) + " · 預計停留 " + sc.duration + " 分" +
              (customDur ? "（自訂）" : "") + "</p>";
          } else if (sc.isReordered) {
            html += '<p class="small" style="margin:0.15rem 0 0;font-weight:700;color:var(--accent)">已調序（原定 ' +
              fmt(s.startMin) + (s.endMin != null ? " – " + fmt(s.endMin) : "") + "）" +
              (customDur ? " · 停留 " + sc.duration + " 分" : "") + "</p>";
          } else if (customDur) {
            html += '<p class="small" style="margin:0.15rem 0 0;font-weight:700;color:var(--accent)">自訂停留 ' +
              sc.duration + " 分（原 " + origDurationOf(s) + " 分）</p>";
          } else if (sc.shiftStart !== 0 || sc.shiftEnd !== 0) {
            html += '<p class="orig-time mono">原定 ' + fmt(s.startMin) +
              (s.endMin != null ? " – " + fmt(s.endMin) : "") + "</p>";
          }
          if (s.deadlineMin != null && !sc.isMoved)
            html += '<p class="small" style="margin:0.15rem 0 0;font-weight:700;color:var(--warn-text)">' +
              esc(deadlineBadge(s)) + (s.fixed ? "（固定場次）" : "") + "</p>";
          html += '</div><div class="stop-side">';
          var delayHere = delay.offsetMin !== 0 && delay.anchorId === s.id;
          html += '<button type="button" class="btn-delay' + (delayHere ? " active" : "") +
            '" data-delay-toggle="' + esc(s.id) + '" aria-expanded="' + (ui.openDelayId === s.id) +
            '" aria-label="延誤調整：' + esc(s.title) + '">' +
            (delayHere ? (delay.offsetMin > 0 ? "延誤 +" + delay.offsetMin + " 分" : "提早 " + (-delay.offsetMin) + " 分") : "延誤調整") +
            " " + (ui.openDelayId === s.id ? "▴" : "▾") + "</button>";
          var prog = wishProgress(s.id);
          html += '<button type="button" class="btn-list' + (ui.openListId === s.id ? " active" : "") +
            '" data-list-toggle="' + esc(s.id) + '" aria-expanded="' + (ui.openListId === s.id) +
            '" aria-label="我的清單：' + esc(s.title) +
            (prog.total ? "，已完成 " + prog.done + "/" + prog.total : "") + '">我的清單' +
            (prog.total ? " " + prog.done + "/" + prog.total : "") +
            " " + (ui.openListId === s.id ? "▴" : "▾") + "</button>";
          if (s.fixed) html += '<span class="badge-fixed">不可提早離開</span>';
          if (skipped) html += '<span class="badge-skip">已略過</span>';
          if (s.custom) html += '<span class="badge-fixed badge-custom">自訂景點</span>';
          if (sc.isMoved) html += '<span class="badge-moved">移入本日</span>';
          if (s.deadlineMin != null && !s.fixed && !sc.isMoved)
            html += '<span class="badge-fixed badge-deadline">' + esc(deadlineBadge(s)) + "</span>";
          if (s.funpass)
            html += '<button type="button" class="badge-funpass" data-goto-info="1" aria-label="查看 FunPASS 適用範圍">' +
              esc(s.funpass) + "</button>";
          html += "</div></div>";
          html += '<h3 class="stop-title">' + (i + 1) + ". " + esc(s.title) +
            (myPhotosOf(s.id).length
              ? ' <span class="badge-fixed">我的照片 ' + myPhotosOf(s.id).length + " 張</span>"
              : "") + "</h3>";
          if (s.bufferAfterMin && !sc.isMoved)
            html += '<p class="small dim" style="margin:0.25rem 0 0">之後約 ' +
              s.bufferAfterMin + " 分可壓縮緩衝</p>";
          if (warnings[s.id]) html += '<p class="alert" role="alert">⚠ ' + esc(warnings[s.id]) + "</p>";
          html += renderVisitLine(s);
          html += renderStopActions(s);
          if (ui.openMoveId === s.id && canRescheduleStop(s)) html += renderMovePanel(s);
          if (ui.openDelayId === s.id) html += renderDelayPanel(s, delay, delayFromStop);
          if (ui.openListId === s.id) html += renderWishPanel(s);
          html += stopPhotos(s);
          var stopNote = effectiveNotesOf(s);
          var noteHasOv = hasCustomStopNote(s);
          var noteKey = "note-" + s.id;
          var noteIsExp = !!ui.noteExpanded[noteKey];
          var noteSimDis = ui.simEnabled ? " disabled" : "";
          if (stopNote) {
            html += '<div class="stop-notes-box">' +
              '<div class="stop-notes-head">' +
              '<span class="stop-notes-label">行程備註' +
              (noteHasOv ? ' <span class="stop-notes-tag">已編輯</span>' : "") + '</span>' +
              '<button type="button" class="wish-mini stop-note-edit-btn" data-note-edit="' + esc(s.id) + '"' + noteSimDis +
              ' aria-label="編輯行程備註：' + esc(s.title) + '">編輯備註</button></div>' +
              '<p class="notes stop-note-text' + (noteIsExp ? "" : " is-clamped") + '" data-note-text="' + esc(noteKey) + '">' + esc(stopNote) + "</p>" +
              '<button type="button" class="wish-expand-btn" data-note-expand="' + esc(noteKey) + '" aria-expanded="' + noteIsExp + '" hidden>' +
              (noteIsExp ? "收起 ▴" : "展開全文 ▾") + '</button></div>';
          } else {
            html += '<div class="stop-notes-empty">' +
              '<button type="button" class="wish-mini stop-note-edit-btn" data-note-edit="' + esc(s.id) + '"' + noteSimDis +
              ' aria-label="新增行程備註：' + esc(s.title) + '">+ 新增備註</button>' +
              (noteHasOv && s.notes
                ? '<button type="button" class="wish-mini" data-note-restore="' + esc(s.id) + '"' + noteSimDis + '>恢復原定說明</button>'
                : "") + '</div>';
          }
          if (s.title.indexOf("OTS 接駁點") >= 0) {
            var otsExp = !!ui.noteExpanded["ots-route"];
            html += '<div class="stop-notes-box">' +
              '<p class="notes stop-note-text' + (otsExp ? "" : " is-clamped") + '" data-note-text="ots-route">路線：① 國際線入境大廳前方自動門出去，向右轉一直直行。' +
              "② 朝國內線方向前進，中間會經過斑馬線，不用懷疑繼續前行。" +
              "③ 一路直行到國內線後，穿越左手邊人行道到 10A 巴士站，尋找 OTS 舉牌工作人員報到。正常步行約 7–10 分鐘。</p>" +
              '<button type="button" class="wish-expand-btn" data-note-expand="ots-route" aria-expanded="' + otsExp + '" hidden>' +
              (otsExp ? "收起 ▴" : "展開全文 ▾") + '</button></div>';
            html += infoImage("assets/ots-route.jpg", "OTS 租車取車路線（那霸機場一樓平面圖）",
              "OTS 取車路線圖：國際線入境後步行到 10A 巴士站的路線與照片");
          }
          if (s.parkMapcode && s.parkMapcode !== s.mapcode) {
            html += '<button type="button" class="mapcode" data-copy="' + esc(s.parkMapcode) +
              '" aria-label="複製停車場 MapCode ' + esc(s.parkMapcode) + '">' +
              '<span class="mc-label">停車場 MapCode（點按複製）</span>' +
              '<span class="mc-code mono">' + esc(s.parkMapcode) + "</span>" +
              (ui.copied === s.parkMapcode ? '<span class="mc-copied">已複製 ✓</span>' : "") +
              "</button>";
          }
          if (s.mapcode) {
            html += '<button type="button" class="mapcode" data-copy="' + esc(s.mapcode) +
              '" aria-label="複製 MapCode ' + esc(s.mapcode) + '">' +
              '<span class="mc-label">' +
              (s.mapcodeNote ? esc(s.mapcodeNote) + " " : "") +
              (s.parkMapcode === s.mapcode ? "停車場 MapCode" : "MapCode") +
              '（點按複製，輸入車機）</span>' +
              '<span class="mc-code mono">' + esc(s.mapcode) + "</span>" +
              (ui.copied === s.mapcode ? '<span class="mc-copied">已複製 ✓</span>' : "") +
              "</button>";
          }
            
          if (s.tel) {
            html += '<button type="button" class="mapcode" data-copy="' + esc(s.tel) +
              '" aria-label="複製電話 ' + esc(s.tel) + '">' +
              '<span class="mc-label">日本電話（可輸入車機，點按複製）</span>' +
              '<span class="mc-code tel-code mono">' + esc(s.tel) + "</span>" +
              (ui.copied === s.tel ? '<span class="mc-copied">已複製 ✓</span>' : "") +
              "</button>";
            html += '<div class="btnrow"><a class="btn" href="' + esc(telHref(s.tel)) +
              '" aria-label="撥打電話 ' + esc(s.tel) + '">撥打 ' + esc(s.tel) + "</a></div>";
            if (s.telNote) html += '<p class="mapcode-note">' + esc(s.telNote) + "</p>";
          }

          var meta = "";
          if (spent > 0) meta += "此站已花 " + jpy(spent) + expensesTwdText(store.expenses.filter(function (e) { return e.stopId === s.id; })) + "　";
          if (i < stops.length - 1)
            meta += "→ 下一站：" + segmentLabel(s, stops[i + 1]);
          if (meta) html += '<p class="stop-meta">' + esc(meta) + "</p>";
          html += renderMyPhotos(s);
          html += "</li>";
        });
        html += "</ol>";
        return html;
      }

      // Day-map selection: tapping a numbered pin (or its row below) opens a
      // popup with the stop's name, time, Google navigation and MapCode.
      // The popup is updated in place, never via render(), so the map keeps
      // its zoom/pan; ui.mapSelectedId only restores it after a re-render.
      var dayMapHandle = null;
      var dayMapStops = [];
      var mapLocWatchId = null;
      var mapLocCentered = false;

      function stopMapLocationWatch() {
        if (mapLocWatchId != null && navigator.geolocation) {
          try { navigator.geolocation.clearWatch(mapLocWatchId); } catch (e) {}
          mapLocWatchId = null;
        }
      }

      function syncMapLocUi() {
        var btn = document.getElementById("map-loc-btn");
        if (btn) {
          btn.setAttribute("aria-pressed", String(!!ui.mapLocActive));
          btn.setAttribute("aria-label", ui.mapLocActive ? "關閉顯示我的目前位置" : "在地圖上顯示我的目前位置");
          btn.className = "map-loc-btn" +
            (ui.mapLocActive ? (ui.mapLocBusy ? " busy" : " on") : "");
          btn.textContent = ui.mapLocActive
            ? (ui.mapLocBusy ? "◎ 定位中…" : "● 我的位置")
            : "◎ 我的位置";
        }
        var fitBtn = document.getElementById("map-fit-btn");
        if (fitBtn) fitBtn.hidden = !(ui.mapLocActive || ui.mapSelectedId != null);
        var errEl = document.getElementById("map-loc-err");
        if (errEl) {
          if (ui.mapLocErr) {
            errEl.textContent = ui.mapLocErr + "（點此關閉）";
            errEl.hidden = false;
          } else {
            errEl.textContent = "";
            errEl.hidden = true;
          }
        }
      }

      function applyMapUserFix(fix, shouldCenter) {
        if (!fix || fix.lat == null || fix.lng == null) return;
        ui.mapLocFix = fix;
        ui.mapLocBusy = false;
        ui.mapLocErr = null;
        if (dayMapHandle && dayMapHandle.setUserLocation) {
          dayMapHandle.setUserLocation(fix, { center: !!shouldCenter, animate: true });
        }
        if (shouldCenter) mapLocCentered = true;
        syncMapLocUi();
      }

      function startMapLocationWatch() {
        if (!ui.mapLocActive || ui.tab !== "map") return;
        if (store.geoEnabled && ui.geoLastFix && (Date.now() - ui.geoLastFix.at < 30000)) {
          applyMapUserFix(ui.geoLastFix, !mapLocCentered);
          return;
        }
        if (!navigator.geolocation) {
          ui.mapLocActive = false;
          ui.mapLocBusy = false;
          ui.mapLocErr = "此瀏覽器不支援定位功能。";
          syncMapLocUi();
          return;
        }
        ui.mapLocBusy = !ui.mapLocFix;
        ui.mapLocErr = null;
        syncMapLocUi();
        if (store.geoEnabled && geoWatchId != null) {
          navigator.geolocation.getCurrentPosition(
            function (pos) {
              if (!ui.mapLocActive || ui.tab !== "map") return;
              applyMapUserFix({
                lat: pos.coords.latitude, lng: pos.coords.longitude,
                acc: pos.coords.accuracy, at: pos.timestamp || Date.now()
              }, !mapLocCentered);
            },
            function (err) {
              if (!ui.mapLocActive) return;
              if (err && err.code === 1) {
                ui.mapLocActive = false;
                ui.mapLocBusy = false;
                ui.mapLocErr = "定位權限被拒絕，請在 Safari 網站設定允許位置存取。";
                if (dayMapHandle && dayMapHandle.setUserLocation) dayMapHandle.setUserLocation(null);
              } else if (!ui.mapLocFix) {
                ui.mapLocErr = "暫時抓不到位置（室內或訊號弱），持續嘗試中…";
              }
              syncMapLocUi();
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
          );
          return;
        }
        if (mapLocWatchId != null) return;
        mapLocWatchId = navigator.geolocation.watchPosition(
          function (pos) {
            if (!ui.mapLocActive || ui.tab !== "map") {
              stopMapLocationWatch();
              return;
            }
            applyMapUserFix({
              lat: pos.coords.latitude, lng: pos.coords.longitude,
              acc: pos.coords.accuracy, at: pos.timestamp || Date.now()
            }, !mapLocCentered);
          },
          function (err) {
            if (!ui.mapLocActive) return;
            if (err && err.code === 1) {
              stopMapLocationWatch();
              ui.mapLocActive = false;
              ui.mapLocBusy = false;
              ui.mapLocErr = "定位權限被拒絕，請在 Safari 網站設定允許位置存取。";
              if (dayMapHandle && dayMapHandle.setUserLocation) dayMapHandle.setUserLocation(null);
            } else if (!ui.mapLocFix) {
              ui.mapLocErr = "暫時抓不到位置（室內或訊號弱），持續嘗試中…";
            }
            syncMapLocUi();
          },
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
        );
      }

      function toggleMapLocation() {
        if (ui.mapLocActive) {
          stopMapLocationWatch();
          ui.mapLocActive = false;
          ui.mapLocBusy = false;
          ui.mapLocErr = null;
          mapLocCentered = false;
          if (dayMapHandle) {
            if (dayMapHandle.setUserLocation) dayMapHandle.setUserLocation(null);
            if (dayMapHandle.fitAll) dayMapHandle.fitAll(true);
          }
          syncMapLocUi();
        } else {
          ui.mapLocActive = true;
          ui.mapLocErr = null;
          mapLocCentered = false;
          startMapLocationWatch();
        }
      }

      function deactivateMapLocation() {
        stopMapLocationWatch();
        ui.mapLocActive = false;
        ui.mapLocBusy = false;
        ui.mapLocErr = null;
        mapLocCentered = false;
      }

      function plottedOf(stops) {
        var plotted = [];
        stops.forEach(function (s, i) {
          if (s.lat != null && s.lng != null)
            plotted.push({ label: (i + 1) + ". " + s.title, lat: s.lat, lng: s.lng, num: i + 1, stop: s });
        });
        return plotted;
      }

      function mapDetailHtml(s, num) {
        var sc = schedOf(s);
        var hasEnd = (s.endMin != null || sc.isMoved || s.custom || hasCustomDuration(s));
        var timePrefix = s.custom ? "推算時間 "
          : (sc.isMoved || sc.isReordered || sc.shiftStart !== 0 || sc.shiftEnd !== 0 || hasCustomDuration(s)) ? "調整時間 "
          : "原定時間 ";
        var html = '<div class="map-detail-head"><div style="flex:1;min-width:0">' +
          '<p class="map-detail-title"><span class="num-badge">' + num + "</span>" + esc(s.title) +
          (s.custom ? ' <span class="badge-fixed badge-custom">自訂景點</span>' : "") +
          (isSkipped(s) ? ' <span class="badge-skip">已略過</span>' : "") + "</p>" +
          '<p class="map-detail-time mono"><span>' + timePrefix + fmt(sc.start) +
          (hasEnd ? " – " + fmt(sc.end) : "") +
          (s.lat == null
            ? (s.custom ? "（未填座標，編輯此站補上即可標示）" : "（地圖未標示此站）")
            : (s.custom ? (" · 座標 " + s.lat + ", " + s.lng) : "")) + "</span>" +
          (s.fixed ? '<span class="badge-fixed">不可提早離開</span>' : "") +
          (s.deadlineMin != null && !sc.isMoved
            ? '<span class="badge-fixed badge-deadline">' +
              (s.fixed ? fmt(s.deadlineMin) + " 前集合" : esc(deadlineBadge(s))) + "</span>"
            : "") +
          (distFromMeKm(s) != null
            ? '<span class="badge-fixed">距你直線 ' + fmtKm(distFromMeKm(s)) + "</span>" : "") +
          "</p></div>" +
          '<button type="button" class="map-detail-close" data-map-close="1" aria-label="關閉站點資訊">✕</button></div>';
        var mapNote = effectiveNotesOf(s);
        var mapNoteKey = "map-" + s.id;
        var mapNoteExp = !!ui.noteExpanded[mapNoteKey];
        var mapNoteOv = hasCustomStopNote(s);
        var mapSimDis = ui.simEnabled ? " disabled" : "";
        if (mapNote) {
          html += '<div class="stop-notes-box map-notes-box">' +
            '<div class="stop-notes-head">' +
            '<span class="stop-notes-label">行程備註' +
            (mapNoteOv ? ' <span class="stop-notes-tag">已編輯</span>' : "") + '</span>' +
            '<button type="button" class="wish-mini stop-note-edit-btn" data-map-note-edit="' + esc(s.id) + '"' + mapSimDis +
            ' aria-label="編輯行程備註：' + esc(s.title) + '">編輯備註</button></div>' +
            '<p class="small stop-note-text' + (mapNoteExp ? "" : " is-clamped") +
            '" style="margin:0;line-height:1.65;white-space:pre-wrap" data-note-text="' + esc(mapNoteKey) + '">' + esc(mapNote) + "</p>" +
            '<button type="button" class="wish-expand-btn" data-note-expand="' + esc(mapNoteKey) +
            '" aria-expanded="' + mapNoteExp + '" hidden>' + (mapNoteExp ? "收起 ▴" : "展開全文 ▾") + '</button></div>';
        } else {
          html += '<div class="stop-notes-empty">' +
            '<button type="button" class="wish-mini stop-note-edit-btn" data-map-note-edit="' + esc(s.id) + '"' + mapSimDis +
            ' aria-label="新增行程備註：' + esc(s.title) + '">+ 新增備註</button></div>';
        }
        html += '<div class="btnrow"><a class="btn primary" href="' + esc(navUrl(s)) +
          '" target="_blank" rel="noopener noreferrer">Google 導航到此站</a>';
        if (s.tel)
          html += '<a class="btn" href="' + esc(telHref(s.tel)) +
            '" aria-label="撥打電話 ' + esc(s.tel) + '">撥打 ' + esc(s.tel) + "</a>";
        html += '<button type="button" class="btn" data-map-step="-1" aria-label="上一站">‹ 上一站</button>' +
          '<button type="button" class="btn" data-map-step="1" aria-label="下一站">下一站 ›</button></div>';
        function codeBlock(code, label) {
          return '<button type="button" class="mapcode" data-map-copy="' + esc(code) +
            '" aria-label="複製 ' + esc(label) + " " + esc(code) + '">' +
            '<span class="mc-label">' + esc(label) + "（點按複製，輸入車機）</span>" +
            '<span class="mc-code mono">' + esc(code) + "</span>" +
            (ui.copied === code ? '<span class="mc-copied">已複製 ✓</span>' : "") +
            "</button>";
        }
        if (s.mapcode)
          html += codeBlock(s.mapcode,
            (s.mapcodeNote ? s.mapcodeNote + " " : "") + "MapCode");
        if (s.parkMapcode && s.parkMapcode !== s.mapcode)
          html += codeBlock(s.parkMapcode, "停車場 MapCode");
        var nearby = dayMapStops.map(function (o, i) {
          return { stop: o, num: i + 1, km: distKm(s, o) };
        }).filter(function (x) {
          return x.stop.id !== s.id && x.km != null && x.km <= 2;
        });
        if (nearby.length) {
          html += '<p class="small dim" style="margin:0.75rem 0 0.25rem;font-weight:700">附近站點（標記重疊時點這裡切換）：</p>' +
            '<div class="btnrow" style="margin-top:0">';
          nearby.forEach(function (x) {
            html += '<button type="button" class="btn" data-map-nearby="' + esc(x.stop.id) +
              '" aria-label="切換到附近站點：' + esc(x.stop.title) + '">' +
              x.num + ". " + esc(x.stop.title) + " " + fmt(schedOf(x.stop).start) + "</button>";
          });
          html += "</div>";
        }
        return html;
      }

      function selectMapStop(stopId, opts) {
        opts = opts || {};
        ui.mapSelectedId = stopId;
        var detail = document.getElementById("map-detail");
        var rows = document.querySelectorAll("[data-map-row]");
        rows.forEach(function (row) {
          var li = row.closest("li");
          if (li) li.classList.toggle("map-selected", row.getAttribute("data-map-row") === String(stopId));
        });
        var fitBtn = document.getElementById("map-fit-btn");
        if (fitBtn) fitBtn.hidden = !(ui.mapLocActive || stopId != null);
        if (!detail) return;
        if (stopId == null) {
          detail.hidden = true;
          detail.innerHTML = "";
          return;
        }
        var num = 0, stop = null;
        dayMapStops.forEach(function (s, i) { if (s.id === stopId) { stop = s; num = i + 1; } });
        if (!stop) { detail.hidden = true; detail.innerHTML = ""; return; }
        detail.innerHTML = mapDetailHtml(stop, num);
        detail.hidden = false;
        syncNoteTextClamps();
        if (opts.scrollToMap) {
          var wrap = document.getElementById("day-map-wrap");
          if (wrap) wrap.scrollIntoView({ block: "nearest" });
        }
      }

      function renderMap(stops) {
        dayMapStops = stops;
        var html = '<section class="card" aria-label="本日行程點位置">';
        html += '<h2>本日行程點位置</h2>';
        html += helpDetails("map-how", "地圖說明",
          '<p>編號依行程順序；標記重疊時，點下方清單或站點資訊裡的「附近站點」也可切換。點地圖右上角「我的位置」可即時顯示目前定位並置中，再點一次即關閉並回到本日行程全覽（不影響「管理」分頁的自動打卡設定）。座標為地點約略位置，導航請用每站的 Google 導航或 MapCode。</p>');
        var selected = null, selectedNum = 0;
        stops.forEach(function (s, i) {
          if (s.id === ui.mapSelectedId) { selected = s; selectedNum = i + 1; }
        });
        if (!ui.mapFailed) {
          var locBtnCls = "map-loc-btn" + (ui.mapLocActive ? (ui.mapLocBusy ? " busy" : " on") : "");
          var locBtnTxt = ui.mapLocActive ? (ui.mapLocBusy ? "◎ 定位中…" : "● 我的位置") : "◎ 我的位置";
          html += '<div class="map-wrap" id="day-map-wrap">' +
            '<div class="map-box" id="day-map" aria-label="本日行程地圖"></div>' +
            '<div class="map-controls" id="map-controls">' +
            '<button type="button" class="' + locBtnCls + '" id="map-loc-btn" aria-pressed="' + (!!ui.mapLocActive) +
            '" aria-label="' + (ui.mapLocActive ? "關閉顯示我的目前位置" : "在地圖上顯示我的目前位置") + '">' + locBtnTxt + "</button>" +
            '<button type="button" class="map-fit-btn" id="map-fit-btn" aria-label="縮放回本日全部行程點"' +
            ((ui.mapLocActive || selected) ? "" : " hidden") + ">回行程</button>" +
            '<p class="map-loc-err" id="map-loc-err" role="alert"' +
            (ui.mapLocErr ? "" : " hidden") + ">" + (ui.mapLocErr ? esc(ui.mapLocErr) + "（點此關閉）" : "") + "</p>" +
            "</div></div>" +
            '<div class="map-detail static" id="map-detail" aria-live="polite"' +
            (selected ? "" : " hidden") + ">" +
            (selected ? mapDetailHtml(selected, selectedNum) : "") + "</div>";
        } else {
          html += '<figure class="map-fallback" style="margin:0.75rem 0 0">' +
            '<img src="assets/okinawa-map.png" alt="沖繩地圖，標示主要行程點約略位置" width="800" height="600">' +
            '<figcaption class="tiny dim" style="margin-top:0.25rem">互動地圖無法載入，顯示沖繩總覽圖。 ' +
            '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style="color:inherit">© OpenStreetMap contributors</a>' +
            "</figcaption></figure>" +
            '<div class="map-detail static" id="map-detail" aria-live="polite"' +
            (selected ? "" : " hidden") + ">" +
            (selected ? mapDetailHtml(selected, selectedNum) : "") + "</div>";
        }
        html += "</section>";
        html += '<ol class="map-list">';
        stops.forEach(function (s, i) {
          html += '<li class="card' + (s.id === ui.mapSelectedId ? " map-selected" : "") +
            '" style="padding:0.75rem">' +
            '<button type="button" class="map-row-btn" data-map-row="' + s.id +
            '" aria-label="在地圖上選取第 ' + (i + 1) + " 站：" + esc(s.title) + '">' +
            '<span style="font-weight:600"><span class="num-badge">' + (i + 1) + "</span>" + esc(s.title) +
            (s.custom ? ' <span class="badge-fixed badge-custom" style="margin-left:0.35rem">自訂景點</span>' : "") +
            (isSkipped(s) ? ' <span class="badge-skip">已略過</span>' : "") +
            '<span class="mono small dim" style="margin-left:0.5rem">' + fmt(schedOf(s).start) + "</span>" +
            (s.lat == null ? '<span class="tiny dim" style="margin-left:0.5rem">（地圖未標示）</span>' : "") +
            (distFromMeKm(s) != null
              ? '<span class="badge-fixed" style="margin-left:0.5rem">距你直線 ' +
                fmtKm(distFromMeKm(s)) + "</span>" : "") +
            '<span class="tiny dim" style="margin-left:0.5rem">' +
            (s.id === ui.mapSelectedId ? "已選取 ↑" : "點看資訊") + "</span>" +
            "</span></button>";
          if (i < stops.length - 1)
            html += '<p class="travel-line">↓ 到下一站：' + esc(segmentLabel(s, stops[i + 1])) + "</p>";
          html += "</li>";
        });
        html += "</ol>";
        return html;
      }

      function mountDayMap(stops) {
        dayMapHandle = null;
        var el = document.getElementById("day-map");
        if (!el || ui.mapFailed) return;
        var plotted = plottedOf(stops);
        var fail = function () {
          if (!ui.mapFailed) { ui.mapFailed = true; render(); }
        };
        // Reliable pin taps on touch screens: the map control only reports
        // pin selection from a DOM click, and on iPhone the map's own touch
        // gesture handling swallows the synthesized click after a tap, so
        // tapping a numbered circle did nothing. Listen ourselves in the
        // capture phase (before the map canvas handlers) for touchend /
        // pointerup / click on a pin, and select the stop directly. A tap
        // that moved is a map drag, not a selection, and is left alone.
        var pinTapStarts = { touch: null, pointer: null };
        var lastPinTap = { index: -1, at: 0 };
        function pinIndexOf(target) {
          var pin = target && target.closest ? target.closest("[data-map-pin]") : null;
          // No el.contains check: selecting re-renders the pin, detaching
          // the original touch target before touchend/click arrive.
          if (!pin) return null;
          var index = Number(pin.getAttribute("data-map-pin"));
          return plotted[index] ? index : null;
        }
        function choosePin(index) {
          var now = Date.now();
          if (lastPinTap.index === index && now - lastPinTap.at < 800) return;
          lastPinTap = { index: index, at: now };
          if (dayMapHandle) dayMapHandle.selectPlace(index);
          selectMapStop(plotted[index].stop.id);
        }
        function tapStart(slot, index, x, y, id) {
          pinTapStarts[slot] = index == null ? null
            : { index: index, x: x, y: y, id: id, at: Date.now() };
        }
        function tapEnd(slot, index, x, y, id) {
          var start = pinTapStarts[slot];
          pinTapStarts[slot] = null;
          if (!start || index == null || index !== start.index) return false;
          if (id != null && start.id != null && id !== start.id) return false;
          if (Date.now() - start.at > 1000) return false;
          var dx = x - start.x, dy = y - start.y;
          if (dx * dx + dy * dy > 14 * 14) return false;
          choosePin(index);
          return true;
        }
        el.addEventListener("touchstart", function (ev) {
          if (ev.touches.length !== 1) { pinTapStarts.touch = null; return; }
          var t = ev.touches[0];
          tapStart("touch", pinIndexOf(ev.target), t.clientX, t.clientY, t.identifier);
        }, { capture: true, passive: true });
        el.addEventListener("touchend", function (ev) {
          var t = ev.changedTouches && ev.changedTouches[0];
          if (!t) return;
          if (tapEnd("touch", pinIndexOf(ev.target), t.clientX, t.clientY, t.identifier)) {
            // Swallow the tap so the map does not also treat it as a
            // background tap (which would clear the selection) or zoom.
            ev.preventDefault();
            ev.stopPropagation();
          }
        }, { capture: true, passive: false });
        el.addEventListener("touchcancel", function () { pinTapStarts.touch = null; },
          { capture: true, passive: true });
        el.addEventListener("pointerdown", function (ev) {
          tapStart("pointer", pinIndexOf(ev.target), ev.clientX, ev.clientY, ev.pointerId);
        }, true);
        el.addEventListener("pointerup", function (ev) {
          tapEnd("pointer", pinIndexOf(ev.target), ev.clientX, ev.clientY, ev.pointerId);
        }, true);
        el.addEventListener("click", function (ev) {
          var index = pinIndexOf(ev.target);
          if (index == null) return;
          choosePin(index);
          ev.stopPropagation();
        }, true);
        el.addEventListener("keydown", function (ev) {
          if (ev.key !== "Enter" && ev.key !== " ") return;
          var index = pinIndexOf(ev.target);
          if (index == null) return;
          ev.preventDefault();
          choosePin(index);
        }, true);
        try {
          if (!window.OkinawaMap || !window.OkinawaMap.mountDayMap) { fail(); return; }
          dayMapHandle = window.OkinawaMap.mountDayMap(el, {
            places: plotted,
            onSelectPlace: function (index) {
              selectMapStop(index == null ? null : plotted[index].stop.id);
            }
          }, fail);
          // Restore the selected pin after a re-render (day/tab switch back).
          if (dayMapHandle && ui.mapSelectedId != null) {
            for (var i = 0; i < plotted.length; i++) {
              if (plotted[i].stop.id === ui.mapSelectedId) { dayMapHandle.selectPlace(i); break; }
            }
          }
          // Keep user location dot visible across day switches without stealing focus from the new day's stops.
          if (dayMapHandle && ui.mapLocActive) {
            mapLocCentered = true;
            if (ui.mapLocFix && dayMapHandle.setUserLocation) {
              dayMapHandle.setUserLocation(ui.mapLocFix, { center: false });
            }
            startMapLocationWatch();
          }
        } catch (e) { fail(); }
      }

      function taxFreeResultHtml(n, mode, rate) {
        if (!(n > 0))
          return '<p class="small dim" style="margin:0.5rem 0 0">在上方金額欄輸入同一家店今天的購物總額，立即看是否滿 \u00a55,000 門檻、退稅後實付多少。</p>';
        var excl = mode === "excl" ? n : n / 1.1;
        var incl = mode === "excl" ? n * 1.1 : n;
        var tax = incl - excl;
        var ok = excl >= 5000;
        var twd = function (v) {
          return rate != null ? "（\u2248 NT$" + Math.round(v * rate).toLocaleString() + "）" : "";
        };
        var h = '<p class="mono" style="font-size:1.1rem;font-weight:700;margin:0.5rem 0 0">' +
          (ok ? "\u2713 已達門檻" : "\u2717 未達門檻") +
          "：未稅 " + jpy(Math.round(excl)) + twd(excl) + "</p>";
        if (!ok) {
          h += '<p class="small" style="margin:0.25rem 0 0">還差未稅 ' + jpy(Math.ceil(5000 - excl)) +
            "（含稅約 " + jpy(Math.ceil(5500 - incl)) + "）才滿 \u00a55,000。</p>";
          h += '<p class="small" style="margin:0.25rem 0 0;line-height:1.7">未達門檻，含消費稅 ' +
            jpy(Math.round(tax)) + " 不可退・預估退稅 " + jpy(0) +
            "・實付含稅價 " + jpy(Math.round(incl)) + twd(incl) + "</p>";
        } else {
          h += '<p class="small" style="margin:0.25rem 0 0;line-height:1.7">含稅價 ' + jpy(Math.round(incl)) + twd(incl) +
            "・預估退稅約 " + jpy(Math.round(tax)) + twd(tax) +
            "・退稅後實付約 " + jpy(Math.round(excl)) + twd(excl) + "</p>";
        }
        return h;
      }

      function taxModeLabel(mode) { return mode === "excl" ? "未稅" : "含稅"; }
      function expenseTaxSummary(e) {
        if (!e) return "含稅";
        if (e.origExclJpy && (e.taxRatePct === 8 || e.taxRatePct === 10))
          return "含稅（未稅 " + jpy(e.origExclJpy) + " +" + e.taxRatePct + "%）";
        return taxModeLabel(e.taxMode);
      }
      // Smart default rate when 「未稅」 is active and user hasn't picked one manually:
      // 購物 >= ¥5,000 defaults to "0" (tax-free net paid); otherwise "10" (+10% tax).
      function effectiveExclTaxRate(n, category) {
        if (ui.exclTaxUserSet) return ui.exclTaxRate || "10";
        if (category === "購物" && n >= 5000) return "0";
        return "10";
      }
      // Single source of truth for the final JPY amount recorded into store.expenses
      // and displayed on both the live conversion line and the main submit button.
      function calcExpensePayable(rawAmount, mode, category) {
        var n = Number(rawAmount);
        var valid = Number.isFinite(n) && n > 0;
        var base = valid ? Math.round(n) : 0;
        var rateKey = mode === "excl" ? effectiveExclTaxRate(n, category) : "incl";
        if (!valid) {
          var emptyStatus = mode === "excl"
            ? (rateKey === "10" ? "未稅價將自動加 10% 消費稅入帳"
              : rateKey === "8" ? "未稅價將自動加 8% 消費稅入帳"
              : "以未稅原值（不加稅／免稅）入帳")
            : "以「含稅」實付金額記錄";
          return {
            valid: false, raw: 0, finalJpy: 0, taxJpy: 0, rateKey: rateKey,
            saveTaxMode: mode === "excl" && rateKey === "0" ? "excl" : "incl",
            origExclJpy: null, taxRatePct: null,
            btnSuffix: "", statusText: emptyStatus
          };
        }
        if (mode === "excl") {
          if (rateKey === "10" || rateKey === "8") {
            var pct = Number(rateKey);
            var gross = Math.round(n * (1 + pct / 100));
            var tax = gross - base;
            return {
              valid: true, raw: base, finalJpy: gross, taxJpy: tax, rateKey: rateKey,
              saveTaxMode: "incl", origExclJpy: base, taxRatePct: pct,
              btnSuffix: " " + jpy(gross) + "（含 " + pct + "% 稅）",
              statusText: "由未稅 " + jpy(base) + " 加 " + pct + "% 消費稅（+" + jpy(tax) + "）換算"
            };
          }
          var isDutyFree = category === "購物" && n >= 5000;
          return {
            valid: true, raw: base, finalJpy: base, taxJpy: 0, rateKey: "0",
            saveTaxMode: "excl", origExclJpy: null, taxRatePct: null,
            btnSuffix: " " + jpy(base) + (isDutyFree ? "（免稅實付）" : "（未稅原值）"),
            statusText: isDutyFree
              ? "已滿 ¥5,000 免稅門檻，以退稅後實付（未稅）記錄"
              : "以「未稅（不加稅）」原值記錄"
          };
        }
        return {
          valid: true, raw: base, finalJpy: base, taxJpy: 0, rateKey: "incl",
          saveTaxMode: "incl", origExclJpy: null, taxRatePct: null,
          btnSuffix: " " + jpy(base) + "（含稅）",
          statusText: "以「含稅」實付金額記錄"
        };
      }

      function taxConversionActive(n, mode) {
        var c = ui.taxConversion;
        return !!(c && n === c.toAmount && mode === c.toMode);
      }
      function clearTaxConversion() {
        ui.taxConversion = null;
        ui.taxFreeNotice = null;
      }

      // Only needed for 「含稅」 >= ¥5,500 when user wants to record the net-of-refund
      // tax-free amount instead; 「未稅」 already converts directly via the rate bar.
      function taxFreeApplyAmount(n, mode) {
        if (!(n > 0)) return null;
        if (mode === "incl") {
          var excl = Math.round(n / 1.1);
          return excl >= 5000 ? { amount: excl, mode: "excl" } : null;
        }
        return null;
      }

      function taxFreeApplyState(n, mode) {
        if (taxConversionActive(n, mode)) {
          var c = ui.taxConversion;
          return {
            btn: null,
            applied: true,
            note: "\u2713 已改為退稅後實付（未稅）" + jpy(c.toAmount) +
              "（不加稅）。確認後直接按下方「記帳」即可；切回「含稅」會還原原金額 " +
              jpy(Math.round(c.fromAmount)) + "。"
          };
        }
        var notice = ui.taxFreeNotice ? ui.taxFreeNotice + " " : "";
        if (!(n > 0))
          return { btn: null, note: ui.taxFreeNotice || "", applied: !!ui.taxFreeNotice };
        if (mode === "excl") {
          var pay = calcExpensePayable(n, mode, ui.expCategory);
          return {
            btn: null,
            applied: false,
            note: notice + "下方「記帳」按鈕將直接存入實付金額 " + jpy(pay.finalJpy) +
              "（" + pay.statusText + "），不需額外改金額。"
          };
        }
        var conv = taxFreeApplyAmount(n, mode);
        if (conv != null)
          return {
            btn: "改以退稅後實付 " + jpy(conv.amount) + " 記帳",
            note: notice + "若此筆會辦退稅，點上方按鈕把金額切為退稅後實付 " + jpy(conv.amount) +
              "（不加稅）；不按則照實付含稅價 " + jpy(Math.round(n)) + " 記帳。",
            applied: !!ui.taxFreeNotice
          };
        return {
          btn: null,
          note: notice + "未達門檻不能退稅，上方已是實付含稅價，直接按下方「記帳」即可。",
          applied: !!ui.taxFreeNotice
        };
      }

      // ---- 備份 tab (MVP architecture): capacity + export + restore ----
      // Everything storage-related lives here only; 記帳 keeps entry/detail
      // and 資訊 keeps reference info.
      function renderBackup() {
        var html = '<div class="stack">';
        html += renderStorageCapacity();
        html += '<section class="card" aria-label="備份匯出"><h2>備份匯出</h2>';
        html += '<p class="small dim" style="margin:0.25rem 0 0">行程 ' +
          formatStopCountText(STOPS.length, (store.customStops || []).length, (store.pocket || []).length) +
          " · 記帳 " + store.expenses.length + " 筆 · 清單 " + checklistItemCount() +
          " 項（照片 " + checklistPhotoCount() + " 張）· 實際時間 " + actualStopCount() +
          " 站 · 我的照片 " + myPhotoCount(null) + " 張</p>";

        html += '<div class="btnrow">' +
          '<button type="button" class="btn primary" data-export="zip"' +
          (ui.exportBusy ? " disabled" : "") + ">" +
          (ui.exportBusy ? "打包中…" : "匯出完整備份 ZIP") + "</button></div>";
        html += helpDetails("backup-other-formats", "其他格式（JSON／CSV／純文字）",
          '<p>日常備份建議直接用上方的「完整備份 ZIP」；以下格式供試算表檢視或純文字備忘錄留存：</p>' +
          '<div class="btnrow">' +
          '<button type="button" class="btn" data-export="json"' +
          (ui.exportBusy ? " disabled" : "") + ">匯出 JSON</button>" +
          '<button type="button" class="btn" data-export="copy"' +
          (ui.exportBusy ? " disabled" : "") + ">複製備份文字</button>" +
          '<button type="button" class="btn" data-export="combined-csv"' +
          (ui.exportBusy ? " disabled" : "") + ">合併 CSV</button>" +
          '<button type="button" class="btn" data-export="expenses-csv"' +
          (ui.exportBusy ? " disabled" : "") + ">記帳 CSV</button>" +
          '<button type="button" class="btn" data-export="itinerary-csv"' +
          (ui.exportBusy ? " disabled" : "") + ">行程 CSV</button>" +
          '<button type="button" class="btn" data-export="checklist-csv"' +
          (ui.exportBusy ? " disabled" : "") + ">清單 CSV</button></div>");
        html += helpDetails("backup-format", "備份內容與儲存步驟說明",
          '<p>完整 ZIP 可在下方「從備份還原」直接選來還原，不必先解壓。ZIP 內含 backup.json（含自訂景點與座標、站點備註修改、改期調序、停留分鐘、待排口袋、判定半徑、實際抵達／離開時間、清單文字與清單照片，以及每站「我的照片」）、expenses.csv、itinerary.csv、checklist.csv 與照片檔。JSON 與備份文字同樣包含完整資料與照片，但照片多時檔案較大，保險副本仍建議使用 ZIP。</p>' +
          '<p>iPhone 請按「分享／儲存備份檔」，在分享選單選「儲存到檔案」，完成後才記錄上次備份。若分享選單打不開，改按紅色「在新分頁開啟備份檔」，在新分頁用 Safari 分享選「儲存到檔案」（或長按選「下載連結的檔案」），回本頁按「我已確認存好了」才記錄；或按「複製備份文字」把完整備份貼到備忘錄，之後用下方「貼上備份文字還原」救回。</p>');
        if (ui.exportBusy)
          html += '<p class="small" style="margin:0.75rem 0 0;font-weight:700" aria-live="polite">正在產生檔案，請稍候…完成後會出現檔案名稱、大小與「分享／儲存」按鈕。</p>';
        if (ui.pendingExport && ui.pendingExport.kind !== "video")
          html += renderPendingExport();
        html += renderBackupText();
        if (ui.exportMsg) html += '<p class="small" style="font-weight:600;margin:0.5rem 0 0" role="status">' + esc(ui.exportMsg) + "</p>";
        html += "</section>";
        html += '<section class="card" aria-label="備份還原"><h2>從備份還原</h2>';
        html += helpDetails("restore-how", "還原說明",
          '<p>選檔後會先顯示備份內容筆數，確認後才覆蓋目前資料。還原範圍：自訂景點與座標、站點備註修改、改期調序、停留分鐘、待排口袋、記帳、延誤調整、每站的「我的清單」（文字＋清單照片）、判定半徑、實際抵達／離開時間與「我的照片」。行程內容以目前版本為準。還原會回到備份當下的狀態，備份之後新增的內容不在備份裡、會被取代，所以重要變更後請重新匯出備份。若備份檔不含照片或有缺漏，目前手機上的「我的照片」會保留或合併，不會被清空。</p>');
        html += '<div class="btnrow"><label class="btn" for="import-file" style="cursor:pointer">選擇備份檔（ZIP或JSON）</label></div>' +
          '<input type="file" id="import-file" accept=".zip,.json,application/zip,application/x-zip-compressed,application/json" aria-label="備份檔（ZIP或JSON）" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none">';
        html += helpDetails("restore-paste", "貼上備份文字還原",
          '<p>備份是貼在備忘錄裡的文字時用這裡：把整段備份文字複製回來、貼到下方框框，按「讀取貼上的備份」，一樣會先顯示筆數、確認後才覆蓋。</p>' +
          '<textarea class="input" id="import-paste" rows="5" aria-label="貼上備份文字" ' +
          'placeholder="長按這裡選「貼上」" style="font-size:0.75rem;line-height:1.5;word-break:break-all">' +
          esc(ui.importPasteText) + "</textarea>" +
          '<div class="btnrow"><button type="button" class="btn" data-import-paste="1">讀取貼上的備份</button></div>');
        if (ui.pendingImport) {
          var ps = ui.pendingImport.summary;
          html += '<div class="geo-notice" role="alertdialog" aria-label="確認匯入覆寫">' +
            "<strong>已讀取" +
            (ui.pendingImport.sourceKind === "zip" ? "完整備份 ZIP" : "備份 JSON") +
            (ui.pendingImport.fileName ? "：" + esc(ui.pendingImport.fileName) : "") +
            (ps.exportedAt ? "（備份時間 " + esc(fmtBackupTime(Date.parse(ps.exportedAt))) + "）" : "") +
            "</strong><ul style=\"margin:0.5rem 0 0;padding-left:1.25rem\">" +
            "<li>行程 " + formatStopCountText(STOPS.length, ps.customStops || 0, ps.pocket || 0) +
            (ps.stopNotes ? "（含自訂備註 " + ps.stopNotes + " 站）" : "") +
            "，實際抵達／離開 " + ps.visits + " 站</li>" +
            "<li>記帳 " + ps.expenses + " 筆（目前 " + store.expenses.length + " 筆）</li>" +
            "<li>我的清單 " + ps.wishlist + " 項（清單照片 " + (ps.checklistPhotos || 0) +
            " 張；目前 " + checklistItemCount() + " 項）</li>" +
            "<li>" + (ui.pendingImport.photosMode === "keep"
              ? "我的照片：這份備份不含照片檔案，目前 " + myPhotoCount(null) + " 張保留"
              : ui.pendingImport.photosMode === "merge"
                ? "我的照片 " + (ps.myPhotos || 0) + " 張，將與目前 " +
                  myPhotoCount(null) + " 張合併保留（備份不完整，不刪除目前照片）"
                : "我的照片 " + (ps.myPhotos || 0) + " 張，將取代目前 " +
                  myPhotoCount(null) + " 張") + "</li></ul>" +
            ((ui.pendingImport.warnings || []).length
              ? '<br><strong>⚠ ' + ui.pendingImport.warnings.map(esc).join('<br>⚠ ') + "</strong>"
              : "") +
            (function () {
              var sd = ui.pendingImport.storeData || {};
              var texts = (sd.expenses || []).map(function (e) { return e && e.note; });
              Object.keys(sd.wishlist || {}).forEach(function (k) {
                (sd.wishlist[k] || []).forEach(function (w) { texts.push(w && w.text); });
              });
              (sd.myPhotos || []).forEach(function (p) { texts.push(p && p.caption); });
              (sd.customStops || []).forEach(function (cs) { if (cs) { texts.push(cs.title); texts.push(cs.notes); } });
              Object.keys(sd.stopNotes || {}).forEach(function (k) { texts.push(sd.stopNotes[k]); });
              var labels = sensitiveLabelsIn(texts);
              return labels.length
                ? '<br><strong>⚠ 備份內容含疑似敏感資料（' + esc(labels.join("、")) +
                  "），匯入後會存在這支手機；請確認這份備份不要外流。</strong>"
                : "";
            })() +
            '<p style="margin:0.5rem 0 0">確定要以這份備份取代目前資料嗎？備份之後新增的內容不在備份裡，會被取代。</p>' +
            '<div class="btnrow"><button type="button" class="btn warn-btn" data-import-confirm="1">' +
            (ui.pendingImport.photosMode === "keep"
              ? "確定還原（取代目前記帳與清單）"
              : "確定還原（取代目前記帳、清單與照片）") + "</button>" +
            '<button type="button" class="btn" data-import-cancel="1">取消</button></div></div>';
        }
        if (ui.importMsg) html += '<p class="small" style="font-weight:600;margin:0.5rem 0 0" role="status">' + esc(ui.importMsg) + "</p>";
        html += "</section>";
        if ((store.myPhotos || []).length) {
          html += '<section class="card" aria-label="逐張下載我的照片"><h2>逐張下載我的照片</h2><ul class="settle-list">';
          store.myPhotos.forEach(function (p, i) {
            var stop = stopById(p.stopId);
            var entry = wishPhotoCache[p.photoId];
            html += "<li><span>" + esc(stop ? dayLabel(stop.day) + " " + stop.title : "照片") +
              (p.caption ? " · " + esc(p.caption) : "") + "</span>" +
              (entry && entry.full
                ? '<a class="btn" href="' + esc(entry.full) + '" download="okinawa-photo-' +
                  (i + 1) + '.jpg" aria-label="下載照片：' +
                  esc((stop && stop.title) || "") + " " + esc(p.caption || "") + '">下載</a>'
                : '<span class="small dim">載入中</span>') + "</li>";
          });
          html += "</ul></section>";
        }

        // Geolocation control (single unified place)
        html += renderGeoCard();

        // Simulation / rehearsal mode (moved from 資訊)
        html += '<section class="card" aria-label="模擬模式">';
        html += '<details class="help-details sun-details" data-help-key="sim-section"' +
          (ui.helpOpen["sim-section"] ? " open" : "") +
          '><summary><h2>模擬模式（出發前演練）</h2>' +
          (ui.simEnabled ? '<span class="sim-on">模擬中</span>' : "") + "</summary>";
        html += '<p class="small dim" style="margin:0.4rem 0 0">出發前演練用；模擬記錄只存記憶體，與真實記錄完全分開。</p>';
        html += helpDetails("sim-how", "模擬演練說明",
          '<p>設定假想的日本時間後，「現在」頁與每站的「我到了／我離開了」按鈕會解鎖，延誤調整、略過此站與遲到紅字警示都能實際操作。' +
          '<strong>模擬記錄與真實記錄完全分開</strong>，重新整理頁面即清除；模擬中記帳、清單、照片、匯入與定位設定會暫停寫入。</p>');
        html += '<label class="field">假想日本時間<input class="input" type="datetime-local" id="sim-datetime" value="' +
          esc(ui.simInput) + '" aria-label="模擬日本時間"></label>';
        html += '<div class="btnrow">' +
          '<button type="button" class="btn" data-sim-preset="2027-04-13T10:00">4/13 10:00 古宇利</button>' +
          '<button type="button" class="btn" data-sim-preset="2027-04-14T14:35">4/14 14:35 玻璃船前</button>' +
          '<button type="button" class="btn" data-sim-preset="2027-04-16T09:30">4/16 09:30 首里城</button></div>';
        html += '<div class="btnrow">' +
          (ui.simEnabled
            ? '<button type="button" class="btn primary" data-sim-jump="1">套用上方時間（保留演練記錄）</button>' +
              '<button type="button" class="btn" data-sim-clear="1">清除模擬記錄並重設計時</button>' +
              '<button type="button" class="btn warn-btn" data-sim-exit="1">結束模擬，回到真實時間</button>'
            : '<button type="button" class="btn primary" data-sim-start="1">啟用模擬並到「現在」頁</button>') +
          "</div>";
        if (ui.simNotice) html += '<p class="small" style="font-weight:600;margin:0.5rem 0 0" role="status">' + esc(ui.simNotice) + "</p>";
        if (ui.simEnabled) {
          var simVisitCount = Object.keys(ui.simVisits).length;
          var simSkipCount = Object.keys(ui.simSkipped).length;
          var simOrderChanged = isDayOrderCustomFor(ui.simOrder);
          html += '<p class="small dim" style="margin:0.5rem 0 0">目前模擬時間 ' +
            esc(effectiveTodayStr()) + " " + jstTime(new Date(nowMs())) +
            "｜打卡 " + simVisitCount + " 站・略過 " + simSkipCount + " 站" +
            (simOrderChanged ? "・含改期／調序" : "") + "。</p>";
        }
        html += "</details></section>";

        // One-tap reset (collapsed by default to stay tidy and prevent accidental taps)
        var rc = resetCounts();
        var resetOpen = !!(ui.helpOpen["reset-section"] || ui.resetConfirmTrip ||
          ui.resetConfirmFull || ui.resetNotice || resetUndoSnapshot);
        html += '<section class="card" aria-label="一鍵恢復原狀">';
        html += '<details class="help-details sun-details" data-help-key="reset-section"' +
          (resetOpen ? " open" : "") + '><summary><h2>一鍵恢復原狀</h2>' +
          '<span class="sun-summary-meta">打卡 ' + rc.visits + " 站・延誤 " + rc.delayDays + " 天</span></summary>";
        html += helpDetails("reset-how", "恢復範圍說明",
          '<p>在一般模式按了「我到了／我離開了」、延誤順延或略過站點，不必逐站清除，在這裡一鍵回到原定行程。行程內容（站點、時間、MapCode、電話）與每站「我的照片」（目前 ' +
          rc.myPhotos + ' 張）永遠保留。</p>');
        html += '<p class="small" style="margin:0.5rem 0 0;font-weight:700" aria-live="polite">目前狀態：' +
          rc.visits + " 站有實際抵達／離開記錄、" + rc.delayDays + " 天有延誤、" +
          rc.skipped + " 站被略過；清單 " + rc.wishlist + " 項、記帳 " +
          rc.expenses + " 筆。</p>";
        html += '<div class="btnrow" style="flex-direction:column;align-items:stretch">' +
          '<button type="button" class="btn primary" data-reset-trip="1">一鍵恢復行程時間原狀（保留清單・記帳・照片）</button>' +
          '<button type="button" class="btn danger" data-reset-all="1">全部重置（含清單與記帳，照片保留）</button></div>';
        if (ui.resetNotice) html += '<p class="small" style="font-weight:600;margin:0.5rem 0 0" role="status">✓ ' + esc(ui.resetNotice) + "</p>";
        if (resetUndoSnapshot)
          html += '<div class="btnrow"><button type="button" class="btn" data-reset-undo="1">復原上次「恢復行程時間原狀」前的記錄（本次開啟期間有效）</button></div>';
        var resetScope = ui.resetConfirmTrip ? "schedule"
          : ui.resetConfirmFull ? "all" : null;
        if (resetScope) {
          var scheduleLines = [
            "清除全部站點的實際抵達／離開記錄（目前 " + rc.visits + " 站有記錄）",
            "清除全部延誤順延（目前 " + rc.delayDays + " 天有延誤），行程時間回到原定",
            "取消全部「略過此站」（目前 " + rc.skipped + " 站）與跨天調度／排序異動（" + (rc.reordered ? "目前有異動" : "目前無異動") + "）",
            "清除自動定位的首次發現／最後在範圍內與待確認提示，並結束模擬模式"
          ];
          html += '<div class="geo-notice" role="alertdialog" aria-label="' +
            (resetScope === "schedule" ? "恢復行程時間原狀？" : "全部重置？") + '">';
          if (ui.resetStep === 1) {
            html += "<strong>" + (resetScope === "schedule"
              ? "恢復行程時間原狀？" : "全部重置？") + "</strong><p style=\"margin:0.5rem 0 0\">將會：</p><ul style=\"margin:0.25rem 0 0;padding-left:1.25rem\">";
            scheduleLines.forEach(function (l) { html += "<li>" + esc(l) + "</li>"; });
            if (resetScope === "all") {
              html += "<li><strong>另外刪除全部「我的清單」項目（目前 " + rc.wishlist +
                " 項，含清單附的照片）</strong></li>";
              html += "<li><strong>另外刪除全部記帳（目前 " + rc.expenses + " 筆）</strong></li>";
            }
            html += "</ul><p style=\"margin:0.5rem 0 0\">" + (resetScope === "schedule"
              ? "保留：我的清單、記帳、每站照片、行程內容。"
              : "保留：每站「我的照片」與行程內容；清單附的照片會隨清單項目一起刪除。") + "</p>";
            html += '<p style="margin:0.5rem 0 0;font-weight:700">' + (resetScope === "schedule"
              ? "清除後，本次開啟期間可在本頁按「復原」把記錄放回來；關閉程式後就無法復原。若這些是真實旅程記錄，請先在上方「備份匯出」匯出備份再清除。"
              : "全部重置無法復原。若這些是真實旅程記錄，請先在上方「備份匯出」匯出備份再清除。") + "</p>";
            html += '<div class="btnrow"><button type="button" class="btn primary" data-reset-cancel="1">取消，不清除</button>' +
              '<button type="button" class="btn danger" data-reset-next="1">我了解，繼續</button></div>';
          } else {
            html += "<strong>最後確認</strong><p style=\"margin:0.5rem 0 0\">" +
              (resetScope === "schedule"
                ? "確定要清除 " + rc.visits + " 站實際抵達／離開、" + rc.delayDays +
                  " 天延誤與 " + rc.skipped + " 站略過標記，回到原定行程時間嗎？清單、記帳與照片保留。清除後本次開啟期間可復原。"
                : "確定要全部重置嗎？除了行程時間記錄，還會刪除清單 " + rc.wishlist +
                  " 項與記帳 " + rc.expenses + " 筆（每站照片保留）。此動作無法復原。") + "</p>";
            html += '<div class="btnrow"><button type="button" class="btn primary" data-reset-cancel="1">取消，不清除</button>' +
              '<button type="button" class="btn warn-btn" data-reset-confirm="1">' +
              (resetScope === "schedule" ? "確定恢復原狀" : "確定全部重置") + "</button></div>";
          }
          html += "</div>";
        }
        html += "</details></section>";

        // App install & safety notes (moved from 資訊)
        html += '<section class="card" aria-label="使用與安全說明"><h2>使用與安全說明</h2>';
        html += helpDetails("home-screen-steps", "放到主畫面與離線使用說明",
          '<ol class="info-list">' +
          '<li>用 iPhone Safari 開啟本頁網址。</li>' +
          '<li>點下方「分享」按鈕，選「加入主畫面」。</li>' +
          '<li>名稱改成「沖繩行程」，點「加入」。</li>' +
          '<li>之後點主畫面圖示開啟；資料存在這支手機，完全關閉重開仍在。</li>' +
          "</ol>" +
          '<p>離線：第一次連網開啟後，程式會把行程、照片與圖卡快取到手機，之後沒網路也能開啟（地圖底圖與匯率更新需要網路，離線時顯示快取或內建參考值）。請勿清除 Safari 網站資料，清除後本機清單、記帳與照片會消失；請定期在本頁匯出完整備份 ZIP 當保險。兩支手機的資料不互相同步，各存各的。</p>');
        html += helpDetails("sensitive-how", "敏感資料警示說明",
          '<p>在「我的清單」（含照片說明）、清單編輯與記帳備註輸入文字時，程式會檢查是否像 Email、電話、護照／身分證字號、信用卡號、訂位／預約代號，或敏感關鍵字旁邊的代碼；偵測到會跳出警示，你可以取消回去修改，或仍要儲存。價格、時間、MapCode 等一般旅遊數字不會觸發。</p>' +
          '<p>提醒：偵測是格式比對，可能誤判也可能漏掉，照片裡的文字更偵測不到。訂位代號、護照、電話、Email 等請不要存進本程式，改存 iPhone「備忘錄」上鎖或 Apple Wallet。</p>');
        html += "</section>";

        html += "</div>";
        return html;
      }

      // ---- 結算 tab (MVP architecture): whole-trip + per-day/category ----
      // Moved out of 記帳; tapping a day jumps to that day in 記帳.
      // 結算 — same fields as the MVP SettlementTab.
      function renderFootprint(grandTotal) {
        var records = [];
        var totalStayMin = 0;
        allStops().forEach(function (s) {
          var v = visitOf(s);
          if (!v || (!v.arrivedAt && !v.departedAt)) return;
          var ts = v.arrivedAt || v.departedAt;
          var actualDay = geoJstDay(ts);
          var stayMin = (v.arrivedAt && v.departedAt && v.departedAt >= v.arrivedAt)
            ? Math.round((v.departedAt - v.arrivedAt) / 60000) : null;
          if (stayMin != null) totalStayMin += stayMin;
          records.push({ stop: s, visit: v, ts: ts, actualDay: actualDay, stayMin: stayMin });
        });
        records.sort(function (a, b) { return a.ts - b.ts; });
        var html = "";
        html += '<section class="card" aria-label="旅程足跡總覽"><h2>' +
          (ui.simEnabled ? "模擬旅程足跡" : "旅程足跡回憶") + "</h2>";
        html += '<p class="small dim" style="margin:0.35rem 0 0;line-height:1.7">已打卡 <strong>' +
          records.length + " / " + STOPS.length + "</strong> 站" +
          (totalStayMin > 0 ? " · 累計停留 <strong>" + fmtDurationMin(totalStayMin) + "</strong>" : "") +
          " · 實拍照片 <strong>" + myPhotoCount(null) + "</strong> 張 · 全程花費 <strong class=\"mono\">" +
          jpy(grandTotal) + "</strong>" + esc(expensesTwdText(store.expenses)) + "</p>";
        if (!records.length) {
          html += '<p class="small dim" style="margin:0.65rem 0 0;line-height:1.7">還沒有打卡足跡。旅行中按下「我到了／我離開了」（或開啟自動定位）後，這裡會依<strong>實際走訪的日期與時間順序</strong>自動整理成專屬回憶時間軸（跨天臨機應變的站點也會照實際走訪日歸檔）。</p>';
          if (tripPhase().beforeTrip && !ui.simEnabled) {
            html += '<div class="btnrow"><button type="button" class="btn primary" data-open-sim="1">出發前模擬演練</button></div>';
          }
          html += "</section>";
          return html;
        }
        html += "</section>";
        var byDay = {}, dayKeys = [];
        records.forEach(function (r) {
          if (!byDay[r.actualDay]) { byDay[r.actualDay] = []; dayKeys.push(r.actualDay); }
          byDay[r.actualDay].push(r);
        });
        dayKeys.sort();
        dayKeys.forEach(function (dKey) {
          var list = byDay[dKey];
          var dInfo = DAYS.filter(function (x) { return x.day === dKey; })[0];
          var title = dInfo ? (dInfo.short + "（" + dInfo.label + "）") : dKey.slice(5).replace("-", "/");
          html += '<section class="card" aria-label="' + esc(title) + '足跡"><h2>' + esc(title) + "</h2>";
          html += '<ol class="footprint-list">';
          list.forEach(function (r) {
            var s = r.stop, v = r.visit;
            var timeStr = (v.arrivedAt ? jstTime(new Date(v.arrivedAt)) : "未記抵達") +
              " – " + (v.departedAt ? jstTime(new Date(v.departedAt)) : "停留中");
            var spent = stopTotal(s.id);
            var prog = wishProgress(s.id);
            var mPhotos = myPhotosOf(s.id);
            var thumbs = [];
            mPhotos.forEach(function (p) {
              var ph = wishPhotoCache[p.photoId];
              if (ph) thumbs.push({ src: ph.thumb || ph.full, full: ph.full, title: p.caption || s.title });
            });
            wishItems(s.id).forEach(function (w) {
              wishPhotoIdsOf(w).forEach(function (pid) {
                var ph = wishPhotoCache[pid];
                if (ph) thumbs.push({ src: ph.thumb || ph.full, full: ph.full, title: w.text || s.title });
              });
            });
            html += '<li class="footprint-item">';
            html += '<div class="footprint-top"><span class="mono footprint-time">' + esc(timeStr) + "</span>" +
              (r.stayMin != null ? '<span class="footprint-stay">停留 ' + fmtDurationMin(r.stayMin) + "</span>" : "") +
              (r.actualDay !== s.day ? '<span class="badge-moved">原定 ' + esc(s.day.slice(5).replace("-", "/")) + "</span>" : "") +
              "</div>";
            html += '<p class="footprint-title">' + esc(s.title) + "</p>";
            var metaParts = [];
            if (spent > 0) metaParts.push("花費 " + jpy(spent));
            if (prog.total > 0) metaParts.push("清單 " + prog.done + "/" + prog.total);
            if (thumbs.length > 0) metaParts.push("照片 " + thumbs.length + " 張");
            if (metaParts.length)
              html += '<p class="small dim" style="margin:0.2rem 0 0">' + esc(metaParts.join(" · ")) + "</p>";
            if (thumbs.length) {
              html += '<div class="footprint-thumbs">';
              thumbs.slice(0, 6).forEach(function (th) {
                html += '<button type="button" class="footprint-thumb-btn" data-zoom="' + esc(th.full) +
                  '" data-zoom-title="' + esc(th.title) + '" aria-label="放大照片：' + esc(th.title) + '">' +
                  '<img src="' + esc(th.src) + '" alt="' + esc(th.title) + '" loading="lazy"></button>';
              });
              html += "</div>";
            }
            html += "</li>";
          });
          html += "</ol></section>";
        });
        return html;
      }

      function renderSettle(grandTotal) {
        var visitedCount = STOPS.filter(function (s) { return hasVisitRecord(s); }).length;
        var html = '<div class="stack">';
        html += '<div class="settle-switch" role="tablist" aria-label="結算與足跡切換">' +
          '<button type="button" class="btn' + (ui.settleView !== "footprint" ? " primary" : "") +
          '" data-settle-view="money" role="tab" aria-selected="' + (ui.settleView !== "footprint") + '">花費結算</button>' +
          '<button type="button" class="btn' + (ui.settleView === "footprint" ? " primary" : "") +
          '" data-settle-view="footprint" role="tab" aria-selected="' + (ui.settleView === "footprint") +
          '">旅程足跡' + (visitedCount ? "（" + visitedCount + " 站）" : "") + "</button></div>";
        if (ui.settleView === "footprint") {
          html += renderFootprint(grandTotal) + "</div>";
          return html;
        }
        function catRows(list) {
          return CATEGORIES.map(function (c) {
            var items = list.filter(function (e) { return e.category === c; });
            return { name: c, items: items,
              sum: items.reduce(function (a, e) { return a + e.amountJpy; }, 0) };
          }).filter(function (x) { return x.sum > 0; })
            .sort(function (a, b) { return b.sum - a.sum; });
        }
        function rowsHtml(rows) {
          var html = '<ul class="settle-list">';
          rows.forEach(function (r) {
            html += '<li><span>' + esc(r.name) + '</span><span class="mono">' +
              jpy(r.sum) + esc(expensesTwdText(r.items)) + "</span></li>";
          });
          return html + "</ul>";
        }
        html += '<section class="card" aria-label="全程結算"><h2>全程結算</h2>';
        html += '<p class="amount mono" style="font-family:var(--font-round);font-size:1.9rem;font-weight:900;margin:0.35rem 0 0">' +
          jpy(grandTotal) + "</p>";
        html += '<p class="small dim" style="margin:0.25rem 0 0">' +
          (expensesTwdText(store.expenses).trim() ? esc(expensesTwdText(store.expenses).trim()) + " · " : "") +
          "共 " + store.expenses.length + " 筆記帳</p>";
        var grandCats = catRows(store.expenses);
        if (grandCats.length) html += rowsHtml(grandCats);
        html += "</section>";
        var daySums = DAYS.map(function (d) {
          return store.expenses.filter(function (e) { return e.day === d.day; })
            .reduce(function (a, e) { return a + e.amountJpy; }, 0);
        });
        var maxDay = Math.max.apply(null, daySums.concat([1]));
        DAYS.forEach(function (d, di) {
          var list = store.expenses.filter(function (e) { return e.day === d.day; });
          var sum = daySums[di];
          html += '<section class="card" aria-label="' + esc(d.short) + '結算">';
          html += '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.75rem">' +
            "<h2>" + esc(d.short) + "（" + esc(d.label) + "）</h2>" +
            '<p class="mono" style="margin:0;font-weight:800">' + jpy(sum) +
            esc(expensesTwdText(list)) + "</p></div>";
          html += '<div class="settle-bar" aria-hidden="true"><span style="display:block;height:100%;width:' +
            Math.round(sum / maxDay * 100) + '%"></span></div>';
          html += '<p class="small dim" style="margin:0.5rem 0 0">共 ' + list.length + " 筆記帳</p>";
          if (!list.length) {
            html += '<p class="small dim" style="margin:0.5rem 0 0">這天還沒有記帳。</p>';
          } else {
            html += rowsHtml(catRows(list));
            var dayStopIds = {};
            var stopRows = dayStops(d.day).map(function (st) {
              dayStopIds[st.id] = true;
              var items = list.filter(function (e) { return e.stopId === st.id; });
              return { name: st.title, items: items,
                sum: items.reduce(function (a, e) { return a + e.amountJpy; }, 0) };
            }).filter(function (x) { return x.sum > 0; });
            var extraStopIds = {};
            list.forEach(function (e) {
              if (e.stopId && !dayStopIds[e.stopId]) extraStopIds[e.stopId] = true;
            });
            Object.keys(extraStopIds).forEach(function (sid) {
              var st = stopById(sid);
              var items = list.filter(function (e) { return e.stopId === sid; });
              var sumExtra = items.reduce(function (a, e) { return a + e.amountJpy; }, 0);
              if (sumExtra > 0)
                stopRows.push({ name: st ? st.title : "其他行程點", items: items, sum: sumExtra });
            });
            var unassigned = list.filter(function (e) { return !e.stopId; });
            if (unassigned.length)
              stopRows.push({ name: "未指定行程點", items: unassigned,
                sum: unassigned.reduce(function (a, e) { return a + e.amountJpy; }, 0) });
            if (stopRows.length)
              html += '<p class="small dim" style="margin:0.75rem 0 0;font-weight:700">各行程點</p>' +
                rowsHtml(stopRows);
          }
          html += "</section>";
        });
        html += "</div>";
        return html;
      }

      function renderMoney(stops, dayExpenses, dayTotal, grandTotal) {
        var rate = currentRate();
        var html = '<div class="stack">';
        // Totals
        var dayPay = paymentTotals(dayExpenses);
        var grandPay = paymentTotals(store.expenses);
        html += '<section class="totals" aria-label="花費統計">';
        html += '<div class="card"><p class="small dim" style="margin:0">本日花費</p>' +
          '<p class="amount mono">' + jpy(dayTotal) + '</p><p class="small dim" style="margin:0">' +
          esc(expensesTwdText(dayExpenses)) + "</p>" +
          '<p class="small dim" style="margin:0">現金 ' + jpy(dayPay["現金"]) + "・刷卡 " + jpy(dayPay["刷卡"]) + "</p></div>";
        html += '<div class="card"><p class="small dim" style="margin:0">全程花費</p>' +
          '<p class="amount mono">' + jpy(grandTotal) + '</p><p class="small dim" style="margin:0">' +
          esc(expensesTwdText(store.expenses)) + "</p>" +
          '<p class="small dim" style="margin:0">現金 ' + jpy(grandPay["現金"]) + "・刷卡 " + jpy(grandPay["刷卡"]) + "</p></div>";
        html += "</section>";

        // Add / edit expense
        var editing = ui.editingExpenseId != null;
        html += '<section class="card' + (editing ? " exp-editing" : "") + '" aria-label="' +
          (editing ? "編輯記帳" : "新增記帳") + '"><h2>' +
          (editing ? "編輯這一筆" : "記一筆（" + ui.day.slice(5).replace("-", "/") + "）") + "</h2>";
        if (editing) html += '<p class="small dim" style="margin:0.25rem 0 0">修改金額、分類、付款方式、行程點或備註；鎖定匯率保留記帳當下的匯率。</p>';
        html += '<div class="grid2" style="margin-top:0.75rem;grid-template-columns:1.25fr 0.75fr">';
        // Tax-inclusive/exclusive is a property of the amount itself, so
        // the toggle sits beside the amount label and is always visible,
        // whether or not the tax-free panel below is open; the choice is
        // saved with the expense.
        html += '<div><div class="amount-label-row"><label for="exp-amount">金額（日圓）</label>' +
          '<span class="tax-toggle" role="group" aria-label="金額是含稅還是未稅">' +
          '<button type="button" data-taxfree-mode="incl" aria-pressed="' + (ui.taxFreeMode === "incl") + '">含稅</button>' +
          '<button type="button" data-taxfree-mode="excl" aria-pressed="' + (ui.taxFreeMode === "excl") + '">未稅</button>' +
          '</span></div>' +
          '<input class="input" id="exp-amount" type="number" inputmode="numeric" placeholder="例如 1500" value="' + esc(ui.expAmount) + '"></div>';
        html += '<label class="field"><span class="amount-label-row">分類</span><select class="input" id="exp-category">';
        CATEGORIES.forEach(function (c) {
          html += '<option value="' + esc(c) + '"' + (ui.expCategory === c ? " selected" : "") + ">" + esc(c) + "</option>";
        });
        html += "</select></label></div>";
        var amountNum = Number(ui.expAmount);
        var payInfo = calcExpensePayable(amountNum, ui.taxFreeMode, ui.expCategory);
        html += '<div class="tax-rate-bar" id="tax-rate-bar" role="group" aria-label="未稅金額稅率換算"' +
          (ui.taxFreeMode === "excl" ? "" : " hidden") + ">" +
          '<button type="button" class="tax-rate-btn" data-excl-rate="10" aria-pressed="' + (payInfo.rateKey === "10") + '">加 10% 稅</button>' +
          '<button type="button" class="tax-rate-btn" data-excl-rate="8" aria-pressed="' + (payInfo.rateKey === "8") + '">加 8% 稅（外帶／食品）</button>' +
          '<button type="button" class="tax-rate-btn" data-excl-rate="0" aria-pressed="' + (payInfo.rateKey === "0") + '">不加稅（免稅／原值）</button>' +
          "</div>";
        // Shopping conversion lives here, on the final payable amount to be recorded.
        html += '<p class="mono" id="exp-amount-result" aria-live="polite" style="font-size:1.25rem;font-weight:700;margin:0.5rem 0 0">' +
          (payInfo.valid && rate.rate != null
            ? (payInfo.taxJpy > 0 ? "實付 " : "") + jpy(payInfo.finalJpy) + " \u2248 NT$" + Math.round(payInfo.finalJpy * rate.rate).toLocaleString()
            : '<span class="small dim" style="font-weight:400">輸入日圓金額，即時換算台幣</span>') + "</p>";
        html += '<p class="small dim" style="margin:0.15rem 0 0">匯率 \u00a51 = NT$' + rate.rate.toFixed(4) +
          (ui.rateRefreshing ? "（更新中…）" : "") +
          ' · <span id="exp-tax-label">' + esc(payInfo.statusText) +
          (!ui.taxFreeOpen && ui.taxFreeNotice ? "（" + esc(ui.taxFreeNotice) + "）" : "") + "</span></p>";
        // Tax-free check, integrated into this form and sharing the amount
        // above (same-store same-day total). Collapsed by default so plain
        // entries stay short; choosing the \u8cfc\u7269 category opens it.
        html += '<div style="border-top:1px solid var(--border);margin-top:1rem;padding-top:0.75rem">';
        html += '<button type="button" class="btn" id="taxfree-toggle" aria-expanded="' + ui.taxFreeOpen +
          '" style="width:100%;text-align:left">免稅試算（未稅滿 \u00a55,000）' +
          '<span class="small dim" style="float:right">' + (ui.taxFreeOpen ? "收起 \u25b4" : "展開 \u25be") + "</span></button>";
        if (ui.taxFreeOpen) {
          html += '<p class="small dim" style="margin:0.5rem 0 0">消費稅 10% 商品：以上方金額為同一家店今天的購物總額試算門檻。若切到「未稅」，上方稅率列會直接幫你加稅並寫在最下方「記帳」按鈕上；還沒買也可先試算，不按「記帳」不會存入。</p>';
          html += '<div id="taxfree-result" aria-live="polite">' +
            taxFreeResultHtml(amountNum, ui.taxFreeMode, rate.rate) + "</div>";
          var applyState = taxFreeApplyState(amountNum, ui.taxFreeMode);
          html += '<button type="button" class="btn" id="taxfree-apply" style="margin-top:0.75rem' +
            (applyState.btn == null ? ";display:none" : "") + '">' +
            esc(applyState.btn || "") + "</button>";
          html += '<p id="taxfree-apply-note" aria-live="polite" class="' +
            (applyState.applied ? "taxfree-applied" : "small dim") +
            '" style="margin:0.5rem 0 0;line-height:1.6">' + esc(applyState.note) + "</p>";
          html += helpDetails("taxfree-rules", "免稅規則說明（2026 年 11 月新制）",
            '<p>規則簡述：同一家免稅店、同一天、未稅合計滿 \u00a55,000 才符合（一般商品與消耗品可合併計算）。2026 年 11 月起改為先付含稅價、出境時經海關確認後退稅：回程在那霸機場<strong>托運行李前</strong>先掃護照辦理，商品要隨身帶著備查，消耗品在出境前不要拆封使用。食品等 8% 稅率商品不在此試算內；實際退稅金額可能被店家／退稅公司收取手續費，以店家公告為準。</p>');
        }
        html += "</div>";
        html += '<label class="field">付款方式<select class="input" id="exp-payment">' +
          ["現金", "刷卡"].map(function (p) {
            return '<option value="' + p + '"' + (ui.expPayment === p ? " selected" : "") + ">" + p + "</option>";
          }).join("") + "</select></label>";
        html += '<label class="field">在哪個行程點花的（可不選）<select class="input" id="exp-stop">';
        html += '<option value="">不指定行程點</option>';
        stops.forEach(function (s) {
          var scM = schedOf(s);
          html += '<option value="' + s.id + '"' + (String(s.id) === ui.expStopId ? " selected" : "") + ">" +
            fmt(scM.start) + " " + esc(s.title) +
            (scM.isMoved ? "（原定 " + s.day.slice(5).replace("-", "/") + "）" : "") + "</option>";
        });
        html += "</select></label>";
        var expNoteCm = expNoteCountMeta(ui.expNote);
        html += '<label class="field">備註（可換行，最多 500 字）' +
          '<textarea class="input wish-add-ta" id="exp-note" rows="2" placeholder="例如：蝦蝦飯午餐、藥妝明細（勿寫訂位代號等敏感資料）">' + esc(ui.expNote) + '</textarea>' +
          '<span id="exp-note-count" class="' + expNoteCm.cls + '" style="display:block;margin-top:0.2rem"' + (expNoteCm.len > 0 ? "" : " hidden") + '>' + esc(expNoteCm.text) + '</span></label>';
        if (ui.moneyError) html += '<p class="error">' + esc(ui.moneyError) + "</p>";
        if (saveState.failed) html += saveStatusHtml("記帳");
        html += '<button type="button" class="btn primary full-btn" id="add-expense">' +
          (editing ? "儲存修改" : "記帳") + esc(payInfo.btnSuffix) + "</button>";
        if (editing) html += '<button type="button" class="btn full-btn" id="cancel-edit-expense">取消編輯</button>';
        html += "</section>";

        // Day detail
        html += '<section aria-label="本日明細"><h2>本日明細</h2>';
        if (dayExpenses.length === 0) {
          html += '<p class="dim" style="margin:0.5rem 0 0">今天還沒有記帳，在上方記第一筆。</p>';
        } else {
          html += '<ul class="expenses">';
          dayExpenses.forEach(function (e) {
            var stop = stopById(e.stopId);
            html += "<li><div><p class=\"mono\" style=\"margin:0;font-weight:700\">" + jpy(e.amountJpy) +
              '<span class="small dim" style="font-weight:400">' + esc(expenseTwdText(e)) + "</span></p>" +
              '<p class="small dim" style="margin:0">' + esc(e.category) + " · " +
              esc(expenseTaxSummary(e)) + " · " +
              esc(e.payment === "刷卡" ? "刷卡" : "現金") +
              (e.rateJpyToTwd ? " · 鎖定匯率 " + Number(e.rateJpyToTwd).toFixed(4) : "") +
              (stop ? " · " + esc(stop.title) : "") + "</p>" +
              (e.note ? '<p class="small dim" style="margin:0.2rem 0 0;white-space:pre-wrap;overflow-wrap:anywhere">' + esc(e.note) + "</p>" : "") + "</div>" +
              '<span style="display:flex;gap:0.35rem;flex-shrink:0">' +
              '<button type="button" class="btn" data-edit-expense="' + e.id +
              '" aria-label="編輯記帳 ' + e.amountJpy + ' 日圓" style="padding:0.25rem 0.75rem">編輯</button>' +
              '<button type="button" class="btn danger" data-del-expense="' + e.id +
              '" aria-label="刪除記帳 ' + e.amountJpy + ' 日圓" style="padding:0.25rem 0.75rem">刪除</button></span></li>';
          });
          html += "</ul>";
        }
        html += "</section>";

        // Rate card (collapsed by default; summary shows live rate)
        var rateCardOpen = !!(ui.helpOpen["money-rate-card"] || ui.rateError);
        html += '<section class="card" aria-label="匯率設定">';
        html += '<details class="help-details sun-details" data-help-key="money-rate-card"' +
          (rateCardOpen ? " open" : "") + '><summary><h2>匯率設定</h2>' +
          '<span class="sun-summary-meta mono">¥1 = NT$' + rate.rate.toFixed(4) +
          (rate.source === "manual" ? "・手動" : "") +
          (ui.rateRefreshing ? "・更新中…" : "") + "</span></summary>";
        html += '<p style="margin:0.5rem 0 0"><span class="rate-big mono">¥1 = NT$' + rate.rate.toFixed(4) + "</span>" +
          '<span class="small dim" style="margin-left:0.5rem">¥10,000 ≈ NT$' + Math.round(10000 * rate.rate).toLocaleString() + "</span></p>";
        html += '<p class="small dim" style="margin:0.25rem 0 0">';
        if (rate.source === "manual") html += "手動匯率（" + esc(rate.date || "") + " 設定，優先使用）";
        else if (rate.source === "erapi") html += "ExchangeRate-API 每日匯率，日期 " + esc(rate.date || "");
        else if (rate.source === "currencyapi") html += "Currency API 每日匯率，日期 " + esc(rate.date || "");
        else if (rate.source === "backup") html += "備份匯率，日期 " + esc(rate.date || "");
        else if (rate.source === "default") html += "內建參考匯率（Frankfurter，日期 " + esc(rate.date || "") + "）";
        else html += "Frankfurter 每日參考匯率，日期 " + esc(rate.date || "");
        if (ui.rateRefreshing) html += "・匯率更新中…";
        html += "</p>";
        if (ui.rateError)
          html += '<p class="small" style="margin:0.25rem 0 0;color:var(--warn-text)">' + esc(ui.rateError) + "</p>";
        if (rate.source === "manual")
          html += '<div class="btnrow"><button type="button" class="btn" id="clear-manual">改用自動匯率</button></div>';
        html += '<div style="display:flex;align-items:flex-end;gap:0.5rem;margin-top:0.85rem">' +
          '<label class="field" style="flex:1;margin-top:0">手動匯率（NT$/¥，離線備用）' +
          '<input class="input" id="manual-rate" type="number" inputmode="decimal" step="0.0001" placeholder="例如 0.2050" value="' + esc(ui.manualInput) + '"></label>' +
          '<button type="button" class="btn" id="set-manual">設定</button></div>';
        html += helpDetails("money-storage", "記帳儲存與匯率說明",
          (saveState.failed ? "" : saveStatusHtml("記帳")) +
          '<p>匯率會在每次點「記帳」分頁時自動更新，不需要另外按更新；連不上匯率來源時沿用上次匯率，再點一次「記帳」會自動重試。設定手動匯率後以手動匯率優先，自動更新不會覆蓋，按「改用自動匯率」才恢復自動更新。</p>' +
          '<p>記帳僅存在這支手機，不會同步；每筆鎖定記帳當下匯率，台幣合計以鎖定匯率計算。切換含稅／未稅只記錄這筆金額的性質、不會改動輸入金額。換手機或清除瀏覽資料前，請先到「管理」分頁匯出完整備份 ZIP，之後可在同一分頁「從備份還原」救回。</p>');
        html += "</details></section>";

        html += "</div>";
        return html;
      }

      function copyText(text, done) {
        function fallback() {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
          var ok = false;
          try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
          document.body.removeChild(ta);
          done(ok);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else fallback();
      }

      function bindEvents(stops) {
        // ---- v2.0 穿透快取強制更新（保留 localStorage 與 IndexedDB 100% 資料） ----
        var hardReloadBtn = document.getElementById("force-hard-reload");
        if (hardReloadBtn) hardReloadBtn.addEventListener("click", function () {
          hardReloadBtn.disabled = true;
          hardReloadBtn.textContent = "更新中…";
          var tasks = [];
          try {
            if (window.caches && window.caches.keys) {
              tasks.push(window.caches.keys().then(function (keys) {
                return Promise.all(keys.map(function (k) { return window.caches.delete(k); }));
              }).catch(function () {}));
            }
            if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
              tasks.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
                return Promise.all(regs.map(function (r) { return r.unregister(); }));
              }).catch(function () {}));
            }
          } catch (e) {}
          Promise.all(tasks).then(function () {
            return Promise.all([
              fetch("./index.html", { cache: "no-store" }).catch(function () {}),
              fetch("./itinerary.json", { cache: "no-store" }).catch(function () {})
            ]);
          }).then(function () {
            var base = window.location.href.split("?")[0].split("#")[0];
            window.location.replace(base + "?v=" + Date.now());
          });
        });

        app.querySelectorAll("details[data-help-key]").forEach(function (el) {
          el.addEventListener("toggle", function () {
            ui.helpOpen[el.getAttribute("data-help-key")] = el.open;
            if (el.open) {
              el.querySelectorAll("[data-wheel]").forEach(function (wheel) {
                var kind = wheel.getAttribute("data-wheel");
                var items = wheel.querySelectorAll(".wheel-item");
                var current = kind === "min" ? ui.wheelMin
                  : kind === "hour" ? ui.clockHour
                  : kind === "prompt-hour" ? ui.geoPromptHour
                  : kind === "prompt-min" ? ui.geoPromptMin
                  : ui.clockMin;
                var idx = 0;
                items.forEach(function (it, i) { if (Number(it.getAttribute("data-wheel-value")) === current) idx = i; });
                wheel.scrollTop = idx * 36;
              });
            }
          });
        });
        app.querySelectorAll("[data-sensitive-cancel]").forEach(function (btn) {
          btn.addEventListener("click", cancelSensitiveWarn);
        });
        app.querySelectorAll("[data-sensitive-confirm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var action = sensitivePendingAction;
            sensitivePendingAction = null;
            sensitiveReturnFocus = null;
            ui.sensitiveWarn = null;
            if (action) action(); else render();
          });
        });
        app.querySelectorAll("[data-day]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.day = btn.getAttribute("data-day");
            if (ui.editingExpenseId != null) {
              ui.editingExpenseId = null; ui.expAmount = ""; ui.expNote = "";
              clearTaxConversion(); ui.taxFreeMode = "incl"; ui.exclTaxRate = "10"; ui.exclTaxUserSet = false;
            }
            ui.expStopId = "";
            ui.mapFailed = false;
            ui.mapSelectedId = null;
            ui.openDelayId = null;
            ui.openMoveId = null;
            ui.openListId = null;
            ui.editingWish = null;
            ui.editingNote = null;
            render();
          });
        });
        app.querySelectorAll("[data-tab]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.tab = btn.getAttribute("data-tab");
            enterTabHooks();
            // Entering 記帳 auto-refreshes the exchange rate; there is
            // no separate update button. refreshRate renders itself
            // when it starts, so only render here if it did not.
            if (!(ui.tab === "money" && refreshRate(true))) render();
          });
        });
        // Map list rows select the same stop as its pin, so stops hidden
        // under an overlapping pin are still reachable.
        app.querySelectorAll("[data-map-row]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var stopId = btn.getAttribute("data-map-row");
            selectMapStop(stopId, { scrollToMap: true });
            var plotted = plottedOf(dayMapStops);
            for (var i = 0; i < plotted.length; i++) {
              if (plotted[i].stop.id === stopId && dayMapHandle) {
                dayMapHandle.selectPlace(i);
                break;
              }
            }
          });
        });
        var mapLocBtn = document.getElementById("map-loc-btn");
        if (mapLocBtn) {
          mapLocBtn.addEventListener("click", function () { toggleMapLocation(); });
        }
        var mapFitBtn = document.getElementById("map-fit-btn");
        if (mapFitBtn) {
          mapFitBtn.addEventListener("click", function () {
            if (dayMapHandle && dayMapHandle.fitAll) dayMapHandle.fitAll(true);
          });
        }
        var mapLocErr = document.getElementById("map-loc-err");
        if (mapLocErr) {
          mapLocErr.addEventListener("click", function () {
            ui.mapLocErr = null;
            syncMapLocUi();
          });
        }
        var mapDetail = document.getElementById("map-detail");
        if (mapDetail) {
          mapDetail.addEventListener("click", function (ev) {
            var closeBtn = ev.target.closest("[data-map-close]");
            var copyBtn = ev.target.closest("[data-map-copy]");
            var stepBtn = ev.target.closest("[data-map-step]");
            var nearbyBtn = ev.target.closest("[data-map-nearby]");
            var mapNoteExpBtn = ev.target.closest("[data-note-expand]");
            var mapNoteEditBtn = ev.target.closest("[data-map-note-edit]");
            if (mapNoteExpBtn) {
              ev.preventDefault();
              ev.stopPropagation();
              var mKey = mapNoteExpBtn.getAttribute("data-note-expand");
              var mNext = !ui.noteExpanded[mKey];
              if (mNext) ui.noteExpanded[mKey] = true;
              else delete ui.noteExpanded[mKey];
              var mEl = mapDetail.querySelector('[data-note-text="' + mKey + '"]');
              if (mEl) mEl.classList.toggle("is-clamped", !mNext);
              mapNoteExpBtn.textContent = mNext ? "收起 ▴" : "展開全文 ▾";
              mapNoteExpBtn.setAttribute("aria-expanded", String(mNext));
              return;
            }
            if (mapNoteEditBtn) {
              if (ui.simEnabled) return;
              var mSid = mapNoteEditBtn.getAttribute("data-map-note-edit");
              var mStop = stopById(mSid);
              if (!mStop) return;
              var mCur = effectiveNotesOf(mStop);
              ui.editingNote = {
                stopId: mStop.id,
                origText: mCur,
                text: mCur,
                confirmDiscard: false,
                err: null
              };
              renderKeepScroll();
              syncWishEditViewport();
              var mInp = document.getElementById("note-edit-input");
              if (mInp) {
                mInp.scrollTop = 0;
                try { mInp.focus({ preventScroll: true }); } catch (e) { mInp.focus(); }
              }
              return;
            }
            if (closeBtn) {
              if (dayMapHandle) {
                dayMapHandle.selectPlace(null);
                if (dayMapHandle.fitAll) dayMapHandle.fitAll(true);
              }
              selectMapStop(null);
            } else if (copyBtn) {
              var code = copyBtn.getAttribute("data-map-copy");
              copyText(code, function (ok) {
                ui.copied = ok ? code : null;
                if (ui.mapSelectedId) selectMapStop(ui.mapSelectedId);
                if (!ok) {
                  var note = document.createElement("p");
                  note.className = "small";
                  note.setAttribute("role", "alert");
                  note.textContent = "複製失敗，請長按抄寫 " + code;
                  mapDetail.appendChild(note);
                }
              });
            } else if (nearbyBtn) {
              var nearbyId = nearbyBtn.getAttribute("data-map-nearby");
              var plotted2 = plottedOf(dayMapStops);
              for (var j = 0; j < plotted2.length; j++) {
                if (plotted2[j].stop.id === nearbyId && dayMapHandle)
                  dayMapHandle.selectPlace(j);
              }
              selectMapStop(nearbyId);
            } else if (stepBtn) {
              var plotted = plottedOf(dayMapStops);
              if (!plotted.length) return;
              var idx = -1;
              plotted.forEach(function (p, i) { if (p.stop.id === ui.mapSelectedId) idx = i; });
              var next = idx < 0 ? 0
                : (idx + Number(stepBtn.getAttribute("data-map-step")) + plotted.length) % plotted.length;
              if (dayMapHandle) dayMapHandle.selectPlace(next);
              selectMapStop(plotted[next].stop.id);
            }
          });
        }
        app.querySelectorAll("[data-photo]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var key = btn.getAttribute("data-photo") + (btn.getAttribute("data-small") ? "-s" : "");
            ui.expandedPhotos[key] = !ui.expandedPhotos[key];
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-goto-info]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.tab = "info";
            render();
            window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-zoom]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.zoom = { src: btn.getAttribute("data-zoom"), title: btn.getAttribute("data-zoom-title"), big: false };
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-zoom-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.zoom) ui.zoom.big = !ui.zoom.big;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-zoom-step]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ui.zoom || !Array.isArray(ui.zoom.gallery) || ui.zoom.gallery.length < 2) return;
            var delta = Number(btn.getAttribute("data-zoom-step")) || 0;
            var len = ui.zoom.gallery.length;
            ui.zoom.idx = ((ui.zoom.idx || 0) + delta + len) % len;
            ui.zoom.src = ui.zoom.gallery[ui.zoom.idx];
            ui.zoom.big = false;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-overlay-close]").forEach(function (el) {
          el.addEventListener("click", function () {
            ui.zoom = null;
            ui.phrase = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-phrase-jp]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.phrase = { jp: btn.getAttribute("data-phrase-jp"), zh: btn.getAttribute("data-phrase-zh") };
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-copy]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var code = btn.getAttribute("data-copy");
            copyText(code, function (ok) {
              ui.copied = ok ? code : null;
              renderKeepScroll();
              if (ok) setTimeout(function () {
                if (ui.copied === code) { ui.copied = null; renderKeepScroll(); }
              }, 1600);
            });
          });
        });

        // ---- per-stop delay adjustment & dynamic schedule reordering ----
        function openDelay(stop) {
          ui.openDelayId = stop.id;
          ui.wheelMin = Math.max(-60, Math.min(180, Math.round(schedOf(stop).shiftEnd / 5) * 5));
          var total = ((schedOf(stop).end % 1440) + 1440) % 1440;
          ui.clockHour = Math.floor(total / 60);
          ui.clockMin = Math.round((total % 60) / 5) * 5;
          if (ui.clockMin === 60) { ui.clockMin = 0; ui.clockHour = (ui.clockHour + 1) % 24; }
        }
        function applyDelayFrom(stopId, offsetMin) {
          offsetMin = Math.max(-180, Math.min(600, offsetMin));
          var stop = stopById(stopId);
          var record = { fromSort: stop ? stop.sort : 0, anchorId: stop ? stop.id : null, offsetMin: offsetMin };
          if (ui.simEnabled) {
            ui.simDelays[ui.day] = record;
          } else {
            store.delays[ui.day] = record;
            save();
          }
          if (stop && ui.openDelayId === stop.id) openDelay(stop);
          renderKeepScroll();
        }
        app.querySelectorAll("[data-plan-notice-close]").forEach(function (btn) {
          btn.addEventListener("click", function () { ui.planNotice = null; renderKeepScroll(); });
        });
        app.querySelectorAll("[data-move-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-move-toggle");
            var opening = ui.openMoveId !== sid;
            ui.openMoveId = opening ? sid : null;
            if (opening) { ui.openDelayId = null; ui.openListId = null; }
            renderAnchorStop(sid, { align: opening ? "top" : "keep" });
          });
        });
        app.querySelectorAll("[data-move-close]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var prevSid = ui.openMoveId;
            ui.openMoveId = null;
            if (prevSid) renderAnchorStop(prevSid, { align: "keep" });
            else renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-move-day]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-stop-id");
            var targetDay = btn.getAttribute("data-move-day");
            if (moveStopToDay(sid, targetDay)) {
              render();
              var movedCard = app.querySelector('[data-move-toggle="' + sid + '"]');
              if (movedCard && movedCard.scrollIntoView) {
                try { movedCard.scrollIntoView({ block: "center" }); } catch (e) { window.scrollTo(0, 0); }
              } else {
                window.scrollTo(0, 0);
              }
            }
          });
        });
        app.querySelectorAll("[data-move-restore]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (restoreStopToOriginalDay(btn.getAttribute("data-move-restore"))) renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-move-order]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-stop-id");
            var delta = Number(btn.getAttribute("data-move-order")) || 0;
            if (reorderStopInDay(sid, delta)) renderKeepScroll();
          });
        });
        // ---- Phase 2: Stay duration, Pocket & Custom Stop form bindings ----
        app.querySelectorAll("[data-dur-set]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-stop-id");
            var m = Number(btn.getAttribute("data-dur-set"));
            if (setStopDuration(sid, m)) renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-dur-delta]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-stop-id");
            var st = stopById(sid);
            if (!st) return;
            var next = (effectiveDurationOf(st) || 45) + (Number(btn.getAttribute("data-dur-delta")) || 0);
            if (setStopDuration(sid, next)) renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-dur-reset]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (setStopDuration(btn.getAttribute("data-dur-reset"), null)) renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-move-pocket]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (moveStopToPocket(btn.getAttribute("data-move-pocket"))) {
              render();
              window.scrollTo(0, 0);
            }
          });
        });
        app.querySelectorAll("[data-pocket-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.pocketOpen = !ui.pocketOpen;
            if (ui.pocketOpen) ui.addStopOpen = false;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-add-stop-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.addStopOpen) {
              ui.addStopOpen = false;
              ui.stopForm = null;
              ui.stopFormErr = null;
            } else {
              ui.pocketOpen = false;
              openStopForm(null);
            }
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-custom-edit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.pocketOpen = false;
            openStopForm(btn.getAttribute("data-custom-edit"));
            render();
            var formEl = app.querySelector(".add-stop-panel");
            if (formEl && formEl.scrollIntoView) {
              try { formEl.scrollIntoView({ block: "start" }); } catch (e) { window.scrollTo(0, 0); }
            }
          });
        });
        app.querySelectorAll("[data-custom-del-ask]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.confirmDelCustomId = btn.getAttribute("data-custom-del-ask");
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-custom-del-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.confirmDelCustomId = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-custom-del]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (deleteCustomStop(btn.getAttribute("data-custom-del"))) renderKeepScroll();
          });
        });
        if (ui.addStopOpen && ui.stopForm) {
          function syncStopFormFields() {
            if (!ui.stopForm) return;
            var tEl = document.getElementById("sf-title");
            var dEl = document.getElementById("sf-day");
            var durEl = document.getElementById("sf-dur");
            var afEl = document.getElementById("sf-after");
            var tmEl = document.getElementById("sf-time");
            var coEl = document.getElementById("sf-coord");
            var mcEl = document.getElementById("sf-mapcode");
            var telEl = document.getElementById("sf-tel");
            var navEl = document.getElementById("sf-nav");
            var nEl = document.getElementById("sf-notes");
            if (tEl) ui.stopForm.title = tEl.value;
            if (dEl) ui.stopForm.targetDay = dEl.value;
            if (durEl) ui.stopForm.durationMin = durEl.value;
            if (afEl) ui.stopForm.afterId = afEl.value;
            if (tmEl) ui.stopForm.fixedStart = tmEl.value;
            if (coEl) ui.stopForm.coordText = coEl.value;
            if (mcEl) ui.stopForm.mapcode = mcEl.value;
            if (telEl) ui.stopForm.tel = telEl.value;
            if (navEl) ui.stopForm.navQuery = navEl.value;
            if (nEl) ui.stopForm.notes = nEl.value;
          }
          function updateCoordHintDom() {
            var hintEl = document.getElementById("sf-coord-hint");
            if (!hintEl || !ui.stopForm) return;
            var p = parseCoordInput(ui.stopForm.coordText);
            if (p.empty) {
              hintEl.textContent = "填座標後即可在地圖頁顯示編號標記、計算直線距離並參與車程估算（Google Maps 長按地點即可複製座標）";
              hintEl.style.color = "var(--dim)";
            } else if (p.error) {
              hintEl.textContent = "⚠ " + p.error;
              hintEl.style.color = "var(--warn-text)";
            } else {
              hintEl.textContent = "✓ 已解析座標：" + p.lat + ", " + p.lng + "（將顯示於地圖頁並參與車程估算）";
              hintEl.style.color = "var(--accent)";
            }
          }
          ["sf-title", "sf-dur", "sf-time", "sf-coord", "sf-mapcode", "sf-tel", "sf-nav", "sf-notes"].forEach(function (fid) {
            var el = document.getElementById(fid);
            if (el) el.addEventListener("input", function () {
              syncStopFormFields();
              if (fid === "sf-coord") updateCoordHintDom();
              if (fid === "sf-notes") {
                resizeWishTextarea(el);
                var sfCm = wishCountMeta(el.value);
                var sfCnt = document.getElementById("sf-notes-count");
                if (sfCnt) {
                  sfCnt.className = sfCm.cls;
                  sfCnt.textContent = sfCm.text;
                  sfCnt.hidden = sfCm.len === 0;
                }
              }
            });
          });
          var sfDayEl = document.getElementById("sf-day");
          if (sfDayEl) sfDayEl.addEventListener("change", function () {
            syncStopFormFields();
            ui.stopForm.afterId = "AUTO";
            ui.stopFormErr = null;
            renderKeepScroll();
          });
          var sfAfterEl = document.getElementById("sf-after");
          if (sfAfterEl) sfAfterEl.addEventListener("change", syncStopFormFields);
          app.querySelectorAll("[data-sf-dur]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              syncStopFormFields();
              ui.stopForm.durationMin = btn.getAttribute("data-sf-dur");
              renderKeepScroll();
            });
          });
          app.querySelectorAll("[data-sf-cancel]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              ui.addStopOpen = false;
              ui.stopForm = null;
              ui.stopFormErr = null;
              renderKeepScroll();
            });
          });
          app.querySelectorAll("[data-sf-save]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              syncStopFormFields();
              var combinedText = [ui.stopForm.title, ui.stopForm.notes].filter(Boolean).join(" ");
              guardSensitive(combinedText, function () {
                if (saveStopForm()) {
                  render();
                  window.scrollTo(0, 0);
                } else {
                  renderKeepScroll();
                }
              }, "#sf-title");
            });
          });
        }
        app.querySelectorAll("[data-open-sim]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.tab = "backup";
            ui.helpOpen["sim-section"] = true;
            enterTabHooks();
            render();
            var simEl = app.querySelector('details[data-help-key="sim-section"]');
            if (simEl) simEl.scrollIntoView({ block: "center" });
          });
        });
        app.querySelectorAll("[data-settle-view]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.settleView = btn.getAttribute("data-settle-view") === "footprint" ? "footprint" : "money";
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-goto-footprint]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.tab = "settle";
            ui.settleView = "footprint";
            render();
            window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-skip-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var stop = stopById(btn.getAttribute("data-skip-toggle"));
            if (!stop || stop.anchored) return;
            var map = ui.simEnabled ? ui.simSkipped : store.skipped;
            if (map[stop.id]) {
              delete map[stop.id];
            } else {
              var tp = tripPhase();
              if (!tp.inTrip || stopDayOf(stop) !== tp.today || hasVisitRecord(stop)) return;
              map[stop.id] = true;
              var sDay = stopDayOf(stop);
              var d = delayOf(sDay);
              if (d.anchorId === stop.id) {
                if (ui.simEnabled) delete ui.simDelays[sDay];
                else { delete store.delays[sDay]; }
              }
            }
            if (!ui.simEnabled) save();
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-delay-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-delay-toggle");
            var opening = ui.openDelayId !== sid;
            if (!opening) ui.openDelayId = null;
            else {
              var stop = stopById(sid);
              if (stop) {
                ui.openMoveId = null;
                ui.openListId = null;
                openDelay(stop);
              }
            }
            renderAnchorStop(sid, { align: opening ? "top" : "keep" });
          });
        });
        app.querySelectorAll("[data-delay-quick]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ui.openDelayId) return;
            var qStop = stopById(ui.openDelayId);
            var base = qStop ? schedOf(qStop).shiftEnd : delayOf(ui.day).offsetMin;
            applyDelayFrom(ui.openDelayId, base + Number(btn.getAttribute("data-delay-quick")));
          });
        });
        app.querySelectorAll("[data-delay-reset]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.openDelayId) applyDelayFrom(ui.openDelayId, 0);
          });
        });
        app.querySelectorAll("[data-delay-reset-all]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var d = delayOf(ui.day);
            applyDelayFrom(d.anchorId || (stops[0] && stops[0].id), 0);
          });
        });
        // ---- automatic geolocation controls ----
        app.querySelectorAll("[data-geo-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.geoNotice = SIM_BLOCK_MSG; geoRenderKeepScroll(); return; }
            if (store.geoEnabled) {
              store.geoEnabled = false;
              ui.geoError = null;
              geoStopWatch();
              ui.geoNotice = "自動定位已關閉，已記錄的實際抵達／離開時間保留在各站卡片上。";
            } else {
              store.geoEnabled = true;
              ui.geoError = null;
              ui.geoNotice = null;
              geoStartWatch();
              geoSampleNow("toggle");
            }
            save();
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-geo-notice-close]").forEach(function (btn) {
          btn.addEventListener("click", function () { ui.geoNotice = null; geoRenderKeepScroll(); });
        });
        app.querySelectorAll("[data-geo-prompt-apply]").forEach(function (btn) {
          btn.addEventListener("click", function () { geoApplyPrompt(true); geoRenderKeepScroll(); });
        });
        app.querySelectorAll("[data-geo-prompt-dismiss]").forEach(function (btn) {
          btn.addEventListener("click", function () { geoApplyPrompt(false); geoRenderKeepScroll(); });
        });
        app.querySelectorAll("[data-geo-prompt-action]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            geoApplyPrompt(btn.getAttribute("data-geo-prompt-action"));
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-visit-manual]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var stop = geoStopById(btn.getAttribute("data-stop-id"));
            if (!stop) return;
            var tp = tripPhase();
            if (!tp.inTrip || stopDayOf(stop) !== tp.today) return;
            ui.visitConfirmId = null;
            geoManualVisit(stop, btn.getAttribute("data-visit-manual"), nowMs());
            geoRenderKeepScroll();
            if (ui.pendingEarlyVisit) {
              var prompt = app.querySelector(".early-visit-prompt");
              if (prompt) {
                prompt.scrollIntoView({ block: "center" });
                var cancel = prompt.querySelector("[data-early-visit-cancel]");
                if (cancel) cancel.focus();
              }
            }
          });
        });
        app.querySelectorAll("[data-visit-confirm-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.visitConfirmId = null;
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-early-visit-confirm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var p = ui.pendingEarlyVisit;
            if (!p) return;
            var stop = geoStopById(p.stopId);
            if (stop) geoManualVisit(stop, p.action, p.atMs, true);
            else ui.pendingEarlyVisit = null;
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-early-visit-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var p = ui.pendingEarlyVisit;
            var stop = p ? geoStopById(p.stopId) : null;
            ui.pendingEarlyVisit = null;
            ui.geoNotice = "已取消，未記錄" + (stop ? "「" + stop.title + "」的" +
              (p.action === "depart" ? "離開" : "抵達") : "") + "。";
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-geo-radius]").forEach(function (sel) {
          sel.addEventListener("change", function () {
            if (ui.simEnabled) { ui.geoNotice = SIM_BLOCK_MSG; geoRenderKeepScroll(); return; }
            var id = sel.getAttribute("data-geo-radius");
            var value = Number(sel.value);
            if (value > 0) store.geoRadius[id] = value;
            else delete store.geoRadius[id];
            save();
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-visit-edit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.geoNotice = SIM_BLOCK_MSG; geoRenderKeepScroll(); return; }
            var id = btn.getAttribute("data-visit-edit");
            var v = geoVisit(id);
            ui.openVisitEditId = id;
            ui.visitError = null;
            ui.visitEdit = {
              arrived: v && v.arrivedAt ? jstTime(new Date(v.arrivedAt)) : "",
              departed: v && v.departedAt ? jstTime(new Date(v.departedAt)) : ""
            };
            render();
          });
        });
        app.querySelectorAll("[data-visit-clear]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-visit-clear");
            if (ui.simEnabled) {
              delete ui.simVisits[id];
              var sStop = stopById(id);
              if (sStop && ui.simDelays[sStop.day] && ui.simDelays[sStop.day].anchorId === id) {
                delete ui.simDelays[sStop.day];
              }
              ui.geoNotice = sStop
                ? "模擬模式：已清除「" + sStop.title + "」的模擬打卡記錄。"
                : "模擬模式：已清除此站模擬打卡記錄。";
              geoRenderKeepScroll();
              return;
            }
            delete store.geoVisits[String(id)];
            store.geoPrompts = store.geoPrompts.filter(function (p) { return p.stopId !== id; });
            if (store.geoTrack && store.geoTrack.stopId === id) store.geoTrack = null;
            if (ui.openVisitEditId === id) ui.openVisitEditId = null;
            save();
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-visit-save]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.geoNotice = SIM_BLOCK_MSG; geoRenderKeepScroll(); return; }
            var id = btn.getAttribute("data-visit-save");
            var arrivedEl = document.getElementById("visit-arrived");
            var departedEl = document.getElementById("visit-departed");
            var err = geoSaveVisitEdit(id,
              arrivedEl ? arrivedEl.value : ui.visitEdit.arrived,
              departedEl ? departedEl.value : ui.visitEdit.departed);
            if (err) {
              ui.visitError = err;
              ui.visitEdit = {
                arrived: arrivedEl ? arrivedEl.value : "",
                departed: departedEl ? departedEl.value : ""
              };
            } else {
              ui.visitError = null;
              ui.openVisitEditId = null;
              ui.geoNotice = "實際抵達／離開時間已修正；如需順延後續行程，請用該站「延誤調整」套用。";
            }
            geoRenderKeepScroll();
          });
        });
        app.querySelectorAll("[data-visit-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.openVisitEditId = null;
            ui.visitError = null;
            renderKeepScroll();
          });
        });
        // ---- per-stop wishlist （我的清單） ----
        app.querySelectorAll("[data-note-expand]").forEach(function (btn) {
          if (btn.closest && btn.closest("#map-detail")) return;
          btn.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var key = btn.getAttribute("data-note-expand");
            var next = !ui.noteExpanded[key];
            if (next) ui.noteExpanded[key] = true;
            else delete ui.noteExpanded[key];
            var el = app.querySelector('[data-note-text="' + key + '"]');
            if (el) el.classList.toggle("is-clamped", !next);
            btn.textContent = next ? "收起 ▴" : "展開全文 ▾";
            btn.setAttribute("aria-expanded", String(next));
          });
        });
        app.querySelectorAll("[data-note-edit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.planNotice = SIM_BLOCK_MSG; renderKeepScroll(); return; }
            var sid = btn.getAttribute("data-note-edit");
            var stop = stopById(sid);
            if (!stop) return;
            var cur = effectiveNotesOf(stop);
            ui.editingNote = {
              stopId: stop.id,
              origText: cur,
              text: cur,
              confirmDiscard: false,
              err: null
            };
            renderKeepScroll();
            syncWishEditViewport();
            var el = document.getElementById("note-edit-input");
            if (el) {
              el.scrollTop = 0;
              try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
            }
          });
        });
        app.querySelectorAll("[data-note-restore]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.planNotice = SIM_BLOCK_MSG; renderKeepScroll(); return; }
            var sid = btn.getAttribute("data-note-restore");
            var stop = stopById(sid);
            if (!stop || stop.custom) return;
            if (store.stopNotes && Object.prototype.hasOwnProperty.call(store.stopNotes, stop.id)) {
              delete store.stopNotes[stop.id];
              save();
              ui.planNotice = "已將「" + stop.title + "」恢復為原定行程說明。";
              renderKeepScroll();
            }
          });
        });
        function syncNoteEditModalStatus() {
          var en = ui.editingNote;
          if (!en) return;
          var stop = stopById(en.stopId);
          var cm = wishCountMeta(en.text);
          var cntEl = document.getElementById("note-edit-count");
          if (cntEl) {
            cntEl.className = cm.cls;
            cntEl.textContent = cm.text;
          }
          var errText = en.err || (cm.over ? ("已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + cm.len + " 字），請刪減 " + (cm.len - WISH_TEXT_MAX) + " 字後再儲存。") : "");
          var errEl = document.getElementById("note-edit-err");
          if (errEl) {
            errEl.textContent = errText ? ("⚠ " + errText) : "";
            errEl.hidden = !errText;
          }
          var discEl = document.getElementById("note-edit-discard");
          if (discEl) discEl.hidden = !en.confirmDiscard;
          var saveBtn = app.querySelector("[data-note-save]");
          if (saveBtn) saveBtn.disabled = cm.over;
          var rstBtn = document.getElementById("note-edit-restore-btn");
          if (rstBtn && stop && !stop.custom) {
            rstBtn.hidden = (String(stop.notes || "").trim() === String(en.text || "").trim());
          }
        }
        function requestCloseNoteEdit() {
          var en = ui.editingNote;
          if (!en) return;
          var inp = document.getElementById("note-edit-input");
          if (inp) en.text = inp.value;
          if (en.text !== en.origText) {
            en.confirmDiscard = true;
            syncNoteEditModalStatus();
            var keepBtn = app.querySelector("[data-note-discard-keep]");
            if (keepBtn) { try { keepBtn.focus({ preventScroll: true }); } catch (e) { keepBtn.focus(); } }
            return;
          }
          ui.editingNote = null;
          renderKeepScroll();
        }
        var noteEditBackdrop = app.querySelector("[data-note-edit-backdrop]");
        if (noteEditBackdrop) {
          noteEditBackdrop.addEventListener("click", function (ev) {
            if (ev.target === noteEditBackdrop) requestCloseNoteEdit();
          });
        }
        var noteEditInput = document.getElementById("note-edit-input");
        if (noteEditInput) {
          noteEditInput.addEventListener("input", function () {
            if (!ui.editingNote) return;
            ui.editingNote.text = noteEditInput.value;
            ui.editingNote.err = null;
            if (ui.editingNote.confirmDiscard) ui.editingNote.confirmDiscard = false;
            syncNoteEditModalStatus();
          });
          noteEditInput.addEventListener("keydown", function (e) {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              var saveBtn = app.querySelector("[data-note-save]");
              if (saveBtn && !saveBtn.disabled) saveBtn.click();
            }
          });
        }
        app.querySelectorAll("[data-note-restore-modal]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var en = ui.editingNote;
            if (!en) return;
            var stop = stopById(en.stopId);
            if (!stop || stop.custom) return;
            en.text = String(stop.notes || "");
            en.err = null;
            en.confirmDiscard = false;
            var inp = document.getElementById("note-edit-input");
            if (inp) inp.value = en.text;
            syncNoteEditModalStatus();
          });
        });
        app.querySelectorAll("[data-note-save]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.planNotice = SIM_BLOCK_MSG; ui.editingNote = null; renderKeepScroll(); return; }
            var en = ui.editingNote;
            if (!en) return;
            var inp = document.getElementById("note-edit-input");
            if (inp) en.text = inp.value;
            var text = en.text.trim();
            var stop = stopById(en.stopId);
            if (!stop) { ui.editingNote = null; renderKeepScroll(); return; }
            if (text.length > WISH_TEXT_MAX) {
              en.err = "已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + text.length + " 字），請刪減 " + (text.length - WISH_TEXT_MAX) + " 字後再儲存。";
              syncNoteEditModalStatus();
              if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
              return;
            }
            guardSensitive(text, function () {
              if (stop.custom) {
                stop.notes = text;
                if (store.stopNotes && Object.prototype.hasOwnProperty.call(store.stopNotes, stop.id)) delete store.stopNotes[stop.id];
              } else {
                if (text === String(stop.notes || "").trim()) {
                  delete store.stopNotes[stop.id];
                } else {
                  store.stopNotes[stop.id] = text;
                }
              }
              ui.editingNote = null;
              var savedOk = save();
              ui.planNotice = savedOk
                ? ("已更新「" + stop.title + "」的行程備註並儲存。")
                : "⚠ 備註儲存失敗：請到「管理」分頁匯出完整備份 ZIP，並確認不是用無痕模式開啟。";
              renderKeepScroll();
            }, "#note-edit-input");
          });
        });
        app.querySelectorAll("[data-note-cancel]").forEach(function (btn) {
          btn.addEventListener("click", requestCloseNoteEdit);
        });
        app.querySelectorAll("[data-note-discard-keep]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ui.editingNote) return;
            ui.editingNote.confirmDiscard = false;
            syncNoteEditModalStatus();
            var el = document.getElementById("note-edit-input");
            if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
          });
        });
        app.querySelectorAll("[data-note-discard-yes]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.editingNote = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-list-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-list-toggle");
            var opening = ui.openListId !== id;
            ui.openListId = opening ? id : null;
            if (opening) { ui.openDelayId = null; ui.openMoveId = null; }
            ui.editingWish = null;
            ui.editingNote = null;
            ui.wishNotice = null;
            ui.wishError = null;
            if (opening && !wishPhotoLoadOk) loadWishPhotos();
            renderAnchorStop(id, { align: opening ? "top" : "keep" });
          });
        });
        function wishListFor(stopId) {
          var key = String(stopId);
          if (!Array.isArray(store.wishlist[key])) store.wishlist[key] = [];
          return store.wishlist[key];
        }
        function addWish(catKey) {
          if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
          if (ui.openListId == null || ui.wishPhotoBusy) return;
          var stopId = ui.openListId;
          var key = wishKey(stopId, catKey);
          var text = (ui.wishInputs[key] || "").trim();
          var drafts = (ui.wishDraftList[key] || []).slice();
          if (text.length > WISH_TEXT_MAX) {
            ui.wishError = "「" + wishCatLabel(catKey) + "」文字已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + text.length + " 字），請刪減 " + (text.length - WISH_TEXT_MAX) + " 字後再按「新增」。";
            renderKeepScroll();
            var elOver = app.querySelector('[data-wish-input="' + catKey + '"]');
            if (elOver) { try { elOver.focus({ preventScroll: true }); } catch (e) { elOver.focus(); } }
            return;
          }
          if (!text && !drafts.length) {
            ui.wishError = "請輸入文字，或先按「加照片」選照片（可一次選多張，只放照片也可以）。";
            renderKeepScroll();
            var el = app.querySelector('[data-wish-input="' + catKey + '"]');
            if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
            return;
          }
          function finishMany(photoIds) {
            var list = wishListFor(stopId);
            var cleanIds = (photoIds || []).filter(Boolean);
            list.push({
              id: Date.now() * 100 + Math.floor(Math.random() * 90),
              cat: catKey, text: text, done: false,
              photoIds: cleanIds,
              photoId: cleanIds[0] || null
            });
            var savedOk = save();
            ui.wishInputs[key] = "";
            ui.wishDraftList[key] = [];
            saveDrafts();
            ui.wishError = savedOk ? null
              : "文字儲存失敗：項目先顯示在畫面上，但關閉後可能消失。請到「管理」分頁匯出完整備份 ZIP，並確認不是用無痕模式開啟。";
            ui.wishNotice = savedOk
              ? (cleanIds.length > 1
                  ? "已加入清單並儲存（合併為 1 筆項目、附 " + cleanIds.length + " 張照片，點任一照片可放大切換）。"
                  : cleanIds.length === 1
                    ? "已加入清單並儲存（含照片，點照片可放大）。"
                    : "已加入清單並儲存。")
              : null;
            renderKeepScroll();
            var next = app.querySelector('[data-wish-input="' + catKey + '"]');
            if (next && text) { try { next.focus({ preventScroll: true }); } catch (e) { next.focus(); } }
            return savedOk;
          }
          guardSensitive(text, function () {
            if (!drafts.length) { finishMany([]); return; }
            var needWrite = drafts.some(function (d) { return !d.persisted; });
            if (!needWrite) {
              finishMany(drafts.map(function (d) { return d.id; }));
              return;
            }
            ui.wishPhotoBusy = true;
            ui.wishNotice = "照片儲存中…";
            ui.wishError = null;
            renderKeepScroll();
            var savedIds = [];
            var chain = Promise.resolve();
            drafts.forEach(function (d) {
              chain = chain.then(function () {
                if (d.persisted) { savedIds.push(d.id); return null; }
                return wishPhotoPut(d.id, d.photo, stopId).then(function () {
                  d.persisted = true;
                  savedIds.push(d.id);
                });
              });
            });
            chain.then(function () {
              ui.wishPhotoBusy = false;
              finishMany(savedIds);
            }).catch(function () {
              ui.wishPhotoBusy = false;
              ui.wishNotice = null;
              ui.wishError = "照片存不進這支手機的大容量區（空間可能不足），項目尚未加入、照片草稿還在。請到「管理」分頁看儲存容量，先匯出完整備份 ZIP 或刪掉不需要的照片，再按「新增」。";
              renderKeepScroll();
            });
          }, '[data-wish-input="' + catKey + '"]');
        }
        app.querySelectorAll("[data-wish-input]").forEach(function (input) {
          var catKey = input.getAttribute("data-wish-input");
          var panelStopId = ui.openListId;
          input.addEventListener("input", function () {
            if (ui.simEnabled) return;
            ui.wishInputs[wishKey(panelStopId, catKey)] = input.value;
            saveDrafts();
            resizeWishTextarea(input);
            var cm = wishCountMeta(input.value);
            var cntEl = app.querySelector('[data-wish-count="' + catKey + '"]');
            if (cntEl) {
              cntEl.className = cm.cls;
              cntEl.textContent = cm.text;
              cntEl.hidden = cm.len === 0;
            }
            var errEl = app.querySelector('[data-wish-add-err="' + catKey + '"]');
            if (errEl) {
              if (cm.over) {
                errEl.textContent = "⚠ 已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + cm.len + " 字），請刪減 " + (cm.len - WISH_TEXT_MAX) + " 字後再新增。";
                errEl.hidden = false;
              } else {
                errEl.textContent = "";
                errEl.hidden = true;
              }
            }
            var addBtn = app.querySelector('[data-wish-add="' + catKey + '"]');
            if (addBtn) addBtn.disabled = cm.over;
          });
          input.addEventListener("keydown", function (e) {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              if (ui.simEnabled) return;
              ui.wishInputs[wishKey(panelStopId, catKey)] = input.value;
              addWish(catKey);
            }
          });
        });
        app.querySelectorAll("[data-wish-expand]").forEach(function (btn) {
          btn.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var id = btn.getAttribute("data-wish-expand");
            var next = !ui.wishExpanded[id];
            if (next) ui.wishExpanded[id] = true;
            else delete ui.wishExpanded[id];
            var el = app.querySelector('[data-wish-text="' + id + '"]');
            if (el) el.classList.toggle("is-clamped", !next);
            btn.textContent = next ? "收起 ▴" : "展開全文 ▾";
            btn.setAttribute("aria-expanded", String(next));
          });
        });
        app.querySelectorAll("[data-wish-add]").forEach(function (btn) {
          btn.addEventListener("click", function () { addWish(btn.getAttribute("data-wish-add")); });
        });
        app.querySelectorAll("[data-wish-check]").forEach(function (box) {
          box.addEventListener("change", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var id = Number(box.getAttribute("data-wish-check"));
            wishItems(ui.openListId).forEach(function (w) { if (w.id === id) w.done = box.checked; });
            save();
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-del]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var id = Number(btn.getAttribute("data-wish-del"));
            var doomed = wishItems(ui.openListId).filter(function (w) { return w.id === id; })[0];
            store.wishlist[String(ui.openListId)] =
              wishItems(ui.openListId).filter(function (w) { return w.id !== id; });
            if (ui.editingWish && ui.editingWish.id === id) ui.editingWish = null;
            delete ui.wishExpanded[String(id)];
            save();
            if (doomed) wishPhotoIdsOf(doomed).forEach(function (pid) { wishPhotoDelete(pid); });
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-edit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var id = Number(btn.getAttribute("data-wish-edit"));
            var stopId = String(ui.openListId);
            var item = wishItems(stopId).filter(function (w) { return w.id === id; })[0];
            if (!item) return;
            ui.editingWish = {
              id: id,
              stopId: stopId,
              cat: item.cat,
              origText: item.text || "",
              text: item.text || "",
              confirmDiscard: false,
              err: null
            };
            renderKeepScroll();
            syncWishEditViewport();
            var el = document.getElementById("wish-edit-input");
            if (el) {
              el.scrollTop = 0;
              try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
            }
          });
        });
        function syncWishEditModalStatus() {
          var ew = ui.editingWish;
          if (!ew) return;
          var cm = wishCountMeta(ew.text);
          var cntEl = document.getElementById("wish-edit-count");
          if (cntEl) {
            cntEl.className = cm.cls;
            cntEl.textContent = cm.text;
          }
          var errText = ew.err || (cm.over ? ("已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + cm.len + " 字），請刪減 " + (cm.len - WISH_TEXT_MAX) + " 字後再儲存。") : "");
          var errEl = document.getElementById("wish-edit-err");
          if (errEl) {
            errEl.textContent = errText ? ("⚠ " + errText) : "";
            errEl.hidden = !errText;
          }
          var discEl = document.getElementById("wish-edit-discard");
          if (discEl) discEl.hidden = !ew.confirmDiscard;
          var saveBtn = app.querySelector("[data-wish-save]");
          if (saveBtn) saveBtn.disabled = cm.over;
        }
        function requestCloseWishEdit() {
          var ew = ui.editingWish;
          if (!ew) return;
          var inp = document.getElementById("wish-edit-input");
          if (inp) ew.text = inp.value;
          if (ew.text !== ew.origText) {
            ew.confirmDiscard = true;
            syncWishEditModalStatus();
            var keepBtn = app.querySelector("[data-wish-discard-keep]");
            if (keepBtn) { try { keepBtn.focus({ preventScroll: true }); } catch (e) { keepBtn.focus(); } }
            return;
          }
          ui.editingWish = null;
          renderKeepScroll();
        }
        var wishEditBackdrop = app.querySelector("[data-wish-edit-backdrop]");
        if (wishEditBackdrop) {
          wishEditBackdrop.addEventListener("click", function (ev) {
            if (ev.target === wishEditBackdrop) requestCloseWishEdit();
          });
        }
        var wishEditInput = document.getElementById("wish-edit-input");
        if (wishEditInput) {
          wishEditInput.addEventListener("input", function () {
            if (!ui.editingWish) return;
            ui.editingWish.text = wishEditInput.value;
            ui.editingWish.err = null;
            if (ui.editingWish.confirmDiscard) ui.editingWish.confirmDiscard = false;
            syncWishEditModalStatus();
          });
          wishEditInput.addEventListener("keydown", function (e) {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              var saveBtn = app.querySelector("[data-wish-save]");
              if (saveBtn && !saveBtn.disabled) saveBtn.click();
            }
          });
        }
        app.querySelectorAll("[data-wish-save]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var ew = ui.editingWish;
            if (!ew) return;
            var inp = document.getElementById("wish-edit-input");
            if (inp) ew.text = inp.value;
            var text = ew.text.trim();
            var id = ew.id;
            var stopId = ew.stopId || ui.openListId;
            var target = wishItems(stopId).filter(function (w) { return w.id === id; })[0];
            if (text.length > WISH_TEXT_MAX) {
              ew.err = "已超過 " + WISH_TEXT_MAX + " 字上限（目前 " + text.length + " 字），請刪減 " + (text.length - WISH_TEXT_MAX) + " 字後再儲存。";
              syncWishEditModalStatus();
              if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
              return;
            }
            if (!text && !(target && wishPhotoIdsOf(target).length)) {
              ew.err = "沒有照片的項目不能留空文字；若要移除整個項目請關閉後按「刪除」。";
              syncWishEditModalStatus();
              if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
              return;
            }
            guardSensitive(text, function () {
              wishItems(stopId).forEach(function (w) { if (w.id === id) w.text = text; });
              ui.editingWish = null;
              var savedOk = save();
              ui.wishNotice = savedOk ? "已更新清單文字並儲存。" : null;
              ui.wishError = savedOk ? null : "文字儲存失敗：請到「管理」分頁匯出完整備份 ZIP，並確認不是用無痕模式開啟。";
              renderKeepScroll();
            }, "#wish-edit-input");
          });
        });
        app.querySelectorAll("[data-wish-cancel]").forEach(function (btn) {
          btn.addEventListener("click", requestCloseWishEdit);
        });
        app.querySelectorAll("[data-wish-discard-keep]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ui.editingWish) return;
            ui.editingWish.confirmDiscard = false;
            syncWishEditModalStatus();
            var el = document.getElementById("wish-edit-input");
            if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
          });
        });
        app.querySelectorAll("[data-wish-discard-yes]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.editingWish = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-simblock]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; render();
          });
        });
        app.querySelectorAll("[data-wish-draft-file]").forEach(function (input) {
          input.addEventListener("click", function () { markFilePickerOpen(true); });
          input.addEventListener("cancel", function () {
            markFilePickerOpen(false);
            ui.lastUploadDiag = fmtDateTime(Date.now()) + " 清單選檔已取消（cancel 事件）";
          });
          input.addEventListener("change", function () {
            try {
              var files = Array.prototype.slice.call(input.files || []);
              var cat = input.getAttribute("data-wish-draft-file");
              var sid = input.getAttribute("data-stop-id") || ui.openListId;
              handleWishPhotoFiles({ type: "draft", cat: cat, stopId: sid }, files);
            } catch (err) {
              markFilePickerOpen(false);
              ui.wishPhotoBusy = false;
              ui.wishError = "選檔處理發生例外：" + ((err && err.message) || String(err));
              renderKeepScroll();
            }
          });
        });
        app.querySelectorAll("[data-wish-draft-remove-one]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var rmKey = wishKey(ui.openListId, btn.getAttribute("data-wish-draft-remove-one"));
            var idx = Number(btn.getAttribute("data-draft-idx"));
            var arr = ui.wishDraftList[rmKey] || [];
            var removed = arr.splice(idx, 1)[0];
            ui.wishDraftList[rmKey] = arr;
            if (removed && removed.id && !referencedPhotoIds()[removed.id]) wishPhotoDelete(removed.id);
            ui.wishNotice = arr.length ? ("已移除 1 張，還剩 " + arr.length + " 張已選照片。") : null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-draft-remove]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var rmKey = wishKey(ui.openListId, btn.getAttribute("data-wish-draft-remove"));
            var arr = ui.wishDraftList[rmKey] || [];
            ui.wishDraftList[rmKey] = [];
            var refs = referencedPhotoIds();
            arr.forEach(function (d) {
              if (d && d.id && !refs[d.id]) wishPhotoDelete(d.id);
            });
            ui.wishNotice = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-item-file]").forEach(function (input) {
          input.addEventListener("click", function () { markFilePickerOpen(true); });
          input.addEventListener("cancel", function () {
            markFilePickerOpen(false);
            ui.lastUploadDiag = fmtDateTime(Date.now()) + " 清單項目選檔已取消（cancel 事件）";
          });
          input.addEventListener("change", function () {
            try {
              var files = Array.prototype.slice.call(input.files || []);
              var itemId = Number(input.getAttribute("data-wish-item-file"));
              var sid = input.getAttribute("data-stop-id") || ui.openListId;
              handleWishPhotoFiles({ type: "item", stopId: sid, id: itemId }, files);
            } catch (err) {
              markFilePickerOpen(false);
              ui.wishPhotoBusy = false;
              ui.wishError = "選檔處理發生例外：" + ((err && err.message) || String(err));
              renderKeepScroll();
            }
          });
        });
        app.querySelectorAll("[data-wish-photo-remove-one]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.wishError = SIM_BLOCK_MSG; ui.wishNotice = null; renderKeepScroll(); return; }
            var id = Number(btn.getAttribute("data-wish-photo-remove-one"));
            var pid = btn.getAttribute("data-photo-id");
            var item = wishItems(ui.openListId).filter(function (w) { return w.id === id; })[0];
            if (!item || !pid) return;
            var nextIds = wishPhotoIdsOf(item).filter(function (x) { return x !== pid; });
            setWishPhotoIds(item, nextIds);
            if (!item.text && !nextIds.length) {
              store.wishlist[String(ui.openListId)] =
                wishItems(ui.openListId).filter(function (w) { return w.id !== id; });
              ui.wishNotice = "最後一張照片已移除；這個項目沒有文字，所以項目一併刪除了。";
            } else {
              ui.wishNotice = nextIds.length
                ? ("已移除 1 張照片，此項目還剩 " + nextIds.length + " 張照片。")
                : "照片已移除，文字項目保留。";
            }
            save();
            wishPhotoDelete(pid);
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-photo-retry]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.wishError = null;
            loadWishPhotos(true).then(function () { renderKeepScroll(); });
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-wish-photo-zoom]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var editInp = document.getElementById("wish-edit-input");
            if (editInp && ui.editingWish) ui.editingWish.text = editInp.value;
            var id = Number(btn.getAttribute("data-wish-photo-zoom"));
            var idx = Number(btn.getAttribute("data-wish-photo-idx")) || 0;
            var stopId = btn.getAttribute("data-wish-stop-id") || ui.openListId;
            var item = wishItems(stopId).filter(function (w) { return w.id === id; })[0];
            if (!item) return;
            var pids = wishPhotoIdsOf(item);
            var gallery = [];
            var mappedIdx = 0;
            pids.forEach(function (pid, pi) {
              var ph = wishPhotoCache[pid];
              if (ph && ph.full) {
                if (pi === idx) mappedIdx = gallery.length;
                gallery.push(ph.full);
              }
            });
            if (!gallery.length) return;
            ui.zoom = {
              src: gallery[mappedIdx],
              gallery: gallery.length > 1 ? gallery : null,
              idx: mappedIdx,
              title: wishZoomTitle(item),
              big: false
            };
            renderKeepScroll();
          });
        });
        var applyWheelMin = document.getElementById("apply-wheel-min");
        if (applyWheelMin) applyWheelMin.addEventListener("click", function () {
          if (ui.openDelayId) applyDelayFrom(ui.openDelayId, ui.wheelMin);
        });
        var applyClock = document.getElementById("apply-clock");
        if (applyClock) applyClock.addEventListener("click", function () {
          var stop = stopById(ui.openDelayId);
          if (stop) applyDelayFrom(stop.id, clockDiffOf(stop));
        });
        // Scroll wheels: update preview in place, never full-render while scrolling.
        function refreshWheelPreviews() {
          var stop = stopById(ui.openDelayId);
          var p1 = document.getElementById("wheel-min-preview");
          if (p1) p1.textContent = delayText(ui.wheelMin);
          var b1 = document.getElementById("apply-wheel-min");
          if (b1) b1.textContent = "套用" + (ui.wheelMin === 0 ? "（準時）" : " " + delayText(ui.wheelMin));
          var p2 = document.getElementById("clock-preview");
          if (p2) p2.textContent = fmt(ui.clockHour * 60 + ui.clockMin);
          var prompt = store.geoPrompts[0];
          if (prompt && prompt.kind === "departure-confirm") {
            var pStop = geoStopById(prompt.stopId);
            var chosen = geoClampMs(geoPromptChosenAt(prompt), prompt.minAt, prompt.maxAt);
            var pp = document.getElementById("geo-prompt-preview");
            if (pp) pp.textContent = jstTime(new Date(chosen));
            var pd = document.getElementById("geo-prompt-diff");
            if (pd && pStop) pd.textContent =
              delayText(Math.round((chosen - geoOriginalInstant(pStop, true)) / 60000));
            var sb = document.getElementById("geo-prompt-shift-btn");
            if (sb && pStop) {
              var off = geoPromptOffsetMin(pStop, chosen);
              sb.textContent = off == null ? "確認離開並順延後續行程"
                : "確認離開並" + (off > 0 ? "順延" : "提前") + "後續 " + Math.abs(off) + " 分鐘";
            }
          }
          if (stop) {
            var cd = clockDiffOf(stop);
            var p3 = document.getElementById("clock-diff-preview");
            if (p3) p3.textContent = delayText(cd);
            var b2 = document.getElementById("apply-clock");
            if (b2) b2.textContent = "套用" + (cd === 0 ? "（準時）" : " " + delayText(cd));
          }
        }
        app.querySelectorAll("[data-wheel]").forEach(function (wheel) {
          var kind = wheel.getAttribute("data-wheel");
          var items = wheel.querySelectorAll(".wheel-item");
          var current = kind === "min" ? ui.wheelMin
            : kind === "hour" ? ui.clockHour
            : kind === "prompt-hour" ? ui.geoPromptHour
            : kind === "prompt-min" ? ui.geoPromptMin
            : ui.clockMin;
          var idx = 0;
          items.forEach(function (it, i) { if (Number(it.getAttribute("data-wheel-value")) === current) idx = i; });
          wheel.scrollTop = idx * 36;
          function setFromIndex(i) {
            i = Math.max(0, Math.min(items.length - 1, i));
            var v = Number(items[i].getAttribute("data-wheel-value"));
            if (kind === "min") ui.wheelMin = v;
            else if (kind === "hour") ui.clockHour = v;
            else if (kind === "prompt-hour") ui.geoPromptHour = v;
            else if (kind === "prompt-min") ui.geoPromptMin = v;
            else ui.clockMin = v;
            items.forEach(function (it, j) {
              it.classList.toggle("selected", j === i);
              it.setAttribute("aria-selected", j === i ? "true" : "false");
            });
            refreshWheelPreviews();
          }
          wheel.addEventListener("scroll", function () {
            setFromIndex(Math.round(wheel.scrollTop / 36));
          }, { passive: true });
          items.forEach(function (it, i) {
            it.addEventListener("click", function () {
              wheel.scrollTo({ top: i * 36, behavior: "smooth" });
              setFromIndex(i);
            });
          });
          wheel.addEventListener("keydown", function (e) {
            var cur = Math.round(wheel.scrollTop / 36);
            if (e.key === "ArrowDown") { e.preventDefault(); wheel.scrollTo({ top: (cur + 1) * 36, behavior: "smooth" }); setFromIndex(cur + 1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); wheel.scrollTo({ top: (cur - 1) * 36, behavior: "smooth" }); setFromIndex(cur - 1); }
          });
        });

        // ---- now / review / settlement / export ----
        app.querySelectorAll("[data-goto-plan]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.day = btn.getAttribute("data-goto-plan");
            ui.tab = "plan"; ui.openDelayId = null; ui.openListId = null; ui.editingWish = null; ui.mapFailed = false;
            render(); window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-now-delay]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var stop = stopById(btn.getAttribute("data-now-delay"));
            if (!stop) return;
            ui.day = stopDayOf(stop);
            ui.tab = "plan";
            ui.openDelayId = stop.id;
            ui.openListId = null;
            render();
            var panel = app.querySelector(".delay-panel");
            if (panel) panel.scrollIntoView({ block: "center" });
          });
        });
        app.querySelectorAll("[data-goto-tab]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.tab = btn.getAttribute("data-goto-tab");
            enterTabHooks();
            if (!(ui.tab === "money" && refreshRate(true))) render();
            window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-review-mode]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.reviewMode = btn.getAttribute("data-review-mode");
            ui.reviewIndex = 0;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-review-day]").forEach(function (sel) {
          sel.addEventListener("change", function () {
            ui.reviewDay = sel.value;
            ui.reviewIndex = 0;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-review-seconds]").forEach(function (sel) {
          sel.addEventListener("change", function () {
            ui.reviewSeconds = Number(sel.value) || 3;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-review-step]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var slides = buildSlides();
            if (!slides.length) return;
            var delta = Number(btn.getAttribute("data-review-step")) || 1;
            ui.reviewIndex = ((ui.reviewIndex + delta) % slides.length + slides.length) % slides.length;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-review-play]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.reviewPlaying = !ui.reviewPlaying;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-review-fullscreen]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var el = document.getElementById("review-player");
            if (el && el.requestFullscreen) {
              var p = el.requestFullscreen();
              if (p && p.catch) p.catch(function () {
                ui.videoError = "此裝置／瀏覽器不允許全螢幕，請直接在頁面內播放。";
                renderKeepScroll();
              });
            } else {
              ui.videoError = "此裝置／瀏覽器不支援全螢幕播放，請直接在頁面內播放。";
              renderKeepScroll();
            }
          });
        });
        app.querySelectorAll("[data-video-export]").forEach(function (btn) {
          btn.addEventListener("click", function () { exportReviewVideo(); });
        });
        app.querySelectorAll("[data-video-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () { videoCancel = true; });
        });
        app.querySelectorAll("[data-funpass-search]").forEach(function (input) {
          var composing = false;
          input.addEventListener("compositionstart", function () { composing = true; });
          input.addEventListener("compositionend", function () {
            composing = false;
            ui.funpassQuery = input.value;
            updateFunpassSearchDom();
          });
          input.addEventListener("input", function (ev) {
            ui.funpassQuery = input.value;
            if (composing || (ev && ev.isComposing)) return;
            updateFunpassSearchDom();
          });
          input.addEventListener("search", function () {
            ui.funpassQuery = input.value;
            updateFunpassSearchDom();
          });
        });
        // ---- 我的照片 ----
        app.querySelectorAll("[data-myphoto-simblock]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-myphoto-simblock");
            ui.myPhotoMsg[sid] = "模擬模式中不能上傳照片；請先結束模擬（上方橫幅或「管理」分頁）。";
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-myphoto-file]").forEach(function (input) {
          input.addEventListener("click", function () { markFilePickerOpen(true); });
          input.addEventListener("cancel", function () {
            markFilePickerOpen(false);
            var sid = input.getAttribute("data-stop-id");
            ui.lastUploadDiag = fmtDateTime(Date.now()) + " 我的照片（" + sid + "）選檔取消（cancel 事件）";
            if (sid) {
              ui.myPhotoMsg[sid] = "已取消選取照片（未送出檔案）。";
              renderKeepScroll();
            }
          });
          input.addEventListener("change", function () {
            var sid = input.getAttribute("data-stop-id");
            try {
              var files = Array.prototype.slice.call(input.files || []);
              addMyPhotos(sid, files);
            } catch (err) {
              markFilePickerOpen(false);
              ui.myPhotoBusy = false;
              if (sid) {
                ui.myPhotoMsg[sid] = "選檔處理發生例外：" + ((err && err.message) || String(err));
                renderKeepScroll();
              }
            }
          });
        });
        app.querySelectorAll("[data-myphoto-cap-toggle]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-myphoto-cap-toggle");
            var k = "myphoto-cap-" + sid;
            var next = !ui.helpOpen[k];
            ui.helpOpen[k] = next;
            if (!next) ui.myPhotoCaptions[sid] = "";
            renderKeepScroll();
            if (next) {
              var inp = app.querySelector('[data-myphoto-caption="' + sid + '"]');
              if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
            }
          });
        });
        app.querySelectorAll("[data-myphoto-caption]").forEach(function (input) {
          input.addEventListener("input", function () {
            ui.myPhotoCaptions[input.getAttribute("data-myphoto-caption")] = input.value;
          });
        });
        app.querySelectorAll("[data-myphoto-expand]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-myphoto-expand");
            var sid = btn.getAttribute("data-stop-id");
            var closing = ui.myPhotoExpanded === id;
            ui.myPhotoExpanded = closing ? null : id;
            ui.myPhotoConfirmDelete = null;
            if (closing) renderAnchorMyPhotos(sid);
            else renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-myphoto-close]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var sid = btn.getAttribute("data-myphoto-close");
            ui.myPhotoExpanded = null;
            ui.myPhotoConfirmDelete = null;
            renderAnchorMyPhotos(sid);
          });
        });
        app.querySelectorAll("[data-myphoto-delete-ask]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-myphoto-delete-ask");
            ui.myPhotoConfirmDelete = id;
            renderKeepScroll();
            var confirmBtn = app.querySelector('[data-myphoto-delete="' + id + '"]');
            if (confirmBtn && confirmBtn.scrollIntoView) {
              try { confirmBtn.scrollIntoView({ block: "nearest" }); } catch (e) {}
            }
          });
        });
        app.querySelectorAll("[data-myphoto-delete-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.myPhotoConfirmDelete = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-myphoto-delete]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            deleteMyPhoto(btn.getAttribute("data-stop-id"),
              btn.getAttribute("data-myphoto-delete"));
          });
        });
        // ---- simulation / test mode ----
        function simSetFromInput() {
          var el = document.getElementById("sim-datetime");
          var val = el ? el.value : ui.simInput;
          if (!val) return false;
          var ms = Date.parse(val + ":00+09:00");
          if (!isFinite(ms)) ms = Date.parse(val + "+09:00");
          if (!isFinite(ms)) return false;
          ui.simInput = val;
          ui.simAtMs = ms;
          return true;
        }
        var simInputEl = document.getElementById("sim-datetime");
        if (simInputEl) simInputEl.addEventListener("input", function () { ui.simInput = simInputEl.value; });
        app.querySelectorAll("[data-sim-preset]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.simInput = btn.getAttribute("data-sim-preset");
            var el = document.getElementById("sim-datetime");
            if (el) el.value = ui.simInput;
            ui.simNotice = ui.simEnabled
              ? "已選預設模擬時間，按「套用上方時間（保留演練記錄）」即可推進時間並保留目前狀態。"
              : "已選預設模擬時間，按「啟用模擬並到「現在」頁」開始演練。";
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-sim-jump]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!simSetFromInput()) {
              ui.simNotice = "請先選一個假想的日本日期時間。";
              render();
              return;
            }
            ui.simEnabled = true;
            geoStopWatch();
            ui.helpOpen["sim-section"] = true;
            ui.simStartedAtReal = Date.now();
            ui.pendingEarlyVisit = null;
            ui.editingWish = null;
            ui.editingNote = null;
            ui.wishError = null;
            ui.wishNotice = null;
            ui.openDelayId = null;
            ui.openMoveId = null;
            var simDay = effectiveTodayStr();
            if (DAYS.some(function (d) { return d.day === simDay; })) ui.day = simDay;
            var svCnt = Object.keys(ui.simVisits).length;
            var skCnt = Object.keys(ui.simSkipped).length;
            var hasOrd = isDayOrderCustomFor(ui.simOrder);
            ui.simNotice = "已推進模擬時間至 " + simDay + " " + jstTime(new Date(nowMs())) +
              "，已保留演練記錄（打卡 " + svCnt + " 站、略過 " + skCnt + " 站" +
              (hasOrd ? "、含改期／調序" : "") + "）。";
            ui.planNotice = "模擬時間已推進至 " + simDay.slice(5).replace("-", "/") + " " +
              jstTime(new Date(nowMs())) + "，已保留先前的模擬略過、打卡與改期狀態。";
            ui.tab = "plan";
            render();
            window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-sim-start]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!simSetFromInput()) {
              ui.simNotice = "請先選一個假想的日本日期時間。";
              render();
              return;
            }
            ui.simEnabled = true;
            geoStopWatch();
            ui.helpOpen["sim-section"] = true;
            ui.simStartedAtReal = Date.now();
            ui.simVisits = {};
            ui.pendingEarlyVisit = null;
            ui.simDelays = {};
            ui.simSkipped = {};
            ui.simOrder = JSON.parse(JSON.stringify(store.dayOrder || {}));
            ui.simMoveFloors = JSON.parse(JSON.stringify(store.moveFloors || {}));
            ui.simCustomStops = JSON.parse(JSON.stringify(store.customStops || []));
            ui.simPocket = (store.pocket || []).slice();
            ui.simStopDurations = JSON.parse(JSON.stringify(store.stopDurations || {}));
            ui.editingWish = null;
            ui.editingNote = null;
            ui.wishError = null;
            ui.wishNotice = null;
            ui.planNotice = null;
            ui.geoNotice = null;
            var simDay = effectiveTodayStr();
            if (DAYS.some(function (d) { return d.day === simDay; })) ui.day = simDay;
            ui.tab = "now";
            ui.simNotice = null;
            render();
            window.scrollTo(0, 0);
          });
        });
        app.querySelectorAll("[data-sim-exit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.simEnabled = false;
            ui.simStartedAtReal = null;
            ui.simVisits = {};
            ui.pendingEarlyVisit = null;
            ui.simDelays = {};
            ui.simSkipped = {};
            ui.simOrder = {};
            ui.simMoveFloors = {};
            ui.simCustomStops = [];
            ui.simPocket = [];
            ui.simStopDurations = {};
            ui.planNotice = null;
            ui.geoNotice = null;
            ui.moneyError = null; ui.wishError = null;
            ui.exportMsg = null; ui.importMsg = null;
            if (store.geoEnabled) { geoStartWatch(); geoSampleNow("foreground"); }
            ui.simNotice = "模擬結束，已回到真實時間；模擬記錄已清除，真實資料未受影響。";
            render();
          });
        });
        app.querySelectorAll("[data-sim-clear]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.simStartedAtReal = Date.now(); // clock back to the chosen sim time
            ui.simVisits = {};
            ui.pendingEarlyVisit = null;
            ui.simDelays = {};
            ui.simSkipped = {};
            ui.simOrder = JSON.parse(JSON.stringify(store.dayOrder || {}));
            ui.simMoveFloors = JSON.parse(JSON.stringify(store.moveFloors || {}));
            ui.simCustomStops = JSON.parse(JSON.stringify(store.customStops || []));
            ui.simPocket = (store.pocket || []).slice();
            ui.simStopDurations = JSON.parse(JSON.stringify(store.stopDurations || {}));
            ui.planNotice = null;
            ui.geoNotice = null;
            ui.simNotice = "模擬記錄已清除，模擬時間已回到設定時刻，可重新演練。";
            render();
          });
        });
        // ---- one-tap reset ----
        app.querySelectorAll("[data-reset-trip]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.resetConfirmTrip = true;
            ui.resetConfirmFull = false;
            ui.resetStep = 1;
            ui.resetNotice = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-reset-all]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.resetConfirmFull = true;
            ui.resetConfirmTrip = false;
            ui.resetStep = 1;
            ui.resetNotice = null;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-reset-next]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.resetStep = 2;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-reset-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.resetConfirmTrip = false;
            ui.resetConfirmFull = false;
            ui.resetStep = 1;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-reset-confirm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.resetConfirmFull) resetEverything();
            else resetTripRecords();
            ui.resetStep = 1;
          });
        });
        app.querySelectorAll("[data-reset-undo]").forEach(function (btn) {
          btn.addEventListener("click", function () { undoResetTripRecords(); });
        });
        app.querySelectorAll("[data-export]").forEach(function (btn) {
          btn.addEventListener("click", function () { doExport(btn.getAttribute("data-export")); });
        });
        app.querySelectorAll("[data-export-share]").forEach(function (btn) {
          btn.addEventListener("click", sharePendingExport);
        });
        app.querySelectorAll("[data-export-download]").forEach(function (link) {
          link.addEventListener("click", downloadPendingExportClicked);
        });
        app.querySelectorAll("[data-export-open]").forEach(function (link) {
          link.addEventListener("click", openPendingExportClicked);
        });
        app.querySelectorAll("[data-export-confirm-saved]").forEach(function (btn) {
          btn.addEventListener("click", confirmPendingExportSaved);
        });
        app.querySelectorAll("[data-export-close]").forEach(function (btn) {
          btn.addEventListener("click", closePendingExport);
        });
        app.querySelectorAll("[data-export-text]").forEach(function (btn) {
          btn.addEventListener("click", function () { doExport("text"); });
        });
        app.querySelectorAll("[data-backup-text-copy]").forEach(function (btn) {
          btn.addEventListener("click", copyBackupText);
        });
        app.querySelectorAll("[data-backup-text-confirm]").forEach(function (btn) {
          btn.addEventListener("click", confirmBackupTextSaved);
        });
        app.querySelectorAll("[data-backup-text-close]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.backupText = null;
            ui.exportMsg = "備份文字已關閉、尚未確認貼上保存，上次備份時間未更新。需要時再按「複製備份文字」產生。";
            render();
          });
        });
        app.querySelectorAll("[data-backup-reminder-dismiss]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.backupReminderDismissed = true;
            renderKeepScroll();
          });
        });
        app.querySelectorAll("[data-storage-refresh]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.storageMsg = "正在重新計算容量…";
            renderKeepScroll();
            storageEstimate.at = 0;
            refreshStorageEstimate(false).then(function () {
              ui.storageMsg = storageEstimate.error
                ? "這個瀏覽器不提供總容量查詢，已更新本程式自己的用量計算。"
                : "容量已更新：" + fmtDateTime(Date.now()) + "（若剛刪照片，系統背景回收可能稍後才反映在整體估算）。";
              renderKeepScroll();
            });
            if (!wishPhotoLoadOk) loadWishPhotos(true);
          });
        });
        app.querySelectorAll("[data-photo-selftest]").forEach(function (btn) {
          btn.addEventListener("click", function () { runPhotoSelfTest(); });
        });
        app.querySelectorAll("[data-storage-purge]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.storagePurging) return;
            ui.storagePurging = true;
            ui.storagePurgeMsg = "正在清理孤兒檔與離線快取…";
            ui.storageMsg = ui.storagePurgeMsg;
            renderKeepScroll();
            purgeOrphansAndCaches().then(function (res) {
              ui.storagePurging = false;
              var doneMsg = "✓ 清理完成（" + fmtDateTime(Date.now()) + "）：清除孤兒檔 " +
                res.orphanCount + " 筆、離線快取 " + res.cacheCount +
                " 組；你的清單、記帳與有效照片皆完整保留。";
              ui.storagePurgeMsg = doneMsg;
              ui.storageMsg = doneMsg;
              renderKeepScroll();
            }).catch(function () {
              ui.storagePurging = false;
              var errMsg = "清理過程發生異常，請重新整理後再試。";
              ui.storagePurgeMsg = errMsg;
              ui.storageMsg = errMsg;
              renderKeepScroll();
            });
          });
        });

        // Money tab (rate refreshes automatically on entering the tab)
        var clearManual = document.getElementById("clear-manual");
        if (clearManual) clearManual.addEventListener("click", function () {
          if (ui.simEnabled) { ui.moneyError = SIM_BLOCK_MSG; render(); return; }
          store.manualRate = null;
          save();
          render();
          refreshRate();
        });
        // Tax-rate & tax-free live DOM updates inside the entry form.
        // Local DOM updates only, so typing never loses focus.
        function refreshTaxFree() {
          var n = Number(ui.expAmount);
          var r = currentRate().rate;
          var pay = calcExpensePayable(n, ui.taxFreeMode, ui.expCategory);
          var bar = document.getElementById("tax-rate-bar");
          if (bar) bar.hidden = ui.taxFreeMode !== "excl";
          app.querySelectorAll("[data-excl-rate]").forEach(function (b) {
            b.setAttribute("aria-pressed", String(b.getAttribute("data-excl-rate") === pay.rateKey));
          });
          app.querySelectorAll("[data-taxfree-mode]").forEach(function (b) {
            var on = b.getAttribute("data-taxfree-mode") === ui.taxFreeMode;
            b.setAttribute("aria-pressed", String(on));
          });
          var amtOut = document.getElementById("exp-amount-result");
          if (amtOut) {
            if (pay.valid && r != null)
              amtOut.textContent = (pay.taxJpy > 0 ? "實付 " : "") + jpy(pay.finalJpy) + " \u2248 NT$" + Math.round(pay.finalJpy * r).toLocaleString();
            else
              amtOut.innerHTML = '<span class="small dim" style="font-weight:400">輸入日圓金額，即時換算台幣</span>';
          }
          var taxLabel = document.getElementById("exp-tax-label");
          if (taxLabel) taxLabel.textContent = pay.statusText +
            (!ui.taxFreeOpen && ui.taxFreeNotice ? "（" + ui.taxFreeNotice + "）" : "");
          var submitBtn = document.getElementById("add-expense");
          if (submitBtn) submitBtn.textContent = (ui.editingExpenseId != null ? "儲存修改" : "記帳") + pay.btnSuffix;
          var out = document.getElementById("taxfree-result");
          if (out) out.innerHTML = taxFreeResultHtml(n, ui.taxFreeMode, r);
          var applyState = taxFreeApplyState(n, ui.taxFreeMode);
          var applyBtn = document.getElementById("taxfree-apply");
          if (applyBtn) {
            applyBtn.style.display = applyState.btn == null ? "none" : "";
            applyBtn.textContent = applyState.btn || "";
          }
          var applyNote = document.getElementById("taxfree-apply-note");
          if (applyNote) {
            applyNote.className = applyState.applied ? "taxfree-applied" : "small dim";
            applyNote.textContent = applyState.note;
          }
        }
        var taxFreeToggle = document.getElementById("taxfree-toggle");
        if (taxFreeToggle) taxFreeToggle.addEventListener("click", function () {
          ui.taxFreeOpen = !ui.taxFreeOpen;
          renderKeepScroll();
        });
        app.querySelectorAll("[data-taxfree-mode]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var targetMode = btn.getAttribute("data-taxfree-mode") === "excl" ? "excl" : "incl";
            if (targetMode === ui.taxFreeMode) return;
            var conv = ui.taxConversion;
            if (conv && taxConversionActive(Number(ui.expAmount), ui.taxFreeMode) &&
                targetMode === conv.fromMode) {
              ui.expAmount = String(conv.fromAmount);
              ui.taxFreeMode = conv.fromMode;
              ui.taxConversion = null;
              ui.exclTaxUserSet = false;
              ui.taxFreeNotice = "\u2713 已還原為原金額：" + taxModeLabel(conv.fromMode) +
                " " + jpy(Math.round(conv.fromAmount)) + "。";
              var amtEl = document.getElementById("exp-amount");
              if (amtEl) amtEl.value = ui.expAmount;
            } else {
              ui.taxFreeMode = targetMode;
              ui.exclTaxUserSet = false;
              clearTaxConversion();
            }
            saveDrafts();
            refreshTaxFree();
          });
        });
        app.querySelectorAll("[data-excl-rate]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var rKey = btn.getAttribute("data-excl-rate");
            if (rKey !== "10" && rKey !== "8" && rKey !== "0") return;
            ui.exclTaxRate = rKey;
            ui.exclTaxUserSet = true;
            clearTaxConversion();
            saveDrafts();
            refreshTaxFree();
          });
        });
        var taxFreeApply = document.getElementById("taxfree-apply");
        if (taxFreeApply) taxFreeApply.addEventListener("click", function () {
          var conv = taxFreeApplyAmount(Number(ui.expAmount), ui.taxFreeMode);
          if (conv == null) return;
          ui.taxConversion = {
            fromAmount: Number(ui.expAmount), fromMode: ui.taxFreeMode,
            toAmount: conv.amount, toMode: conv.mode
          };
          ui.taxFreeNotice = null;
          ui.expAmount = String(conv.amount);
          ui.taxFreeMode = conv.mode;
          ui.exclTaxRate = "0";
          ui.exclTaxUserSet = true;
          var amtEl = document.getElementById("exp-amount");
          if (amtEl) amtEl.value = ui.expAmount;
          saveDrafts();
          refreshTaxFree();
        });
        var manual = document.getElementById("manual-rate");
        if (manual) manual.addEventListener("input", function () { ui.manualInput = manual.value; });
        var setManual = document.getElementById("set-manual");
        if (setManual) setManual.addEventListener("click", function () {
          if (ui.simEnabled) { ui.moneyError = SIM_BLOCK_MSG; render(); return; }
          var r = Number(ui.manualInput);
          if (r > 0 && r <= 10) {
            store.manualRate = { rate: r, date: new Date().toISOString().slice(0, 10) };
            ui.manualInput = "";
            ui.moneyError = null;
            ui.rateError = null;
            save();
          } else {
            ui.moneyError = "請填正確的手動匯率";
          }
          render();
        });
        var expAmount = document.getElementById("exp-amount");
        if (expAmount) expAmount.addEventListener("input", function () {
          ui.expAmount = expAmount.value;
          clearTaxConversion();
          saveDrafts();
          refreshTaxFree();
        });
        var expPayment = document.getElementById("exp-payment");
        if (expPayment) expPayment.addEventListener("change", function () { ui.expPayment = expPayment.value; saveDrafts(); });
        var expCategory = document.getElementById("exp-category");
        if (expCategory) expCategory.addEventListener("change", function () {
          ui.expCategory = expCategory.value;
          saveDrafts();
          if (ui.expCategory === "購物" && !ui.taxFreeOpen) {
            ui.taxFreeOpen = true;
            renderKeepScroll();
          } else {
            refreshTaxFree();
          }
        });
        var expStop = document.getElementById("exp-stop");
        if (expStop) expStop.addEventListener("change", function () { ui.expStopId = expStop.value; saveDrafts(); });
        var expNote = document.getElementById("exp-note");
        if (expNote) expNote.addEventListener("input", function () {
          ui.expNote = expNote.value;
          saveDrafts();
          resizeWishTextarea(expNote);
          var eCm = expNoteCountMeta(expNote.value);
          var eCnt = document.getElementById("exp-note-count");
          if (eCnt) {
            eCnt.className = eCm.cls;
            eCnt.textContent = eCm.text;
            eCnt.hidden = eCm.len === 0;
          }
        });
        var addBtn = document.getElementById("add-expense");
        if (addBtn) addBtn.addEventListener("click", function () {
          if (ui.simEnabled) { ui.moneyError = SIM_BLOCK_MSG; render(); return; }
          var rawAmount = Number(ui.expAmount);
          if (!Number.isInteger(rawAmount) || rawAmount <= 0 || rawAmount > 10000000) {
            ui.moneyError = "請填正確的日圓金額（正整數）";
            render();
            return;
          }
          var pay = calcExpensePayable(rawAmount, ui.taxFreeMode, ui.expCategory);
          var amount = pay.finalJpy;
          if (!Number.isInteger(amount) || amount <= 0 || amount > 10000000) {
            ui.moneyError = "換算後的日圓金額超出範圍，請重新確認";
            render();
            return;
          }
          var trimmedExpNote = ui.expNote.trim();
          if (trimmedExpNote.length > 500) {
            ui.moneyError = "備註已超過 500 字上限（目前 " + trimmedExpNote.length + " 字），請刪減後再儲存。";
            renderKeepScroll();
            return;
          }
          guardSensitive(trimmedExpNote, function () {
          if (ui.editingExpenseId != null) {
            var target = store.expenses.filter(function (e) { return e.id === ui.editingExpenseId; })[0];
            if (target) {
              target.amountJpy = amount;
              target.category = ui.expCategory;
              target.payment = ui.expPayment === "刷卡" ? "刷卡" : "現金";
              target.taxMode = pay.saveTaxMode;
              target.origExclJpy = pay.origExclJpy;
              target.taxRatePct = pay.taxRatePct;
              target.stopId = ui.expStopId || null;
              target.note = ui.expNote.trim();
              if (!target.rateJpyToTwd) target.rateJpyToTwd = currentRate().rate;
            }
            ui.editingExpenseId = null;
          } else {
            store.expenses.push({
              id: Date.now() + Math.floor(Math.random() * 1000),
              day: ui.day,
              stopId: ui.expStopId || null,
              amountJpy: amount,
              category: ui.expCategory,
              payment: ui.expPayment === "刷卡" ? "刷卡" : "現金",
              taxMode: pay.saveTaxMode,
              origExclJpy: pay.origExclJpy,
              taxRatePct: pay.taxRatePct,
              rateJpyToTwd: currentRate().rate,
              note: ui.expNote.trim()
            });
          }
          var savedAmount = ui.expAmount, savedNote = ui.expNote;
          ui.expAmount = "";
          ui.expNote = "";
          ui.moneyError = null;
          clearTaxConversion();
          ui.taxFreeMode = "incl";
          ui.exclTaxRate = "10";
          ui.exclTaxUserSet = false;
          if (!save()) {
            // Keep the typed values so nothing is silently lost.
            ui.expAmount = savedAmount;
            ui.expNote = savedNote;
            ui.moneyError = "儲存失敗：這筆先顯示在明細中，但關閉後可能消失。請到「管理」分頁匯出完整備份 ZIP，並確認不是用無痕模式開啟。";
          }
          saveDrafts();
          render();
          }, "#exp-note");
        });
        var cancelEditBtn = document.getElementById("cancel-edit-expense");
        if (cancelEditBtn) cancelEditBtn.addEventListener("click", function () {
          ui.editingExpenseId = null;
          ui.expAmount = "";
          ui.expNote = "";
          ui.moneyError = null;
          clearTaxConversion();
          ui.taxFreeMode = "incl";
          ui.exclTaxRate = "10";
          ui.exclTaxUserSet = false;
          saveDrafts();
          render();
        });
        app.querySelectorAll("[data-edit-expense]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.moneyError = SIM_BLOCK_MSG; render(); return; }
            var id = Number(btn.getAttribute("data-edit-expense"));
            var e = store.expenses.filter(function (x) { return x.id === id; })[0];
            if (!e) return;
            ui.editingExpenseId = id;
            ui.expAmount = String(e.amountJpy);
            ui.expCategory = e.category;
            ui.expPayment = e.payment === "刷卡" ? "刷卡" : "現金";
            ui.expStopId = e.stopId || "";
            ui.expNote = e.note || "";
            ui.taxFreeOpen = e.category === "購物";
            ui.taxFreeMode = e.taxMode === "excl" ? "excl" : "incl";
            // Existing record's amountJpy is already the stored figure: do not auto-add tax again on edit.
            ui.exclTaxRate = e.taxMode === "excl" ? "0" : "10";
            ui.exclTaxUserSet = e.taxMode === "excl";
            clearTaxConversion();
            ui.moneyError = null;
            saveDrafts();
            render();
            var el = document.getElementById("exp-amount");
            if (el) el.focus();
          });
        });
        app.querySelectorAll("[data-del-expense]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.moneyError = SIM_BLOCK_MSG; render(); return; }
            var id = Number(btn.getAttribute("data-del-expense"));
            store.expenses = store.expenses.filter(function (e) { return e.id !== id; });
            if (ui.editingExpenseId === id) ui.editingExpenseId = null;
            save();
            render();
          });
        });
        // ---- backup import ----
        var importFile = document.getElementById("import-file");
        if (importFile) importFile.addEventListener("change", function () {
          if (ui.simEnabled) { ui.importMsg = SIM_BLOCK_MSG; ui.pendingImport = null; render(); return; }
          var file = importFile.files && importFile.files[0];
          importFile.value = "";
          if (!file) return;
          if (file.size > 256 * 1024 * 1024) {
            ui.importMsg = "備份檔太大了（超過 256MB），無法匯入。";
            ui.pendingImport = null;
            render();
            return;
          }
          ui.importMsg = "正在讀取備份…";
          render();
          parseImportFile(file).then(function (parsed) {
            ui.pendingImport = parsed;
            ui.importMsg = null;
            render();
          }).catch(function (e) {
            ui.pendingImport = null;
            ui.importMsg = (e && e.message) ? e.message : "備份讀取失敗，請重新選擇。";
            render();
          });
        });
        var importPaste = document.getElementById("import-paste");
        if (importPaste) importPaste.addEventListener("input", function () {
          ui.importPasteText = importPaste.value;
        });
        app.querySelectorAll("[data-import-paste]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.importMsg = SIM_BLOCK_MSG; ui.pendingImport = null; render(); return; }
            var text = (ui.importPasteText || "").trim();
            if (!text) {
              ui.importMsg = "還沒貼上備份文字：先把備忘錄裡整段備份文字複製回來，貼到上方框框再按這顆。";
              render();
              return;
            }
            try {
              var parsed = parseImportPayload(text, null);
              parsed.sourceKind = "json";
              parsed.fileName = "貼上的備份文字";
              parsed.warnings = [];
              if (parsed.summary.missingPhotos > 0)
                parsed.warnings.push("這段備份文字有 " + parsed.summary.missingPhotos +
                  " 張清單照片只有記錄、沒有照片檔案本身；要還原照片請改選完整備份 ZIP。");
              ui.pendingImport = parsed;
              ui.importPasteText = "";
              ui.importMsg = null;
            } catch (e) {
              ui.pendingImport = null;
              ui.importMsg = (e && e.message) ? e.message : "備份文字讀取失敗，請確認整段都有複製到。";
            }
            render();
          });
        });
        app.querySelectorAll("[data-import-confirm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (ui.simEnabled) { ui.importMsg = SIM_BLOCK_MSG; render(); return; }
            if (!ui.pendingImport) return;
            var parsed = ui.pendingImport;
            ui.importMsg = "匯入中…";
            render();
            applyImport(parsed).catch(function () {
              ui.importMsg = "匯入時發生錯誤，資料可能未完整還原；請重新匯入一次。";
              render();
            });
          });
        });
        app.querySelectorAll("[data-import-cancel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            ui.pendingImport = null;
            ui.importMsg = "已取消匯入，目前資料未變更。";
            render();
          });
        });
      }

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && ui.sensitiveWarn) { cancelSensitiveWarn(); return; }
        if (e.key === "Escape" && (ui.zoom || ui.phrase)) {
          ui.zoom = null;
          ui.phrase = null;
          renderKeepScroll();
          return;
        }
        if (e.key === "Escape" && ui.editingWish) {
          var escBtn = app.querySelector("[data-wish-cancel]");
          if (escBtn) escBtn.click();
          else { ui.editingWish = null; renderKeepScroll(); }
          return;
        }
        if (e.key === "Escape" && ui.editingNote) {
          var escNBtn = app.querySelector("[data-note-cancel]");
          if (escNBtn) escNBtn.click();
          else { ui.editingNote = null; renderKeepScroll(); }
        }
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", syncWishEditViewport);
        window.visualViewport.addEventListener("scroll", syncWishEditViewport);
      }
      var wishClampResizeTimer = null;
      window.addEventListener("resize", function () {
        if (wishClampResizeTimer) clearTimeout(wishClampResizeTimer);
        wishClampResizeTimer = setTimeout(function () {
          wishClampResizeTimer = null;
          syncNoteTextClamps();
          syncWishTextClamps();
        }, 120);
      });
      // Service Worker (GitHub Pages): sw.js sits next to index.html
      // in the repo root, so its scope covers the whole page and
      // offline opening is real. The assets/ copy is only a fallback
      // for previews where the root file is not served.
      if ("serviceWorker" in navigator) {
        try {
          navigator.serviceWorker.register("./sw.js").catch(function () {});
        } catch (e) {}
      }
      // Auto-Sync Real Date (承襲比價系統 v1.5 跨夜自動對齊機制)
      function syncRealDate() {
        var freshToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date());
        if (freshToday !== todayStr) {
          var prevToday = todayStr;
          todayStr = freshToday;
          if (!ui.simEnabled && ui.day === prevToday && DAYS.some(function (d) { return d.day === freshToday; })) {
            ui.day = freshToday;
          }
          renderKeepScroll();
        }
      }
      app.addEventListener("error", function (ev) {
        var t = ev && ev.target;
        if (!t || t.tagName !== "IMG") return;
        var pk = t.getAttribute("data-photo-key");
        if (!pk) return;
        if (t.dataset && t.dataset.fb && t.src !== t.dataset.fb) return;
        failedStopPhotos[pk] = true;
      }, true);
      window.addEventListener("touchstart", cancelPendingScrollAnchor, { passive: true });
      window.addEventListener("wheel", cancelPendingScrollAnchor, { passive: true });
      setInterval(function () {
        var ae = document.activeElement;
        if (document.visibilityState && document.visibilityState !== "visible") return;
        // Only rebuild on views with live ticking clocks/countdowns (現在 tab,
        // or 行程 tab during active trip today / simulation). Never tear down
        // static browsing pages every 30s (eliminates idle iOS scroll drift).
        var tpTick = tripPhase();
        var needsLiveTick = (ui.tab === "now") ||
          (ui.tab === "plan" && (ui.simEnabled || (tpTick.inTrip && ui.day === tpTick.today)));
        if (!needsLiveTick) return;
        if (ui.filePickerOpen || ui.myPhotoBusy || ui.wishPhotoBusy ||
            ui.sensitiveWarn || ui.zoom || ui.phrase || ui.editingWish || ui.editingNote || ui.openDelayId != null || ui.openMoveId != null || ui.openListId != null || ui.addStopOpen || ui.pocketOpen ||
            ui.openVisitEditId != null || ui.pendingImport || ui.backupText || ui.resetConfirmFull || ui.resetConfirmTrip ||
            store.geoPrompts.some(function (p) { return p.kind === "departure-confirm"; })) return;
        if (ae && (ae.tagName === "INPUT" || ae.tagName === "SELECT" || ae.tagName === "TEXTAREA")) return;
        renderKeepScroll();
      }, 30000);
      // Geolocation dwell/exit timers also advance while standing still
      // (watchPosition may not fire without movement), using the last fix
      // only while it is still fresh.
      setInterval(function () {
        if (!store.geoEnabled || !ui.geoLastFix || !store.geoTrack) return;
        var now = Date.now();
        if (now - ui.geoLastFix.at > 180000) return;
        if (store.geoTrack.phase === "candidate" &&
            now - store.geoTrack.enteredAt >= GEO_DWELL_MS)
          geoProcessFix({ lat: ui.geoLastFix.lat, lng: ui.geoLastFix.lng, acc: ui.geoLastFix.acc, speed: 0, at: now }, { sample: "timer" });
        else if (store.geoTrack.phase === "exiting" &&
            now - store.geoTrack.exitSince >= GEO_EXIT_MS)
          geoProcessFix({ lat: ui.geoLastFix.lat, lng: ui.geoLastFix.lng, acc: ui.geoLastFix.acc, speed: 0, at: now }, { sample: "timer" });
        else geoUpdateStatusDom();
      }, 15000);
      // Flush on hide/close: mutations already save synchronously, so
      // this only retries a previously failed save + drafts. It must
      // NOT blindly rewrite the store, or a stale tab could overwrite
      // newer data saved by another tab.
      function flushOnHide() {
        stopMapLocationWatch();
        if (saveState.failed) save();
        if (draftSaveFailed) saveDrafts();
      }
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible") { flushOnHide(); return; }
        syncRealDate();
        // Back in the foreground after lock-screen / app switch: take one
        // fresh intermittent sample immediately so arrival/departure can
        // catch up even if the user closes the app again right away.
        if (!wishPhotoLoadOk) loadWishPhotos();
        if (ui.mapLocActive && ui.tab === "map") startMapLocationWatch();
        if (!store.geoEnabled) return;
        geoStartWatch();
        geoSampleNow("foreground");
      });
      window.addEventListener("pagehide", flushOnHide);
      // Another tab/window saved newer data: adopt it instead of letting
      // this stale copy overwrite it on the next mutation.
      window.addEventListener("storage", function (e) {
        if (!e || e.key !== LS_KEY || !e.newValue) return;
        try {
          var incoming = JSON.parse(e.newValue);
          if (!incoming || typeof incoming !== "object") return;
          if (JSON.stringify(incoming) === JSON.stringify(store)) return;
          if (typeof incoming._rev === "number" &&
              typeof store._rev === "number" && incoming._rev <= store._rev)
            return; // stale tab: never roll back newer data
          migrateStoreData(incoming);
          sanitizeStoreData(incoming);
          delete incoming._migrated;
          var fresh = {
            schemaVersion: 2, _rev: 0, _savedAt: 0,
            delays: {}, expenses: [], rate: null, manualRate: null,
            wishlist: {}, geoEnabled: false, geoVisits: {}, geoTrack: null,
            geoPrompts: [], geoRadius: {}, skipped: {}, dayOrder: {}, moveFloors: {}, customStops: [], pocket: [], stopDurations: {}, stopNotes: {}, myPhotos: []
          };
          store = Object.assign(fresh, incoming);
          saveState.failed = false;
          saveState.at = Date.now();
          storageOk = true;
          loadWishPhotos(true);
          renderKeepScroll();
        } catch (err) {}
      });
      window.addEventListener("focus", syncRealDate);
      window.addEventListener("pageshow", function () {
        syncRealDate();
        if (!wishPhotoLoadOk) loadWishPhotos();
        if (!store.geoEnabled) return;
        geoStartWatch();
        geoSampleNow("open");
      });
      maybeRefreshOnOpen();
      render();
      requestPersistentStorage();
      refreshStorageEstimate(false);
      loadWishPhotos();
      if (store.geoEnabled) {
        geoStartWatch();
        geoSampleNow("open");
      }
      }
// Okinawa Trip Assistant v2.28 release package (custom stop photos + clean local photo captions)
