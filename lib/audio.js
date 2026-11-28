"use strict";

// Procedural audio, Foley SFX & Multi-Style BGM Synthesizer (zero external asset files).
// Synthesizes 48kHz mono 16-bit PCM WAV tracks for:
//   - UI Foley SFX (tactile mouse clicks, mechanical keystrokes, transition whooshes)
//   - 4 distinct BGM styles matched to visual presets:
//       * "cyber-pulse"   (terminal, dark-premium)
//       * "warm-keys"     (editorial, playful, luxury)
//       * "crisp-minimal" (swiss, neo-brutal)
//       * "ambient"       (default warm harmonic pad)

const fs = require("fs");

const SR = 48000;

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);     // PCM chunk size
  buf.writeUInt16LE(1, 20);      // PCM format
  buf.writeUInt16LE(1, 22);      // Mono
  buf.writeUInt32LE(SR, 24);     // Sample rate
  buf.writeUInt32LE(SR * 2, 28); // Byte rate
  buf.writeUInt16LE(2, 32);      // Block align
  buf.writeUInt16LE(16, 34);     // Bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
  return filePath;
}

// Add a crisp, quiet macOS-like mouse click at time `tSec`
function mixClick(buf, tSec, gain = 0.16) {
  const start = Math.floor(tSec * SR);
  const dur = Math.floor(0.022 * SR);
  for (let i = 0; i < dur && start + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 240);
    const body = Math.sin(2 * Math.PI * (1450 - t * 32000) * t);
    const snap = (Math.sin(i * 12.9898) * 0.4) * Math.exp(-t * 420);
    buf[start + i] += (body * 0.75 + snap * 0.25) * env * gain;
  }
}

// Add a soft, low-profile mechanical keystroke ("thock") at time `tSec`
function mixKey(buf, tSec, pitchVar = 1.0, gain = 0.11) {
  const start = Math.floor(tSec * SR);
  const dur = Math.floor(0.028 * SR);
  for (let i = 0; i < dur && start + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 195);
    const thock = Math.sin(2 * Math.PI * (340 * pitchVar) * t) * 0.65
                + Math.sin(2 * Math.PI * (880 * pitchVar) * t) * 0.35;
    const click = Math.sin(i * 43.12) * Math.exp(-t * 500) * 0.25;
    buf[start + i] += (thock + click) * env * gain;
  }
}

// Add a gentle airy transition whoosh at time `tSec`
function mixWhoosh(buf, tSec, gain = 0.08) {
  const start = Math.floor(tSec * SR);
  const dur = Math.floor(0.28 * SR);
  let lp = 0;
  for (let i = 0; i < dur && start + i < buf.length; i++) {
    const u = i / dur;
    const env = Math.sin(Math.PI * u) * Math.sin(Math.PI * u);
    const white = Math.sin(i * 12.9898 + Math.cos(i * 4.1415)) * 0.8;
    const alpha = 0.04 + 0.12 * Math.sin(Math.PI * u);
    lp = lp + alpha * (white - lp);
    const sub = Math.sin(2 * Math.PI * (90 + 60 * u) * (i / SR)) * 0.35;
    buf[start + i] += (lp * 0.65 + sub) * env * gain;
  }
}

// Build a scene-length Foley SFX track from logged capture events
function buildSceneSfxWav(outFile, durationSec, sfxEvents = []) {
  const totalSamples = Math.max(1, Math.ceil(durationSec * SR));
  const buf = new Float32Array(totalSamples);

  for (const ev of sfxEvents) {
    if (!ev || typeof ev.t !== "number" || ev.t < 0 || ev.t >= durationSec) continue;
    if (ev.type === "click") {
      mixClick(buf, ev.t);
    } else if (ev.type === "type") {
      if (Array.isArray(ev.keyTimes) && ev.keyTimes.length > 0) {
        ev.keyTimes.forEach((tKey, k) => {
          if (tKey >= 0 && tKey < durationSec - 0.03) {
            const pv = 0.93 + (Math.abs(Math.cos(k * 7.3)) * 0.14);
            mixKey(buf, tKey, pv);
          }
        });
      } else {
        const count = ev.chars || 8;
        const stepSec = Math.max(0.045, (ev.delay || 55) / 1000);
        for (let k = 0; k < count; k++) {
          const jitter = ((Math.sin(k * 19.1) * 0.5 + 0.5) - 0.5) * 0.012;
          const tKey = ev.t + k * stepSec + jitter;
          if (tKey < durationSec - 0.03) {
            const pv = 0.94 + (Math.abs(Math.cos(k * 7.3)) * 0.12);
            mixKey(buf, tKey, pv);
          }
        }
      }
    } else if (ev.type === "whoosh") {
      mixWhoosh(buf, ev.t);
    }
  }

  return writeWav(outFile, buf);
}

function presetToBgmStyle(preset) {
  switch (preset) {
    case "terminal":
    case "dark-premium":
      return "cyber-pulse";
    case "editorial":
    case "playful":
    case "luxury":
      return "warm-keys";
    case "swiss":
    case "neo-brutal":
      return "crisp-minimal";
    default:
      return "ambient";
  }
}

// Synthesize a non-intrusive background music bed in one of 4 styles
function buildAmbientBedWav(outFile, durationSec, style = "ambient") {
  const totalSamples = Math.max(1, Math.ceil(durationSec * SR));
  const buf = new Float32Array(totalSamples);

  const fade = (t) => {
    const fi = Math.min(1, t / 1.2);
    const fo = Math.min(1, Math.max(0, (durationSec - t) / 1.5));
    return fi * fo;
  };

  if (style === "cyber-pulse") {
    // 115 BPM deep electronic pulse + filtered arpeggio (A minor 9th)
    const stepDur = 60 / 115 / 2; // 8th notes (~0.26s)
    const arp = [110.0, 164.81, 220.0, 246.94, 261.63, 246.94, 220.0, 164.81];
    for (let i = 0; i < totalSamples; i++) {
      const t = i / SR;
      const stepIdx = Math.floor(t / stepDur);
      const localT = t - stepIdx * stepDur;
      const noteFreq = arp[stepIdx % arp.length];
      const pluckEnv = Math.exp(-localT * 11);
      const pluck = (Math.sin(2 * Math.PI * noteFreq * t) * 0.7 +
                     Math.sin(2 * Math.PI * noteFreq * 2 * t) * 0.3 * Math.exp(-localT * 22)) * pluckEnv;
      const subDrone = Math.sin(2 * Math.PI * 55.0 * t) * (0.45 + 0.15 * Math.sin(2 * Math.PI * 0.25 * t));
      buf[i] = (pluck * 0.55 + subDrone * 0.45) * fade(t) * 0.075;
    }
  } else if (style === "warm-keys") {
    // Warm Rhodes-like electric piano progression (4s per chord: Fmaj7 -> Em7 -> Dm7 -> Cmaj9)
    const chords = [
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [164.81, 196.00, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.00, 261.63], // Dm7
      [130.81, 164.81, 196.00, 246.94], // Cmaj7
    ];
    const barDur = 3.6;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / SR;
      const barIdx = Math.floor(t / barDur);
      const localT = t - barIdx * barDur;
      const chord = chords[barIdx % chords.length];
      const env = Math.min(1, localT / 0.04) * Math.exp(-localT * 0.55);
      const tremolo = 0.88 + 0.12 * Math.sin(2 * Math.PI * 4.2 * t);
      let s = 0;
      for (let k = 0; k < chord.length; k++) {
        const f = chord[k];
        // Fundamental + gentle bell overtone at attack
        const tine = Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-localT * 14) * 0.08;
        s += (Math.sin(2 * Math.PI * f * t) + tine) * (0.32 - k * 0.04);
      }
      buf[i] = s * env * tremolo * fade(t) * 0.085;
    }
  } else if (style === "crisp-minimal") {
    // 120 BPM clean glass marimba harmonic groove
    const stepDur = 60 / 120 / 2; // 0.25s 8th notes
    const pattern = [261.63, 392.00, 329.63, 523.25, 293.66, 392.00, 329.63, 493.88];
    for (let i = 0; i < totalSamples; i++) {
      const t = i / SR;
      const stepIdx = Math.floor(t / stepDur);
      const localT = t - stepIdx * stepDur;
      const f = pattern[stepIdx % pattern.length];
      const env = Math.exp(-localT * 14);
      const marimba = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-localT * 35)) * env;
      // Soft muted heartbeat pulse every 2 steps (0.5s)
      const beatT = t % 0.5;
      const pulse = Math.sin(2 * Math.PI * (85 - beatT * 60) * beatT) * Math.exp(-beatT * 24) * 0.35;
      buf[i] = (marimba * 0.65 + pulse * 0.35) * fade(t) * 0.075;
    }
  } else {
    // Classic smooth evolving Cmaj9 warm pad
    const freqs = [130.81, 196.00, 246.94, 293.66];
    const amps  = [0.35,   0.28,   0.20,   0.17];
    for (let i = 0; i < totalSamples; i++) {
      const t = i / SR;
      const slowMod = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.12 * t);
      let s = 0;
      for (let f = 0; f < freqs.length; f++) {
        const detune = 1 + Math.sin(2 * Math.PI * (0.05 + f * 0.02) * t) * 0.0015;
        s += Math.sin(2 * Math.PI * freqs[f] * detune * t) * amps[f];
      }
      buf[i] = s * slowMod * fade(t) * 0.065;
    }
  }

  return writeWav(outFile, buf);
}

module.exports = { buildSceneSfxWav, buildAmbientBedWav, presetToBgmStyle };
