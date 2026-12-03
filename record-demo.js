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
  // --out: expand ~; if it ends in .mp4 treat it as the output filename and
  // keep intermediates in <stem>.work/ next to it; else it's the output dir
  let outArg = (args.out || "out").replace(/^~(?=$|\/)/, require("os").homedir());
  let outFile = null;
  if (/\.mp4$/i.test(outArg)) {
    outFile = path.resolve(outArg);
    const d = path.dirname(outFile), stem = path.basename(outFile, ".mp4");
    outArg = path.join(d, stem + ".work");
  }
  const outDir = path.resolve(outArg);

  if (args.check) {
    const est = spec.reduce((s, sc) => s + (sc.duration || 3), 0);
    console.log(`est card+hold time: ~${est}s (actions add more)`);
    spec.forEach((sc) => {
      if (!sc.vo) return;
      const words = sc.vo.split(/\s+/).length;
      const act = (sc.actions || []).reduce((s, a) =>
        s + (a.type === "wait" ? a.ms / 1000 : 1.2), 0);
      const slot = Math.max(sc.duration || 0, act + 1);
      if (words / slot > 4)
        console.log(`  ! ${sc.name}: ~${words} words vs ~${slot.toFixed(0)}s slot — VO will freeze-hold ~${(words / 2.5 - slot).toFixed(0)}s; split or shorten`);
    });
    process.exit(0);
  }

  const manifest = await capture(spec, {
    outDir, width: w, height: h,
    extension: args.extension ? path.resolve(args.extension) : null,
    cursor: args.cursor, headless: !args.headed, log,
  });
  fs.writeFileSync(path.join(outDir, "scenes.used.json"), JSON.stringify(spec, null, 2));

  if (args.dry) { console.log("dry run — captured to " + outDir + "/raw"); return; }
  await post(spec, manifest, { outDir, width: w, height: h, voice: args.voice, zoom: args.zoom, outFile, log });
}

main().catch((e) => { console.error(e); process.exit(1); });
