#!/usr/bin/env node
"use strict";

// tools/frames.js — render elements of a local HTML file to PNG slides.
// The standard way to author presentation slides without Figma:
//   write slides.html (1920×1080 blocks) → shoot each <div id> → card.image.
//
//   node tools/frames.js slides.html '#s1:s1.png' '#s2:s2.png' [--size=1920x1080]
//   node tools/frames.js slides.html            → shots every top-level .slide

const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const [file, ...pairs] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!file) { console.error("usage: frames.js <page.html> ['#sel:out.png' ...]"); process.exit(2); }
  const sizeArg = (process.argv.find((a) => a.startsWith("--size=")) || "--size=1920x1080").split("=")[1];
  const [w, h] = sizeArg.split("x").map(Number);

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("file://" + path.resolve(file));
  await p.evaluate(() => document.fonts.ready);

  let jobs = pairs.map((a) => { const [sel, out] = a.split(":"); return { sel, out }; });
  if (!jobs.length)
    jobs = (await p.$$eval(".slide", (els) => els.map((e) => e.id).filter(Boolean)))
      .map((id) => ({ sel: "#" + id, out: id + ".png" }));
  for (const j of jobs) {
    await p.locator(j.sel).screenshot({ path: path.resolve(j.out) });
    console.log(`  ✓ ${j.sel} → ${j.out}`);
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
