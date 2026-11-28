"use strict";

// Capture phase: drives a browser through scenes, records one video per scene.
// Features:
//   - Pre-TTS audio-guided hold times (counted AFTER page & fonts finish loading)
//   - Pre-load blank frame trimming (trimStart / session wallStart after goto+fonts)
//   - Natural human cadence typing (humanType) with exact per-keystroke SFX logging
//   - Smooth trackpad scrolling & dynamic theme accent color

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const { CURSOR_INIT_SCRIPT, aim, smoothScrollIntoView, runSpotlight } = require("./cursor");
const themes = require("../themes");

function detectCaptureAccent(scenes) {
  let preset = "dark-premium";
  for (const s of scenes) {
    if (s.card && s.card.preset) { preset = s.card.preset; break; }
  }
  for (const s of scenes) {
    if (s.card && s.card.accent) return s.card.accent;
  }
  const t = themes[preset] || themes["dark-premium"];
  return t.accent || "#5eead4";
}

// Type text with variable human cadence (bursts + micro-pauses on word/path boundaries)
// and log the exact timestamp of every keystroke for 1:1 audio Foley synchronization.
async function humanType(page, sel, text, baseDelay = 45, t0, sfxLog) {
  const loc = page.locator(sel).first();
  await loc.focus();
  const str = String(text || "");
  const keyTimes = [];
  const startSec = +((Date.now() - t0) / 1000).toFixed(3);

  for (let k = 0; k < str.length; k++) {
    const ch = str[k];
    keyTimes.push(+((Date.now() - t0) / 1000).toFixed(3));
    await loc.pressSequentially(ch, { delay: 0 });

    // Natural human rhythm: +/- 35% deterministic variation + punctuation micro-pauses
    const wave = 0.65 + 0.70 * Math.abs(Math.sin(k * 12.9898 + ch.charCodeAt(0) * 0.37));
    let pause = baseDelay * wave;
    if (ch === " " || ch === "/" || ch === "-" || ch === ".") pause += Math.min(45, baseDelay * 0.75);
    else if (ch === "\n") pause += Math.min(110, baseDelay * 1.6);
    await page.waitForTimeout(Math.max(12, Math.round(pause)));
  }

  if (sfxLog && keyTimes.length > 0) {
    sfxLog.push({ type: "type", t: startSec, chars: str.length, keyTimes });
  }
}

async function runAction(page, a, log, useCursor, t0, sfxLog, urlTracker) {
  const selActions = new Set(["fill", "type", "click", "hover", "scrollIntoView", "spotlight"]);
  const aimed = (useCursor && selActions.has(a.type)) ? await aim(page, a.sel) : null;
  a.__focus = aimed; // [x,y] of the element we aimed at — logged for zoom
  const nowSec = () => +((Date.now() - t0) / 1000).toFixed(2);

  switch (a.type) {
    case "goto":
      if (urlTracker) urlTracker.current = a.url;
      await page.goto(a.url, { waitUntil: "domcontentloaded" });
      break;
    case "fill":
      if (a.typewrite) {
        await humanType(page, a.sel, a.text, a.delay || 45, t0, sfxLog);
      } else {
        await page.fill(a.sel, a.text);
      }
      break;
    case "type":
      await humanType(page, a.sel, a.text, a.delay || 45, t0, sfxLog);
      break;
    case "click": {
      if (sfxLog) sfxLog.push({ type: "click", t: nowSec() });
      if (aimed) await page.evaluate((v) => window.__demoFx && window.__demoFx(v[0], v[1]), aimed);
      await page.click(a.sel);
      break;
    }
    case "hover":
      await page.hover(a.sel);
      break;
    case "spotlight":
      if (sfxLog) sfxLog.push({ type: "whoosh", t: nowSec() });
      await runSpotlight(page, a.sel, a.label || "", a.ms || 1400);
      break;
    case "wait":
      if (useCursor && a.ms >= 1400) {
        await page.evaluate((ms) => window.__demoIdleDrift ? window.__demoIdleDrift(ms) : new Promise(r => setTimeout(r, ms)), a.ms);
      } else {
        await page.waitForTimeout(a.ms);
      }
      break;
    case "waitFor":
      await page.waitForSelector(a.sel, { timeout: a.timeout || 10000 });
      break;
    case "scrollIntoView":
      await smoothScrollIntoView(page, a.sel);
      break;
    case "exec":
      await page.evaluate(a.js);
      break;
    case "screenshot":
      await page.screenshot({ path: a.path });
      break;
    default:
      throw new Error(`unknown action ${a.type}`);
  }
  log(`    ${a.type}${a.sel ? " " + a.sel : ""}${a.url ? " " + a.url : ""}`);
}

// Hold the live page open with subtle cursor breathing if the pre-computed VO
// duration is longer than the actions took (measured from readyStartMs).
async function holdForVoIfNeeded(page, s, readyStartMs, useCursor) {
  if (!s.__voDur) return;
  const elapsedSec = (Date.now() - readyStartMs) / 1000;
  const neededSec = s.__voDur + 0.45 + (s.pause || 0);
  const remainMs = Math.round((neededSec - elapsedSec) * 1000);
  if (remainMs > 200) {
    if (useCursor && !s.card) {
      await page.evaluate((ms) => window.__demoIdleDrift ? window.__demoIdleDrift(ms) : new Promise(r => setTimeout(r, ms)), remainMs);
    } else {
      await page.waitForTimeout(remainMs);
    }
  }
}

async function capture(scenes, opts) {
  const { outDir, width = 1920, height = 1080, extension = null, headless = true, keepAlive = 450 } = opts;
  const videoDir = path.join(outDir, "raw");
  fs.mkdirSync(videoDir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(require("os").tmpdir(), "demo-recorder-"));

  const args = [];
  if (extension) args.push(`--disable-extensions-except=${extension}`, `--load-extension=${extension}`);
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: extension ? "chromium" : undefined,
    headless,
    viewport: { width, height },
    recordVideo: { dir: videoDir, size: { width, height } },
    args,
  });

  const accentHex = detectCaptureAccent(scenes);
  await ctx.addInitScript(`window.__DEMO_ACCENT__ = ${JSON.stringify(accentHex)};`);
  if (opts.cursor !== false) await ctx.addInitScript(CURSOR_INIT_SCRIPT);

  const cardUrl = "file://" + path.join(__dirname, "..", "card.html");
  const cardHtmlSrc = fs.readFileSync(path.join(__dirname, "..", "card.html"), "utf8");

  async function cardParams(s) {
    const preset = s.card.preset
      ? require(path.join(__dirname, "..", "themes"))[s.card.preset] : null;
    if (s.card.preset && !preset)
      throw new Error(`unknown preset "${s.card.preset}" — see themes.js`);
    const c = Object.assign({}, preset, s.card);

    if (c.html) {
      const htmlPath = path.resolve(c.html);
      return { __customHtml: htmlPath, __slideSel: c.slide || null };
    }

    let image = c.image;
    if (c.figma) {
      image = await require(path.join(__dirname, "..", "plugins", "figma"))
        .resolve(c, path.join(outDir, "cards"));
      opts.log(`    figma → ${path.basename(image)}`);
    }
    const q = {
      preset: s.card.preset || "",
      layout: c.layout || "hero",
      title: c.title || "", sub: c.sub || "", foot: c.foot || "", kicker: c.kicker || "",
      accent: c.accent || "", bg1: c.bg1 || "", bg2: c.bg2 || "", theme: c.theme || "",
      fontDisplay: c.fontDisplay || "", fontBody: c.fontBody || "", fontMono: c.fontMono || "",
      radius: c.radius || "", badgeRadius: c.badgeRadius || "",
      items: Array.isArray(c.items) ? JSON.stringify(c.items) : (c.items || ""),
      left: Array.isArray(c.left) ? JSON.stringify(c.left) : (c.left || ""),
      right: Array.isArray(c.right) ? JSON.stringify(c.right) : (c.right || ""),
      leftTitle: c.leftTitle || "", rightTitle: c.rightTitle || "",
      code: c.code || "", termTitle: c.termTitle || "",
    };
    if (image) {
      let buf, mime;
      if (/^https?:\/\//.test(image)) {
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

  // Open card page, wait for Google Fonts to finish loading so there is zero FOUT,
  // and restart CSS entrance animations cleanly at the ready mark.
  async function openCardPage(page, q) {
    if (q.__customHtml) {
      await page.goto("file://" + q.__customHtml, { waitUntil: "load" });
      if (q.__slideSel) {
        await page.evaluate((sel) => {
          const target = document.querySelector(sel);
          if (!target) return;
          for (const el of document.querySelectorAll(".slide, body > div, body > section")) {
            if (el !== target && !el.contains(target) && !target.contains(el)) {
              el.style.display = "none";
            }
          }
          target.style.margin = "0";
          target.scrollIntoView({ block: "start" });
        }, q.__slideSel);
      }
    } else {
      await page.goto(`${cardUrl}?${new URLSearchParams(q)}`, { waitUntil: "load" });
    }
    // Wait for web fonts and restart entrance animations from t=0
    await page.evaluate(async () => {
      const c = document.getElementById("__demoCursorWrap");
      if (c) c.style.display = "none";
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch {}
      }
      for (const anim of document.getAnimations()) {
        try { anim.currentTime = 0; anim.play(); } catch {}
      }
    });
  }

  const FADE = 350;
  const overlayOn = async (page, q) => {
    const srcDoc = q.__customHtml
      ? fs.readFileSync(q.__customHtml, "utf8")
      : cardHtmlSrc.replace("<script>", `<script>window.__CARD_PARAMS__=${JSON.stringify(q)};`);
    await page.evaluate(({ h, sel }) => new Promise((done) => {
      const o = document.createElement("iframe");
      o.id = "__cardOverlay";
      o.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;border:0;opacity:0;transition:opacity .35s ease";
      o.srcdoc = h;
      o.onload = async () => {
        if (sel && o.contentDocument) {
          const target = o.contentDocument.querySelector(sel);
          if (target) {
            for (const el of o.contentDocument.querySelectorAll(".slide, body > div, body > section")) {
              if (el !== target && !el.contains(target) && !target.contains(el)) el.style.display = "none";
            }
          }
        }
        if (o.contentDocument && o.contentDocument.fonts) {
          try { await o.contentDocument.fonts.ready; } catch {}
        }
        requestAnimationFrame(() => requestAnimationFrame(() => { o.style.opacity = "1"; done(); }));
      };
      document.documentElement.appendChild(o);
    }), { h: srcDoc, sel: q.__slideSel || null });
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
  let session = null; // { name, page, t0, currentUrl }

  const endSession = async () => {
    if (!session) return;
    const wallTotal = Date.now() - session.t0;
    const video = session.page.video();
    await session.page.close();
    const dst = path.join(videoDir, `session-${session.name}.webm`);
    if (video) await video.saveAs(dst);
    const clipDur = parseFloat(require("child_process").execFileSync("ffprobe",
      ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", dst]).toString());
    const scale = clipDur / (wallTotal / 1000);
    for (const m of manifest) if (m.session === session.name) {
      m.file = dst;
      m.range = [m.wallStart * scale, m.wallEnd * scale].map((x) => +x.toFixed(2));
      m.focus = (m.focus || []).map((f) => ({ ...f, t: Math.max(0, +(f.t * scale - m.range[0]).toFixed(2)) }));
      m.sfx = (m.sfx || []).map((ev) => ({
        ...ev,
        t: Math.max(0, +(ev.t * scale - m.range[0]).toFixed(2)),
        keyTimes: ev.keyTimes ? ev.keyTimes.map(kt => Math.max(0, +(kt * scale - m.range[0]).toFixed(3))) : undefined,
      }));
      delete m.wallStart; delete m.wallEnd;
    }
    session = null;
  };

  try {
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const inSession = s.session && session && session.name === s.session;

      if (inSession) {
        try {
          const q = s.card ? await cardParams(s) : null;
          const sceneStartMs = Date.now();
          const wallStart = (sceneStartMs - session.t0) / 1000;
          const sfx = [];
          const urlTracker = { current: s.url || session.currentUrl };
          if (s.card) {
            sfx.push({ type: "whoosh", t: +wallStart.toFixed(2) });
            await overlayOn(session.page, q);
            const cardHoldSec = Math.max(s.duration || 3, s.__voDur ? s.__voDur + 0.4 : 0);
            await session.page.waitForTimeout(cardHoldSec * 1000);
            await overlayOff(session.page);
          } else {
            if (s.url) {
              urlTracker.current = s.url;
              await session.page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
            }
            const readyMs = Date.now();
            const focus = [];
            for (const a of s.actions || []) {
              await runAction(session.page, a, opts.log, opts.cursor !== false, session.t0, sfx, urlTracker);
              if (a.__focus) focus.push({ t: +((Date.now() - session.t0) / 1000).toFixed(2), x: Math.round(a.__focus[0]), y: Math.round(a.__focus[1]) });
            }
            s.__focusLog = focus;
            await holdForVoIfNeeded(session.page, s, readyMs, opts.cursor !== false);
            await session.page.waitForTimeout(keepAlive);
          }
          session.currentUrl = urlTracker.current;
          await session.page.waitForTimeout(350);
          manifest.push({ idx: i, name: s.name, isCard: !!s.card, session: session.name,
            url: session.currentUrl,
            wallStart, wallEnd: (Date.now() - session.t0) / 1000, focus: s.__focusLog || [], sfx });
          opts.log(`  ✓ ${s.name} (session '${session.name}')`);
        } catch (e) {
          opts.log(`  ! scene '${s.name}': ${e.message}`);
          manifest.push({ name: s.name, error: e.message });
        }
        continue;
      }

      await endSession();
      const q = s.card ? await cardParams(s) : null;
      const page = await ctx.newPage();
      const t0 = Date.now();
      let readyWallSec = 0;
      const sfx = [];
      const urlTracker = { current: s.url || null };
      try {
        if (!s.card && !s.url)
          throw new Error(`session '${s.session}' has no open page — first session scene needs a url`);
        if (s.card) {
          await openCardPage(page, q);
          readyWallSec = (Date.now() - t0) / 1000;
          if (i > 0) sfx.push({ type: "whoosh", t: +(readyWallSec + 0.05).toFixed(2) });
          const cardHoldSec = Math.max(s.duration || 3, s.__voDur ? s.__voDur + 0.45 : 0);
          await page.waitForTimeout(cardHoldSec * 1000);
        } else {
          await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          readyWallSec = (Date.now() - t0) / 1000;
          const readyMs = Date.now();
          const focus = [];
          for (const a of s.actions || []) {
            await runAction(page, a, opts.log, opts.cursor !== false, t0, sfx, urlTracker);
            if (a.__focus) focus.push({ t: +((Date.now() - t0) / 1000).toFixed(2), x: Math.round(a.__focus[0]), y: Math.round(a.__focus[1]) });
          }
          if (focus.length) s.__focusLog = focus;
          await holdForVoIfNeeded(page, s, readyMs, opts.cursor !== false);
          await page.waitForTimeout(keepAlive);
        }
      } catch (e) {
        opts.log(`  ! scene '${s.name}': ${e.message}`);
        manifest.push({ name: s.name, error: e.message });
        await page.close();
        continue;
      }

      if (s.session) {
        session = { name: s.session, page, t0, currentUrl: urlTracker.current };
        manifest.push({ idx: i, name: s.name, isCard: !!s.card, session: s.session,
          url: urlTracker.current,
          wallStart: readyWallSec, wallEnd: (Date.now() - t0) / 1000, focus: s.__focusLog || [], sfx });
        opts.log(`  ✓ ${s.name} (session '${s.session}' opened)`);
        continue;
      }

      const wallMs = Date.now() - t0;
      const video = page.video();
      await page.close();
      const dst = path.join(videoDir, `scene-${String(i).padStart(2, "0")}.webm`);
      if (video) {
        await video.saveAs(dst);
      }
      // Compute exact PTS trimStart for standalone scenes so initial goto/font load is trimmed
      const rawDur = parseFloat(require("child_process").execFileSync("ffprobe",
        ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", dst]).toString()) || (wallMs / 1000);
      const scale = rawDur / (wallMs / 1000);
      const trimStart = readyWallSec * scale > 0.12 ? +(readyWallSec * scale).toFixed(2) : 0;
      const shiftedFocus = (s.__focusLog || []).map((f) => ({ ...f, t: Math.max(0, +(f.t * scale - trimStart).toFixed(2)) }));
      const shiftedSfx = sfx.map((ev) => ({
        ...ev,
        t: Math.max(0, +(ev.t * scale - trimStart).toFixed(2)),
        keyTimes: ev.keyTimes ? ev.keyTimes.map(kt => Math.max(0, +(kt * scale - trimStart).toFixed(3))) : undefined,
      }));
      manifest.push({ idx: i, name: s.name, isCard: !!s.card, url: urlTracker.current,
        file: dst, wallMs, trimStart, focus: shiftedFocus, sfx: shiftedSfx });
      opts.log(`  ✓ ${s.name} → ${path.basename(dst)} (${((wallMs / 1000) - readyWallSec).toFixed(1)}s active)`);
    }
    await endSession();
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(outDir, "timestamps.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

module.exports = { capture };
