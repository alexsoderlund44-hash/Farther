// Launch settings for Farther, in one place. Nothing here is secret: this file is public, so never put
// passwords or private API keys in it. Partner (affiliate) links have their own file, js/affiliates.js.
window.FARTHER_CONFIG = {
  // The site's public address, no trailing slash. Set it once the site has its own domain, then run
  // `SITE_URL=<same address> node tools/build_pages.js` to add canonical links, sitemap.xml and robots.txt.
  siteUrl: "",

  // Visitor statistics. Leave provider empty and nothing is loaded or sent.
  // Recommended: Umami Cloud's free Hobby plan (no cookies, so no cookie banner needed, and it records
  // the custom events below). Paste the "website id" from its tracking code into id.
  //   provider: "umami"      id: the website id      src: "https://cloud.umami.is/script.js" (default)
  //   provider: "plausible"  id: your domain         src: Plausible's script address (default plausible.io)
  //   provider: "goatcounter" id: your code (the "xyz" in xyz.goatcounter.com)
  //   provider: "ga4"        id: "G-XXXXXXX"  (sets cookies: also set consent.required to true)
  analytics: { provider: "", id: "", src: "" },

  // Display advertising, for later. While enabled is false no ad code loads and ad slots take no space.
  // Slots sit between sections on guide pages and the Explore list only, never inside the planner,
  // the budget tracker or the calculator.
  ads: { enabled: false, provider: "", client: "" },

  // Ask before setting cookies. Needed for Google Analytics and most ad networks in the UK and EU.
  // Not needed for Umami, Plausible or GoatCounter, which set no cookies.
  consent: { required: false }
};
