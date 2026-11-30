// scenes/beli.js — Beli demo for Next Founders Hackathon (5-min rubric cut).
// Arc: cover → problem → insight → LIVE demo (ask → receipts → refine → memory
// → compare → buy) → arch overlay → B2B widget → live funnel → biz → roadmap → CTA.
// session "app" keeps the /chat page alive across the whole walkthrough.
// Slides: assets/slides.html → PNGs via tools/frames.js.

const path = require("node:path");
const A = process.env.BELI_ASSETS_DIR || path.join(__dirname, "assets", "beli");

// helper: installed once on the page; waits until a NEW assistant reply lands
// (each reply adds exactly one "agent trace" toggle). Safer than fixed waits
// because LLM turns take 10–25s.
const INSTALL = `
  window.__beliTraceCount = () => [...document.querySelectorAll('button')]
    .filter(b => b.textContent && b.textContent.includes('agent trace')).length;
  window.__beliWaitReply = (n, ms = 90000) => new Promise(res => {
    const t = Date.now();
    const i = setInterval(() => {
      if (window.__beliTraceCount() > n || Date.now() - t > ms) { clearInterval(i); res(); }
    }, 300);
  });
`;
const SNAP = `window.__n = window.__beliTraceCount()`;
const WAIT_REPLY = `window.__beliWaitReply(window.__n)`;

module.exports = [
  // ── presentation beats ──
  { name: "cover", duration: 4,
    card: { image: `${A}/cover.png` },
    vo: "Meet Beli — a conversational shopping copilot. Describe what you need in plain language; it asks the questions that matter and defends every pick." },

  { name: "problem", duration: 5,
    card: { image: `${A}/problem.png` },
    vo: "Here's the problem. Type 'gift for dad' into any marketplace and you get five hundred results and zero opinions. Every storefront is optimized for volume, not confidence — so shoppers drown in tabs and mostly just leave. Beli fixes that." },

  { name: "insight", duration: 5,
    card: { image: `${A}/insight.png` },
    vo: "Our insight: search finds products; a copilot finds the right one. Beli borrows what already wins — Perplexity's transparency, Daydream's one-tap refinement — grounded in a real catalog. Receipts on every pick, memory you can edit." },

  // ── live demo: one continuous /chat session ──
  { name: "ask", session: "app", url: "http://localhost:3000/chat",
    actions: [
      { type: "waitFor", sel: "text=Tell me what" },
      { type: "exec", js: INSTALL },
      { type: "click", sel: "button:has-text('Gift for my dad who loves coffee, under $150')" },
      { type: "waitFor", sel: "button:has-text('Buy')", timeout: 90000 },
      { type: "wait", ms: 1200 },
      { type: "scrollIntoView", sel: "text=wildcard" },
      { type: "wait", ms: 2200 },
    ],
    vo: "Let's use it. 'A gift for my dad who loves coffee, under one-fifty.' Watch the top — everything it learned becomes a chip: coffee, under a hundred fifty, for dad. The ask carried enough, so it goes straight to work. Here come the picks — real products, in stock, inside budget." },

  { name: "receipts", session: "app",
    actions: [
      { type: "click", sel: "button:has-text('agent trace') >> nth=-1" },
      { type: "waitFor", sel: "text=Searching catalog" },
      { type: "wait", ms: 1400 },
      { type: "hover", sel: "button:has-text('Buy') >> nth=0" },
      { type: "wait", ms: 1400 },
      { type: "scrollIntoView", sel: "text=wildcard" },
      { type: "wait", ms: 1800 },
      { type: "scrollIntoView", sel: "text=TOP PICK" },
      { type: "wait", ms: 1600 },
    ],
    vo: "Look at the receipts on every card — a green check per constraint met, plus an honest trade-off: 'skip it if your dad doesn't travel.' Open the agent trace: planning, a real database query, curation. First card gets top pick; the dashed one is a wildcard — outside the filters, worth a look." },

  { name: "refine", session: "app",
    actions: [
      { type: "exec", js: SNAP },
      { type: "click", sel: "button:has-text('cheaper →')" },
      { type: "exec", js: WAIT_REPLY },
      { type: "wait", ms: 1200 },
      { type: "scrollIntoView", sel: "text=≤ $105" },
      { type: "wait", ms: 1600 },
    ],
    vo: "Now the 'say more' loop. One tap on 'cheaper' rewrites the budget — a hundred fifty becomes a hundred five — and re-searches. Deterministic by design: a demo that can break on stage isn't a product." },

  { name: "memory", session: "app",
    actions: [
      { type: "exec", js: SNAP },
      { type: "hover", sel: "button:has-text('for dad')" },
      { type: "wait", ms: 900 },
      { type: "click", sel: "button:has-text('for dad')" },
      { type: "exec", js: WAIT_REPLY },
      { type: "wait", ms: 1200 },
      { type: "hover", sel: "button:has-text('Buy') >> nth=-1" },
      { type: "wait", ms: 1600 },
    ],
    vo: "And memory you can correct. Remove the 'for dad' chip — the catalog re-runs without it and the picks shift. Transparent, editable memory is the difference between a tool and a copilot." },

  { name: "compare", session: "app",
    actions: [
      { type: "click", sel: "button:has-text('compare') >> nth=0" },
      { type: "wait", ms: 500 },
      { type: "click", sel: "button:has-text('compare') >> nth=0" },
      { type: "waitFor", sel: "text=Side-by-side" },
      { type: "scrollIntoView", sel: "text=Side-by-side" },
      { type: "wait", ms: 2400 },
    ],
    vo: "Two clicks, side by side — price, rating, and the specs that differ. Cheapest and best-rated light up green. The trade-off is legible at a glance." },

  { name: "buy", session: "app",
    actions: [
      { type: "click", sel: "button:has-text('Buy') >> nth=0" },
      { type: "waitFor", sel: "text=Handing you off" },
      { type: "wait", ms: 3000 },
    ],
    vo: "Here's where Beli makes money. Buy hands the shopper to the merchant's checkout with our affiliate link — same price for them, nine percent commission for us. Four dollars on a forty-five dollar pick." },

  // ── architecture slide overlays the live page (state survives) ──
  { name: "arch", session: "app", duration: 5,
    card: { image: `${A}/arch.png` },
    vo: "How it works: a planner model turns words into structured constraints — category, budget, features. Those hit a real SQL catalog — the model never invents inventory. A narrator writes reasons grounded in what came back. Stack: Next.js, Prisma, any OpenAI-compatible endpoint — today a local seven-billion-parameter model." },

  // ── B2B widget (different page = own session) ──
  { name: "widget", session: "widget", url: "http://localhost:3000/widget",
    actions: [
      { type: "waitFor", sel: "text=Aurora Coffee" },
      { type: "click", sel: "text=Need help choosing?" },
      { type: "waitFor", sel: "text=powered by Beli" },
      { type: "fill", sel: ".fixed.bottom-5 input", text: "espresso setup for a beginner under $100", typewrite: true, delay: 30 },
      { type: "click", sel: ".fixed.bottom-5 button:has-text('Send')" },
      { type: "waitFor", sel: ".fixed button:has-text('Buy')", timeout: 90000 },
      { type: "wait", ms: 1600 },
    ],
    vo: "The same copilot, embedded in a merchant's storefront — Aurora Coffee. Their shoppers get a sales assistant trained on their catalog; the merchant pays a subscription instead of an AI team. Watch: 'espresso setup under a hundred dollars.'" },

  { name: "funnel", url: "http://localhost:3000/business",
    actions: [
      { type: "waitFor", sel: "text=How Beli makes money" },
      { type: "scrollIntoView", sel: "text=Live funnel" },
      { type: "wait", ms: 2600 },
    ],
    vo: "This dashboard isn't mock data — these counters are live events from the session you just watched. Searches, recommendations, handoffs. The measurement flywheel is already wired in." },

  { name: "biz", duration: 5,
    card: { image: `${A}/biz.png` },
    vo: "Two engines, one asset: affiliate commissions — seven percent a sale; a widget subscription — forty-nine to a hundred ninety-nine a month. Inference on a small local model costs fractions of a cent — a ninety-six percent margin before intent analytics." },

  { name: "road", duration: 5,
    card: { image: `${A}/road.png` },
    vo: "The path is concrete: now, a curated catalog with live affiliate handoff. Next, merchant self-serve — a CSV and one script tag. Later, cross-session memory, price alerts, multi-tenant Postgres. Every query teaches the catalog what converts." },

  { name: "cta", duration: 4,
    card: { image: `${A}/cta.png` },
    vo: "Beli — stop scrolling, start finding. Thanks for watching." },
];
