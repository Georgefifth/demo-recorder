// PhishLens demo — showcases terminal preset, live HTML slide deck,
// multi-layout cards (terminal + compare), human Bezier cursor, and UI Foley.
module.exports = [
  { name: "title",
    card: {
      preset: "terminal",
      layout: "terminal",
      kicker: "TLN CYBERSECURITY CHALLENGE 2026",
      title: "PhishLens",
      sub: "Private, explainable phishing detection — 100% inside your browser.",
      foot: "MIT · github.com/Georgefifth/phishlens",
      termTitle: "phishlens-engine — local sandbox",
      code: "$ phishlens inspect https://paypa1-secure-login.tk/verify\n[+] Homograph substitution: '1' != 'l' (+35)\n[+] High-abuse free TLD: .tk (+25)\n[!] VERDICT: BLOCK BEFORE PASSWORD INPUT (80/100)",
    },
    duration: 3.5,
    vo: "PhishLens spots phishing links before you click — locally in your browser, with zero cloud calls." },

  { name: "architecture",
    card: {
      html: "references/templates/cyber-terminal.html",
      slide: "#cyber-1",
    },
    duration: 4,
    vo: "Our three-stage heuristic pipeline inspects homographs, TLD reputation, and path bait in under two milliseconds." },

  { name: "analyzer", url: "https://georgefifth.github.io/phishlens/",
    actions: [
      { type: "waitFor", sel: "#u" },
      { type: "fill", sel: "#u", text: "http://paypa1-secure-login.tk/verify/account/update", typewrite: true, delay: 38 },
      { type: "click", sel: "#go" },
      { type: "wait", ms: 2000 },
      { type: "scrollIntoView", sel: "#out" },
      { type: "wait", ms: 1500 },
    ],
    vo: "Paste a suspicious link and it explains every single risk factor — lookalike characters, free TLDs, and credential bait." },

  { name: "bait", url: "https://georgefifth.github.io/phishlens/web/demo/paypal-verify.html",
    actions: [ { type: "wait", ms: 3000 } ],
    vo: "Inside a real browser, the extension intercepts the page and warns you before you ever type a password." },

  { name: "endcard",
    card: {
      preset: "terminal",
      layout: "compare",
      kicker: "LOCAL · EXPLAINABLE · MIT LICENSED",
      title: "Why Local Heuristic Inspection Wins",
      leftTitle: "CLOUD BLOCKLISTS",
      rightTitle: "PHISHLENS LOCAL ENGINE",
      left: [
        "Leaks every visited URL to a third-party server",
        "Blind to zero-hour domains spun up 5 minutes ago",
        "Opaque binary block with zero user explanation",
      ],
      right: [
        "Zero network requests — 100% private in-browser execution",
        "Catches zero-hour lookalike domains via structural rules",
        "Human-readable breakdown on every flagged link",
      ],
    },
    duration: 4,
    vo: "Zero telemetry, zero cloud lag, and open source under the MIT license." },
];
