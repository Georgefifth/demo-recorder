"use strict";
// Render every theme preset through card.html → references/presets/<name>.png
// A vision-capable model can then literally LOOK at the options before choosing.
// Usage: node tools/swatches.js
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const themes = require("../themes");

(async () => {
  const outDir = path.join(__dirname, "..", "references", "presets");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");
  for (const [name, t] of Object.entries(themes)) {
    const q = new URLSearchParams({
      kicker: "PRESET · " + name.toUpperCase(), title: "Aa — " + name,
      sub: t.mood + "  ·  " + t.type, foot: t.radius,
      accent: t.accent, bg1: t.bg1, bg2: t.bg2, theme: t.theme || "",
    });
    await page.goto(`${cardUrl}?${q}`, { waitUntil: "load" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, name + ".png") });
    console.log("✓", name);
  }
  await browser.close();
})();
