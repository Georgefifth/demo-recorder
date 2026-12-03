#!/usr/bin/env node
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

function parseArgs(argv) {
  const args = { outDir: 'verify', timeline: null, voiceOnly: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--video') args.video = next();
    else if (a === '--out-dir') args.outDir = next();
    else if (a === '--voice-only') args.voiceOnly = next();
    else if (a === '--timeline') args.timeline = next();
  }
  if (!args.video) {
    console.error('usage: verify-demo.mjs --video <demo.mp4> [--out-dir verify] [--voice-only voice-only.m4a] [--timeline timeline.json]');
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

const args = parseArgs(process.argv.slice(2));
const videoPath = path.resolve(args.video);
const outDir = path.resolve(args.outDir);
const framesDir = path.join(outDir, 'frames');
await rm(framesDir, { recursive: true, force: true });
await mkdir(framesDir, { recursive: true });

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

// Sample 8 timestamps: from timeline beat midpoints + key moments if available, else evenly distributed
let timestamps = [];
if (args.timeline && existsSync(args.timeline)) {
  const tl = JSON.parse(await readFile(args.timeline, 'utf8'));
  const fps = tl.fps || 30;
  for (const b of tl.beats || []) {
    const startSec = b.from / fps;
    const durSec = b.frames / fps;
    timestamps.push(+(startSec + durSec * 0.55).toFixed(2));
    if (b.kind === 'live' && durSec > 6) {
      timestamps.push(+(startSec + durSec * 0.82).toFixed(2));
    }
  }
  timestamps = timestamps.slice(0, 8);
}
if (timestamps.length < 6 && duration > 1) {
  timestamps = Array.from({ length: 8 }, (_, idx) => +(((idx + 0.5) / 8) * duration).toFixed(2));
}

const frames = [];
for (let i = 0; i < timestamps.length; i++) {
  const t = Math.min(Math.max(0.1, timestamps[i]), Math.max(0.2, duration - 0.15));
  const outPng = path.join(framesDir, `f${String(i + 1).padStart(2, '0')}-${t.toFixed(1)}s.png`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', videoPath, '-frames:v', '1', outPng]);
  frames.push({ timeSec: t, file: outPng });
}

const contactPath = path.join(outDir, 'contact.jpg');
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(framesDir, '*.png'), '-vf', 'scale=480:-1,tile=4x2', '-q:v', '3', contactPath],
  { stdio: 'pipe' },
);

const suspiciousGaps = (voiceSilence || finalSilence).gaps.filter((g) => (g.durationSec || 0) > 1.25);
const ok =
  Boolean(videoStream && audioStream) &&
  (videoStream?.width || 0) >= 1280 &&
  duration > 1 &&
  decodeRes.status === 0 &&
  !decodeErrors;

const report = {
  ok,
  video: videoPath,
  durationSec: +duration.toFixed(3),
  sizeBytes: Number(probe.format?.size || 0),
  bitRate: Number(probe.format?.bit_rate || 0),
  videoStream: videoStream ? { codec: videoStream.codec_name, width: videoStream.width, height: videoStream.height, fps: videoStream.r_frame_rate } : null,
  audioStream: audioStream ? { codec: audioStream.codec_name } : null,
  decodeClean: decodeRes.status === 0 && !decodeErrors,
  decodeErrors: decodeErrors || null,
  silenceFinal: finalSilence,
  silenceVoiceOnly: voiceSilence,
  suspiciousGapsOver1250ms: suspiciousGaps,
  contactSheet: contactPath,
  frames,
};

await writeFile(path.join(outDir, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ok: report.ok, durationSec: report.durationSec, width: videoStream?.width, height: videoStream?.height, silenceMaxSec: (voiceSilence || finalSilence).maxSec, suspiciousGaps: suspiciousGaps.length, contactSheet: contactPath }, null, 2));
if (!ok) process.exit(1);
