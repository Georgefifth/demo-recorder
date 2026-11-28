"use strict";

// Post phase:
//   1. Pre-TTS synthesis (prepareVo) so capture holds live DOM for the full VO duration
//   2. Floating macOS window canvas compositing (per-URL titlebar pill + session overlay consistency)
//   3. Smooth cosine zoom + continuous anti-freeze drift
//   4. Procedural Foley SFX + theme-matched multi-style BGM with sidechain ducking
//   5. ASS captions with smooth fade + automatic accent keyword/metric highlighting

const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { buildSceneSfxWav, buildAmbientBedWav, presetToBgmStyle } = require("./audio");
const { ensureFrameOverlay } = require("./frame");
const themes = require("../themes");

const sh = (bin, args) => execFileSync(bin, args, { stdio: ["ignore", "pipe", "inherit"] });
const probe = (f) => parseFloat(execFileSync("ffprobe",
  ["-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

function tts(text, outFile, subFile, voice, rate = "+4%", pitch = "+0Hz") {
  const args = [
    "--voice", voice, "--rate", rate, "--pitch", pitch,
    "--text", text, "--write-media", outFile, "--write-subtitles", subFile,
  ];
  sh("edge-tts", args);
}

function hexToAssColor(hex = "#5eead4") {
  const clean = String(hex).replace(/^#/, "").trim();
  if (clean.length !== 6) return "&H00D4EA5E&";
  const r = clean.slice(0, 2).toUpperCase();
  const g = clean.slice(2, 4).toUpperCase();
  const b = clean.slice(4, 6).toUpperCase();
  return `&H00${b}${g}${r}&`;
}

function highlightCaptionText(text, accentAss) {
  const white = "&H00FFFFFF&";
  return text
    .replace(/\n/g, "\\N")
    .replace(/'([^']{1,36})'/g, `{\\c${accentAss}}'$1'{\\c${white}}`)
    .replace(/(?<![A-Za-z0-9\\])(\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|MB|GB|\b))/g, `{\\c${accentAss}}$1{\\c${white}}`);
}

function buildAss(cues, outFile, { width, height, accentHex }) {
  const ts = (s) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.max(0, s % 60);
    return `${h}:${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}`;
  };
  const accentAss = hexToAssColor(accentHex);
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Ubuntu Sans,42,&H00FFFFFF,&H00080C14,&HA8080C14,1,0,0,0,100,100,0.4,0,1,3.2,1.5,2,80,80,52,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const evs = cues.map((c) =>
    `Dialogue: 0,${ts(c.start)},${ts(c.end)},Cap,,0,0,0,,{\\fad(105,85)}${highlightCaptionText(c.text, accentAss)}`);
  fs.writeFileSync(outFile, header + evs.join("\n") + "\n");
}

const cosEase = (uExpr) => `(0.5-0.5*cos(PI*(${uExpr})))`;

function zoomFilter(focusPoints, width, height, targetDur, Z = 1.48) {
  const F = focusPoints || [];
  const dur = Math.max(1, targetDur || 4);
  const ambientS = `(0.032*(if(isnan(t),0,t)/${dur.toFixed(2)}))`;

  if (!F.length) {
    return `crop=w='iw/(1+${ambientS})':h='ih/(1+${ambientS})'` +
      `:x='(iw-ow)/2':y='(ih-oh)/2',scale=${width}:${height}:flags=lanczos`;
  }

  const RU = 0.45, HOLD = 1.35, RD = 0.50;
  const s = F.map((f, i) => {
    const up0 = (f.t - 0.38).toFixed(2), up1 = (f.t + 0.07).toFixed(2);
    const next = F[i + 1];
    const holdEnd = next ? Math.max(f.t + HOLD, next.t - 0.38).toFixed(2)
                         : (f.t + HOLD).toFixed(2);
    const dn1 = (+holdEnd + RD).toFixed(2);
    const upEase = cosEase(`(t-${up0})/${RU}`);
    const dnEase = cosEase(`1-(t-${holdEnd})/${RD}`);
    return `if(lt(t,${up0}),0,if(lt(t,${up1}),${upEase},if(lt(t,${holdEnd}),1,if(lt(t,${dn1}),${dnEase},0))))`;
  });
  const S = s.length === 1 ? s[0] : `min(1,${s.join("+")})`;
  const totalZ = `(${ambientS}+${(Z - 1).toFixed(3)}*${S})`;
  const cx = `(${width / 2}${F.map((f, i) => `+(${f.x}-${width / 2})*${s[i]}`).join("")})`;
  const cy = `(${height / 2}${F.map((f, i) => `+(${f.y}-${height / 2})*${s[i]}`).join("")})`;
  return `crop=w='iw/(1+${totalZ})':h='ih/(1+${totalZ})'` +
    `:x='min(max(${cx}-ow/2,0),iw-ow)':y='min(max(${cy}-oh/2,0),ih-oh)'` +
    `,scale=${width}:${height}:flags=lanczos`;
}

function chunkCue(start, end, text) {
  const MAX = 90;
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= MAX) return [{ start, end, text: clean }];
  const parts = clean.match(/[^.!?;—]+[.!?;—]?\s*/g) || [clean];
  const segs = [];
  for (const p of parts) {
    let rest = p.trim();
    while (rest.length > MAX) {
      let cut = rest.lastIndexOf(" ", MAX);
      if (cut < 20) cut = MAX;
      segs.push(rest.slice(0, cut)); rest = rest.slice(cut);
    }
    if (rest) segs.push(rest);
  }
  const chunks = []; let cur = "";
  for (const p of segs) {
    if ((cur + " " + p).trim().length > MAX && cur) { chunks.push(cur); cur = p; }
    else cur = cur ? cur + " " + p : p;
  }
  if (cur.trim()) chunks.push(cur.trim());
  const total = chunks.reduce((s, c) => s + c.length, 0);
  let t = start;
  return chunks.map((cText) => {
    const dur = (end - start) * (cText.length / total);
    const c = { start: t, end: Math.min(end, t + dur), text: cText };
    t += dur; return c;
  });
}

function parseTtsSubtitles(subFile, sceneOffset, maxEnd) {
  if (!subFile || !fs.existsSync(subFile)) return null;
  const raw = fs.readFileSync(subFile, "utf8");
  const blocks = raw.trim().split(/\r?\n\r?\n/);
  const parseTime = (str) => {
    const m = str.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
  };
  const out = [];
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex(l => l.includes("-->"));
    if (timeLineIdx === -1) continue;
    const [t0Str, t1Str] = lines[timeLineIdx].split("-->");
    const s = sceneOffset + parseTime(t0Str);
    const e = Math.min(maxEnd, sceneOffset + parseTime(t1Str) + 0.08);
    const txt = lines.slice(timeLineIdx + 1).join(" ").trim();
    if (txt && e > s) {
      out.push(...chunkCue(s, e, txt));
    }
  }
  return out.length ? out : null;
}

function formatUrlLabel(rawUrl, fallback = "localhost:3000") {
  if (!rawUrl) return fallback;
  if (/^https?:\/\//.test(rawUrl)) {
    try {
      const u = new URL(rawUrl);
      const p = u.pathname && u.pathname !== "/" ? u.pathname.replace(/\/$/, "") : "";
      const full = u.host + p;
      return full.length > 42 ? full.slice(0, 39) + "..." : full;
    } catch {}
  }
  if (/^file:\/\//.test(rawUrl)) {
    return path.basename(rawUrl);
  }
  return fallback;
}

function detectVideoStyle(scenes) {
  let preset = "dark-premium";
  let accent = null;
  let domain = "localhost:3000";
  for (const s of scenes) {
    if (s.card && s.card.preset) { preset = s.card.preset; break; }
  }
  for (const s of scenes) {
    if (s.card && s.card.accent) { accent = s.card.accent; break; }
  }
  for (const s of scenes) {
    if (s.url) { domain = formatUrlLabel(s.url, domain); break; }
  }
  const themeObj = themes[preset] || themes["dark-premium"];
  return {
    preset,
    accentHex: accent || themeObj.accent || "#5eead4",
    defaultVoice: themeObj.voice || "en-US-AndrewMultilingualNeural",
    domain,
  };
}

// Pre-synthesize TTS before browser capture so Playwright knows the exact VO
// duration for each scene and keeps the live DOM + cursor breathing active!
function prepareVo(scenes, opts) {
  const { outDir, voice = "auto", rate = "+4%" } = opts;
  const segDir = path.join(outDir, "segs");
  fs.mkdirSync(segDir, { recursive: true });
  const { preset, defaultVoice } = detectVideoStyle(scenes);
  const resolvedVoice = (!voice || voice === "auto") ? defaultVoice : voice;
  opts.log(`  🎨 style '${preset}' · 🎙️ voice '${resolvedVoice}'`);

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (!s || !s.vo) continue;
    const voFile = path.join(segDir, `vo-${String(i).padStart(2, "0")}.mp3`);
    const subFile = path.join(segDir, `vo-${String(i).padStart(2, "0")}.vtt`);
    tts(s.vo, voFile, subFile, s.voice || resolvedVoice, s.rate || rate, s.pitch || "+0Hz");
    s.__voDur = probe(voFile);
    s.__voFile = voFile;
    s.__subFile = subFile;
  }
}

async function post(scenes, manifest, opts) {
  const { outDir, width = 1920, height = 1080, voice = "auto",
    pad = 0.35, tailPad = 0.5, sfx = true, bgm = false, frame = "macos" } = opts;
  const segDir = path.join(outDir, "segs");
  fs.mkdirSync(segDir, { recursive: true });

  const { preset, accentHex, defaultVoice, domain } = detectVideoStyle(scenes);
  const resolvedVoice = (!voice || voice === "auto") ? defaultVoice : voice;
  const frameEnabled = frame !== false && frame !== "none" && frame !== "fullscreen";

  const segs = [];
  const cues = [];
  let offset = 0;

  for (const m of manifest) {
    if (m.error) continue;
    const i = m.idx;
    const scene = scenes[i];
    const rawClipDur = m.range ? m.range[1] - m.range[0] : probe(m.file) - (m.trimStart || 0);
    const clipDur = Math.max(0.2, rawClipDur);
    let voFile = scene.__voFile || null;
    let subFile = scene.__subFile || null;
    let voDur = scene.__voDur || 0;

    if (scene.vo && (!voFile || !fs.existsSync(voFile))) {
      voFile = path.join(segDir, `vo-${String(i).padStart(2, "0")}.mp3`);
      subFile = path.join(segDir, `vo-${String(i).padStart(2, "0")}.vtt`);
      tts(scene.vo, voFile, subFile, scene.voice || resolvedVoice, scene.rate || opts.rate || "+4%", scene.pitch || "+0Hz");
      voDur = probe(voFile);
    }

    const target = Math.max(clipDur, scene.duration || 0,
      voDur ? voDur + tailPad : 0) + (voDur ? 0 : pad) + (scene.pause || 0);
    const vPad = Math.max(0, target - clipDur);
    const segOut = path.join(segDir, `seg-${String(i).padStart(2, "0")}.mp4`);

    let sfxFile = null;
    if (sfx !== false && m.sfx && m.sfx.length > 0) {
      sfxFile = path.join(segDir, `sfx-${String(i).padStart(2, "0")}.wav`);
      buildSceneSfxWav(sfxFile, target, m.sfx);
    }

    // Keep floating macOS window frame active across all live scenes AND session overlay
    // cards (m.session) so overlay fade-in/out never causes a 88% <-> 100% scale jump!
    const useWindowFrame = frameEnabled && (!m.isCard || !!m.session) && scene.frame !== "none" && scene.frame !== "fullscreen";
    let frameFile = null, frameGeom = null;
    if (useWindowFrame) {
      const labelStr = formatUrlLabel(m.url, domain);
      const slug = labelStr.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "app";
      frameFile = path.join(outDir, `macos-frame-${slug}.png`);
      frameGeom = await ensureFrameOverlay(frameFile, {
        width, height, preset, label: `🔒 ${labelStr}`,
      });
      // Also write default macos-frame.png symlink/copy for backward-compatible inspection
      const defaultFrame = path.join(outDir, "macos-frame.png");
      if (!fs.existsSync(defaultFrame)) fs.copyFileSync(frameFile, defaultFrame);
    }

    const mappedFocus = (m.focus || []).map((f) => {
      if (!useWindowFrame) return f;
      return {
        t: f.t,
        x: Math.round(frameGeom.innerX + (f.x / width) * frameGeom.innerW),
        y: Math.round(frameGeom.innerY + (f.y / height) * frameGeom.innerH),
      };
    });

    const zoom = opts.zoom === false
      ? `scale=${width}:${height}:flags=lanczos`
      : zoomFilter(mappedFocus, width, height, target);

    const nextManifest = manifest[manifest.indexOf(m) + 1];
    const doFadeIn = i > 0 && !m.session;
    const doFadeOut = nextManifest && (!m.session || !nextManifest.session || m.session !== nextManifest.session);
    const fadeChain =
      (doFadeIn ? "fade=t=in:st=0:d=0.20," : "") +
      (doFadeOut && target > 0.6 ? `fade=t=out:st=${Math.max(0, target - 0.18).toFixed(2)}:d=0.18,` : "");
    const trimPad =
      (m.range ? `trim=start=${m.range[0]}:end=${m.range[1]},setpts=PTS-STARTPTS,` :
       m.trimStart > 0 ? `trim=start=${m.trimStart},setpts=PTS-STARTPTS,` : "") +
      (vPad > 0.05 ? `tpad=stop=-1:stop_mode=clone:stop_duration=${vPad.toFixed(2)},` : "");

    const args = ["-y", "-i", m.file];
    if (voFile) args.push("-i", voFile);
    else args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");

    let nextInputIdx = 2;
    let sfxIdx = null;
    if (sfxFile) {
      sfxIdx = nextInputIdx++;
      args.push("-i", sfxFile);
    }
    let frameInputIdx = null;
    if (useWindowFrame) {
      frameInputIdx = nextInputIdx++;
      args.push("-i", frameFile);
    }

    let vFilterGraph;
    if (useWindowFrame) {
      const G = frameGeom;
      vFilterGraph =
        `[0:v]${trimPad}scale=${G.innerW}:${G.innerH}:flags=lanczos,` +
        `pad=${width}:${height}:${G.innerX}:${G.innerY}:color=#05080f[inner];` +
        `[inner][${frameInputIdx}:v]overlay=0:0[framed];` +
        `[framed]${zoom},${fadeChain}fps=30,setsar=1,format=yuv420p[v]`;
    } else {
      vFilterGraph =
        `[0:v]${trimPad}${zoom},${fadeChain}fps=30,setsar=1,format=yuv420p[v]`;
    }

    let aFilterGraph;
    if (sfxIdx !== null) {
      aFilterGraph =
        `[1:a]aresample=48000,apad=whole_dur=${target.toFixed(2)},atrim=0:${target.toFixed(2)}[vo];` +
        `[${sfxIdx}:a]aresample=48000,apad=whole_dur=${target.toFixed(2)},atrim=0:${target.toFixed(2)}[fx];` +
        `[vo][fx]amix=inputs=2:duration=first:dropout_transition=0:weights='1 0.85'[a]`;
    } else {
      aFilterGraph = `[1:a]aresample=48000,apad=whole_dur=${target.toFixed(2)},atrim=0:${target.toFixed(2)}[a]`;
    }

    args.push("-filter_complex", `${vFilterGraph};${aFilterGraph}`,
      "-map", "[v]", "-map", "[a]", "-t", target.toFixed(2),
      "-c:v", "libx264", "-preset", "fast", "-c:a", "aac", "-b:a", "128k", segOut);
    sh("ffmpeg", args);
    segs.push(segOut);

    if (scene.caption) {
      cues.push(...chunkCue(offset + 0.12, offset + target - 0.08, scene.caption));
    } else if (scene.vo) {
      const vttCues = parseTtsSubtitles(subFile, offset, offset + target - 0.05);
      if (vttCues) cues.push(...vttCues);
      else cues.push(...chunkCue(offset + 0.12, offset + target - 0.08, scene.vo));
    }

    offset += target;
    opts.log(`  ${scene.name}: clip ${clipDur.toFixed(1)}s + vo ${voDur.toFixed(1)}s → ${target.toFixed(1)}s${vPad > 0.05 ? " (drift-pad)" : " (live-matched)"}${useWindowFrame ? " [macos-frame]" : ""}`);
  }

  const list = path.join(outDir, "concat.txt");
  fs.writeFileSync(list, segs.map((f) => `file '${f}'`).join("\n"));
  const base = path.join(outDir, "base.mp4");
  sh("ffmpeg", [
    "-y", "-f", "concat", "-safe", "0", "-i", list,
    "-c:v", "copy", "-af", "aresample=async=1:first_pts=0", "-c:a", "aac", "-b:a", "160k",
    base,
  ]);

  const ass = path.join(outDir, "captions.ass");
  buildAss(cues, ass, { width, height, accentHex });
  const final = opts.outFile || path.join(outDir, "demo.mp4");
  const subFilter = `subtitles=${ass.replace(/\\/g, "\\\\").replace(/:/g, "\\:")}`;

  if (bgm) {
    const knownStyles = new Set(["auto", "ambient", "cyber-pulse", "warm-keys", "crisp-minimal"]);
    let bgmPath;
    if (bgm === true || knownStyles.has(String(bgm))) {
      const style = (bgm === true || bgm === "auto") ? presetToBgmStyle(preset) : String(bgm);
      bgmPath = buildAmbientBedWav(path.join(outDir, `bgm-${style}.wav`), offset, style);
      opts.log(`  🎵 synthesized BGM style '${style}' (matched to preset '${preset}')`);
    } else {
      bgmPath = path.resolve(String(bgm));
    }
    sh("ffmpeg", [
      "-y", "-i", base, "-stream_loop", "-1", "-i", bgmPath,
      "-filter_complex",
      `[0:v]${subFilter}[v];` +
      `[1:a]aresample=48000,atrim=0:${offset.toFixed(2)},volume=0.22[bgm];` +
      `[bgm][0:a]sidechaincompress=threshold=0.03:ratio=5:attack=45:release=380[ducked];` +
      `[0:a][ducked]amix=inputs=2:duration=first:dropout_transition=0:weights='1 0.65'[a]`,
      "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "160k",
      final,
    ]);
  } else {
    sh("ffmpeg", ["-y", "-i", base, "-vf", subFilter,
      "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "160k", final]);
  }

  opts.log(`\n  done → ${final} (${offset.toFixed(1)}s total)`);
  return final;
}

module.exports = { post, prepareVo };
