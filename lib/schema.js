"use strict";

// Scene spec validation & anti-homogeneity design linter.
const ACTION_TYPES = new Set([
  "goto", "fill", "type", "click", "hover", "spotlight", "wait", "waitFor",
  "scrollIntoView", "exec", "screenshot",
]);

const CARD_LAYOUTS = new Set([
  "hero", "split", "compare", "metrics", "steps", "terminal",
]);

function validate(scenes) {
  const errs = [];
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return ["scenes must be a non-empty array"];
  }
  scenes.forEach((s, i) => {
    const tag = `scene[${i}]${s.name ? ` '${s.name}'` : ""}`;
    if (typeof s !== "object" || !s) { errs.push(`${tag}: not an object`); return; }
    if (!s.name) errs.push(`${tag}: missing 'name'`);
    const isCard = !!s.card;
    const hasUrl = !!s.url;
    if (!isCard && !hasUrl && !s.session) errs.push(`${tag}: needs 'url', 'card', or 'session'`);
    if (isCard && hasUrl) errs.push(`${tag}: can't have both 'url' and 'card'`);
    if (isCard && !s.card.title && !s.card.image && !s.card.figma && !s.card.html)
      errs.push(`${tag}: card needs 'title', 'image', 'figma', or 'html'`);
    if (isCard && s.card.preset && !require("../themes")[s.card.preset])
      errs.push(`${tag}: unknown card.preset "${s.card.preset}" — see themes.js`);
    if (isCard && s.card.layout && !CARD_LAYOUTS.has(s.card.layout))
      errs.push(`${tag}: unknown card.layout "${s.card.layout}" (allowed: ${[...CARD_LAYOUTS].join(", ")})`);
    if (isCard && s.card.figma && !(s.card.figma.file && s.card.figma.node))
      errs.push(`${tag}: card.figma needs { file, node }`);
    if (s.session && typeof s.session !== "string")
      errs.push(`${tag}: session must be a string`);
    if (isCard && s.actions) errs.push(`${tag}: card scenes can't have actions`);
    if (s.actions) {
      if (!Array.isArray(s.actions)) { errs.push(`${tag}: actions must be an array`); }
      else s.actions.forEach((a, j) => {
        const atag = `${tag} action[${j}]`;
        if (!a || typeof a !== "object" || !ACTION_TYPES.has(a.type)) {
          errs.push(`${atag}: unknown type '${a && a.type}' (allowed: ${[...ACTION_TYPES].join(", ")})`);
          return;
        }
        if (["fill", "type"].includes(a.type) && (a.sel == null || a.text == null))
          errs.push(`${atag}: '${a.type}' needs sel + text`);
        if (["click", "hover", "spotlight", "waitFor", "scrollIntoView"].includes(a.type) && a.sel == null)
          errs.push(`${atag}: '${a.type}' needs sel`);
        if (a.type === "wait" && typeof a.ms !== "number") errs.push(`${atag}: wait needs ms`);
        if (a.type === "goto" && !a.url) errs.push(`${atag}: goto needs url`);
        if (a.type === "exec" && !a.js) errs.push(`${atag}: exec needs js`);
      });
    }
    if (s.vo != null && typeof s.vo !== "string") errs.push(`${tag}: vo must be a string`);
    if (s.voice != null && typeof s.voice !== "string") errs.push(`${tag}: voice must be a string`);
    if (s.pause != null && (typeof s.pause !== "number" || s.pause < 0))
      errs.push(`${tag}: pause must be a non-negative number (seconds)`);
    if (s.duration != null && (typeof s.duration !== "number" || s.duration <= 0))
      errs.push(`${tag}: duration must be a positive number (seconds)`);
  });
  return errs;
}

// Anti-homogeneity & pacing linter — coaches the authoring agent on visual
// diversity, focus direction, and VO pacing during `--check`.
function lint(scenes) {
  const warns = [];
  if (!Array.isArray(scenes) || !scenes.length) return warns;

  const cardScenes = scenes.filter((s) => s && s.card);
  const templateCards = cardScenes.filter((s) => !s.card.image && !s.card.figma && !s.card.html);

  // 1. Check if any preset was explicitly chosen on template cards
  if (templateCards.length > 0 && !cardScenes.some((s) => s.card.preset)) {
    warns.push(
      `style: no card.preset specified — defaulting to 'dark-premium'. Pick an explicit preset ('editorial', 'swiss', 'neo-brutal', 'terminal', 'playful', 'luxury', or 'dark-premium') after inspecting references/presets/*.png`
    );
  }

  // 2. Check for monotonous card layouts (e.g. every card using default 'hero')
  const layouts = templateCards.map((s) => s.card.layout || "hero");
  if (templateCards.length >= 2 && new Set(layouts).size === 1) {
    warns.push(
      `layout diversity: all ${templateCards.length} template cards use layout '${layouts[0]}'. Mix layouts ('split', 'compare', 'metrics', 'steps', 'terminal') or live HTML slides (card.html) so the video doesn't look repetitive`
    );
  }

  // 3. Check for consecutive identical card layouts
  let prevCardLayout = null;
  for (const s of scenes) {
    if (s.card && !s.card.image && !s.card.figma && !s.card.html) {
      const cur = s.card.layout || "hero";
      if (cur === prevCardLayout) {
        warns.push(
          `scene '${s.name}': consecutive card layout '${cur}' — alternate with 'split', 'compare', 'metrics', 'steps', or 'terminal'`
        );
      }
      prevCardLayout = cur;
    } else if (!s.card) {
      prevCardLayout = null;
    }
  }

  // 4. Check live scenes for missing focus-directing actions + VO pacing
  const focusActions = new Set(["click", "fill", "type", "hover", "spotlight", "scrollIntoView"]);
  for (const sc of scenes) {
    if (!sc.card) {
      const acts = sc.actions || [];
      const hasFocus = acts.some((a) => focusActions.has(a.type));
      if (!hasFocus) {
        warns.push(
          `scene '${sc.name}': live scene has 0 focus actions — add { type: "spotlight", sel: "...", label: "..." } or "click"/"hover" so the camera directs viewer attention`
        );
      }
    }
    if (sc.vo) {
      const words = sc.vo.trim().split(/\s+/).length;
      const act = (sc.actions || []).reduce((s, a) =>
        s + (a.type === "wait" ? a.ms / 1000 : a.type === "spotlight" ? (a.ms || 1400) / 1000 : 1.2), 0);
      const slot = Math.max(sc.duration || 0, act + 1);
      if (words / slot > 4) {
        warns.push(
          `${sc.name}: ~${words} words vs ~${slot.toFixed(0)}s slot — VO will drift-pad ~${(words / 2.5 - slot).toFixed(0)}s; split or shorten`
        );
      }
    }
  }

  return warns;
}

module.exports = { validate, lint, ACTION_TYPES, CARD_LAYOUTS };
