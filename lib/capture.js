"use strict";

// Capture phase: drives a browser through scenes, records one video per scene.
// Output: outDir/scene-XX.webm + outDir/timestamps.json
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

// Synthetic cursor injected into every page — recordVideo captures DOM only,
// so the cursor must be part of the page. window.__demoMove/__demoFx drive it.
const CURSOR_JS = `(() => {
  const mk = () => {
    if (window.__demoCur) return;
    const st = document.createElement('style');
    st.textContent = '@keyframes __rip{from{transform:scale(.35);opacity:.95}to{transform:scale(2.8);opacity:0}}';
    (document.head || document.documentElement).appendChild(st);
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;'
      + 'transition:transform .32s cubic-bezier(.25,.8,.3,1);will-change:transform;'
      + 'filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l16 11.2-6.6 1.1 3.4 6.5-2.8 1.4-3.4-6.5L5 19.5z" fill="#fff" stroke="#111" stroke-width="1.4"/></svg>';
    document.documentElement.appendChild(c);
    window.__demoCur = { el: c };
    c.style.transform = 'translate(' + (innerWidth * .7) + 'px,' + (innerHeight * .35) + 'px)';
  };
  window.__demoMove = (x, y) => { mk(); window.__demoCur.el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
  window.__demoFx = (x, y) => {
    mk();
    const r = document.createElement('div');
    r.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;width:16px;height:16px;margin:-8px 0 0 -8px;'
      + 'border:3px solid #5eead4;border-radius:50%;z-index:2147483647;pointer-events:none;animation:__rip .5s ease-out forwards';
    document.documentElement.appendChild(r);
    setTimeout(() => r.remove(), 550);
  };
  mk();
})();`;

// Fly the synthetic cursor to a selector's center. Returns [x,y] or null.
async function aim(page, sel) {
  try {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) return null;
    const p = [box.x + box.width / 2, box.y + box.height / 2];
    await page.evaluate((v) => window.__demoMove && window.__demoMove(v[0], v[1]), p);
    await page.waitForTimeout(360); // let the fly animation land
    return p;
  } catch { return null; }
}

async function runAction(page, a, log, useCursor) {
  const selActions = new Set(["fill", "type", "click", "hover", "scrollIntoView"]);
  const aimed = (useCursor && selActions.has(a.type)) ? await aim(page, a.sel) : null;
  a.__focus = aimed; // [x,y] of the element we aimed at — logged for zoom
  switch (a.type) {
    case "goto": await page.goto(a.url, { waitUntil: "domcontentloaded" }); break;
    case "fill":
      if (a.typewrite) await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 });
      else await page.fill(a.sel, a.text);
      break;
    case "type": await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 }); break;
    case "click": {
      if (aimed) await page.evaluate((v) => window.__demoFx && window.__demoFx(v[0], v[1]), aimed);
      await page.click(a.sel);
      break;
    }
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
    // headless_shell doesn't support extensions; the full chromium build does
    // via --headless=new — still no display needed.
    channel: extension ? "chromium" : undefined,
    headless,
    viewport: { width, height },
    recordVideo: { dir: videoDir, size: { width, height } },
    args,
  });
  if (opts.cursor !== false) await ctx.addInitScript(CURSOR_JS);

  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");
  const manifest = [];
  try {
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const page = await ctx.newPage();
      const t0 = Date.now();
      try {
        if (s.card) {
          const preset = s.card.preset
            ? require(path.join(__dirname, "..", "themes"))[s.card.preset] : null;
          if (s.card.preset && !preset)
            throw new Error(`unknown preset "${s.card.preset}" — see themes.js`);
          const c = Object.assign({}, preset, s.card);
          let image = c.image;
          if (c.figma) {
            image = await require(path.join(__dirname, "..", "plugins", "figma"))
              .resolve(c, path.join(outDir, "cards"));
            opts.log(`    figma → ${path.basename(image)}`);
          }
          const q = new URLSearchParams({
            title: c.title || "", sub: c.sub || "",
            foot: c.foot || "", kicker: c.kicker || "",
            accent: c.accent || "", bg1: c.bg1 || "",
            bg2: c.bg2 || "", theme: c.theme || "",
          });
          if (image) {
            // inline as data URI — file:// img loads race recordVideo's first frames
            const buf = fs.readFileSync(path.resolve(image));
            const mime = /\.(jpe?g)$/i.test(image) ? "image/jpeg" : "image/png";
            q.set("image", `data:${mime};base64,${buf.toString("base64")}`);
          }
          await page.goto(`${cardUrl}?${q}`, { waitUntil: "load" });
          await page.waitForTimeout((s.duration || 3) * 1000);
        } else {
          await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          const focus = [];
          for (const a of s.actions || []) {
            await runAction(page, a, opts.log, opts.cursor !== false);
            if (a.__focus) focus.push({ t: +((Date.now() - t0) / 1000).toFixed(2), x: Math.round(a.__focus[0]), y: Math.round(a.__focus[1]) });
          }
          if (focus.length) s.__focusLog = focus;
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
      manifest.push({ idx: i, name: s.name, file: dst, wallMs: Date.now() - t0, focus: s.__focusLog || [] });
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
