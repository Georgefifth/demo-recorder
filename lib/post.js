"use strict";

// Post phase: TTS per scene → freeze-pad clips to VO length → concat → burn captions.
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");

const sh = (bin, args) => execFileSync(bin, args, { stdio: ["ignore", "pipe", "inherit"] });
const probe = (f) => parseFloat(execFileSync("ffprobe",
  ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

function tts(text, outFile, voice) {
  sh("edge-tts", ["--voice", voice, "--text", text, "--write-media", outFile]);
}

// ASS captions, PlayRes fixed to the render size so font metrics are predictable.
function buildAss(cues, outFile, { width, height }) {
  const ts = (s) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${h}:${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}`;
  };
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,DejaVu Sans,44,&H00FFFFFF,&H00000000,&H96000000,1,0,0,0,100,100,0,0,1,3,1,2,60,60,54,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const evs = cues.map((c) =>
    `Dialogue: 0,${ts(c.start)},${ts(c.end)},Cap,,0,0,0,,${c.text.replace(/\n/g, "\\N")}`);
  fs.writeFileSync(outFile, header + evs.join("\n") + "\n");
}

async function post(scenes, manifest, opts) {
  const { outDir, width = 1920, height = 1080, voice = "en-US-ChristopherNeural",
    pad = 0.35, tailPad = 0.5 } = opts;
  const segDir = path.join(outDir, "segs");
  fs.mkdirSync(segDir, { recursive: true });

  const segs = [];
  const cues = [];
  let offset = 0;

  for (const m of manifest) {
    if (m.error) continue;
    const i = m.idx;
    const scene = scenes[i];
    const clipDur = probe(m.file);
    let voFile = null, voDur = 0;

    if (scene.vo) {
      voFile = path.join(segDir, `vo-${String(i).padStart(2, "0")}.mp3`);
      tts(scene.vo, voFile, voice);
      voDur = probe(voFile);
    }

    const last = manifest[manifest.length - 1] === m;
    // recordVideo drops idle frames — static card clips come out shorter than
    // the requested hold, so honor scene.duration as a floor too.
    const target = Math.max(clipDur, scene.duration || 0,
      voDur ? voDur + tailPad : 0) + (voDur ? 0 : pad);
    const vPad = Math.max(0, target - clipDur);
    const segOut = path.join(segDir, `seg-${String(i).padStart(2, "0")}.mp4`);

    const vFilter = `scale=${width}:${height},fps=30,format=yuv420p` +
      (vPad > 0.05 ? `,tpad=stop=-1:stop_mode=clone:stop_duration=${vPad.toFixed(2)}` : "");
    const aFilter = `aresample=48000,apad=whole_dur=${target.toFixed(2)},atrim=0:${target.toFixed(2)}`;

    const args = ["-y", "-i", m.file];
    if (voFile) args.push("-i", voFile);
    else args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");
    args.push("-filter_complex", `[0:v]${vFilter}[v];[1:a]${aFilter}[a]`,
      "-map", "[v]", "-map", "[a]", "-t", target.toFixed(2),
      "-c:v", "libx264", "-preset", "fast", "-c:a", "aac", "-b:a", "128k", segOut);
    sh("ffmpeg", args);
    segs.push(segOut);

    const cap = scene.caption || scene.vo;
    if (cap) cues.push({ start: offset + 0.15, end: offset + target - 0.1, text: cap });
    offset += target;
    opts.log(`  ${scene.name}: clip ${clipDur.toFixed(1)}s + vo ${voDur.toFixed(1)}s → ${target.toFixed(1)}s${vPad > 0.05 ? " (freeze-pad)" : ""}`);
  }

  const list = path.join(outDir, "concat.txt");
  fs.writeFileSync(list, segs.map((f) => `file '${f}'`).join("\n"));
  const base = path.join(outDir, "base.mp4");
  sh("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", base]);

  const ass = path.join(outDir, "captions.ass");
  buildAss(cues, ass, { width, height });
  const final = path.join(outDir, "demo.mp4");
  sh("ffmpeg", ["-y", "-i", base, "-vf", `subtitles=${ass.replace(/\\/g, "\\\\").replace(/:/g, "\\:")}`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-c:a", "aac", "-b:a", "160k", final]);
  opts.log(`\n  done → ${final} (${offset.toFixed(1)}s total)`);
  return final;
}

module.exports = { post };
