// Visitor statistics, partner click counting, the cookie choice and future ad slots.
// Settings live in js/site-config.js. With no provider set, nothing is loaded and nothing leaves the
// browser; events still go to the console when localStorage "dc.debugAnalytics" is "1", for testing.
(function () {
  "use strict";
  const CFG = window.FARTHER_CONFIG || {};
  const A = CFG.analytics || {}, ADS = CFG.ads || {}, CONSENT = CFG.consent || {};
  const debug = (() => { try { return localStorage.getItem("dc.debugAnalytics") === "1"; } catch (e) { return false; } })();
  const choice = () => { try { return localStorage.getItem("dc.consent"); } catch (e) { return null; } };
  const allowed = () => !CONSENT.required || choice() === "yes";
  let loaded = false;

  function load() {
    if (loaded || !A.provider || !A.id || !allowed()) return;
    loaded = true;
    const s = document.createElement("script"); s.async = true; s.defer = true;
    if (A.provider === "umami") {
      // Page views are sent by hand below, because the site's pages live after the # in the address.
      s.src = A.src || "https://cloud.umami.is/script.js"; s.dataset.websiteId = A.id; s.dataset.autoTrack = "false";
    } else if (A.provider === "plausible") {
      s.src = A.src || "https://plausible.io/js/script.hash.manual.js"; s.dataset.domain = A.id;
      window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
    } else if (A.provider === "goatcounter") {
      s.src = A.src || "//gc.zgo.at/count.js"; s.dataset.goatcounter = `https://${A.id}.goatcounter.com/count`;
      s.dataset.goatcounterSettings = JSON.stringify({ no_onload: true });
    } else if (A.provider === "ga4") {
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(A.id)}`;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); window.gtag("config", A.id, { send_page_view: false });
    } else { loaded = false; return; }
    s.addEventListener("load", flush);
    document.head.appendChild(s);
  }

  // Events wait in a queue until the provider's script has arrived.
  const queue = [];
  function send(name, props, isView) {
    const p = A.provider;
    try {
      if (p === "umami" && window.umami) { isView ? window.umami.track(x => Object.assign({}, x, { url: props.path, title: document.title })) : window.umami.track(name, props); return true; }
      if (p === "plausible" && window.plausible) { isView ? window.plausible("pageview", { u: location.origin + location.pathname + props.path.replace(/^\//, "#") }) : window.plausible(name, { props }); return true; }
      if (p === "goatcounter" && window.goatcounter && window.goatcounter.count) { window.goatcounter.count(isView ? { path: props.path, title: document.title } : { path: name, title: JSON.stringify(props), event: true }); return true; }
      if (p === "ga4" && window.gtag) { window.gtag("event", isView ? "page_view" : name, isView ? { page_path: props.path, page_title: document.title } : props); return true; }
    } catch (e) { /* a blocked or failed analytics script never breaks the site */ }
    return false;
  }
  function flush() { while (queue.length) { const x = queue[0]; if (!send(x[0], x[1], x[2])) return; queue.shift(); } }
  function record(name, props, isView) {
    if (debug) console.info("[Farther analytics]", isView ? "page view" : name, props);
    if (!A.provider) return;
    queue.push([name, props, isView]); if (queue.length > 50) queue.shift();
    load(); flush();
  }

  // Events the site sends: trip_created, stop_added, trip_shared, trip_exported, trip_pdf, calculator_used,
  // destination_view, affiliate_click, outbound_hostelworld, outbound_getyourguide. Keep names short and stable.
  window.farTrack = (name, props = {}) => record(name, props, false);

  // Page views. The app's pages are after the # (#country-vietnam/money), so each change counts as a view.
  // Trip ids and shared-trip codes are left out: they say nothing useful and a share code holds the whole trip.
  function pagePath() {
    // The guide pages in destinations/ are real pages: their own address is the page.
    if (document.body && document.body.classList.contains("static-page")) return location.pathname.replace(/^.*\/(destinations\/.*)$/, "/$1");
    const h = location.hash.slice(1) || "home";
    const clean = h.replace(/^share-.*/, "share").replace(/^(trip|track)-[^/]+/, "$1").replace(/^country-/, "country/");
    return "/" + clean;
  }
  let lastPath = "";
  function view() {
    const path = pagePath(); if (path === lastPath) return; lastPath = path;
    record("pageview", { path }, true);
    const m = /^\/country\/([^/]+)/.exec(path) || /^\/destinations\/([a-z-]+)\.html$/.exec(path);
    if (m) record("destination_view", { country: m[1] }, false);
  }
  addEventListener("hashchange", () => setTimeout(view, 0));
  addEventListener("load", () => setTimeout(view, 0));

  // Every partner link carries data-partner (and data-affiliate), wherever it is drawn, so one listener
  // counts them all: which partner, where on the site, and for which place.
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[data-partner]"); if (!a) return;
    const props = { partner: a.dataset.partner, placement: a.dataset.placement || "", dest: a.dataset.dest || "", tracked: a.dataset.affiliate || "", page: pagePath() };
    record("affiliate_click", props, false);
    if (a.dataset.partner === "hostelworld" || a.dataset.partner === "getyourguide") record(`outbound_${a.dataset.partner}`, props, false);
  }, true);
  document.addEventListener("auxclick", e => { if (e.button === 1) { const a = e.target.closest && e.target.closest("a[data-partner]"); if (a) record("affiliate_click", { partner: a.dataset.partner, placement: a.dataset.placement || "", dest: a.dataset.dest || "", page: pagePath() }, false); } }, true);

  // A plain cookie choice, only when settings say one is needed (Google Analytics or an ad network).
  function consentBar() {
    if (!CONSENT.required || choice() || !(A.provider || ADS.enabled)) return;
    const bar = document.createElement("div");
    bar.className = "consent"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Cookie choice");
    bar.innerHTML = `<p>We'd like to use cookies to count visits${ADS.enabled ? " and show ads" : ""}. Your trips stay in your browser either way. <a href="#privacy">Privacy</a></p>
      <div class="consent-act"><button type="button" class="btn small" data-consent="yes">That's fine</button><button type="button" class="btn small ghost" data-consent="no">No thanks</button></div>`;
    bar.addEventListener("click", e => { const b = e.target.closest("[data-consent]"); if (!b) return;
      try { localStorage.setItem("dc.consent", b.dataset.consent); } catch (x) { /* storage off */ }
      bar.remove(); if (b.dataset.consent === "yes") { load(); flush(); setupAds(); } });
    document.body.appendChild(bar);
  }
  window.fartherConsentReset = () => { try { localStorage.removeItem("dc.consent"); } catch (e) { /* storage off */ } location.reload(); };

  // Ad slots: <div class="ad-slot" data-ad="name"></div> in the page. CSS keeps them at display:none,
  // taking no space, until ads are switched on in js/site-config.js (the "ads-on" class on <html>).
  // The ad network's own loading code goes here when there is one.
  function setupAds() {
    if (!ADS.enabled || !allowed()) return;
    document.documentElement.classList.add("ads-on");
  }
  window.fartherAds = setupAds;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { consentBar(); load(); setupAds(); });
  else { consentBar(); load(); setupAds(); }
})();
