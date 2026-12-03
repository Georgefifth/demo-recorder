#!/usr/bin/env node
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_AUDIO_DIR = path.join(__dirname, 'assets', 'audio');

export function resolveBgmPath(bgmArg) {
  if (!bgmArg || bgmArg === 'none') return null;
  const presets = new Set(['editorial', 'tech', 'clinical']);
  if (presets.has(bgmArg)) {
    const p = path.join(ASSETS_AUDIO_DIR, `bgm-${bgmArg}.mp3`);
    if (!existsSync(p)) throw new Error(`Built-in BGM preset '${bgmArg}' missing at ${p}`);
    return p;
  }
  const abs = path.resolve(bgmArg);
  if (!existsSync(abs)) throw new Error(`BGM file not found: ${abs}`);
  return abs;
}

export function ffprobeDuration(file) {
  return Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }).trim(),
  );
}

export function mixAudio({
  voicePath,
  bgm = 'editorial',
  outPath,
  bgmDuckedOut = null,
  bgmDb = -17,
  duckRatio = 8,
  targetLufs = -16,
}) {
  const voiceAbs = path.resolve(voicePath);
  if (!existsSync(voiceAbs)) throw new Error(`Voice track not found: ${voiceAbs}`);
  const outAbs = path.resolve(outPath);
  const bgmPath = resolveBgmPath(bgm);
  const dur = ffprobeDuration(voiceAbs);
  if (!Number.isFinite(dur) || dur <= 0) throw new Error(`Invalid voice track duration for ${voiceAbs}`);

  if (!bgmPath) {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        voiceAbs,
        '-af',
        `aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`,
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        outAbs,
      ],
      { stdio: 'pipe' },
    );
    return { outPath: outAbs, bgmDuckedOut: null, bgmUsed: null, durationSec: dur };
  }

  const duckOutAbs = bgmDuckedOut ? path.resolve(bgmDuckedOut) : null;
  const fadeOutStart = Math.max(0, dur - 1.2);
  const bgmGain = Number.isFinite(Number(bgmDb)) ? Number(bgmDb) : -17;
  const ratio = Math.min(20, Math.max(1, Number(duckRatio) || 8));

  const fcParts = [
    '[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vo_sc][vo_mix]',
    `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,atrim=0:${dur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${bgmGain}dB,afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=1.2[bgm_pre]`,
    `[bgm_pre][vo_sc]sidechaincompress=threshold=0.015:ratio=${ratio}:attack=25:release=320:makeup=1[bgm_duck_raw]`,
  ];

  const args = ['-y', '-loglevel', 'error', '-i', voiceAbs, '-stream_loop', '-1', '-i', bgmPath];
  if (duckOutAbs) {
    fcParts.push('[bgm_duck_raw]asplit=2[bgm_duck_mix][bgm_duck_out]');
    fcParts.push(`[vo_mix][bgm_duck_mix]amix=inputs=2:duration=first:normalize=0,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[mix_out]`);
    args.push('-filter_complex', fcParts.join(';'));
    args.push('-map', '[mix_out]', '-c:a', 'aac', '-b:a', '192k', outAbs);
    args.push('-map', '[bgm_duck_out]', '-c:a', 'aac', '-b:a', '128k', duckOutAbs);
  } else {
    fcParts.push(`[vo_mix][bgm_duck_raw]amix=inputs=2:duration=first:normalize=0,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[mix_out]`);
    args.push('-filter_complex', fcParts.join(';'));
    args.push('-map', '[mix_out]', '-c:a', 'aac', '-b:a', '192k', outAbs);
  }

  execFileSync('ffmpeg', args, { stdio: 'pipe' });
  return { outPath: outAbs, bgmDuckedOut: duckOutAbs, bgmUsed: bgmPath, durationSec: dur };
}

function parseArgs(argv) {
  const args = { bgm: 'editorial', bgmDb: -17, duckRatio: 8, lufs: -16, bgmDuckedOut: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--voice') args.voice = next();
    else if (a === '--bgm') args.bgm = next();
    else if (a === '--out') args.out = next();
    else if (a === '--bgm-ducked-out') args.bgmDuckedOut = next();
    else if (a === '--bgm-db') args.bgmDb = Number(next());
    else if (a === '--duck-ratio') args.duckRatio = Number(next());
    else if (a === '--lufs') args.lufs = Number(next());
  }
  if (!args.voice || !args.out) {
    console.error('usage: audio-mix.mjs --voice <voice-only.m4a> --out <mix.m4a> [--bgm editorial|tech|clinical|path|none] [--bgm-ducked-out <bgm-ducked.m4a>] [--bgm-db -17] [--lufs -16]');
    process.exit(2);
  }
  return args;
}

if (path.resolve(process.argv[1] || '') === path.resolve(fileURLToPath(import.meta.url))) {
  const args = parseArgs(process.argv.slice(2));
  const res = mixAudio({
    voicePath: args.voice,
    bgm: args.bgm,
    outPath: args.out,
    bgmDuckedOut: args.bgmDuckedOut,
    bgmDb: args.bgmDb,
    duckRatio: args.duckRatio,
    targetLufs: args.lufs,
  });
  console.log(JSON.stringify(res, null, 2));
}
