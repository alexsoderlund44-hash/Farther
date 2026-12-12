// Booking partners, all in one place. Every outbound booking link on Farther is built in this file,
// so the site never needs editing page by page when a partner changes.
//
// HOW TO SWITCH EARNINGS ON (once a programme accepts you):
//   1. Find the partner below and paste your public partner id into `id`, or, for networks that track
//      through their own redirect (Hostelworld runs through Partnerize, others through Impact, CJ or
//      Travelpayouts), paste the network's deep-link template into `wrap` with {url} where the encoded
//      destination goes, e.g. "https://prf.hn/click/camref:XXXX/destination:{url}".
//   2. Set `enabled: true` to show that partner on the site.
//   3. Optional: put hand-made links for a place or country in window.AFFILIATE_LINKS below.
//   4. Run `node tools/build_pages.js` so the static guide pages pick up the change.
// Never paste passwords or secret API keys here: this file is public.
//
//   enabled  shows the partner on the site. Only Hostelworld and GetYourGuide are on for launch,
//            so pages are not crowded with booking buttons.
//   id       your affiliate/partner id, added to the link as `param`
//   wrap     a network redirect template with {url}; when set it is used instead of `param`
//   program  the affiliate programme or network, for your own reference
// A link is "tracked" (earns) only when the partner has an id with a param, or a wrap. Until then the
// links still work for visitors, are marked as partner links, and simply earn nothing. Clicks are
// counted by js/analytics.js either way, so you can see demand before you are approved.

// The master switch. False hides every partner link on the site at once.
window.PARTNERS_ON = true;

window.AFFILIATES = {
  // Stays
  hostelworld:  { name: "Hostelworld",     kind: "stays",       enabled: true,  id: "", param: "",            wrap: "", program: "Hostelworld affiliate programme (Partnerize)" },
  booking:      { name: "Booking.com",     kind: "stays",       enabled: false, id: "", param: "aid",         wrap: "", program: "Booking.com affiliate partner programme" },
  agoda:        { name: "Agoda",           kind: "stays",       enabled: false, id: "", param: "cid",         wrap: "", program: "Agoda partners" },
  // Experiences
  getyourguide: { name: "GetYourGuide",    kind: "experiences", enabled: true,  id: "", param: "partner_id",  wrap: "", program: "GetYourGuide partner programme" },
  viator:       { name: "Viator",          kind: "experiences", enabled: false, id: "", param: "pid",         wrap: "", program: "Viator affiliate programme" },
  // Flights
  skyscanner:   { name: "Skyscanner",      kind: "flights",     enabled: false, id: "", param: "",            wrap: "", program: "" },
  kiwi:         { name: "Kiwi.com",        kind: "flights",     enabled: false, id: "", param: "",            wrap: "", program: "" },
  googleflights:{ name: "Google Flights",  kind: "flights",     enabled: false, id: "", param: "",            wrap: "", program: "No programme (plain link)" },
  // Buses, trains and ferries
  twelvego:     { name: "12Go",            kind: "transport",   enabled: false, id: "", param: "z",           wrap: "", program: "" },
  omio:         { name: "Omio",            kind: "transport",   enabled: false, id: "", param: "",            wrap: "", program: "" },
  flixbus:      { name: "FlixBus",         kind: "transport",   enabled: false, id: "", param: "",            wrap: "", program: "" },
  busbud:       { name: "Busbud",          kind: "transport",   enabled: false, id: "", param: "",            wrap: "", program: "" },
  // Car hire
  discovercars: { name: "DiscoverCars",    kind: "cars",        enabled: false, id: "", param: "a_aid",       wrap: "", program: "" },
  // Trip extras
  safetywing:   { name: "SafetyWing",      kind: "insurance",   enabled: false, id: "", param: "referenceID", wrap: "", program: "" },
  airalo:       { name: "Airalo",          kind: "esim",        enabled: false, id: "", param: "",            wrap: "", program: "" }
};

// Hand-made links for one place or a whole country, for when a partner dashboard gives you a better
// link than the automatic one (a city page with your tracking already in it, or a curated list).
// Keys are Farther place ids (as in the page address, e.g. "hanoi") and country ids (e.g. "vietnam").
// Links here are used exactly as pasted, so include your tracking in them. `fallback` is used when
// nothing better exists for a place. Leave everything empty to use the automatic links.
window.AFFILIATE_LINKS = {
  hostelworld:  { places: {}, countries: {}, fallback: "https://www.hostelworld.com/" },
  getyourguide: { places: {}, countries: {}, fallback: "https://www.getyourguide.com/" }
};

(() => {
  const A = window.AFFILIATES;
  const q = encodeURIComponent;
  const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ASIA = ["Southeast Asia", "East Asia", "South Asia"];
  // Treks, loops and parks aren't towns, so booking and transport searches use the town
  // travellers stay in (js/hubs.js); everything else searches the place's own name.
  const HUBS = window.PLACE_HUBS || {};
  const base = p => HUBS[p.id] || p.name;
  const at = p => p.country ? `${base(p)}, ${p.country}` : base(p);
  // Country names as booking sites spell them in their URLs, and countries Airalo only covers
  // through regional plans (those open its store instead of a country page).
  const COUNTRY_SLUG = { "Czechia": "czech-republic", "The Gambia": "gambia" };
  const cslug = c => COUNTRY_SLUG[c] || slug(c);
  const AIRALO_REGIONAL = ["DR Congo", "Côte d'Ivoire", "Timor-Leste", "São Tomé and Príncipe"];
  // Hostelworld lists hostels on city pages under a continent path.
  const HW_CONTINENT = { "Southeast Asia": "asia", "East Asia": "asia", "South Asia": "asia", "Central Asia": "asia", "Middle East": "asia",
    "Europe": "europe", "Caucasus": "europe", "North Africa": "africa", "Sub-Saharan Africa": "africa",
    "North America": "north-america", "Central America & Caribbean": "north-america", "South America": "south-america", "Oceania": "oceania" };
  const EUROPE = ["Europe", "Caucasus"];

  // Destination URLs for each partner. `p` is a place from DESTINATIONS
  // ({ name, country, region }); `from` is the previous stop, when there is one;
  // `when` is an optional stay { checkin, checkout } as YYYY-MM-DD, which prefills the
  // search dates on partners that accept them, so the traveller lands on bookable results.
  const nights = w => Math.max(1, Math.round((new Date(w.checkout + "T12:00:00") - new Date(w.checkin + "T12:00:00")) / 864e5));
  const URLS = {
    skyscanner:    p => `https://www.skyscanner.com/`,
    // Flights take `when` as { date, fromName, fromPlace }: the departure date, the traveller's
    // own starting point as typed (Google reads free text), and a known place to fly from (Kiwi).
    // A place with no country (the traveller's home) is treated as "anywhere" on Kiwi.
    kiwi:          (p, from, when) => `https://www.kiwi.com/en/search/results/${when && when.fromPlace ? `${slug(base(when.fromPlace))}-${slug(when.fromPlace.country)}` : "anywhere"}/${p.country ? `${slug(base(p))}-${slug(p.country)}` : "anywhere"}/${when && when.date || "anytime"}/no-return`,
    googleflights: (p, from, when) => `https://www.google.com/travel/flights?q=${q(`One way flights${when && when.fromPlace ? ` from ${at(when.fromPlace)}` : when && when.fromName ? ` from ${when.fromName}` : ""} to ${at(p)}${when && when.date ? ` on ${when.date}` : ""}`)}`,
    hostelworld:   p => `https://www.hostelworld.com/hostels/${HW_CONTINENT[p.region] || "asia"}/${cslug(p.country)}/${slug(base(p))}/`,
    // A stay's `when` can also carry maxPrice (US dollars a night): Booking.com then opens filtered
    // to beds at or under it, cheapest first. Hostelworld and Agoda have no reliable link for that.
    booking:       (p, from, when) => `https://www.booking.com/searchresults.html?ss=${q(at(p))}` +
                     (when && when.checkin ? `&checkin=${when.checkin}&checkout=${when.checkout}&group_adults=1&no_rooms=1` : "") +
                     (when && when.maxPrice ? `&selected_currency=USD&order=price&nflt=${q(`price=USD-0-${Math.round(when.maxPrice)}-1`)}` : ""),
    agoda:         (p, from, when) => `https://www.agoda.com/search?textToSearch=${q(at(p))}` +
                     (when && when.checkin ? `&checkIn=${when.checkin}&los=${nights(when)}&adults=1&rooms=1` : ""),
    twelvego:      (p, from) => from ? `https://12go.asia/en/travel/${slug(base(from))}/${slug(base(p))}` : `https://12go.asia/en`,
    omio:          p => `https://www.omio.com/`,
    flixbus:       p => `https://global.flixbus.com/`,
    busbud:        p => `https://www.busbud.com/`,
    discovercars:  p => `https://www.discovercars.com/`,
    getyourguide:  p => `https://www.getyourguide.com/s/?q=${q(`${p.name}, ${p.country}`)}`,
    viator:        p => `https://www.viator.com/searchResults/all?text=${q(`${p.name}, ${p.country}`)}`,
    safetywing:    p => `https://safetywing.com/nomad-insurance`,
    airalo:        p => p.airaloRegion ? `https://www.airalo.com/${p.airaloRegion}-esim` : AIRALO_REGIONAL.includes(p.country) ? `https://www.airalo.com/` : `https://www.airalo.com/${cslug(p.country)}-esim`
  };

  function track(key, url) {
    const a = A[key];
    if (!a || !a.id && !a.wrap) return url;
    if (a.wrap) return a.wrap.replace("{url}", q(url));
    if (!a.param) return url;
    return url + (url.includes("?") ? "&" : "?") + `${a.param}=${q(a.id)}`;
  }
  // A hand-made link from AFFILIATE_LINKS for this place or its country, used as pasted.
  const L = () => window.AFFILIATE_LINKS || {};
  function custom(key, p) {
    const x = L()[key]; if (!x || !p) return "";
    return (x.places && x.places[p.id]) || (x.countries && (x.countries[p.countryId] || x.countries[p.id])) || "";
  }
  // The finished link for a partner and place: a hand-made link if there is one, else the automatic
  // destination link with tracking added, else the partner's fallback.
  function urlFor(key, p, from, when) {
    const own = custom(key, p); if (own) return own;
    let u = ""; try { u = URLS[key] ? URLS[key](p, from, when) : ""; } catch (e) { u = ""; }
    if (!u) u = (L()[key] || {}).fallback || "";
    return u ? track(key, u) : "";
  }

  const ON = () => window.PARTNERS_ON !== false;
  const enabled = key => ON() && !!(A[key] && A[key].enabled);
  window.partnersOn = ON;
  window.partnerEnabled = enabled;
  window.isTracked = key => enabled(key) && !!(A[key].wrap || (A[key].id && A[key].param));
  window.anyTracked = () => Object.keys(A).some(window.isTracked);
  // Whether any partner link can appear at all: disclosures show whenever one can, tracked or not.
  window.anyPartnerShown = () => ON() && Object.keys(A).some(enabled);
  // Every partner link is an affiliate link once its programme accepts us, so all of them carry
  // rel="sponsored" (what search engines ask for) and data-affiliate, which analytics and the
  // disclosure notes look for. Ordinary outbound links (photo credits, official sites) carry neither.
  const REL = "sponsored nofollow noopener";
  window.productRel = () => REL;
  window.affiliateAttrs = (key, placement, p) => `target="_blank" rel="${REL}" data-partner="${key}" data-affiliate="${window.isTracked(key) ? "tracked" : "untracked"}"${placement ? ` data-placement="${placement}"` : ""}${p && p.id ? ` data-dest="${p.id}"` : ""}`;

  // Which partners to offer for a kind of booking at a place. Only switched-on partners are returned.
  window.partnersFor = (kind, p, from) => {
    if (!ON()) return [];
    const r = p && p.region;
    let list;
    switch (kind) {
      case "flights":     list = ["skyscanner", "kiwi", "googleflights"]; break;
      case "stays":       list = ASIA.includes(r) ? ["hostelworld", "agoda", "booking"] : ["hostelworld", "booking"]; break;
      // Ground transport partners that pay: 12Go across Asia, Omio and FlixBus in Europe, FlixBus and
      // Busbud in North America, Busbud elsewhere. Farther's own planner (js/transport.js) compares the options.
      case "transport":   list = ASIA.includes(r) || r === "Central Asia" ? ["twelvego"] : EUROPE.includes(r) ? ["omio", "flixbus"]
                            : r === "North America" ? ["flixbus", "busbud"] : ["busbud", "twelvego"]; break;
      case "cars":        list = ["discovercars"]; break;
      case "experiences": list = ["getyourguide", "viator"]; break;
      case "extras":      list = ["safetywing", "airalo"]; break;
      default:            list = [];
    }
    return list.filter(enabled);
  };

  // A link to one named product (a hostel or a tour) through a partner's search, so it lands on that
  // listing with the traveller's dates where the partner accepts them. Used for the curated picks in
  // js/products.js until partner APIs give direct product links.
  window.productUrl = (key, name, p, when) => {
    if (!enabled(key)) return "";
    const where = base(p);
    switch (key) {
      case "booking":      return track(key, `https://www.booking.com/searchresults.html?ss=${q(`${name}, ${where}`)}` +
                             (when && when.checkin ? `&checkin=${when.checkin}&checkout=${when.checkout}&group_adults=1&no_rooms=1` : ""));
      case "hostelworld":  return urlFor(key, p);
      case "agoda":        return track(key, `https://www.agoda.com/search?textToSearch=${q(`${name}, ${where}`)}`);
      case "getyourguide": return track(key, `https://www.getyourguide.com/s/?q=${q(`${name} ${where}`)}`);
      case "viator":       return track(key, `https://www.viator.com/searchResults/all?text=${q(`${name} ${where}`)}`);
      default:             return urlFor(key, p);
    }
  };
  // Just the address, for buttons and cards that draw their own markup.
  window.partnerUrl = (key, p, from, when) => enabled(key) ? urlFor(key, p, from, when) : "";

  // An <a> to a partner. Returns "" when that partner is switched off, so callers can drop the slot.
  window.partnerLink = (key, p, from, label, when, placement) => {
    if (!enabled(key)) return "";
    const ok = when && ((when.checkin && when.checkout) || when.date || when.fromName || when.fromPlace || when.maxPrice);
    const url = urlFor(key, p, from, ok ? when : null);
    if (!url) return "";
    const text = label || A[key].name;
    return `<a href="${url.replace(/"/g, "&quot;")}" ${window.affiliateAttrs(key, placement, p)}>${text}</a>`;
  };
})();
