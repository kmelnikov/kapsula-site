// Cookieless 1st-party validation telemetry (0 cookies, 0 localStorage, 0 3P pixels — pure RAM ephemeral session ID).
(function () {
  var cfg = window.KAPSULA_CONFIG || { endpointUrl: "", fallbackEmail: "hello@capsulefolio.com" };
  var sessionId = (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : "s_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  var params = new URLSearchParams(window.location.search);
  var firedOnce = {};
  var pageViewSent = false;

  var BOT_UA_RE = /facebookexternalhit|facebookexternalua|facebot|meta-externalagent|meta-externalfetcher|facebookcatalog|google-inspectiontool|googlebot|applebot|bingbot|bingpreview|bytespider|pinterest|discordbot|slackbot|slack-imgproxy|whatsapp|telegrambot|twitterbot|linkedinbot|embedly|petalbot|yandexbot|semrush|ahrefs|mj12bot|headlesschrome|headless|puppeteer|playwright|phantomjs|bot\b|crawler|spider|curl|python-urllib|lighthouse/;

  function isLikelyBot() {
    if (typeof window !== "undefined" && window.CapsuleDemoCore && window.CapsuleDemoCore.isLikelyBotEnv) {
      return window.CapsuleDemoCore.isLikelyBotEnv(typeof navigator !== "undefined" ? navigator : null, window);
    }
    if (typeof navigator === "undefined") return false;
    if (navigator.webdriver) return true;
    var ua = (navigator.userAgent || "").toLowerCase();
    if (BOT_UA_RE.test(ua)) return true;
    if (typeof window !== "undefined" && window.innerWidth === 0 && window.innerHeight === 0) return true;
    return false;
  }

  function getArm() {
    var el = document.body;
    return (el && el.getAttribute("data-arm")) || "hub";
  }

  function getLang() {
    return document.documentElement.getAttribute("lang") || "en";
  }

  function sendEvent(eventName, extra) {
    if (isLikelyBot()) return null;
    var extraCopy = Object.assign({}, extra || {});
    if (extraCopy.intent_source && !extraCopy.segment) {
      extraCopy.segment = String(extraCopy.intent_source).slice(0, 60);
    }
    var payload = Object.assign(
      {
        ts: new Date().toISOString(),
        event: eventName,
        arm: getArm(),
        lang: getLang(),
        session_id: sessionId,
        utm_source: (params.get("utm_source") || "").slice(0, 80),
        utm_medium: (params.get("utm_medium") || "").slice(0, 80),
        utm_campaign: (params.get("utm_campaign") || "").slice(0, 80),
        referrer: (document.referrer || "").slice(0, 160)
      },
      extraCopy
    );

    if (cfg.endpointUrl) {
      try {
        fetch(cfg.endpointUrl, {
          method: "POST",
          mode: "no-cors",
          keepalive: true,
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        }).catch(function () {});
      } catch (e) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("[capsulefolio] telemetry dispatch failed:", e && e.message ? e.message : e);
        }
      }
    }
    return payload;
  }

  function ensurePageView(trigger) {
    if (pageViewSent || isLikelyBot()) return;
    pageViewSent = true;
    var pvTrigger = trigger || "dwell_2s";
    sendEvent("page_view", { verified_human: true, pv_trigger: pvTrigger });
    if (getArm() === "demo") {
      sendEvent("human_demo_visit", { verified_human: true, intent_source: pvTrigger });
    }
  }

  function track(eventName, extra) {
    if (isLikelyBot()) return null;
    if (eventName !== "page_view") ensurePageView("interaction");
    return sendEvent(eventName, extra);
  }

  function trackOnce(dedupeKey, eventName, extra) {
    if (firedOnce[dedupeKey]) return null;
    firedOnce[dedupeKey] = true;
    return track(eventName, extra);
  }

  function setupLanguageToggle() {
    var btns = document.querySelectorAll("[data-set-lang]");
    if (!btns.length) return;

    function applyLang(lang) {
      document.documentElement.setAttribute("lang", lang);
      btns.forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-set-lang") === lang);
      });
      document.querySelectorAll("[data-en][data-pl]").forEach(function (node) {
        var val = node.getAttribute("data-" + lang);
        if (val !== null) {
          if (node.tagName === "INPUT" && node.hasAttribute("placeholder")) {
            node.setAttribute("placeholder", val);
          } else {
            node.textContent = val;
          }
        }
      });
      document.querySelectorAll("a[data-lang-link]").forEach(function (link) {
        var rawHref = link.getAttribute("href") || "";
        var hashParts = rawHref.split("#");
        var baseHref = hashParts[0].split("?")[0];
        var suffix = hashParts.length > 1 ? "#" + hashParts[1] : "";
        link.setAttribute("href", baseHref + "?lang=" + lang + suffix);
      });
      if (typeof document.dispatchEvent === "function") {
        document.dispatchEvent(new CustomEvent("kapsula:lang", { detail: { lang: lang } }));
      }
    }

    var initial = params.get("lang") === "pl" ? "pl" : document.documentElement.getAttribute("lang") || "en";
    applyLang(initial);

    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var next = b.getAttribute("data-set-lang");
        applyLang(next);
        try {
          var nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set("lang", next);
          window.history.replaceState(null, "", nextUrl.pathname + nextUrl.search + nextUrl.hash);
        } catch (e) {
          if (typeof console !== "undefined" && console.warn) {
            console.warn("[capsulefolio] URL lang sync skipped:", e && e.message ? e.message : e);
          }
        }
        track("lang_toggle", { next_lang: next });
      });
    });
  }

  function validateContactField(form, data) {
    var input = form.querySelector("input[name='email']");
    if (!input) return true;
    var val = String(data.email || "").trim();
    var ok = val.length > 0 && val.indexOf(",") === -1 && !/\s/.test(val) &&
      (/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]{2,}$/.test(val) || (input.type === "text" && /^@[A-Za-z0-9._]{2,30}$/.test(val)));
    if (!ok) {
      var msg = getLang() === "pl"
        ? "Podaj poprawny e-mail lub jeden nick @instagram."
        : "Enter a valid email address or one @handle.";
      input.setCustomValidity(msg);
      input.reportValidity();
      input.addEventListener("input", function clearErr() {
        input.setCustomValidity("");
        input.removeEventListener("input", clearErr);
      });
      return false;
    }
    input.setCustomValidity("");
    return true;
  }

  function setupSignupForm() {
    var form = document.querySelector("form[data-kapsula-form]");
    if (!form) return;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var data = {};
      fd.forEach(function (v, k) { data[k] = String(v).trim(); });
      if (!validateContactField(form, data)) return;

      var formKind = form.getAttribute("data-kapsula-form") || "signup_submit";
      track(formKind, data);

      var box = document.getElementById("form-success");
      if (box) {
        var mailLink = box.querySelector("[data-mailto-fallback]");
        if (mailLink) {
          var subject = encodeURIComponent("CapsuleFolio (" + getArm() + ") — " + data.email);
          var body = encodeURIComponent(JSON.stringify(data, null, 2));
          mailLink.setAttribute("href", "mailto:" + (cfg.fallbackEmail || "hello@capsulefolio.com") + "?subject=" + subject + "&body=" + body);
          mailLink.style.display = "inline-flex";
        }
        box.classList.add("visible");
        form.style.display = "none";
      }
    });
  }

  function scheduleHumanPageView() {
    if (isLikelyBot()) return;
    var timer = null;
    function onHumanSignal() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      ensurePageView("human_interaction");
    }
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) {
      window.addEventListener(ev, onHumanSignal, { once: true, passive: true });
    });
    function armTimer() {
      if (pageViewSent || timer || document.visibilityState !== "visible") return;
      timer = setTimeout(function () {
        timer = null;
        if (document.visibilityState === "visible") ensurePageView("dwell_2s");
      }, 2000);
    }
    armTimer();
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        armTimer();
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupLanguageToggle();
    setupSignupForm();
    scheduleHumanPageView();

    document.querySelectorAll("[data-track-cta]").forEach(function (el) {
      el.addEventListener("click", function () {
        var ctaId = el.getAttribute("data-track-cta");
        track("cta_click", { cta_id: ctaId });
        if (ctaId === "pilot_submit" || ctaId === "jump_pilot_form") {
          trackOnce("stylist_cta", "stylist_cta_click", { intent_source: ctaId });
        }
      });
    });
  });

  window.KapsulaTrack = track;
  window.KapsulaTrackOnce = trackOnce;
})();
