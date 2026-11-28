"use strict";

// Canonical Narrative Arc Templates for Demo Videos.
// Pick an arc that matches the product's strongest hook — do NOT use the same
// 4-scene linear skeleton for every project.

module.exports = {
  // ARC 1: Cold Open (In-Medias-Res)
  // Best when the UI has an immediate, visually striking "aha" moment.
  // Opens directly inside the live product for 5s, THEN pulls back to explain the problem.
  coldOpen: [
    { name: "cold-open-live", session: "app", url: "http://localhost:3000",
      actions: [
        { type: "waitFor", sel: "#demo-trigger" },
        { type: "click", sel: "#demo-trigger" },
        { type: "wait", ms: 2200 },
      ],
      vo: "Watch this: one click, and a twelve-hour manual audit collapses into a three-second visual verdict." },
    { name: "why-it-matters", session: "app", duration: 4.5,
      card: { preset: "swiss", layout: "compare", kicker: "THE PROBLEM",
              title: "Why Teams Miss Critical Alerts",
              left: ["Raw logs bury high-risk signals", "Manual review takes 45 minutes per case"],
              right: ["Deterministic spatial triage in < 2s", "Every flag carries a verifiable receipt"] },
      vo: "Conventional tools drown analysts in raw rows. We built a local engine that surfaces only the actionable triggers." },
    { name: "deep-dive-live", session: "app",
      actions: [
        { type: "click", sel: "#inspect-btn" },
        { type: "wait", ms: 2400 },
      ],
      vo: "Back inside the workspace, you can inspect the exact rule trace behind every single recommendation." },
    { name: "metrics-close", duration: 4,
      card: { preset: "swiss", layout: "metrics", kicker: "BENCHMARK IMPACT",
              title: "Production-Ready Performance",
              items: ["18.4x::Faster triage", "99.4%::Recall on benchmark", "0 Bytes::Cloud data leakage"] },
      vo: "Eighteen times faster, ninety-nine point four percent recall, and zero data leaves your browser." },
  ],

  // ARC 2: Clinical / Editorial Proof
  // Best for healthcare, research, safety, fin-tech, and data journalism.
  editorialProof: [
    { name: "cover", duration: 4,
      card: { preset: "editorial", layout: "hero", kicker: "CLINICAL SAFETY ENGINE",
              title: "DoseWise", sub: "Eliminating unit-conversion errors in pediatric home care" },
      vo: "DoseWise is a clinical guardrail that prevents pediatric medication errors before they happen." },
    { name: "evidence", duration: 5,
      card: { html: "references/templates/editorial-clinical.html", slide: "#editorial-1" },
      vo: "Two thirds of dosing mistakes happen when exhausted parents convert milligrams to milliliters at three A.M." },
    { name: "live-flow", session: "app", url: "http://localhost:3000",
      actions: [
        { type: "waitFor", sel: "#weight-input" },
        { type: "fill", sel: "#weight-input", text: "14.5", typewrite: true },
        { type: "click", sel: "#calc-btn" },
        { type: "wait", ms: 2500 },
      ],
      vo: "Enter the child's weight, select the exact bottle concentration in your hand, and DoseWise renders the exact syringe mark." },
  ],

  // ARC 3: Neo-Brutal Startup Pitch
  // Best for consumer AI, shopping copilots, creator tools, and opinionated products.
  startupPitch: [
    { name: "thesis", duration: 5,
      card: { html: "references/templates/neo-brutal-pitch.html", slide: "#brutal-1" },
      vo: "Search engines hand you five hundred sponsored links and zero opinions. Beli gives you three defensible picks." },
    { name: "live-copilot", session: "app", url: "http://localhost:3000",
      actions: [
        { type: "waitFor", sel: "button" },
        { type: "click", sel: "button" },
        { type: "wait", ms: 2500 },
      ],
      vo: "Ask in plain English. Every learned preference becomes an editable memory chip right at the top." },
    { name: "pipeline", duration: 4.5,
      card: { preset: "neo-brutal", layout: "steps", kicker: "HOW IT WORKS",
              title: "Deterministic Grounding Pipeline",
              items: ["Parse Intent::Extract hard budget & recipient constraints",
                      "SQL Prune::Filter real in-stock catalog deterministically",
                      "Receipt Check::Verify every claim against product specs"] },
      vo: "Under the hood, intent parsing feeds a deterministic SQL filter—so the model never hallucinates an out-of-stock item." },
  ],

  // ARC 4: Developer / Security CLI & Extension
  // Best for security tools, compilers, dev-tools, and browser extensions.
  devSecurity: [
    { name: "cli-hook", duration: 4.5,
      card: { preset: "terminal", layout: "terminal", kicker: "ZERO-CLOUD SECURITY",
              title: "Catch Homograph Phishing in 1.8ms",
              sub: "100% local heuristic inspection before a single packet leaves the browser.",
              code: "$ phishlens scan https://paypa1-secure.tk/login\n[!] Homograph '1' -> 'l' (+35)\n[!] High-abuse TLD .tk (+25)\n[VERDICT] BLOCK (80/100)" },
      vo: "PhishLens catches lookalike phishing links locally in under two milliseconds—with zero cloud calls." },
    { name: "arch-trace", duration: 5,
      card: { html: "references/templates/cyber-terminal.html", slide: "#cyber-1" },
      vo: "Our three-stage pipeline deconstructs punycode, TLD reputation, and path bait before the DOM even finishes loading." },
  ],
};
