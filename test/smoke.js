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
<input id="in" style="font-size:28px"><button id="go" style="font-size:30px">START</button><div id="app" hidden>REVEALED</div>
<script>go.onclick=()=>{go.remove();app.hidden=false}</script></body>`);

const scenes = [
  { name: "s1", url: "file://" + path.join(tmp, "app.html"), session: "x",
    actions: [
      { type: "waitFor", sel: "#in" },
      { type: "type", sel: "#in", text: "git init\n", delay: 35 },
      { type: "click", sel: "#go" },
      { type: "wait", ms: 400 },
    ] },
  { name: "mid-card", session: "x", duration: 1.5,
    card: { preset: "editorial", layout: "compare", title: "Mid card", kicker: "overlay",
            left: ["Manual logs"], right: ["Automated trace"] } },
  { name: "s2", session: "x",
    actions: [{ type: "spotlight", sel: "#app", label: "STATE PERSISTED", ms: 700 }],
    vo: "state persists across the 'overlay' in 15ms" },
  { name: "after", duration: 1.5,
    card: { html: path.join(ROOT, "references/templates/swiss-grid.html"), slide: "#swiss-1" },
    vo: "a very long voiceover line designed to force the caption chunker into splitting this single scene into several smaller two-line dialogue cues for readability" },
];
fs.writeFileSync(path.join(tmp, "scenes.js"), `module.exports = ${JSON.stringify(scenes)}`);

// ── linter check ──
console.log("linter & fact-validation:");
const { lint } = require("../lib/schema");
const lintWarns = lint([
  { name: "c1", card: { title: "One" } },
  { name: "c2", card: { title: "Two" } },
  { name: "u1", url: "http://localhost:3000", actions: [{ type: "wait", ms: 2000 }] },
]);
check(lintWarns.some(w => w.includes("no card.preset")), "linter flags missing preset");
check(lintWarns.some(w => w.includes("layout diversity")), "linter flags monotonous card layouts");
check(lintWarns.some(w => w.includes("0 focus actions")), "linter flags live scene with 0 focus actions");

// Verify Remotion Storyboard + Fact Validator blocks unverified claims
const validateOut = spawnSync("npx", ["tsx", path.join(ROOT, "scripts/validate-facts.ts"), "--no-report"], {
  cwd: ROOT, encoding: "utf8"
});
check(validateOut.status === 0, "validate-facts passes valid planning/storyboard.json");

const badSbPath = path.join(tmp, "bad-storyboard.json");
fs.writeFileSync(badSbPath, JSON.stringify({
  project_name: "BadTest",
  scenes: [{
    scene_id: "s1",
    title: "Unverified Claim Scene",
    duration: 4,
    narration: "The prototype supports automated operation in hospitals.",
    visual_type: "opening_title",
    assets: ["images/non_existent_asset.png"]
  }]
}));
const badValidate = spawnSync("npx", ["tsx", path.join(ROOT, "scripts/validate-facts.ts"), `--storyboard=${badSbPath}`, "--no-report"], {
  cwd: ROOT, encoding: "utf8"
});
check(badValidate.status !== 0 && badValidate.stderr.includes("unverified/disallowed claim"), "validate-facts blocks unverified claims from facts.json");
check(badValidate.stderr.includes("missing asset"), "validate-facts catches missing assets in public/");
check(fs.existsSync(path.join(ROOT, "output/final/presentation.mp4")) && probe(path.join(ROOT, "output/final/presentation.mp4")) >= 14.5, "15s Remotion technical presentation prototype rendered");

// ── capture ──
console.log("capture:");
const outDir = path.join(tmp, "out");
sh([path.join(tmp, "scenes.js"), "--dry", "--out=" + outDir]);
const man = JSON.parse(fs.readFileSync(path.join(outDir, "timestamps.json")));
check(man.length === 4, "4 manifest entries");
check(man[1].file === man[0].file && man[2].file === man[0].file, "session scenes share one webm");
check(man[1].range && man[1].range[1] > man[1].range[0], "session ranges present");
check(man[0].focus && man[0].focus.length > 0, "focus point logged on click");
check(man[2].focus && man[2].focus.length > 0, "focus point logged on spotlight action");
check(man[0].sfx && man[0].sfx.some(e => e.type === "click"), "Foley click SFX logged");
check(man[0].sfx && man[0].sfx.some(e => e.type === "type" && Array.isArray(e.keyTimes) && e.keyTimes.length === 9), "humanType per-keystroke SFX timestamps logged");
check(man[3].file !== man[0].file, "post-session live HTML card got its own file");

for (const m of man) {
  const t = m.range ? (m.range[0] + m.range[1]) / 2 : probe(m.file) / 2;
  const png = path.join(tmp, `f${m.idx}.png`);
  frame(m.file, t, png);
  check(yavg(png) > 20, `scene '${m.name}' mid-frame non-blank (YAVG=${yavg(png).toFixed(0)})`);
}

// ── full pipeline (with floating macOS frame + VTT sync + auto-matched BGM + Foley SFX) ──
console.log("post:");
sh([path.join(tmp, "scenes.js"), "--bgm", "--out=" + outDir]);
const final = path.join(outDir, "demo.mp4");
check(fs.existsSync(final), "demo.mp4 produced");
const sar = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=sample_aspect_ratio", "-of", "csv=p=0", path.join(outDir, "segs/seg-00.mp4")]).toString().trim();
check(sar === "1:1", `framed segment has exact 1:1 SAR (got ${sar})`);
check(fs.existsSync(path.join(outDir, "macos-frame.png")), "floating macOS window frame generated");
check(fs.existsSync(path.join(outDir, "bgm-warm-keys.wav")), "theme-matched BGM ('warm-keys' for editorial) synthesized");
check(fs.existsSync(path.join(outDir, "segs/vo-02.vtt")), "edge-tts VTT subtitle timings extracted");
check(probe(final) > 8, `duration sane (${probe(final).toFixed(1)}s)`);
const ass = fs.readFileSync(path.join(outDir, "captions.ass"), "utf8");
check((ass.match(/Dialogue/g) || []).length >= 3, "long caption chunked into multiple cues");
check(ass.includes("'overlay'") && ass.includes("\\c&H00"), "caption keyword & metric accent highlighting applied");

// ── fill on range input fires input event? ──
console.log("playwright semantics:");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(`<input type="range" id="r" oninput="this.dataset.fired=1">`);
  await p.fill("#r", "50");
  check((await p.getAttribute("#r", "data-fired")) === "1", "fill fires 'input' on <input type=range>");
  await b.close();
  console.log(failures ? `\n${failures} FAILURES` : "\nall green");
  process.exit(failures ? 1 : 0);
})();
