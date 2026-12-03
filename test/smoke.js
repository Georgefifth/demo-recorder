#!/usr/bin/env node
"use strict";

// test/smoke.js — end-to-end regression: session continuity, overlay cards,
// post-session standalone cards, focus logging, caption chunking, output.
//   node test/smoke.js        (needs playwright + ffmpeg + edge-tts)

const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");

const ROOT = path.join(__dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dr-smoke-"));
const sh = (args) => execFileSync("node", [path.join(ROOT, "record-demo.js"), ...args],
  { stdio: ["ignore", "pipe", "pipe"] }).toString();
const probe = (f) => parseFloat(execFileSync("ffprobe",
  ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
const yavg = (png) => parseFloat(spawnSync("ffmpeg",
  ["-i", png, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG",
   "-f", "null", "-"], { encoding: "utf8" }).stderr
  .match(/YAVG=([\d.]+)/)?.[1] || NaN);
const frame = (video, t, out) => execFileSync("ffmpeg",
  ["-y","-loglevel","error","-ss",String(t),"-i",video,"-frames:v","1",out]);

let failures = 0;
const check = (cond, label) => {
  console.log((cond ? "  ✓ " : "  ✗ ") + label);
  if (!cond) failures++;
};

// ── fixtures ──
fs.writeFileSync(path.join(tmp, "app.html"), `<!doctype html><body style="background:#123;color:#fff;font-size:40px">
<button id="go" style="font-size:30px">START</button><div id="app" hidden>REVEALED</div>
<script>go.onclick=()=>{go.remove();app.hidden=false}</script></body>`);

const scenes = [
  { name: "s1", url: "file://" + path.join(tmp, "app.html"), session: "x",
    actions: [{ type: "waitFor", sel: "#go" }, { type: "click", sel: "#go" }, { type: "wait", ms: 500 }] },
  { name: "mid-card", session: "x", duration: 1.5,
    card: { preset: "editorial", title: "Mid card", kicker: "overlay" } },
  { name: "s2", session: "x", actions: [{ type: "wait", ms: 600 }],
    vo: "state persists across the overlay" },
  { name: "after", duration: 1.5,
    card: { preset: "swiss", title: "After session", kicker: "standalone" },
    vo: "a very long voiceover line designed to force the caption chunker into splitting this single scene into several smaller two-line dialogue cues for readability" },
];
fs.writeFileSync(path.join(tmp, "scenes.js"), `module.exports = ${JSON.stringify(scenes)}`);

// ── capture ──
console.log("capture:");
const outDir = path.join(tmp, "out");
sh([path.join(tmp, "scenes.js"), "--dry", "--out=" + outDir]);
const man = JSON.parse(fs.readFileSync(path.join(outDir, "timestamps.json")));
check(man.length === 4, "4 manifest entries");
check(man[1].file === man[0].file && man[2].file === man[0].file, "session scenes share one webm");
check(man[1].range && man[1].range[1] > man[1].range[0], "session ranges present");
check(man[0].focus && man[0].focus.length > 0, "focus point logged on click");
check(man[3].file !== man[0].file, "post-session card got its own file");

for (const m of man) {
  const t = m.range ? (m.range[0] + m.range[1]) / 2 : probe(m.file) / 2;
  const png = path.join(tmp, `f${m.idx}.png`);
  frame(m.file, t, png);
  check(yavg(png) > 20, `scene '${m.name}' mid-frame non-blank (YAVG=${yavg(png).toFixed(0)})`);
}

// ── full pipeline ──
console.log("post:");
sh([path.join(tmp, "scenes.js"), "--out=" + outDir]);
const final = path.join(outDir, "demo.mp4");
check(fs.existsSync(final), "demo.mp4 produced");
check(probe(final) > 8, `duration sane (${probe(final).toFixed(1)}s)`);
const ass = fs.readFileSync(path.join(outDir, "captions.ass"), "utf8");
check((ass.match(/Dialogue/g) || []).length >= 3, "long caption chunked into multiple cues");

// ── fill on range input fires input event? ──
console.log("playwright semantics:");
const { loadPlaywright, resolveChromiumExecutable } = require("../lib/capture");
const { chromium } = loadPlaywright();
(async () => {
  const executablePath = resolveChromiumExecutable(null);
  const b = await chromium.launch(executablePath ? { executablePath } : {});
  const p = await b.newPage();
  await p.setContent(`<input type="range" id="r" oninput="this.dataset.fired=1">`);
  await p.fill("#r", "50");
  check((await p.getAttribute("#r", "data-fired")) === "1", "fill fires 'input' on <input type=range>");
  await b.close();
  console.log(failures ? `\n${failures} FAILURES` : "\nall green");
  process.exit(failures ? 1 : 0);
})();
