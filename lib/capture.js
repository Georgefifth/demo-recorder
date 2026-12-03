"use strict";

// Capture phase: drives a browser through scenes, records one video per scene.
// Output: outDir/scene-XX.webm + outDir/timestamps.json
const path = require("path");
const fs = require("fs");
function loadPlaywright() {
  if (process.env.DEMO_RECORDER_PLAYWRIGHT) {
    try { return require(process.env.DEMO_RECORDER_PLAYWRIGHT); } catch {}
  }
  const localPw = require("playwright");
  try {
    if (localPw.chromium && fs.existsSync(localPw.chromium.executablePath())) return localPw;
  } catch {}
  const cacheRoot = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(require("os").homedir(), ".cache", "ms-playwright");
  const linksDir = path.join(cacheRoot, ".links");
  if (fs.existsSync(linksDir)) {
    for (const f of fs.readdirSync(linksDir)) {
      try {
        const linked = fs.readFileSync(path.join(linksDir, f), "utf8").trim();
        const cand = require(linked);
        if (cand.chromium && fs.existsSync(cand.chromium.executablePath())) return cand;
      } catch {}
    }
  }
  return localPw;
}

const { chromium } = loadPlaywright();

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

async function measureBox(page, sel, vp, padPx = 8) {
  try {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) return null;
    const x0 = Math.max(0, box.x - padPx);
    const y0 = Math.max(0, box.y - padPx);
    const x1 = Math.min(vp.width, box.x + box.width + padPx);
    const y1 = Math.min(vp.height, box.y + box.height + padPx);
    if (x1 <= x0 || y1 <= y0) return null;
    return {
      xPct: +((x0 / vp.width) * 100).toFixed(2),
      yPct: +((y0 / vp.height) * 100).toFixed(2),
      wPct: +(((x1 - x0) / vp.width) * 100).toFixed(2),
      hPct: +(((y1 - y0) / vp.height) * 100).toFixed(2),
    };
  } catch { return null; }
}

// Fly the synthetic cursor to a selector's center. Returns { center: [x,y], rect } or null.
async function aim(page, sel, vp) {
  try {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) return null;
    const p = [box.x + box.width / 2, box.y + box.height / 2];
    const pad = 8;
    const x0 = Math.max(0, box.x - pad);
    const y0 = Math.max(0, box.y - pad);
    const x1 = Math.min(vp.width, box.x + box.width + pad);
    const y1 = Math.min(vp.height, box.y + box.height + pad);
    const rect = (x1 > x0 && y1 > y0) ? {
      xPct: +((x0 / vp.width) * 100).toFixed(2),
      yPct: +((y0 / vp.height) * 100).toFixed(2),
      wPct: +(((x1 - x0) / vp.width) * 100).toFixed(2),
      hPct: +(((y1 - y0) / vp.height) * 100).toFixed(2),
    } : null;
    await page.evaluate((v) => window.__demoMove && window.__demoMove(v[0], v[1]), p);
    await page.waitForTimeout(360); // let the fly animation land
    return { center: p, rect };
  } catch { return null; }
}

async function runAction(page, a, log, useCursor, vp) {
  const selActions = new Set(["fill", "type", "click", "hover", "scrollIntoView"]);
  const aimed = (useCursor && selActions.has(a.type)) ? await aim(page, a.sel, vp) : null;
  a.__focus = aimed?.center || null; // [x,y] of the element we aimed at — logged for zoom
  a.__focusRect = aimed?.rect || null;
  switch (a.type) {
    case "goto": await page.goto(a.url, { waitUntil: "domcontentloaded" }); break;
    case "fill":
      if (a.typewrite) await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 });
      else await page.fill(a.sel, a.text);
      break;
    case "type": await page.locator(a.sel).pressSequentially(a.text, { delay: a.delay || 45 }); break;
    case "click": {
      if (aimed?.center) await page.evaluate((v) => window.__demoFx && window.__demoFx(v[0], v[1]), aimed.center);
      await page.click(a.sel);
      break;
    }
    case "hover": await page.hover(a.sel); break;
    case "wait": await page.waitForTimeout(a.ms); break;
    case "waitFor": await page.waitForSelector(a.sel, { timeout: a.timeout || 10000 }); break;
    case "scrollIntoView": await page.locator(a.sel).first().scrollIntoViewIfNeeded(); break;
    case "measure": {
      await page.waitForTimeout(a.waitMs ?? 120);
      a.__measure = await measureBox(page, a.sel, vp, a.padPx ?? 8);
      break;
    }
    case "exec": await page.evaluate(a.js); break;
    case "screenshot": await page.screenshot({ path: a.path }); break;
    default: throw new Error(`unknown action ${a.type}`);
  }
  log(`    ${a.type}${a.sel ? " " + a.sel : ""}${a.url ? " " + a.url : ""}`);
}

function resolveChromiumExecutable(extension) {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  try {
    const pinned = chromium.executablePath();
    if (pinned && fs.existsSync(pinned)) return undefined;
  } catch { /* fallback below */ }
  const cacheRoot = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(require("os").homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cacheRoot)) {
    const entries = fs.readdirSync(cacheRoot).sort().reverse();
    const prefixes = extension ? ["chromium-"] : ["chromium_headless_shell-", "chromium-"];
    for (const prefix of prefixes) {
      for (const dir of entries) {
        if (!dir.startsWith(prefix)) continue;
        const cand = prefix === "chromium-"
          ? path.join(cacheRoot, dir, "chrome-linux64", "chrome")
          : path.join(cacheRoot, dir, "chrome-headless-shell-linux64", "chrome-headless-shell");
        if (fs.existsSync(cand)) return cand;
      }
    }
  }
  for (const sys of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    if (fs.existsSync(sys)) return sys;
  }
  return undefined;
}

function isTransparentRgba(c) {
  if (!c) return true;
  if (c === "transparent") return true;
  const m = c.match(/rgba?\([^)]+,\s*([\d.]+)\)/);
  return m ? parseFloat(m[1]) < 0.08 : false;
}

async function extractThemeFromPage(page, sourceUrl, outDir) {
  try {
    await page.waitForTimeout(220);
    const raw = await page.evaluate(() => {
      const pickVisibleBg = (els) => {
        for (const el of els) {
          if (!el) continue;
          const bg = getComputedStyle(el).backgroundColor;
          if (bg && bg !== "transparent" && !/rgba?\([^)]+,\s*0(?:\.0+)?\)/.test(bg)) {
            return bg;
          }
        }
        return null;
      };
      const body = document.body;
      const docEl = document.documentElement;
      const bodyCs = body ? getComputedStyle(body) : null;
      const hEl = document.querySelector("h1, h2");
      const hCs = hEl ? getComputedStyle(hEl) : null;
      const btn = document.querySelector('button:not([disabled]), [role="button"], .primary-button, a.btn');
      const btnCs = btn ? getComputedStyle(btn) : null;
      const surf = document.querySelector('main, section, article, .card, [class*="card"], [class*="panel"], [class*="shell"]');
      const surfCs = surf ? getComputedStyle(surf) : null;
      const codeEl = document.querySelector("code, pre");
      const codeCs = codeEl ? getComputedStyle(codeEl) : null;
      const mutedEl = document.querySelector("small, .muted, [class*='muted'], [class*='sub'], p");
      const mutedCs = mutedEl ? getComputedStyle(mutedEl) : null;

      return {
        bg: pickVisibleBg([body, docEl]) || "#f6f3ee",
        surface: pickVisibleBg([surf, document.querySelector("header")]) || null,
        ink: (bodyCs && bodyCs.color) || "#1e1d1a",
        muted: (mutedCs && bodyCs && mutedCs.color !== bodyCs.color) ? mutedCs.color : null,
        accentBg: (btnCs && btnCs.backgroundColor) || null,
        accentColor: (document.querySelector("a") && getComputedStyle(document.querySelector("a")).color) || null,
        rule: (surfCs && parseFloat(surfCs.borderTopWidth || "0") > 0 && bodyCs && surfCs.borderTopColor !== bodyCs.color)
          ? surfCs.borderTopColor
          : null,
        fontDisplay: (hCs && hCs.fontFamily) || (bodyCs && bodyCs.fontFamily) || null,
        fontSans: (bodyCs && bodyCs.fontFamily) || null,
        fontMono: (codeCs && codeCs.fontFamily) || null,
      };
    });

    const parseRgb = (s) => {
      if (!s) return null;
      if (s.startsWith("#")) {
        const h = s.slice(1);
        const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
        const n = parseInt(full, 16);
        return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : null;
      }
      const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    };
    const toHex = (rgb) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
    const luma = (rgb) => {
      const [r, g, b] = rgb.map((c) => {
        const u = c / 255;
        return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] * (1 - t) + b[i] * t);

    const bgRgb = parseRgb(raw.bg) || [246, 243, 238];
    const mode = luma(bgRgb) < 0.25 ? "dark" : "light";
    const inkRgb = parseRgb(raw.ink) || (mode === "dark" ? [241, 245, 249] : [28, 27, 24]);
    const surfRgb = parseRgb(raw.surface) || (mode === "dark" ? mix(bgRgb, [255, 255, 255], 0.06) : [255, 255, 255]);
    let accentRgb = (!isTransparentRgba(raw.accentBg) && parseRgb(raw.accentBg)) || parseRgb(raw.accentColor);
    if (!accentRgb || Math.abs(luma(accentRgb) - luma(bgRgb)) < 0.12) {
      accentRgb = mode === "dark" ? [56, 189, 248] : [31, 111, 80];
    }
    const mutedRgb = parseRgb(raw.muted);
    const usableMuted = mutedRgb && Math.abs(luma(mutedRgb) - luma(bgRgb)) >= 0.14
      ? toHex(mutedRgb)
      : toHex(mix(inkRgb, bgRgb, 0.38));

    const theme = {
      bg: toHex(bgRgb),
      surface: toHex(surfRgb),
      ink: toHex(inkRgb),
      muted: usableMuted,
      accent: toHex(accentRgb),
      accentSoft: toHex(mix(accentRgb, bgRgb, mode === "dark" ? 0.78 : 0.86)),
      warn: mode === "dark" ? "#f59e0b" : "#b45309",
      warnSoft: mode === "dark" ? "#2e210b" : "#fef3c7",
      danger: mode === "dark" ? "#ef4444" : "#b91c1c",
      rule: (!isTransparentRgba(raw.rule) && parseRgb(raw.rule))
        ? toHex(parseRgb(raw.rule))
        : toHex(mix(inkRgb, bgRgb, 0.84)),
      stageBg: mode === "dark" ? toHex(mix(bgRgb, [0, 0, 0], 0.25)) : "#111820",
      stageInk: mode === "dark" ? toHex(inkRgb) : "#f6f3ee",
      ...(raw.fontDisplay ? { fontDisplay: raw.fontDisplay } : {}),
      ...(raw.fontSans ? { fontSans: raw.fontSans } : {}),
      ...(raw.fontMono ? { fontMono: raw.fontMono } : {}),
    };

    const payload = {
      mode,
      sourceUrl: sourceUrl || null,
      detectedAt: new Date().toISOString(),
      theme,
    };
    fs.writeFileSync(path.join(outDir, "detected-theme.json"), JSON.stringify(payload, null, 2) + "\n");
    return payload;
  } catch {
    return null;
  }
}

async function runActionList(page, actions, refT0, useCursor, vp, opts, collectors) {
  for (const a of actions || []) {
    if (a.type === "fastForward") {
      const startSec = +((Date.now() - refT0) / 1000).toFixed(2);
      opts.log(`    fastForward (${a.speed || 5}x${a.label ? `: ${a.label}` : ""})`);
      await runActionList(page, a.actions, refT0, useCursor, vp, opts, collectors);
      const endSec = +((Date.now() - refT0) / 1000).toFixed(2);
      if (endSec > startSec + 0.05) {
        collectors.fastForwards.push({
          startSec,
          endSec,
          speed: a.speed || 5,
          label: a.label || `recorded session · ${a.speed || 5}x waits sped up`,
        });
      }
      continue;
    }
    await runAction(page, a, opts.log, useCursor, vp);
    const elapsedSec = +((Date.now() - refT0) / 1000).toFixed(2);
    if (a.__focus) {
      collectors.focus.push({
        t: elapsedSec,
        x: Math.round(a.__focus[0]),
        y: Math.round(a.__focus[1]),
        ...(a.__focusRect ? { rect: a.__focusRect } : {}),
      });
    }
    if (a.__measure) {
      collectors.spotlights.push({
        id: a.id || a.name || `m${collectors.spotlights.length + 1}`,
        sel: a.sel,
        t: elapsedSec,
        ...a.__measure,
      });
    }
  }
}

async function capture(scenes, opts) {
  const { outDir, width = 1920, height = 1080, extension = null, headless = true, keepAlive = 600 } = opts;
  const videoDir = path.join(outDir, "raw");
  fs.mkdirSync(videoDir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(require("os").tmpdir(), "demo-recorder-"));

  const args = [];
  if (extension) args.push(`--disable-extensions-except=${extension}`, `--load-extension=${extension}`);
  const fallbackExec = resolveChromiumExecutable(extension);
  const ctx = await chromium.launchPersistentContext(profile, {
    // headless_shell doesn't support extensions; the full chromium build does
    // via --headless=new — still no display needed.
    ...(fallbackExec ? { executablePath: fallbackExec } : (extension ? { channel: "chromium" } : {})),
    headless,
    viewport: { width, height },
    recordVideo: { dir: videoDir, size: { width, height } },
    args,
  });
  if (opts.cursor !== false) await ctx.addInitScript(CURSOR_JS);

  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");
  const cardHtmlSrc = fs.readFileSync(path.join(__dirname, "..", "card.html"), "utf8");

  // resolve card scene → params object (preset merge + image/figma → data URI)
  async function cardParams(s) {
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
    const q = {
      title: c.title || "", sub: c.sub || "", foot: c.foot || "", kicker: c.kicker || "",
      accent: c.accent || "", bg1: c.bg1 || "", bg2: c.bg2 || "", theme: c.theme || "",
    };
    if (image) {
      let buf, mime;
      if (/^https?:\/\//.test(image)) {
        // remote image (e.g. topical photo found for a presentation slide)
        const https = require("https");
        buf = await new Promise((res, rej) => https.get(image, (r) => {
          const ch = []; r.on("data", (d) => ch.push(d));
          r.on("end", () => res(Buffer.concat(ch))); r.on("error", rej);
        }).on("error", rej));
        mime = /\.(jpe?g)(\?|$)/i.test(image) ? "image/jpeg" : "image/png";
      } else {
        buf = fs.readFileSync(path.resolve(image));
        mime = /\.(jpe?g)$/i.test(image) ? "image/jpeg" : "image/png";
      }
      q.image = `data:${mime};base64,${buf.toString("base64")}`;
    }
    return q;
  }

  const FADE = 350;
  const overlayOn = async (page, q) => {
    await page.evaluate((h) => new Promise((done) => {
      const o = document.createElement("iframe");
      o.id = "__cardOverlay";
      o.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;border:0;opacity:0;transition:opacity .35s ease";
      o.srcdoc = h;
      document.documentElement.appendChild(o);
      requestAnimationFrame(() => requestAnimationFrame(() => { o.style.opacity = "1"; done(); }));
    }), cardHtmlSrc.replace("<script>",
      `<script>window.__CARD_PARAMS__=${JSON.stringify(q)};`));
    await page.waitForTimeout(FADE);
  };
  const overlayOff = async (page) => {
    await page.evaluate(() => {
      const o = document.getElementById("__cardOverlay");
      if (o) o.style.opacity = "0";
    });
    await page.waitForTimeout(FADE);
    await page.evaluate(() => document.getElementById("__cardOverlay")?.remove());
  };

  const manifest = [];
  let session = null; // { name, page, t0, file }
  let themeCaptured = false;

  const endSession = async () => {
    if (!session) return;
    const wallTotal = Date.now() - session.t0;
    await session.page.close();
    const v = await session.page.video().path();
    const dst = path.join(videoDir, `session-${session.name}.webm`);
    fs.renameSync(v, dst);
    // convert wall-clock ranges → video PTS via linear scale
    const clipDur = parseFloat(require("child_process").execFileSync("ffprobe",
      ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", dst]).toString());
    const scale = clipDur / (wallTotal / 1000);
    for (const m of manifest) if (m.session === session.name) {
      m.file = dst;
      m.range = [m.wallStart * scale, m.wallEnd * scale].map((x) => +x.toFixed(2));
      m.focus = (m.focus || []).map((f) => ({ ...f, t: +(f.t * scale - m.range[0]).toFixed(2) }));
      m.spotlights = (m.spotlights || []).map((sp) => ({ ...sp, t: +Math.max(0, sp.t * scale - m.range[0]).toFixed(2) }));
      m.fastForwards = (m.fastForwards || []).map((ff) => ({
        ...ff,
        startSec: +Math.max(0, ff.startSec * scale - m.range[0]).toFixed(2),
        endSec: +Math.max(0, ff.endSec * scale - m.range[0]).toFixed(2),
      })).filter((ff) => ff.endSec > ff.startSec + 0.05);
      delete m.wallStart; delete m.wallEnd;
    }
    session = null;
  };

  const vp = { width, height };

  try {
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const inSession = s.session && session && session.name === s.session;

      if (inSession) {
        // continue on the session page — no reload, state persists
        try {
          // resolve card assets before the boundary mark so fetch time
          // doesn't eat into this scene's recorded range
          const q = s.card ? await cardParams(s) : null;
          const wallStart = (Date.now() - session.t0) / 1000;
          if (s.card) {
            await overlayOn(session.page, q);
            await session.page.waitForTimeout((s.duration || 3) * 1000);
            await overlayOff(session.page);
          } else {
            if (s.url) await session.page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
            if (!themeCaptured) {
              const dt = await extractThemeFromPage(session.page, s.url || session.page.url(), outDir);
              if (dt) { themeCaptured = true; opts.log(`  ✓ detected-theme.json (${dt.mode})`); }
            }
            const collectors = { focus: [], spotlights: [], fastForwards: [] };
            await runActionList(session.page, s.actions, session.t0, opts.cursor !== false, vp, opts, collectors);
            s.__focusLog = collectors.focus;
            s.__spotlights = collectors.spotlights;
            s.__fastForwards = collectors.fastForwards;
            await session.page.waitForTimeout(keepAlive);
          }
          await session.page.waitForTimeout(400); // settle — keeps frames
          // flowing near the boundary so wall→PTS mapping stays accurate
          manifest.push({
            idx: i, name: s.name, session: session.name,
            wallStart, wallEnd: (Date.now() - session.t0) / 1000,
            focus: s.__focusLog || [], spotlights: s.__spotlights || [],
            ...(s.__fastForwards?.length ? { fastForwards: s.__fastForwards } : {}),
          });
          opts.log(`  ✓ ${s.name} (session '${session.name}')`);
        } catch (e) {
          opts.log(`  ! scene '${s.name}': ${e.message}`);
          manifest.push({ name: s.name, error: e.message });
        }
        continue;
      }

      await endSession(); // scene breaks any active session
      // resolve card assets BEFORE newPage — recordVideo starts at page
      // creation, so a slow figma/image fetch would record dead air
      const q = s.card ? await cardParams(s) : null;
      const page = await ctx.newPage();
      const t0 = Date.now();
      try {
        if (!s.card && !s.url)
          throw new Error(`session '${s.session}' has no open page — first session scene needs a url`);
        if (s.card) {
          await page.goto(`${cardUrl}?${new URLSearchParams(q)}`, { waitUntil: "load" });
          await page.waitForTimeout((s.duration || 3) * 1000);
        } else {
          await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          if (!themeCaptured) {
            const dt = await extractThemeFromPage(page, s.url || page.url(), outDir);
            if (dt) { themeCaptured = true; opts.log(`  ✓ detected-theme.json (${dt.mode})`); }
          }
          const collectors = { focus: [], spotlights: [], fastForwards: [] };
          await runActionList(page, s.actions, t0, opts.cursor !== false, vp, opts, collectors);
          if (collectors.focus.length) s.__focusLog = collectors.focus;
          if (collectors.spotlights.length) s.__spotlights = collectors.spotlights;
          if (collectors.fastForwards.length) s.__fastForwards = collectors.fastForwards;
          await page.waitForTimeout(keepAlive); // settle frame
        }
      } catch (e) {
        opts.log(`  ! scene '${s.name}': ${e.message}`);
        manifest.push({ name: s.name, error: e.message });
        await page.close();
        continue;
      }

      if (s.session) {
        // open a session instead of closing — keep recording across scenes
        session = { name: s.session, page, t0 };
        manifest.push({
          idx: i, name: s.name, session: s.session,
          wallStart: 0, wallEnd: (Date.now() - t0) / 1000,
          focus: s.__focusLog || [], spotlights: s.__spotlights || [],
          ...(s.__fastForwards?.length ? { fastForwards: s.__fastForwards } : {}),
        });
        opts.log(`  ✓ ${s.name} (session '${s.session}' opened)`);
        continue;
      }

      await page.close(); // finalizes video
      const v = await page.video().path();
      const dst = path.join(videoDir, `scene-${String(i).padStart(2, "0")}.webm`);
      fs.renameSync(v, dst);
      manifest.push({
        idx: i, name: s.name, file: dst, wallMs: Date.now() - t0,
        focus: s.__focusLog || [], spotlights: s.__spotlights || [],
        ...(s.__fastForwards?.length ? { fastForwards: s.__fastForwards } : {}),
      });
      opts.log(`  ✓ ${s.name} → ${path.basename(dst)} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
    await endSession();
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(outDir, "timestamps.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

module.exports = { capture, loadPlaywright, resolveChromiumExecutable };
