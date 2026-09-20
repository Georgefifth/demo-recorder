"use strict";

// Capture phase: drives a browser through scenes, records one video per scene.
// Output: outDir/scene-XX.webm + outDir/timestamps.json
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

async function runAction(page, a, log) {
  switch (a.type) {
    case "goto": await page.goto(a.url, { waitUntil: "domcontentloaded" }); break;
    case "fill":
      if (a.typewrite) await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 });
      else await page.fill(a.sel, a.text);
      break;
    case "type": await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 }); break;
    case "click": await page.click(a.sel); break;
    case "hover": await page.hover(a.sel); break;
    case "wait": await page.waitForTimeout(a.ms); break;
    case "waitFor": await page.waitForSelector(a.sel, { timeout: a.timeout || 10000 }); break;
    case "scrollIntoView": await page.locator(a.sel).scrollIntoViewIfNeeded(); break;
    case "exec": await page.evaluate(a.js); break;
    case "screenshot": await page.screenshot({ path: a.path }); break;
    default: throw new Error(`unknown action ${a.type}`);
  }
  log(`    ${a.type}${a.sel ? " " + a.sel : ""}${a.url ? " " + a.url : ""}`);
}

async function capture(scenes, opts) {
  const { outDir, width = 1920, height = 1080, extension = null, headless = true, keepAlive = 600 } = opts;
  const videoDir = path.join(outDir, "raw");
  fs.mkdirSync(videoDir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(require("os").tmpdir(), "demo-recorder-"));

  const args = [];
  if (extension) args.push(`--disable-extensions-except=${extension}`, `--load-extension=${extension}`);
  const ctx = await chromium.launchPersistentContext(profile, {
    headless,
    viewport: { width, height },
    recordVideo: { dir: videoDir, size: { width, height } },
    args,
  });

  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");
  const manifest = [];
  try {
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const page = await ctx.newPage();
      const t0 = Date.now();
      try {
        if (s.card) {
          const q = new URLSearchParams({ title: s.card.title, sub: s.card.sub || "", foot: s.card.foot || "" });
          await page.goto(`${cardUrl}?${q}`);
          await page.waitForTimeout((s.duration || 3) * 1000);
        } else {
          await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          for (const a of s.actions || []) await runAction(page, a, opts.log);
          await page.waitForTimeout(keepAlive); // settle frame
        }
      } catch (e) {
        opts.log(`  ! scene '${s.name}': ${e.message}`);
        manifest.push({ name: s.name, error: e.message });
      }
      await page.close(); // finalizes video
      const v = await page.video().path();
      const dst = path.join(videoDir, `scene-${String(i).padStart(2, "0")}.webm`);
      fs.renameSync(v, dst);
      manifest.push({ idx: i, name: s.name, file: dst, wallMs: Date.now() - t0 });
      opts.log(`  ✓ ${s.name} → ${path.basename(dst)} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(outDir, "timestamps.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

module.exports = { capture };
