#!/usr/bin/env node
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { mixAudio } from './audio-mix.mjs';

function parseArgs(argv) {
  const args = {
    headPad: 0.18,
    tailPad: 0.55,
    actGap: 0.70,
    overlapFrames: 8,
    fps: 30,
    audioDir: null,
    outSrt: 'captions.en.srt',
    bgm: 'editorial',
    bgmDb: -17,
    preset: 'product-first',
  };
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
    else if (a === '--head-pad') args.headPad = Number(next());
    else if (a === '--tail-pad') args.tailPad = Number(next());
    else if (a === '--act-gap') args.actGap = Number(next());
    else if (a === '--overlap-frames') args.overlapFrames = Number(next());
    else if (a === '--fps') args.fps = Number(next());
    else if (a === '--bgm') args.bgm = next();
    else if (a === '--bgm-db') args.bgmDb = Number(next());
    else if (a === '--preset') args.preset = next();
  }
  if (!args.beats || !args.outTimeline || !args.publicDir) {
    console.error(
      'usage: retime-clips.mjs --beats <beats.prepared.json> --out-timeline <timeline.json> --public-dir <public> [--events events.json] [--timestamps capture/timestamps.json] [--head-pad 0.18] [--tail-pad 0.55] [--act-gap 0.70] [--overlap-frames 8] [--bgm editorial|tech|clinical|none]',
    );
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
    const rawEnd = Math.min(Math.max(rawStart + 250, cue.endMs), nextStart, beatMaxMs - 40);
    const words = cue.text.split(' ').filter(Boolean);
    if (!words.length) continue;
    const full = words.join(' ');
    if (full.length <= 72) {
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

function buildPiecewiseSegments(availDur, fastForwards = []) {
  const clean = (fastForwards || [])
    .map((ff) => ({
      start: Math.max(0, Number(ff.startSec) || 0),
      end: Math.min(availDur, Number(ff.endSec) || 0),
      speed: Math.min(16, Math.max(1.2, Number(ff.speed) || 5)),
      label: ff.label || `recorded session · ${Math.round(ff.speed || 5)}x waits sped up`,
    }))
    .filter((ff) => ff.end > ff.start + 0.08)
    .sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;
  for (const ff of clean) {
    const s0 = Math.max(cursor, ff.start);
    if (s0 > cursor + 0.04) {
      segments.push({ start: cursor, end: s0, speed: 1, ff: null });
    }
    if (ff.end > s0 + 0.05) {
      segments.push({ start: s0, end: ff.end, speed: ff.speed, ff });
      cursor = ff.end;
    }
  }
  if (availDur > cursor + 0.04) {
    segments.push({ start: cursor, end: availDur, speed: 1, ff: null });
  }
  if (!segments.length) {
    segments.push({ start: 0, end: availDur, speed: 1, ff: null });
  }
  return segments;
}

function mapRelSecThroughSegments(relSec, segments, globalScale) {
  const clamped = Math.max(0, relSec);
  let out = 0;
  for (const seg of segments) {
    if (clamped >= seg.end) {
      out += (seg.end - seg.start) / seg.speed;
    } else if (clamped > seg.start) {
      out += (clamped - seg.start) / seg.speed;
      break;
    } else {
      break;
    }
  }
  return out * globalScale;
}

function transcodeClip({ rawPath, outPath, trimStartSec = 0, trimEndSec = null, targetDurSec, fps, fastForwards = [] }) {
  const rawTotal = ffprobeDuration(rawPath);
  const start = Math.max(0, trimStartSec || 0);
  const end = trimEndSec != null ? Math.min(rawTotal, trimEndSec) : rawTotal;
  const availDur = Math.max(0.4, end - start);
  const segments = buildPiecewiseSegments(availDur, fastForwards);
  const hasFf = segments.some((s) => s.ff !== null);

  const rampedDur = segments.reduce((acc, s) => acc + (s.end - s.start) / s.speed, 0);
  const ptsScale = Math.min(1.45, Math.max(0.65, targetDurSec / Math.max(0.25, rampedDur)));

  if (!hasFf) {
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
    return {
      start,
      scale: ptsScale,
      segments,
      mapRelSec: (rel) => Math.max(0, rel) * ptsScale,
      fastForwardWindows: [],
    };
  }

  // Piecewise ffmpeg filter_complex for fastForward intervals
  const splitLabels = segments.map((_, idx) => `[vin${idx}]`).join('');
  const fc = [`[0:v]split=${segments.length}${splitLabels}`];
  const segLabels = [];
  const fastForwardWindows = [];

  for (let idx = 0; idx < segments.length; idx++) {
    const seg = segments[idx];
    const sStart = start + seg.start;
    const sEnd = start + seg.end;
    const outLabel = `[vseg${idx}]`;
    segLabels.push(outLabel);
    fc.push(
      `[vin${idx}]trim=start=${sStart.toFixed(3)}:end=${sEnd.toFixed(3)},setpts=(PTS-STARTPTS)/${seg.speed.toFixed(3)}${outLabel}`,
    );
    if (seg.ff) {
      const fFrom = Math.round(mapRelSecThroughSegments(seg.start, segments, ptsScale) * fps);
      const fTo = Math.round(mapRelSecThroughSegments(seg.end, segments, ptsScale) * fps);
      if (fTo > fFrom + 1) {
        fastForwardWindows.push({
          fromFrame: fFrom,
          toFrame: fTo,
          speed: seg.ff.speed,
          label: seg.ff.label,
        });
      }
    }
  }

  fc.push(
    `${segLabels.join('')}concat=n=${segments.length}:v=1:a=0,setpts=${ptsScale.toFixed(5)}*PTS,fps=${fps},tpad=stop_mode=clone:stop_duration=0.35,format=yuv420p[vout]`,
  );

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      rawPath,
      '-filter_complex',
      fc.join(';'),
      '-map',
      '[vout]',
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

  return {
    start,
    scale: ptsScale,
    segments,
    mapRelSec: (rel) => mapRelSecThroughSegments(rel, segments, ptsScale),
    fastForwardWindows,
  };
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
    const slotSec = b.audioStepSec ?? b.durationSec;
    const headMs = Math.max(0, Math.round((b.headPadSec || 0) * 1000));
    const mp3 = path.join(audioDir, `${b.id}.mp3`);
    if (existsSync(mp3)) {
      args.push('-i', mp3);
      const delayFilter = headMs > 0 ? `,adelay=${headMs}|${headMs}` : '';
      inputs.push(
        `[${idx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo${delayFilter},apad=whole_dur=${slotSec.toFixed(3)},atrim=0:${slotSec.toFixed(3)}[a${idx}]`,
      );
    } else {
      args.push('-f', 'lavfi', '-t', slotSec.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo');
      inputs.push(`[${idx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${idx}]`);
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

const headPad = Math.max(0, Number(args.headPad) || 0);
const overlapFrames = Math.max(0, Number(args.overlapFrames) || 0);

let cursorFrame = 0;
const captions = [];
let totalWords = 0;
let totalVoiceSec = 0;

for (let bIdx = 0; bIdx < beats.length; bIdx++) {
  const beat = beats[bIdx];
  const nextBeat = beats[bIdx + 1] || null;
  const isLast = !nextBeat;
  const mp3 = path.join(args.audioDir, `${beat.id}.mp3`);
  const srt = path.join(args.audioDir, `${beat.id}.srt`);
  const audioDur = existsSync(mp3) ? ffprobeDuration(mp3) : 0;

  const isActChange = nextBeat && nextBeat.kind !== beat.kind;
  const gapSec = isLast ? 0.35 : isActChange ? args.actGap : args.tailPad;
  const stepTargetSec = Math.max(beat.minSeconds || 0, audioDur > 0 ? headPad + audioDur + gapSec : 3.0);
  const stepFrames = Math.ceil(stepTargetSec * args.fps);
  const stepSec = stepFrames / args.fps;

  // Visual beat runs overlapFrames past stepSec during its trailing breath so transitions never eat into speech pauses
  const frames = stepFrames + (!isLast ? overlapFrames : 0);
  const exactDurSec = frames / args.fps;
  const breathGapSec = audioDur > 0 ? +(stepSec - headPad - audioDur).toFixed(3) : +stepSec.toFixed(3);

  if ((beat.vo || '').trim()) {
    totalWords += (beat.vo || '').trim().split(/\s+/).length;
    totalVoiceSec += audioDur;
  }

  if (existsSync(srt)) {
    const parsed = parseSrtText(await readFile(srt, 'utf8'));
    const offsetMs = Math.round(((cursorFrame / args.fps) + headPad) * 1000);
    const maxCueSpanMs = audioDur > 0 ? Math.min(stepSec * 1000 - headPad * 1000, (audioDur + 0.18) * 1000) : stepSec * 1000;
    captions.push(...groupCaptions(parsed, offsetMs, Math.max(400, maxCueSpanMs)));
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
      const { mapRelSec, fastForwardWindows } = transcodeClip({
        rawPath: m.file,
        outPath: clipOut,
        trimStartSec: trimStart,
        trimEndSec: trimEnd,
        targetDurSec: exactDurSec,
        fps: args.fps,
        fastForwards: m.fastForwards || [],
      });
      if (Array.isArray(m.focus)) {
        mapped.focusFrames = m.focus.map((f) => ({
          frame: Math.round(mapRelSec(f.t) * args.fps),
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
            frame: Math.round(mapRelSec(sp.t || 0) * args.fps),
            xPct: sp.xPct,
            yPct: sp.yPct,
            wPct: sp.wPct,
            hPct: sp.hPct,
          };
        }
        mapped.spotlights = spMap;
      }
      if (fastForwardWindows.length > 0) {
        mapped.fastForwardWindows = fastForwardWindows;
      }
    } else {
      throw new Error(`Segment '${segName}' not found in events or timestamps`);
    }
  }

  Object.assign(beat, {
    from: cursorFrame,
    frames,
    headPadSec: +headPad.toFixed(3),
    breathGapSec,
    audioStepSec: +stepSec.toFixed(4),
    durationSec: +exactDurSec.toFixed(3),
    audioDur: +audioDur.toFixed(3),
    ...mapped,
  });
  cursorFrame += stepFrames;
}

const voiceOnlyPath = path.join(args.audioDir, 'voice-only.m4a');
buildVoiceOnlyTrack(beats, args.audioDir, voiceOnlyPath);

const mixPath = path.join(args.audioDir, 'mix.m4a');
const bgmDuckedPath = path.join(args.audioDir, 'bgm-ducked-only.m4a');
const mixInfo = mixAudio({
  voicePath: voiceOnlyPath,
  bgm: args.bgm,
  outPath: mixPath,
  bgmDuckedOut: args.bgm && args.bgm !== 'none' ? bgmDuckedPath : null,
  bgmDb: args.bgmDb,
  targetLufs: -16,
});

const firstLiveBeat = beats.find((b) => b.kind === 'live');
const firstLiveSec = firstLiveBeat ? +(firstLiveBeat.from / args.fps).toFixed(2) : null;
const totalDurSec = +(cursorFrame / args.fps).toFixed(3);
const liveDurSec = +beats.filter((b) => b.kind === 'live').reduce((acc, b) => acc + b.audioStepSec, 0).toFixed(2);
const liveRatio = totalDurSec > 0 ? +(liveDurSec / totalDurSec).toFixed(3) : 0;
const estimatedWpm = totalVoiceSec > 0 ? +(totalWords / (totalVoiceSec / 60)).toFixed(1) : 0;

await writeFile(
  args.outTimeline,
  JSON.stringify(
    {
      fps: args.fps,
      frames: cursorFrame,
      durationSec: totalDurSec,
      overlapFrames,
      preset: args.preset,
      bgm: args.bgm,
      mixAudioFile: 'audio/mix.m4a',
      bgmDuckedFile: mixInfo.bgmDuckedOut ? 'audio/bgm-ducked-only.m4a' : null,
      firstLiveSec,
      liveRatio,
      totalWords,
      estimatedWpm,
      beats,
      captions,
    },
    null,
    2,
  ) + '\n',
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

console.log(
  `Retimed timeline: ${totalDurSec.toFixed(2)}s (${cursorFrame} frames, overlap=${overlapFrames}), ` +
    `${beats.length} beats, firstLive=${firstLiveSec ?? 'n/a'}s, liveRatio=${(liveRatio * 100).toFixed(0)}%, estWPM=${estimatedWpm}, bgm=${args.bgm}`,
);
