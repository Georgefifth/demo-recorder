"use strict";

// Optional plugin: export a Figma frame as a card PNG.
// Needs FIGMA_TOKEN (personal access token) in env. Cached under outDir/cards/.
// scene: { card: { figma: { file: "FILE_KEY", node: "1:23", scale?: 1|2|3|4 } } }
const https = require("https");
const fs = require("fs");
const path = require("path");

function apiGet(p, token) {
  return new Promise((res, rej) => {
    https.get({ host: "api.figma.com", path: p, headers: { "X-Figma-Token": token } }, (r) => {
      let b = "";
      r.on("data", (d) => (b += d));
      r.on("end", () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } });
    }).on("error", rej);
  });
}

function download(url, file) {
  return new Promise((res, rej) => {
    https.get(url, (r) => {
      const w = fs.createWriteStream(file);
      r.pipe(w);
      w.on("finish", res);
      w.on("error", rej);
    }).on("error", rej);
  });
}

async function resolve(card, cacheDir) {
  const token = process.env.FIGMA_TOKEN;
  if (!token) throw new Error(
    "card.figma needs FIGMA_TOKEN env — create a personal access token at figma.com (Settings → Security → Personal access tokens)");
  const { file, node, scale = 2 } = card.figma;
  if (!file || !node) throw new Error("card.figma needs { file: FILE_KEY, node: NODE_ID }");
  const out = path.join(cacheDir, `${file}-${String(node).replace(/:/g, "-")}.png`);
  if (fs.existsSync(out)) return out; // cached
  const r = await apiGet(
    `/v1/images/${file}?ids=${encodeURIComponent(node)}&format=png&scale=${scale}`, token);
  const url = r.images && r.images[node];
  if (!url) throw new Error(`figma export failed for node ${node}: ${JSON.stringify(r).slice(0, 300)}`);
  fs.mkdirSync(cacheDir, { recursive: true });
  await download(url, out);
  return out;
}

module.exports = { resolve };
