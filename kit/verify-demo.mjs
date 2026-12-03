#!/usr/bin/env node
import { copyFile, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

function parseArgs(argv) {
  const args = {
    outDir: 'verify',
    timeline: null,
    voiceOnly: null,
    srt: null,
    attempt: 1,
    maxAttempts: 2,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--video') args.video = next();
    else if (a === '--out-dir') args.outDir = next();
    else if (a === '--voice-only') args.voiceOnly = next();
    else if (a === '--timeline') args.timeline = next();
    else if (a === '--srt') args.srt = next();
    else if (a === '--attempt') args.attempt = Math.max(1, Number(next()) || 1);
    else if (a === '--max-attempts') args.maxAttempts = Math.max(1, Number(next()) || 2);
  }
  if (!args.video) {
    console.error(
      'usage: verify-demo.mjs --video <demo.mp4> [--out-dir verify] [--voice-only voice-only.m4a] [--timeline timeline.json] [--srt captions.en.srt] [--attempt 1] [--max-attempts 2]',
    );
    process.exit(2);
  }
  return args;
}

function detectSilence(file) {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-42dB:d=0.8', '-vn', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const lines = (res.stderr || '').split('\n');
  const gaps = [];
  let curStart = null;
  for (const ln of lines) {
    const mStart = ln.match(/silence_start:\s*([\d.]+)/);
    const mEnd = ln.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);
    if (mStart) curStart = Number(mStart[1]);
    if (mEnd) {
      gaps.push({
        startSec: +(curStart ?? 0).toFixed(3),
        endSec: +Number(mEnd[1]).toFixed(3),
        durationSec: +Number(mEnd[2]).toFixed(3),
      });
      curStart = null;
    }
  }
  if (curStart !== null) {
    gaps.push({ startSec: +curStart.toFixed(3), endSec: null, durationSec: null, trailingOpen: true });
  }
  const maxGap = gaps.reduce((mx, g) => Math.max(mx, g.durationSec || 0), 0);
  return { count: gaps.length, maxSec: +maxGap.toFixed(3), gaps };
}

function measureLoudness(file) {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', file, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-vn', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const err = res.stderr || '';
  const m = err.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!m) return null;
  try {
    const data = JSON.parse(m[0]);
    const inputI = Number(data.input_i);
    const inputTp = Number(data.input_tp);
    const inputLra = Number(data.input_lra);
    return {
      integratedLufs: Number.isFinite(inputI) ? +inputI.toFixed(2) : null,
      truePeakDbTp: Number.isFinite(inputTp) ? +inputTp.toFixed(2) : null,
      lra: Number.isFinite(inputLra) ? +inputLra.toFixed(2) : null,
    };
  } catch {
    return null;
  }
}

function fmtMmSs(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

function buildSampleTimestamps(duration, timeline, count = 24) {
  if (duration <= 0.4) return [0.1];
  const points = new Set();
  for (let i = 0; i < count; i++) {
    const t = Math.min(Math.max(0.15, ((i + 0.5) / count) * duration), Math.max(0.2, duration - 0.15));
    points.add(+t.toFixed(2));
  }
  if (timeline && Array.isArray(timeline.beats)) {
    const fps = timeline.fps || 30;
    for (const b of timeline.beats) {
      const startSec = (b.from || 0) / fps;
      const durSec = (b.frames || 0) / fps;
      const mid = Math.min(Math.max(0.2, startSec + durSec * 0.5), Math.max(0.2, duration - 0.15));
      if (points.size < count + 4) points.add(+mid.toFixed(2));
    }
  }
  const sorted = [...points].sort((a, b) => a - b);
  if (sorted.length <= count) return sorted;
  const picked = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor((i * (sorted.length - 1)) / (count - 1));
    picked.push(sorted[idx]);
  }
  return picked;
}

const args = parseArgs(process.argv.slice(2));
const videoPath = path.resolve(args.video);
const outDir = path.resolve(args.outDir);
const framesDir = path.join(outDir, 'frames');
const gridDir = path.join(outDir, '.grid24');
await rm(framesDir, { recursive: true, force: true });
await rm(gridDir, { recursive: true, force: true });
await mkdir(framesDir, { recursive: true });
await mkdir(gridDir, { recursive: true });

const probe = JSON.parse(
  execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate', '-of', 'json', videoPath],
    { encoding: 'utf8' },
  ),
);

const decodeRes = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-i', videoPath, '-f', 'null', '-'], { encoding: 'utf8' });
const decodeErrors = (decodeRes.stderr || '').trim();

const duration = Number(probe.format?.duration || 0);
const videoStream = (probe.streams || []).find((s) => s.codec_type === 'video');
const audioStream = (probe.streams || []).find((s) => s.codec_type === 'audio');

const finalSilence = detectSilence(videoPath);
const voiceSilence = args.voiceOnly && existsSync(args.voiceOnly) ? detectSilence(path.resolve(args.voiceOnly)) : null;
const loudness = audioStream ? measureLoudness(videoPath) : null;
const timeline = args.timeline && existsSync(args.timeline) ? JSON.parse(await readFile(args.timeline, 'utf8')) : null;

const checks = [];
const pushCheck = (name, status, observed, threshold, detail = '') => {
  checks.push({ name, status, observed, threshold, ...(detail ? { detail } : {}) });
};

// 1. Streams & dimensions
const dimsOk = Boolean(videoStream && audioStream) && (videoStream?.width || 0) >= 1280 && duration > 1;
pushCheck(
  'streams_and_resolution',
  dimsOk ? 'PASS' : 'FAIL',
  `${videoStream?.width || 0}x${videoStream?.height || 0}, dur=${duration.toFixed(1)}s`,
  'video+audio, width>=1280, dur>1s',
);

// 2. Clean full decode
const decOk = decodeRes.status === 0 && !decodeErrors;
pushCheck('decode_clean', decOk ? 'PASS' : 'FAIL', decOk ? 'clean' : decodeErrors.slice(0, 200), '0 decode errors');

// 3. Voice silence gap <= 3.0s (warn > 1.5s)
const gapSrc = voiceSilence || finalSilence;
const silenceStatus = gapSrc.maxSec > 3.0 ? 'FAIL' : gapSrc.maxSec > 1.5 ? 'WARN' : 'PASS';
pushCheck(
  'voice_silence_gap',
  silenceStatus,
  `${gapSrc.maxSec}s (${gapSrc.count} gaps)`,
  'PASS<=1.5s, hard FAIL>3.0s',
);

// 4. Integrated loudness LUFS
if (loudness && loudness.integratedLufs !== null) {
  let lufsStatus = 'PASS';
  if (loudness.integratedLufs < -45 || (loudness.truePeakDbTp !== null && loudness.truePeakDbTp > 0.2)) {
    lufsStatus = 'FAIL';
  } else if (duration >= 10 && (loudness.integratedLufs < -19.5 || loudness.integratedLufs > -12.5)) {
    lufsStatus = 'WARN';
  }
  pushCheck(
    'loudness_lufs',
    lufsStatus,
    `${loudness.integratedLufs} LUFS, peak ${loudness.truePeakDbTp} dBTP`,
    'target -16 +-2.5 LUFS, peak <=0 dBTP',
  );
} else {
  pushCheck('loudness_lufs', 'WARN', 'unavailable', 'target -16 +-2.5 LUFS');
}

// 5-8. Timeline-backed editorial L1 checks
if (timeline) {
  const fps = timeline.fps || 30;
  const beats = timeline.beats || [];
  const preset = timeline.preset || 'product-first';

  const firstLive = beats.find((b) => b.kind === 'live');
  const firstLiveSec = timeline.firstLiveSec ?? (firstLive ? +(firstLive.from / fps).toFixed(2) : null);
  if (preset !== 'editorial-classic' && firstLive) {
    const flStatus = firstLiveSec <= 45.0 ? 'PASS' : 'FAIL';
    pushCheck('product_first_entry', flStatus, `${firstLiveSec}s`, '<= 45.0s before live UI');
  }

  const totalSec = duration || (timeline.frames || 0) / fps || 1;
  const liveSec = beats.filter((b) => b.kind === 'live').reduce((acc, b) => acc + (b.durationSec || (b.frames || 0) / fps), 0);
  const liveRatio = +(liveSec / totalSec).toFixed(3);
  const lrStatus = liveRatio >= 0.5 ? 'PASS' : liveRatio >= 0.42 ? 'WARN' : 'FAIL';
  pushCheck('live_product_ratio', lrStatus, `${(liveRatio * 100).toFixed(1)}%`, '>= 50% target (FAIL < 42%)');

  if (timeline.estimatedWpm > 0) {
    const wpm = Number(timeline.estimatedWpm);
    const wpmStatus = wpm >= 135 && wpm <= 175 ? 'PASS' : wpm >= 115 && wpm <= 195 ? 'WARN' : 'FAIL';
    pushCheck('narration_wpm', wpmStatus, `${wpm} WPM`, 'target 135-175 WPM (FAIL <115 or >195)');
  }

  const badSpotlights = [];
  for (const b of beats) {
    for (const [id, sp] of Object.entries(b.spotlights || {})) {
      if (
        sp.wPct <= 0 ||
        sp.hPct <= 0 ||
        sp.xPct < 0 ||
        sp.yPct < 0 ||
        sp.xPct + sp.wPct > 101 ||
        sp.yPct + sp.hPct > 101
      ) {
        badSpotlights.push(`${b.id}:${id}`);
      }
    }
  }
  pushCheck(
    'spotlight_bounds',
    badSpotlights.length === 0 ? 'PASS' : 'FAIL',
    badSpotlights.length === 0 ? 'all in bounds' : badSpotlights.join(', '),
    'all rects within [0..100]%',
  );
}

// 9. SRT check
if (args.srt) {
  let srtOk = false;
  let srtCues = 0;
  if (existsSync(args.srt)) {
    const rawSrt = await readFile(args.srt, 'utf8');
    srtCues = (rawSrt.match(/-->/g) || []).length;
    srtOk = srtCues > 0;
  }
  pushCheck('srt_sidecar', srtOk ? 'PASS' : 'FAIL', `${srtCues} cues`, '>= 1 subtitle cue');
}

// Extract 24 frames with timestamp burn-in for 4x6 contact sheet + up to 8 key full-res frames
const stamps24 = buildSampleTimestamps(duration, timeline, 24);
for (let i = 0; i < stamps24.length; i++) {
  const t = stamps24[i];
  const label = fmtMmSs(t).replace(/:/g, '\\:');
  const tilePng = path.join(gridDir, `t${String(i + 1).padStart(2, '0')}.png`);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-ss',
    String(t),
    '-i',
    videoPath,
    '-frames:v',
    '1',
    '-vf',
    `scale=480:-1,drawbox=x=6:y=ih-26:w=86:h=20:color=black@0.76:t=fill,drawtext=text='${label}':x=12:y=h-21:fontsize=14:fontcolor=white`,
    tilePng,
  ]);
}

const contact24Path = path.join(outDir, 'contact-24.jpg');
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(gridDir, '*.png'), '-vf', 'tile=4x6', '-q:v', '3', contact24Path],
  { stdio: 'pipe' },
);
await rm(gridDir, { recursive: true, force: true });

// Keep verify/contact.jpg compatibility copy
const contactPath = path.join(outDir, 'contact.jpg');
await copyFile(contact24Path, contactPath);

// Also keep up to 8 clean full-res inspectable frames
const keyIndices = [0, 3, 7, 11, 15, 19, 21, 23].filter((idx) => idx < stamps24.length);
const frames = [];
for (let k = 0; k < keyIndices.length; k++) {
  const t = stamps24[keyIndices[k]];
  const outPng = path.join(framesDir, `f${String(k + 1).padStart(2, '0')}-${t.toFixed(1)}s.png`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', videoPath, '-frames:v', '1', outPng]);
  frames.push({ timeSec: t, file: outPng });
}

const failedChecks = checks.filter((c) => c.status === 'FAIL');
const warnChecks = checks.filter((c) => c.status === 'WARN');
const ok = failedChecks.length === 0;
const exhaustedRetries = !ok && args.attempt >= args.maxAttempts;

const report = {
  ok,
  attempt: args.attempt,
  maxAttempts: args.maxAttempts,
  exhaustedRetries,
  video: videoPath,
  durationSec: +duration.toFixed(3),
  sizeBytes: Number(probe.format?.size || 0),
  bitRate: Number(probe.format?.bit_rate || 0),
  videoStream: videoStream ? { codec: videoStream.codec_name, width: videoStream.width, height: videoStream.height, fps: videoStream.r_frame_rate } : null,
  audioStream: audioStream ? { codec: audioStream.codec_name } : null,
  decodeClean: decOk,
  decodeErrors: decodeErrors || null,
  loudness,
  silenceFinal: finalSilence,
  silenceVoiceOnly: voiceSilence,
  checks,
  failedCount: failedChecks.length,
  warnCount: warnChecks.length,
  contactSheet24: contact24Path,
  contactSheet: contactPath,
  frames,
};

await writeFile(path.join(outDir, 'verification.json'), JSON.stringify(report, null, 2) + '\n');

// Persist structured errors & stop-loop warning file for post-mortem / heartbeat checks
if (failedChecks.length > 0 || warnChecks.length > 0) {
  const errLogPath = path.join(outDir, 'demo-errors.json');
  let history = [];
  if (existsSync(errLogPath)) {
    try {
      const prev = JSON.parse(await readFile(errLogPath, 'utf8'));
      if (Array.isArray(prev)) history = prev;
    } catch {
      history = [];
    }
  }
  history.push({
    timestamp: new Date().toISOString(),
    attempt: args.attempt,
    maxAttempts: args.maxAttempts,
    ok,
    exhaustedRetries,
    video: videoPath,
    failedChecks,
    warnChecks,
  });
  await writeFile(errLogPath, JSON.stringify(history, null, 2) + '\n');

  const lines = [
    `# Demo Verification Notes (attempt ${args.attempt}/${args.maxAttempts})`,
    '',
    exhaustedRetries
      ? '**STOP RETRYING:** Retry cap reached. Do NOT burn further tokens looping automatically — surface best artifact + this file for human decision.'
      : ok
        ? 'L1 passed with warnings to review during L2 contact-24 inspection.'
        : `L1 failed (${failedChecks.length} failure(s)). At most ${args.maxAttempts - args.attempt} repair round(s) remaining.`,
    '',
    '## Checks',
    ...checks.map((c) => `- [${c.status}] \`${c.name}\`: observed=${JSON.stringify(c.observed)} (expected: ${c.threshold})`),
    '',
    `Inspect 24-frame contact sheet: \`${contact24Path}\``,
  ];
  await writeFile(path.join(outDir, 'review-warnings.md'), lines.join('\n') + '\n');
}

console.log(
  JSON.stringify(
    {
      ok: report.ok,
      attempt: report.attempt,
      maxAttempts: report.maxAttempts,
      durationSec: report.durationSec,
      resolution: `${videoStream?.width}x${videoStream?.height}`,
      integratedLufs: loudness?.integratedLufs ?? null,
      silenceMaxSec: gapSrc.maxSec,
      failedChecks: failedChecks.map((c) => c.name),
      warnChecks: warnChecks.map((c) => c.name),
      contactSheet24: contact24Path,
    },
    null,
    2,
  ),
);
if (!ok) process.exit(1);
