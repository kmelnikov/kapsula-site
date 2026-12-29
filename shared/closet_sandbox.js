// Interactive on-device browser closet sandbox for /closet/ (0 uploads, 100% local).
(function () {
  var WEATHER_MODES = {
    rain2: { en: "2°C · Light rain", pl: "2°C · Lekki deszcz", preferWarm: true, needBoots: true },
    crisp9: { en: "9°C · Crisp sun", pl: "9°C · Słonecznie", preferWarm: false, needBoots: false }
  };

  var OCCASIONS = {
    everyday: { en: "Everyday", pl: "Na co dzień" },
    work: { en: "Work", pl: "Praca" },
    evening: { en: "Evening", pl: "Wieczór" }
  };

  var BASE_ITEMS = [
    { id: "coat", slot: "outer", photo: "../assets/garments/coat-alt.png?v=4", en: "Camel Trench", pl: "Beżowy trencz", warm: true, tags: ["everyday", "work", "evening"], active: true, wears: 3 },
    { id: "blazer", slot: "outer", photo: "../assets/garments/blazer.png?v=4", en: "Wool Blazer", pl: "Marynarka wełniana", warm: false, tags: ["work", "evening"], active: true, wears: 2 },
    { id: "sweater", slot: "top", photo: "../assets/garments/sweater.png?v=4", en: "Merino Knit", pl: "Sweter merynos", warm: true, tags: ["everyday", "work"], active: true, wears: 4 },
    { id: "shirt", slot: "top", photo: "../assets/garments/shirt.png?v=4", en: "Poplin Shirt", pl: "Koszula popelinowa", warm: false, tags: ["everyday", "work", "evening"], active: true, wears: 1 },
    { id: "trousers", slot: "bottom", photo: "../assets/garments/trousers.png?v=4", en: "Pleated Trousers", pl: "Spodnie z kantem", warm: true, tags: ["work", "evening"], active: true, wears: 2 },
    { id: "jeans", slot: "bottom", photo: "../assets/garments/jeans.png?v=4", en: "Straight Jeans", pl: "Proste jeansy", warm: false, tags: ["everyday", "work"], active: true, wears: 3 },
    { id: "boots", slot: "shoes", photo: "../assets/garments/boots.png?v=4", en: "Chelsea Boots", pl: "Botki skórzane", warm: true, tags: ["everyday", "work", "evening"], active: true, wears: 2 },
    { id: "sneakers", slot: "shoes", photo: "../assets/garments/sneakers.png?v=4", en: "Linen Sneakers", pl: "Jasne sneakersy", warm: false, tags: ["everyday"], active: true, wears: 1 }
  ];

  var MAX_IMAGE_BYTES = 15 * 1024 * 1024;
  var items = BASE_ITEMS.map(function (x) { return Object.assign({}, x); });
  var weatherKey = "rain2";
  var occasionKey = "everyday";
  var lookCursor = 0;
  var lastLoggedCount = 0;
  var uploadError = "";

  function isImageUploadValid(file) {
    if (!file || !file.type) return false;
    if (String(file.type).toLowerCase().indexOf("image/") !== 0) return false;
    return typeof file.size !== "number" || file.size <= MAX_IMAGE_BYTES;
  }

  function currentLang() {
    return document.documentElement.getAttribute("lang") === "pl" ? "pl" : "en";
  }

  function scoreLook(pieces, weather, occasion) {
    var score = 0;
    pieces.forEach(function (piece) {
      if (piece.tags.indexOf(occasion) !== -1) score += 3;
      if (weather.preferWarm && piece.warm) score += 2;
      if (!weather.preferWarm && !piece.warm) score += 1;
      if (weather.needBoots && piece.id === "boots") score += 4;
      score -= piece.wears * 0.4;
    });
    return score;
  }

  function cartesianProduct(groups) {
    return groups.reduce(function (acc, list) {
      var next = [];
      acc.forEach(function (prefix) {
        list.forEach(function (item) { next.push(prefix.concat([item])); });
      });
      return next;
    }, [[]]);
  }

  function generateLooksFrom(itemList, wKey, occKey) {
    var active = itemList.filter(function (i) { return i.active; });
    var groups = ["outer", "top", "bottom", "shoes"].map(function (slot) {
      return active.filter(function (i) { return i.slot === slot; });
    });
    var weather = WEATHER_MODES[wKey] || WEATHER_MODES.rain2;
    var combos = cartesianProduct(groups).map(function (pieces) {
      return { pieces: pieces, score: scoreLook(pieces, weather, occKey) };
    });
    combos.sort(function (a, b) { return b.score - a.score; });
    return combos;
  }

  function generateLooks() {
    return generateLooksFrom(items, weatherKey, occasionKey);
  }

  function renderSandbox() {
    var root = document.getElementById("closet-sandbox-root");
    if (!root) return;
    var lang = currentLang();
    var looks = generateLooks();
    if (lookCursor >= looks.length) lookCursor = 0;
    var current = looks[lookCursor] || null;
    var activeCount = items.filter(function (i) { return i.active; }).length;

    var weatherHtml = Object.keys(WEATHER_MODES).map(function (k) {
      return '<button type="button" class="sandbox-chip ' + (weatherKey === k ? "active" : "") + '" data-sb-weather="' + k + '">' + WEATHER_MODES[k][lang] + '</button>';
    }).join("");

    var occHtml = Object.keys(OCCASIONS).map(function (k) {
      return '<button type="button" class="sandbox-chip ' + (occasionKey === k ? "active" : "") + '" data-sb-occ="' + k + '">' + OCCASIONS[k][lang] + '</button>';
    }).join("");

    var lookHtml = current
      ? (
        '<div class="outfit-spread">' +
          current.pieces.map(function (p, pos) {
            var cls = pos === 0 ? "hero-piece" : (pos === 3 ? "span-bottom" : "");
            return '<div class="mini-tile ' + cls + '"><img src="' + p.photo + '" alt="' + p[lang] + '" /></div>';
          }).join("") +
        '</div>' +
        '<div class="outfit-pieces-line">' + current.pieces.map(function (p) { return p[lang]; }).join(" · ") + '</div>'
      )
      : '<div style="padding:20px 0;display:flex;flex-direction:column;gap:12px;align-items:flex-start;">' +
          '<p class="note">' + (lang === "pl" ? "Włącz co najmniej 1 okrycie, górę, dół i buty po prawej stronie." : "Keep at least 1 outer layer, top, bottom, and pair of shoes enabled.") + '</p>' +
          '<button type="button" class="btn btn-outline" data-sb-reset style="padding:6px 14px;min-height:36px;font-size:13px;">' + (lang === "pl" ? "Przywróć całą kapsułę ↺" : "Reset full capsule ↺") + '</button>' +
        '</div>';

    var shelfHtml = items.map(function (it) {
      var wearLabel = lang === "pl" ? ("założono " + it.wears + "×") : ("worn " + it.wears + "×");
      return (
        '<button type="button" class="sandbox-item ' + (it.active ? "in-capsule" : "excluded") + '" data-sb-toggle="' + it.id + '">' +
          '<div class="sandbox-item-art"><img src="' + it.photo + '" alt="' + it[lang] + '" /></div>' +
          '<div class="sandbox-item-name">' + it[lang] + '</div>' +
          '<div class="sandbox-item-meta">' + wearLabel + '</div>' +
        '</button>'
      );
    }).join("");

    var lookWord = lang === "pl" ? "ZESTAW " : "LOOK ";
    var lookCounter = looks.length
      ? (lookWord + String(lookCursor + 1).padStart(2, "0") + " / " + String(looks.length).padStart(2, "0"))
      : (lookWord + "00 / 00");

    var loggedNote = lastLoggedCount > 0
      ? '<div class="note" style="color:var(--sage);font-weight:600;">' +
          (lang === "pl"
            ? ("✓ Zapisano zestaw (#" + lastLoggedCount + ") — liczniki noszenia i kolejność zostały zaktualizowane.")
            : ("✓ Logged look #" + lastLoggedCount + " — wear counts updated and rotation re-ranked.")) +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="sandbox-shell">' +
        '<div class="sandbox-look-card">' +
          '<div class="sandbox-topbar">' +
            '<span class="outfit-index">' + lookCounter + '</span>' +
            '<span class="note" style="font-size:12px;">' + (lang === "pl" ? "100% lokalnie" : "100% on-device") + '</span>' +
          '</div>' +
          '<div class="sandbox-controls">' + weatherHtml + '</div>' +
          '<div class="sandbox-controls">' + occHtml + '</div>' +
          lookHtml +
          loggedNote +
          '<div class="sandbox-actions-row">' +
            '<button type="button" class="btn btn-primary" data-sb-wear ' + (!current ? "disabled" : "") + '>' + (lang === "pl" ? "Załóż dziś ✓" : "Wear this ✓") + '</button>' +
            '<button type="button" class="btn btn-outline" data-sb-next ' + (looks.length < 2 ? "disabled" : "") + '>' + (lang === "pl" ? "Następny zestaw →" : "Next look →") + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="padding:18px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
            '<strong>' + (lang === "pl" ? ("Twoja szafa (" + activeCount + " / " + items.length + " aktywnych)") : ("Your closet (" + activeCount + " / " + items.length + " active)")) + '</strong>' +
            '<label class="upload-own-label">' +
              (lang === "pl" ? "+ Dodaj własne zdjęcie (offline)" : "+ Add your photo (stays local)") +
              '<input type="file" accept="image/*" id="sb-upload-input" />' +
            '</label>' +
          '</div>' +
          '<p class="note" style="margin-bottom:12px;">' +
            (lang === "pl" ? "Klikaj rzeczy, aby wykluczyć je z kapsuły (np. w praniu) — zestawy przeliczają się natychmiast w przeglądarce." : "Tap any piece to toggle it in/out of today’s capsule (e.g. in laundry) — outfits recompute locally in milliseconds.") +
          '</p>' +
          (uploadError ? '<p class="note" style="color:var(--warn-ink);font-weight:600;margin-bottom:10px;">' + uploadError + '</p>' : '') +
          '<div class="sandbox-shelf">' + shelfHtml + '</div>' +
        '</div>' +
      '</div>';
  }

  function logCurrentLook() {
    var cur = generateLooks()[lookCursor];
    if (!cur) return;
    cur.pieces.forEach(function (p) { p.wears += 1; });
    lastLoggedCount += 1;
    lookCursor = 0;
    if (window.KapsulaTrack) window.KapsulaTrack("sandbox_wear_look", {});
    renderSandbox();
  }

  function handleSandboxClick(e) {
    var wBtn = e.target.closest("[data-sb-weather]");
    if (wBtn) {
      weatherKey = wBtn.getAttribute("data-sb-weather");
      lookCursor = 0;
      if (window.KapsulaTrack) window.KapsulaTrack("sandbox_weather", { weather: weatherKey });
      return renderSandbox();
    }
    var oBtn = e.target.closest("[data-sb-occ]");
    if (oBtn) {
      occasionKey = oBtn.getAttribute("data-sb-occ");
      lookCursor = 0;
      if (window.KapsulaTrack) window.KapsulaTrack("sandbox_occasion", { occasion: occasionKey });
      return renderSandbox();
    }
    var tBtn = e.target.closest("[data-sb-toggle]");
    if (tBtn) {
      var id = tBtn.getAttribute("data-sb-toggle");
      var found = items.find(function (x) { return x.id === id; });
      if (found) found.active = !found.active;
      lookCursor = 0;
      if (window.KapsulaTrack) window.KapsulaTrack("sandbox_toggle_piece", { piece_id: id });
      return renderSandbox();
    }
    if (e.target.closest("[data-sb-next]")) {
      lookCursor += 1;
      if (window.KapsulaTrack) window.KapsulaTrack("sandbox_next_look", {});
      return renderSandbox();
    }
    if (e.target.closest("[data-sb-reset]")) {
      items.forEach(function (x) { x.active = true; });
      lookCursor = 0;
      return renderSandbox();
    }
    if (e.target.closest("[data-sb-wear]")) logCurrentLook();
  }

  if (typeof module === "object" && module.exports) {
    module.exports = {
      BASE_ITEMS: BASE_ITEMS,
      WEATHER_MODES: WEATHER_MODES,
      scoreLook: scoreLook,
      cartesianProduct: cartesianProduct,
      generateLooksFrom: generateLooksFrom,
      isImageUploadValid: isImageUploadValid
    };
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      var root = document.getElementById("closet-sandbox-root");
      if (!root) return;
      root.addEventListener("click", handleSandboxClick);

      root.addEventListener("change", function (e) {
        if (e.target.id !== "sb-upload-input" || !e.target.files || !e.target.files[0]) return;
        var file = e.target.files[0];
        if (!isImageUploadValid(file)) {
          uploadError = currentLang() === "pl"
            ? "Wybierz plik graficzny (JPG/PNG/WebP do 15 MB)."
            : "Please choose an image file (JPG/PNG/WebP under 15 MB).";
          e.target.value = "";
          renderSandbox();
          return;
        }
        uploadError = "";
        var reader = new FileReader();
        reader.onload = function (ev) {
          var idx = items.length + 1;
          items.unshift({
            id: "custom_" + idx,
            slot: "top",
            photo: ev.target.result,
            en: "My Photo #" + idx,
            pl: "Moje zdjęcie #" + idx,
            warm: true,
            tags: ["everyday", "work", "evening"],
            active: true,
            wears: 0
          });
          lookCursor = 0;
          if (window.KapsulaTrack) window.KapsulaTrack("sandbox_local_photo", {});
          renderSandbox();
        };
        reader.readAsDataURL(e.target.files[0]);
      });

      document.addEventListener("kapsula:lang", renderSandbox);
      renderSandbox();
    });
  }
})();
