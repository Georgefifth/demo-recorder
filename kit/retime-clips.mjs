#!/usr/bin/env node
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function parseArgs(argv) {
  const args = { tailPad: 0.45, fps: 30, audioDir: null, outSrt: 'captions.en.srt' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--beats') args.beats = next();
    else if (a === '--out-timeline') args.outTimeline = next();
    else if (a === '--public-dir') args.publicDir = next();
    else if (a === '--audio-dir') args.audioDir = next();
    else if (a === '--events') args.events = next();
    else if (a === '--timestamps') args.timestamps = next();
    else if (a === '--out-srt') args.outSrt = next();
    else if (a === '--tail-pad') args.tailPad = Number(next());
    else if (a === '--fps') args.fps = Number(next());
  }
  if (!args.beats || !args.outTimeline || !args.publicDir) {
    console.error('usage: retime-clips.mjs --beats <beats.prepared.json> --out-timeline <timeline.json> --public-dir <public> [--events events.json] [--timestamps capture/timestamps.json] [--tail-pad 0.45]');
    process.exit(2);
  }
  args.audioDir = args.audioDir || path.join(args.publicDir, 'audio');
  return args;
}

function ffprobeDuration(file) {
  return Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }).trim(),
  );
}

function parseSrtTime(stamp) {
  const m = stamp.trim().match(/^(\d+):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!m) return 0;
  return ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4]);
}

function parseSrtText(raw) {
  const blocks = raw.replace(/\r/g, '').trim().split(/\n\n+/);
  const cues = [];
  for (const b of blocks) {
    const lines = b.split('\n').map((s) => s.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const arrowLine = lines.findIndex((l) => l.includes('-->'));
    if (arrowLine < 0) continue;
    const [a, bTime] = lines[arrowLine].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const text = lines.slice(arrowLine + 1).join(' ').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    cues.push({ startMs: parseSrtTime(a), endMs: parseSrtTime(bTime), text });
  }
  return cues;
}

function groupCaptions(parsedCaptions, offsetMs, beatMaxMs) {
  const out = [];
  for (let i = 0; i < parsedCaptions.length; i++) {
    const cue = parsedCaptions[i];
    const nextStart = parsedCaptions[i + 1]?.startMs ?? beatMaxMs;
    const rawStart = Math.max(0, cue.startMs);
    const rawEnd = Math.min(Math.max(rawStart + 250, cue.endMs), nextStart, beatMaxMs - 60);
    const words = cue.text.split(' ').filter(Boolean);
    if (!words.length) continue;
    const full = words.join(' ');
    if (full.length <= 78) {
      out.push({ startMs: offsetMs + Math.round(rawStart), endMs: offsetMs + Math.round(rawEnd), text: full });
    } else {
      const mid = Math.ceil(words.length / 2);
      const partA = words.slice(0, mid).join(' ');
      const partB = words.slice(mid).join(' ');
      const midMs = rawStart + (rawEnd - rawStart) * (partA.length / full.length);
      out.push({ startMs: offsetMs + Math.round(rawStart), endMs: offsetMs + Math.round(midMs), text: partA });
      out.push({ startMs: offsetMs + Math.round(midMs), endMs: offsetMs + Math.round(rawEnd), text: partB });
    }
  }
  return out;
}

function transcodeClip({ rawPath, outPath, trimStartSec = 0, trimEndSec = null, targetDurSec, fps }) {
  const rawTotal = ffprobeDuration(rawPath);
  const start = Math.max(0, trimStartSec || 0);
  const end = trimEndSec != null ? Math.min(rawTotal, trimEndSec) : rawTotal;
  const availDur = Math.max(0.4, end - start);
  const ptsScale = Math.min(1.42, Math.max(0.70, targetDurSec / availDur));

  const filters = [];
  if (start > 0.02 || trimEndSec != null) {
    filters.push(`trim=start=${start.toFixed(3)}:end=${end.toFixed(3)},setpts=PTS-STARTPTS`);
  }
  filters.push(`setpts=${ptsScale.toFixed(5)}*PTS`);
  filters.push(`fps=${fps}`);
  filters.push('tpad=stop_mode=clone:stop_duration=0.35');
  filters.push('format=yuv420p');

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      rawPath,
      '-vf',
      filters.join(','),
      '-t',
      targetDurSec.toFixed(3),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '16',
      '-movflags',
      '+faststart',
      outPath,
    ],
    { stdio: 'pipe' },
  );
  return { start, scale: ptsScale };
}

function mapSecToFrame(sec, trimStartSec, scale, fps) {
  if (sec == null) return null;
  const rel = Math.max(0, (sec - (trimStartSec || 0)) * scale);
  return Math.round(rel * fps);
}

function buildVoiceOnlyTrack(beats, audioDir, outPath) {
  const args = ['-y'];
  const inputs = [];
  const pads = [];
  beats.forEach((b, idx) => {
    const mp3 = path.join(audioDir, `${b.id}.mp3`);
    if (existsSync(mp3)) {
      args.push('-i', mp3);
      inputs.push(`[${idx}:a]aresample=48000,apad=whole_dur=${b.durationSec.toFixed(3)},atrim=0:${b.durationSec.toFixed(3)}[a${idx}]`);
    } else {
      args.push('-f', 'lavfi', '-t', b.durationSec.toFixed(3), '-i', 'anullsrc=r=48000:cl=mono');
      inputs.push(`[${idx}:a]aresample=48000[a${idx}]`);
    }
    pads.push(`[a${idx}]`);
  });
  const fc = `${inputs.join(';')};${pads.join('')}concat=n=${beats.length}:v=0:a=1[vo]`;
  args.push('-filter_complex', fc, '-map', '[vo]', '-c:a', 'aac', '-b:a', '128k', outPath);
  execFileSync('ffmpeg', args, { stdio: 'pipe' });
}

const args = parseArgs(process.argv.slice(2));
await mkdir(args.publicDir, { recursive: true });
await mkdir(args.audioDir, { recursive: true });

const beats = JSON.parse(await readFile(args.beats, 'utf8'));
const events = args.events && existsSync(args.events) ? JSON.parse(await readFile(args.events, 'utf8')) : null;
const timestamps = args.timestamps && existsSync(args.timestamps) ? JSON.parse(await readFile(args.timestamps, 'utf8')) : null;

const tsByName = new Map();
if (Array.isArray(timestamps)) {
  for (const entry of timestamps) {
    if (entry.error) {
      throw new Error(`timestamps.json contains failed scene '${entry.name}': ${entry.error}`);
    }
    tsByName.set(entry.name, entry);
  }
}

let cursorFrame = 0;
const captions = [];

for (const beat of beats) {
  const mp3 = path.join(args.audioDir, `${beat.id}.mp3`);
  const srt = path.join(args.audioDir, `${beat.id}.srt`);
  const audioDur = existsSync(mp3) ? ffprobeDuration(mp3) : 0;
  const targetDurSec = Math.max(beat.minSeconds || 0, audioDur > 0 ? audioDur + args.tailPad : 3.0);
  const frames = Math.ceil(targetDurSec * args.fps);
  const exactDurSec = frames / args.fps;

  if (existsSync(srt)) {
    const parsed = parseSrtText(await readFile(srt, 'utf8'));
    const offsetMs = Math.round((cursorFrame / args.fps) * 1000);
    captions.push(...groupCaptions(parsed, offsetMs, exactDurSec * 1000));
  }

  const mapped = {};
  const segName = beat.segment;
  if (segName) {
    const clipOut = path.join(args.publicDir, `clip-${segName}.mp4`);
    if (events?.segments?.[segName]) {
      const segMeta = events.segments[segName];
      const candPaths = [
        path.resolve(segMeta.file),
        path.resolve(path.dirname(args.events), segMeta.file),
        path.resolve(path.dirname(args.events), '..', segMeta.file),
      ];
      const actualRaw = candPaths.find((p) => existsSync(p));
      if (!actualRaw) throw new Error(`Missing raw clip '${segMeta.file}' for segment '${segName}'`);
      const trimStart = segMeta.setupEndSec ? segMeta.setupEndSec + 0.15 : 0;
      const { scale } = transcodeClip({
        rawPath: actualRaw,
        outPath: clipOut,
        trimStartSec: trimStart,
        targetDurSec: exactDurSec,
        fps: args.fps,
      });
      if (Array.isArray(segMeta.clicks)) {
        mapped.clickFrames = segMeta.clicks.map((c) => ({
          name: c.name || 'click',
          frame: mapSecToFrame(c.sec, trimStart, scale, args.fps),
          x: c.x,
          y: c.y,
        }));
      }
      for (const [k, v] of Object.entries(segMeta)) {
        if (k.endsWith('Sec') && k !== 'totalSec' && k !== 'setupEndSec' && typeof v === 'number') {
          const fk = k.slice(0, -3) + 'Frame';
          mapped[fk] = mapSecToFrame(v, trimStart, scale, args.fps);
        } else if (v && typeof v === 'object' && typeof v.sec === 'number') {
          mapped[`${k}Frame`] = mapSecToFrame(v.sec, trimStart, scale, args.fps);
        }
      }
    } else if (tsByName.has(segName)) {
      const m = tsByName.get(segName);
      if (!m.file || !existsSync(m.file)) {
        throw new Error(`Missing video file for scene '${segName}': ${m.file}`);
      }
      const trimStart = m.range ? m.range[0] : 0;
      const trimEnd = m.range ? m.range[1] : null;
      const { scale } = transcodeClip({
        rawPath: m.file,
        outPath: clipOut,
        trimStartSec: trimStart,
        trimEndSec: trimEnd,
        targetDurSec: exactDurSec,
        fps: args.fps,
      });
      if (Array.isArray(m.focus)) {
        // Note: in session mode focus.t is already relative to range[0] (see capture.js)
        mapped.focusFrames = m.focus.map((f) => ({
          frame: Math.round(Math.max(0, f.t * scale) * args.fps),
          x: f.x,
          y: f.y,
          ...(f.rect ? { rect: f.rect } : {}),
        }));
      }
      if (Array.isArray(m.spotlights) && m.spotlights.length > 0) {
        const spMap = {};
        for (const sp of m.spotlights) {
          if (!sp?.id) continue;
          spMap[sp.id] = {
            frame: Math.round(Math.max(0, (sp.t || 0) * scale) * args.fps),
            xPct: sp.xPct,
            yPct: sp.yPct,
            wPct: sp.wPct,
            hPct: sp.hPct,
          };
        }
        mapped.spotlights = spMap;
      }
    } else {
      throw new Error(`Segment '${segName}' not found in events or timestamps`);
    }
  }

  Object.assign(beat, {
    from: cursorFrame,
    frames,
    durationSec: +exactDurSec.toFixed(3),
    audioDur: +audioDur.toFixed(3),
    ...mapped,
  });
  cursorFrame += frames;
}

const voiceOnlyPath = path.join(args.audioDir, 'voice-only.m4a');
buildVoiceOnlyTrack(beats, args.audioDir, voiceOnlyPath);

await writeFile(
  args.outTimeline,
  JSON.stringify({ fps: args.fps, frames: cursorFrame, beats, captions }, null, 2) + '\n',
);

const srtTime = (msTotal) => {
  let ms = Math.max(0, Math.round(msTotal));
  const h = Math.floor(ms / 3600000); ms %= 3600000;
  const m = Math.floor(ms / 60000); ms %= 60000;
  const s = Math.floor(ms / 1000); ms %= 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
};
await writeFile(
  args.outSrt,
  captions.map((c, idx) => `${idx + 1}\n${srtTime(c.startMs)} --> ${srtTime(c.endMs)}\n${c.text}\n`).join('\n'),
);

console.log(`Retimed timeline: ${(cursorFrame / args.fps).toFixed(2)}s (${cursorFrame} frames), ${beats.length} beats, ${captions.length} caption cues`);
