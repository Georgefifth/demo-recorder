"use strict";

// Scene spec validation — the contract between the authoring model and the pipeline.
const ACTION_TYPES = new Set([
  "goto", "fill", "type", "click", "hover", "wait", "waitFor",
  "scrollIntoView", "measure", "exec", "screenshot", "fastForward",
]);

function validateActions(actions, sceneTag, errs) {
  if (!Array.isArray(actions)) {
    errs.push(`${sceneTag}: actions must be an array`);
    return;
  }
  actions.forEach((a, j) => {
    const atag = `${sceneTag} action[${j}]`;
    if (!a || typeof a !== "object" || !ACTION_TYPES.has(a.type)) {
      errs.push(`${atag}: unknown type '${a && a.type}' (allowed: ${[...ACTION_TYPES].join(", ")})`);
      return;
    }
    if (["fill", "type"].includes(a.type) && (a.sel == null || a.text == null))
      errs.push(`${atag}: '${a.type}' needs sel + text`);
    if (["click", "hover", "waitFor", "scrollIntoView", "measure"].includes(a.type) && a.sel == null)
      errs.push(`${atag}: '${a.type}' needs sel`);
    if (a.type === "wait" && typeof a.ms !== "number") errs.push(`${atag}: wait needs ms`);
    if (a.type === "goto" && !a.url) errs.push(`${atag}: goto needs url`);
    if (a.type === "exec" && !a.js) errs.push(`${atag}: exec needs js`);
    if (a.type === "fastForward") {
      if (!Array.isArray(a.actions) || a.actions.length === 0)
        errs.push(`${atag}: fastForward needs non-empty actions array`);
      if (a.speed != null && (typeof a.speed !== "number" || a.speed < 1 || a.speed > 16))
        errs.push(`${atag}: fastForward speed must be 1..16`);
      if (Array.isArray(a.actions)) validateActions(a.actions, atag, errs);
    }
  });
}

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
    if (isCard && !s.card.title && !s.card.image && !s.card.figma)
      errs.push(`${tag}: card needs 'title', 'image', or 'figma'`);
    if (isCard && s.card.preset && !require("../themes")[s.card.preset])
      errs.push(`${tag}: unknown card.preset "${s.card.preset}" — see themes.js`);
    if (isCard && s.card.figma && !(s.card.figma.file && s.card.figma.node))
      errs.push(`${tag}: card.figma needs { file, node }`);
    if (s.session && typeof s.session !== "string")
      errs.push(`${tag}: session must be a string`);
    if (isCard && s.actions) errs.push(`${tag}: card scenes can't have actions`);
    if (s.actions) validateActions(s.actions, tag, errs);
    if (s.vo != null && typeof s.vo !== "string") errs.push(`${tag}: vo must be a string`);
    if (s.voice != null && typeof s.voice !== "string") errs.push(`${tag}: voice must be a string`);
    if (s.pause != null && (typeof s.pause !== "number" || s.pause < 0))
      errs.push(`${tag}: pause must be a non-negative number (seconds)`);
    if (s.duration != null && (typeof s.duration !== "number" || s.duration <= 0))
      errs.push(`${tag}: duration must be a positive number (seconds)`);
  });
  return errs;
}

module.exports = { validate, ACTION_TYPES };
