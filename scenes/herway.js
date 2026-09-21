// scenes/herway.js — HerWay demo for Acodemic × G.I.R.L.S. Global SDG Hackathon.
// Narrative arc: title → problem hook → live demo → how it works → safety suite
// → roadmap → CTA. Session "app" keeps one continuous page so splash/routes/
// Safe Walk state survives the mid-demo slide overlays.
// Slides: /home/yap/Hack/Acodemic/assets/{s1,s2,s3}.png (HTML-rendered; Figma
// file pHHhMPNGFezhSBlCUCvhyo reserved for future redesign).
module.exports = [
  { name: "title", duration: 4,
    card: { preset: "dark-premium", accent: "#a78bfa",
            title: "HerWay",
            kicker: "Acodemic × G.I.R.L.S. · Global SDG Hackathon",
            sub: "Not the fastest way home — the safest one",
            foot: "SDG 5 · SDG 11" },
    vo: "HerWay. Not the fastest way home — the safest one." },

  // ── presentation first: the problem, before the product appears ──
  { name: "hook", duration: 6,
    card: { image: "/home/yap/Hack/Acodemic/assets/s1.png" },
    vo: "Nine in ten women say street harassment shapes how they walk home — and most route planners only optimize for speed. HerWay optimizes for something else." },

  // ── session "app": one continuous walkthrough ──
  { name: "map", session: "app", url: "https://herway-tau.vercel.app/",
    actions: [
      { type: "waitFor", sel: "#splashGo" },
      { type: "click", sel: "#splashGo" },
      { type: "wait", ms: 3200 },
    ],
    vo: "This is HerWay. Pick two points and it scores every walking option — lighting, foot traffic, open businesses, community reports — then recommends the safest." },

  { name: "routes", session: "app",
    actions: [
      { type: "click", sel: "#btnDemo" },
      { type: "waitFor", sel: ".route-card", timeout: 15000 },
      { type: "wait", ms: 4200 },
    ],
    vo: "Each candidate route gets a transparent score, so the trade-off between the fastest street and the safest one is a choice the user actually sees." },

  { name: "time", session: "app",
    actions: [
      { type: "fill", sel: "#timeSlider", text: "13" },
      { type: "wait", ms: 1600 },
      { type: "fill", sel: "#timeSlider", text: "23" },
      { type: "wait", ms: 2400 },
    ],
    vo: "Slide the clock. A plaza that's fine at noon can be a risk at two a.m. — the same streets re-score live because safety isn't static." },

  // ── how it works: designed slide overlays the live map — state survives ──
  { name: "model", session: "app", duration: 6,
    card: { image: "/home/yap/Hack/Acodemic/assets/s2.png" },
    vo: "Under the hood it's four signals — lighting, foot traffic, open-late storefronts, and incident reports — weighted by time of day. Every score explains itself. No black box." },

  { name: "report", session: "app",
    actions: [
      { type: "click", sel: "#btnReport" },
      { type: "exec", js: "document.getElementById('map').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:1100,clientY:430}))" },
      { type: "waitFor", sel: "#modalReport:not([hidden])" },
      { type: "click", sel: "button[data-cat='poor_lighting']" },
      { type: "wait", ms: 500 },
      { type: "click", sel: "#reportSubmit" },
      { type: "wait", ms: 2200 },
    ],
    vo: "Anyone can flag a dark stretch. Every report instantly re-scores the streets around it — the map learns from the community." },

  // one continuous Safe Walk: open → check-in beat → SOS → fake call → close
  { name: "safewalk", session: "app",
    actions: [
      { type: "click", sel: "#btnSOS" },
      { type: "waitFor", sel: ".walker-icon" },
      { type: "wait", ms: 5000 },
      { type: "exec", js: "document.getElementById('swCheckin').hidden=false" },
      { type: "wait", ms: 2600 },
      { type: "exec", js: "document.getElementById('swCheckin').hidden=true" },
      { type: "wait", ms: 1000 },
    ],
    vo: "Safe Walk follows the trip — live ETA, quiet check-ins, and a warning the moment you step into a dark stretch." },

  { name: "sos", session: "app",
    actions: [
      { type: "exec", js: "document.getElementById('swSOS').dispatchEvent(new PointerEvent('pointerdown'))" },
      { type: "waitFor", sel: "#sosOverlay:not([hidden])", timeout: 8000 },
      { type: "wait", ms: 3200 },
    ],
    vo: "One long press: guardians get your live position, the nearest safe havens, and your street address — ready to read out." },

  { name: "fakecall", session: "app",
    actions: [
      { type: "click", sel: "#sosCancel" },
      { type: "click", sel: "#swFakeCall" },
      { type: "waitFor", sel: "#fcIncoming:not([hidden])" },
      { type: "wait", ms: 2000 },
      { type: "click", sel: "#fcAccept" },
      { type: "wait", ms: 2800 },
      { type: "click", sel: "#fcEnd" },
      { type: "wait", ms: 600 },
      { type: "click", sel: "#swClose" },
    ],
    vo: "And when you just need a way out — one tap, and Mom calls." },

  // ── roadmap + scale: the plan, not just the product ──
  { name: "roadmap", session: "app", duration: 6.5,
    card: { image: "/home/yap/Hack/Acodemic/assets/s3.png" },
    vo: "Today the safety model runs on seeded demo data so it never breaks. Next it fuses OpenStreetMap with city open data and moderated crowd reports — then guardian networks, campus and transit partnerships. Built for students, night-shift workers, and every woman planning the walk home." },

  { name: "cta", session: "app", duration: 4.5,
    card: { preset: "dark-premium", accent: "#a78bfa",
            title: "HerWay",
            kicker: "SDG 5 · SDG 11",
            sub: "Every woman deserves a safe way home",
            foot: "herway-tau.vercel.app" },
    vo: "Built for SDGs five and eleven — because the walk home shouldn't be a risk calculation." },
];
