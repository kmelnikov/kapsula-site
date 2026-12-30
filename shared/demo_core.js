// Pure deterministic helpers for CapsuleFolio Living Lookbook (/demo/).
// Shared by browser UI and Node unit tests (zero DOM or network side effects).
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CapsuleDemoCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  var STYLIST_UTM_RE = /^(outreach|ig_ads|ig_dm|ig_bio|ig_optin|pl_buyer|pl_pdf)/;
  var PL_UTM_RE = /^(ig_ads|ig_dm|ig_bio|ig_optin|pl_buyer|pl_pdf|pl_)/;
  var MAX_IMAGE_BYTES = 15 * 1024 * 1024;
  var SINGLE_EMAIL_RE = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]{2,}$/;
  var IG_HANDLE_RE = /^@[A-Za-z0-9._]{2,30}$/;
  var BOT_UA_RE = /facebookexternalhit|facebookexternalua|facebot|meta-externalagent|meta-externalfetcher|facebookcatalog|google-inspectiontool|googlebot|applebot|bingbot|bingpreview|bytespider|pinterest|discordbot|slackbot|slack-imgproxy|whatsapp|telegrambot|twitterbot|linkedinbot|embedly|petalbot|yandexbot|semrush|ahrefs|mj12bot|headlesschrome|headless|puppeteer|playwright|phantomjs|bot\b|crawler|spider|curl|python-urllib|lighthouse/;

  function isLikelyBotEnv(nav, win) {
    if (!nav) return false;
    if (nav.webdriver) return true;
    var ua = String(nav.userAgent || "").toLowerCase();
    if (BOT_UA_RE.test(ua)) return true;
    if (win && typeof win.innerWidth === "number" && typeof win.innerHeight === "number") {
      if (win.innerWidth === 0 && win.innerHeight === 0) return true;
    }
    return false;
  }

  function isValidContact(raw) {
    var v = String(raw || "").trim();
    if (!v || v.indexOf(",") !== -1 || /\s/.test(v)) return false;
    return SINGLE_EMAIL_RE.test(v) || IG_HANDLE_RE.test(v);
  }

  function isSupportedImageFile(file) {
    if (!file || !file.type) return false;
    if (String(file.type).toLowerCase().indexOf("image/") !== 0) return false;
    if (typeof file.size === "number" && file.size > MAX_IMAGE_BYTES) return false;
    return true;
  }

  function resolveInitialLang(params) {
    var explicit = (params.get("lang") || "").toLowerCase();
    if (explicit === "en" || explicit === "pl") return explicit;
    var src = (params.get("utm_source") || "").toLowerCase();
    var camp = (params.get("utm_campaign") || "").toLowerCase();
    if (PL_UTM_RE.test(src) || /^pl_/.test(camp)) return "pl";
    return "en";
  }

  function resolveInitialMode(params) {
    var explicit = (params.get("mode") || "").toLowerCase();
    if (explicit === "stylist" || explicit === "client") return explicit;
    var src = (params.get("utm_source") || "").toLowerCase();
    if (STYLIST_UTM_RE.test(src)) return "stylist";
    return "client";
  }

  function filterOutfits(outfits, occasionFilter, selectedPieceId) {
    return outfits.filter(function (o) {
      var occasionOk = !occasionFilter || occasionFilter === "all" || o.tags.indexOf(occasionFilter) !== -1;
      var pieceOk = !selectedPieceId || o.ids.indexOf(selectedPieceId) !== -1;
      return occasionOk && pieceOk;
    });
  }

  function countLooksWithPiece(outfits, pieceId) {
    var count = 0;
    for (var i = 0; i < outfits.length; i++) {
      if (outfits[i].ids.indexOf(pieceId) !== -1) count += 1;
    }
    return count;
  }

  function buildAffiliateUrl(storeName, itemName, isReplacement) {
    var store = String(storeName || "shop").toLowerCase();
    var query = encodeURIComponent(itemName || "capsule piece");
    var base = "https://www.google.com/search?q=" + encodeURIComponent(storeName + " " + itemName);
    if (store.indexOf("massimo") !== -1) {
      base = "https://www.massimodutti.com/search?q=" + query;
    } else if (store.indexOf("zara") !== -1) {
      base = "https://www.zara.com/search?searchTerm=" + query;
    } else if (store.indexOf("cos") !== -1) {
      base = "https://www.cos.com/en/search.html?q=" + query;
    } else if (store.indexOf("arket") !== -1) {
      base = "https://www.arket.com/en/search.html?q=" + query;
    } else if (store.indexOf("mango") !== -1) {
      base = "https://shop.mango.com/search?kw=" + query;
    } else if (store.indexOf("everlane") !== -1) {
      base = "https://www.everlane.com/search?q=" + query;
    } else if (store.indexOf("vagabond") !== -1) {
      base = "https://www.vagabond.com/search/?q=" + query;
    } else if (store.indexOf("pol") !== -1) {
      base = "https://eng.polene-paris.com/search?q=" + query;
    } else if (store.indexOf("reserved") !== -1) {
      base = "https://www.reserved.com/pl/pl/catalogsearch/result/?q=" + query;
    } else if (store.indexOf("answear") !== -1) {
      base = "https://answear.com/s?q=" + query;
    } else if (store.indexOf("kazar") !== -1) {
      base = "https://kazar.com/catalogsearch/result/?q=" + query;
    }
    var sep = base.indexOf("?") === -1 ? "?" : "&";
    var tag = isReplacement ? "stylist_replaced_live" : "stylist_affiliate_demo";
    return base + sep + "utm_source=capsulefolio_demo&ref=" + tag;
  }

  return {
    resolveInitialLang: resolveInitialLang,
    resolveInitialMode: resolveInitialMode,
    filterOutfits: filterOutfits,
    countLooksWithPiece: countLooksWithPiece,
    buildAffiliateUrl: buildAffiliateUrl,
    isValidContact: isValidContact,
    isSupportedImageFile: isSupportedImageFile,
    isLikelyBotEnv: isLikelyBotEnv
  };
});
