"use strict";
// Render every theme preset AND every layout archetype through card.html →
// references/presets/<name>.png and references/layouts/<layout>.png
// A vision-capable model can then literally LOOK at the options before choosing.
// Usage: node tools/swatches.js
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const themes = require("../themes");

(async () => {
  const presetDir = path.join(__dirname, "..", "references", "presets");
  const layoutDir = path.join(__dirname, "..", "references", "layouts");
  fs.mkdirSync(presetDir, { recursive: true });
  fs.mkdirSync(layoutDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");

  // 1. Render all theme presets with diverse layouts so swatches don't look identical
  const sampleLayouts = {
    "dark-premium": { layout: "hero" },
    "terminal": {
      layout: "terminal",
      code: "$ phishlens scan https://paypa1-login.tk\n[!] Homograph lookalike: '1' -> 'l'\n[!] Risk Score: 94/100 (BLOCK)",
    },
    "editorial": {
      layout: "split",
      items: "Clinical Context::Grounded in peer-reviewed dosing tables|Zero Hallucination::Deterministic rule engine verifies every calculation",
    },
    "swiss": {
      layout: "metrics",
      items: "99.4%::Precision across 12k test cases|14ms::Median local inference latency|0 Bytes::User data sent to external cloud",
    },
    "playful": { layout: "hero" },
    "neo-brutal": {
      layout: "compare",
      left: "500 noisy tabs and zero real opinions|Sponsored listings disguised as answers",
      right: "3 curated picks with verifiable receipts|Editable memory chips you control",
    },
    "luxury": { layout: "hero" },
  };

  for (const [name, t] of Object.entries(themes)) {
    const extra = sampleLayouts[name] || {};
    const q = new URLSearchParams({
      preset: name,
      kicker: "PRESET · " + name.toUpperCase(),
      title: "Aa — " + name,
      sub: t.mood + "  ·  " + t.type,
      foot: "radius " + t.radius,
      accent: t.accent, bg1: t.bg1, bg2: t.bg2, theme: t.theme || "",
      fontDisplay: t.fontDisplay || "", fontBody: t.fontBody || "", fontMono: t.fontMono || "",
      radius: t.radius || "", badgeRadius: t.badgeRadius || "",
      ...extra,
    });
    await page.goto(`${cardUrl}?${q}`, { waitUntil: "networkidle" });
    await page. evaluate(() => document.fonts.ready);
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(presetDir, name + ".png") });
    console.log("✓ preset:", name);
  }

  // 2. Render canonical layout archetypes in references/layouts/
  const layoutSpecs = [
    {
      name: "hero", preset: "dark-premium",
      kicker: "LAYOUT · HERO", title: "Bold Centered Statement",
      sub: "Use for cover slides, section transitions, and closing calls to action.",
      foot: "card.layout = 'hero'",
    },
    {
      name: "split", preset: "editorial",
      kicker: "LAYOUT · SPLIT", title: "Thesis on the Left, Proof on the Right",
      sub: "Ideal for explaining core insights alongside 2–3 concrete pillars.",
      items: "Local-First Engine::Runs entirely inside the browser sandbox|Explainable Verdicts::Every flag links to a human-readable rule|Instant Triage::Zero configuration required for end users",
    },
    {
      name: "compare", preset: "neo-brutal",
      kicker: "LAYOUT · COMPARE", title: "Status Quo vs. Our Approach",
      leftTitle: "CONVENTIONAL WORKFLOW",
      rightTitle: "WITH OUR ENGINE",
      left: "Hours wasted scrubbing raw logs manually|Opaque black-box scores with no explanation|Expensive cloud API calls on every keystroke",
      right: "Instant automated triage in under 50ms|Transparent receipts on every single decision|100% offline execution with zero API cost",
    },
    {
      name: "metrics", preset: "swiss",
      kicker: "LAYOUT · METRICS", title: "Numbers That Prove the Point",
      sub: "High-contrast KPI callouts for benchmarks, traction, and impact.",
      items: "18.4x::Faster triage than manual review|99.2%::Recall on held-out benchmark|< 15ms::End-to-end local execution",
    },
    {
      name: "steps", preset: "dark-premium",
      kicker: "LAYOUT · STEPS", title: "How the Pipeline Works",
      sub: "Clean stage-by-stage architecture flow without messy boxes.",
      items: "Ingest::Parse DOM & network telemetry in real time|Analyze::Run deterministic heuristics + local model|Verify::Attach verifiable receipts to each finding|Act::Surface inline warning before user clicks",
    },
    {
      name: "terminal", preset: "terminal",
      kicker: "LAYOUT · TERMINAL", title: "Built for Developers",
      sub: "Show real CLI invocations, logs, or config snippets alongside your pitch.",
      termTitle: "zsh — demo-recorder",
      code: "$ npx demo-recorder scenes.js --check\nscenes: 8 — spec OK\n$ npx demo-recorder scenes.js\n  ✓ capture complete (1080p 30fps)\n  ✓ sidechain BGM + UI SFX mixed\n  done → out/demo.mp4 (48.2s)",
    },
  ];

  for (const spec of layoutSpecs) {
    const t = themes[spec.preset];
    const q = new URLSearchParams({
      ...t, ...spec,
      layout: spec.name,
      theme: t.theme || "",
    });
    await page.goto(`${cardUrl}?${q}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(layoutDir, spec.name + ".png") });
    console.log("✓ layout:", spec.name);
  }

  await browser.close();
})();
