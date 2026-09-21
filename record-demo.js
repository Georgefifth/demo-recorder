#!/usr/bin/env node
"use strict";

// record-demo — scene spec → narrated, captioned demo video.
// Usage:
//   node record-demo.js scenes.js [--check] [--dry] [--out=DIR] [--voice=NAME]
//     [--extension=DIR] [--size=WxH] [--headed]
//   --check      validate scenes file only
//   --dry        capture only (no TTS/assembly)
//   --extension  load an unpacked browser extension (Chromium MV3)
const path = require("path");
const fs = require("fs");
const { validate } = require("./lib/schema");
const { capture } = require("./lib/capture");
const { post } = require("./lib/post");

const log = (m) => console.log(m);

function parseArgs(argv) {
  const args = { out: "out", voice: "en-US-ChristopherNeural", size: "1920x1080", headed: false };
  for (const a of argv) {
    if (a === "--check") args.check = true;
    else if (a === "--dry") args.dry = true;
    else if (a === "--headed") args.headed = true;
    else if (a === "--no-cursor") args.cursor = false;
    else if (a === "--no-zoom") args.zoom = false;
    else if (a.startsWith("--")) { const [k, v] = a.slice(2).split("="); args[k] = v; }
    else args.scenesFile = a;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.scenesFile) { console.error("usage: record-demo <scenes.js> [--check|--dry|--out=|--voice=|--extension=|--headed]"); process.exit(2); }
  const scenesPath = path.resolve(args.scenesFile);
  const scenes = require(scenesPath);
  const spec = Array.isArray(scenes) ? scenes : scenes.scenes || scenes.default;

  const errs = validate(spec);
  if (errs.length) { errs.forEach((e) => console.error("  ✗ " + e)); process.exit(1); }
  console.log(`scenes: ${spec.length} — spec OK`);

  const [w, h] = (args.size || "1920x1080").split("x").map(Number);
  const outDir = path.resolve(args.out || "out");

  if (args.check) {
    const est = spec.reduce((s, sc) => s + (sc.duration || 3), 0);
    console.log(`est card+hold time: ~${est}s (actions add more)`);
    process.exit(0);
  }

  const manifest = await capture(spec, {
    outDir, width: w, height: h,
    extension: args.extension ? path.resolve(args.extension) : null,
    cursor: args.cursor, headless: !args.headed, log,
  });
  fs.writeFileSync(path.join(outDir, "scenes.used.json"), JSON.stringify(spec, null, 2));

  if (args.dry) { console.log("dry run — captured to " + outDir + "/raw"); return; }
  await post(spec, manifest, { outDir, width: w, height: h, voice: args.voice, log });
}

main().catch((e) => { console.error(e); process.exit(1); });
