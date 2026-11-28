#!/usr/bin/env node
"use strict";

// record-demo — Unified CLI for Technical Presentation Video Engine (Remotion + Playwright + TTS + FFmpeg)
// Usage:
//   node record-demo.js planning/storyboard.json [--check] [--scene=ID] [--out=FILE|DIR] [--bgm]
//   node record-demo.js scenes.js [--engine=remotion|legacy] [--check] [--dry] [--out=DIR] [--bgm]
const path = require("path");
const fs = require("fs");
const { validate, lint } = require("./lib/schema");
const { capture } = require("./lib/capture");
const { post, prepareVo } = require("./lib/post");
const { isStoryboardSpec, runRemotionPipeline } = require("./lib/remotion-bridge");

const log = (m) => console.log(m);

function parseArgs(argv) {
  const args = {
    out: "out",
    voice: "auto",
    size: "1920x1080",
    headed: false,
    sfx: true,
    bgm: false,
    frame: "macos",
    rate: "-2%",
    engine: "auto",
  };
  for (const a of argv) {
    if (a === "--check") args.check = true;
    else if (a === "--dry") args.dry = true;
    else if (a === "--headed") args.headed = true;
    else if (a === "--no-cursor") args.cursor = false;
    else if (a === "--no-zoom") args.zoom = false;
    else if (a === "--no-sfx") args.sfx = false;
    else if (a === "--no-frame") args.frame = "none";
    else if (a === "--bgm") args.bgm = "auto";
    else if (a === "--sync-duration") args.syncDuration = true;
    else if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      args[k] = v ?? true;
    } else {
      args.scenesFile = a;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.scenesFile) {
    args.scenesFile = "planning/storyboard.json";
  }
  const scenesPath = path.resolve(args.scenesFile);
  if (!fs.existsSync(scenesPath)) {
    console.error(
      `usage: record-demo <planning/storyboard.json | scenes.js> [--check|--dry|--scene=ID|--engine=remotion|legacy|--out=|--bgm]`
    );
    process.exit(2);
  }

  const rawLoaded = /\.json$/i.test(scenesPath)
    ? JSON.parse(fs.readFileSync(scenesPath, "utf8"))
    : require(scenesPath);

  const useRemotion =
    args.engine === "remotion" ||
    (args.engine === "auto" && isStoryboardSpec(rawLoaded));

  if (useRemotion) {
    await runRemotionPipeline(scenesPath, rawLoaded, args);
    return;
  }

  // Legacy scenes.js pipeline (Playwright + FFmpeg)
  const spec = Array.isArray(rawLoaded)
    ? rawLoaded
    : rawLoaded.scenes || rawLoaded.default;

  const errs = validate(spec);
  if (errs.length) {
    errs.forEach((e) => console.error("  ✗ " + e));
    process.exit(1);
  }
  console.log(`scenes: ${spec.length} — spec OK`);

  const [w, h] = (args.size || "1920x1080").split("x").map(Number);
  let outArg = (args.out || "out").replace(/^~(?=$|\/)/, require("os").homedir());
  let outFile = null;
  if (/\.mp4$/i.test(outArg)) {
    outFile = path.resolve(outArg);
    const d = path.dirname(outFile),
      stem = path.basename(outFile, ".mp4");
    outArg = path.join(d, stem + ".work");
  }
  const outDir = path.resolve(outArg);

  const warns = lint(spec);
  if (args.check) {
    const est = spec.reduce((s, sc) => s + (sc.duration || 3), 0);
    console.log(`est card+hold time: ~${est}s (actions add more)`);
    warns.forEach((w) => console.log("  ! " + w));
    process.exit(0);
  }

  if (!args.dry) {
    prepareVo(spec, { outDir, voice: args.voice, rate: args.rate, log });
  }

  const manifest = await capture(spec, {
    outDir,
    width: w,
    height: h,
    extension: args.extension ? path.resolve(args.extension) : null,
    cursor: args.cursor,
    headless: !args.headed,
    log,
  });
  const cleanSpec = spec.map((s) => {
    const c = { ...s };
    delete c.__voDur;
    delete c.__voFile;
    delete c.__subFile;
    delete c.__focusLog;
    return c;
  });
  fs.writeFileSync(
    path.join(outDir, "scenes.used.json"),
    JSON.stringify(cleanSpec, null, 2)
  );

  if (args.dry) {
    console.log("dry run — captured to " + outDir + "/raw");
    return;
  }
  await post(spec, manifest, {
    outDir,
    width: w,
    height: h,
    voice: args.voice,
    zoom: args.zoom,
    sfx: args.sfx,
    bgm: args.bgm,
    frame: args.frame,
    rate: args.rate,
    outFile,
    log,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
