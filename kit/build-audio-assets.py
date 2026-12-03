#!/usr/bin/env python3
"""Generate deterministic CC0 studio SFX (48kHz stereo WAV) and ambient BGM beds (MP3).

Zero network dependencies, 100% reproducible, royalty-free.
Usage:
  python3 build-audio-assets.py [--out-dir assets/audio]
"""

import argparse
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

SR = 48000


def write_stereo_wav(path: Path, samples_lr: list[tuple[float, float]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    buf = bytearray()
    for l_val, r_val in samples_lr:
        l_clamped = max(-0.98, min(0.98, l_val))
        r_clamped = max(-0.98, min(0.98, r_val))
        buf.extend(struct.pack("<hh", int(l_clamped * 32767), int(r_clamped * 32767)))
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(buf))


def synth_click() -> list[tuple[float, float]]:
    dur = 0.032
    out = []
    for n in range(int(SR * dur)):
        t = n / SR
        env = math.exp(-t * 210.0)
        tone = (
            0.55 * math.sin(2.0 * math.pi * 1250.0 * t)
            + 0.30 * math.sin(2.0 * math.pi * 2700.0 * t)
            + 0.15 * math.sin(2.0 * math.pi * 520.0 * t)
        )
        v = env * tone * 0.42
        out.append((v, v))
    return out


def synth_stamp() -> list[tuple[float, float]]:
    dur = 0.19
    rng = random.Random(42)
    out = []
    for n in range(int(SR * dur)):
        t = n / SR
        # Warm low thud with rapid pitch drop + brief paper transient
        thud_freq = 165.0 * math.exp(-t * 22.0) + 54.0
        thud_env = math.exp(-t * 22.0) * min(1.0, t / 0.0025)
        body = math.sin(2.0 * math.pi * thud_freq * t) * thud_env * 0.58
        knock_env = math.exp(-t * 75.0) * min(1.0, t / 0.001)
        paper = (rng.uniform(-1.0, 1.0) * 0.25 + math.sin(2.0 * math.pi * 340.0 * t) * 0.35) * knock_env
        v = (body + paper) * 0.72
        out.append((v, v))
    return out


def synth_whoosh() -> list[tuple[float, float]]:
    dur = 0.24
    rng = random.Random(7)
    out = []
    lp = 0.0
    prev = 0.0
    for n in range(int(SR * dur)):
        t = n / SR
        norm = t / dur
        env = math.sin(math.pi * norm) ** 1.6
        # Band-shaped soft air sweep (avoid harsh hiss)
        noise = rng.uniform(-1.0, 1.0)
        alpha = 0.05 + 0.16 * math.sin(math.pi * norm)
        lp = lp + alpha * (noise - lp)
        hp = lp - 0.85 * prev
        prev = lp
        breath = hp * 2.2 + 0.08 * math.sin(2.0 * math.pi * (220.0 + 180.0 * norm) * t)
        v = env * breath * 0.42
        # Subtle stereo width
        pan = 0.35 * (norm - 0.5)
        out.append((v * (1.0 - pan), v * (1.0 + pan)))
    return out


def synth_chime() -> list[tuple[float, float]]:
    dur = 0.38
    out = []
    # Warm two-note fifth (C5 -> G5) soft bell
    notes = [(0.0, 523.25), (0.075, 783.99)]
    for n in range(int(SR * dur)):
        t = n / SR
        v = 0.0
        for t0, freq in notes:
            if t >= t0:
                dt = t - t0
                env = math.exp(-dt * 11.5) * min(1.0, dt / 0.004)
                v += env * (
                    0.68 * math.sin(2.0 * math.pi * freq * dt)
                    + 0.22 * math.sin(2.0 * math.pi * (freq * 2.0) * dt) * math.exp(-dt * 18.0)
                )
        v *= 0.36
        out.append((v * 0.96, v * 1.0))
    return out


def synth_alert() -> list[tuple[float, float]]:
    dur = 0.22
    out = []
    pulses = [(0.0, 660.0), (0.095, 587.33)]
    for n in range(int(SR * dur)):
        t = n / SR
        v = 0.0
        for t0, freq in pulses:
            dt = t - t0
            if 0.0 <= dt <= 0.075:
                env = math.sin(math.pi * dt / 0.075) ** 0.7 * math.exp(-dt * 12.0)
                v += env * (
                    0.72 * math.sin(2.0 * math.pi * freq * dt)
                    + 0.18 * math.sin(2.0 * math.pi * freq * 1.5 * dt)
                )
        v *= 0.38
        out.append((v, v))
    return out


def synth_bgm_bed(style: str, duration: float = 40.0) -> list[tuple[float, float]]:
    """Generate a warm, low-presence, seamlessly loopable ambient bed."""
    # Harmonics tuned cleanly with integer-cycle ratios over 40s for click-free looping
    if style == "editorial":
        # Warm Fmaj9 -> Dm9 gentle Rhodes/pad feel (gentle 10s chord cycle)
        chords = [
            [174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj9
            [146.83, 220.00, 261.63, 329.63, 349.23],  # Dm9
            [196.00, 246.94, 293.66, 349.23, 440.00],  # G9sus4/soft
            [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
        ]
        pulse_hz = 1.5  # soft 90 BPM gentle shimmer
        warmth = 0.20
    elif style == "tech":
        # Clean Am9 -> Fmaj7 -> Em7 -> Dm9 crisp minimal synth
        chords = [
            [110.00, 164.81, 220.00, 246.94, 329.63],
            [174.61, 220.00, 261.63, 329.63, 392.00],
            [164.81, 196.00, 246.94, 293.66, 329.63],
            [146.83, 220.00, 261.63, 293.66, 349.23],
        ]
        pulse_hz = 2.0  # 120 BPM subtle pulse
        warmth = 0.16
    else:  # clinical
        # Calm Csus2 -> Gsus4 airy pad
        chords = [
            [130.81, 196.00, 261.63, 293.66, 392.00],
            [130.81, 196.00, 261.63, 293.66, 392.00],
            [98.00, 196.00, 261.63, 293.66, 349.23],
            [98.00, 196.00, 246.94, 293.66, 392.00],
        ]
        pulse_hz = 1.0
        warmth = 0.14

    total = int(SR * duration)
    chord_len = duration / len(chords)
    out = []
    for n in range(total):
        t = n / SR
        c_pos = t / chord_len
        idx = int(c_pos) % len(chords)
        nxt = (idx + 1) % len(chords)
        frac = c_pos - int(c_pos)
        # Smooth 1.5s crossfade at end of each chord bar
        xfade = max(0.0, (frac - 0.85) / 0.15)
        xfade = 0.5 - 0.5 * math.cos(math.pi * xfade)

        cur_freqs = chords[idx]
        nxt_freqs = chords[nxt]

        l_acc = 0.0
        r_acc = 0.0
        for i, (f1, f2) in enumerate(zip(cur_freqs, nxt_freqs)):
            w1 = 1.0 - xfade
            w2 = xfade
            # Very soft sine + tiny 2nd harmonic warmth
            s1 = math.sin(2.0 * math.pi * f1 * t + i * 0.4) + warmth * 0.25 * math.sin(4.0 * math.pi * f1 * t)
            s2 = math.sin(2.0 * math.pi * f2 * t + i * 0.4) + warmth * 0.25 * math.sin(4.0 * math.pi * f2 * t)
            sig = (w1 * s1 + w2 * s2) * (0.28 if i == 0 else 0.17)
            pan = ((i % 3) - 1) * 0.18
            l_acc += sig * (1.0 - pan)
            r_acc += sig * (1.0 + pan)

        # Gentle breathing LFO + subtle rhythmic pulse
        breath = 0.78 + 0.22 * math.sin(2.0 * math.pi * (pulse_hz / 4.0) * t)
        # Soft loop-boundary dip (0.3s) so loop seams are inaudible
        edge = 1.0
        if t < 0.3:
            edge = t / 0.3
        elif duration - t < 0.3:
            edge = (duration - t) / 0.3

        gain = 0.24 * breath * edge
        out.append((l_acc * gain, r_acc * gain))
    return out


def wav_to_mp3(wav_path: Path, mp3_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-af",
            "lowpass=f=3600",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "128k",
            str(mp3_path),
        ],
        check=True,
    )


def main() -> int:
    ap = argparse.ArgumentParser(description="Build deterministic CC0 SFX and BGM assets.")
    ap.add_argument("--out-dir", default=str(Path(__file__).resolve().parent / "assets" / "audio"))
    args = ap.parse_args()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    sfx_specs = {
        "sfx-click.wav": synth_click,
        "sfx-stamp.wav": synth_stamp,
        "sfx-whoosh.wav": synth_whoosh,
        "sfx-chime.wav": synth_chime,
        "sfx-alert.wav": synth_alert,
    }
    for name, fn in sfx_specs.items():
        p = out_dir / name
        write_stereo_wav(p, fn())
        print(f"wrote {p}")

    for style in ("editorial", "tech", "clinical"):
        wav_tmp = out_dir / f".tmp-bgm-{style}.wav"
        mp3_out = out_dir / f"bgm-{style}.mp3"
        write_stereo_wav(wav_tmp, synth_bgm_bed(style, duration=40.0))
        wav_to_mp3(wav_tmp, mp3_out)
        wav_tmp.unlink(missing_ok=True)
        print(f"wrote {mp3_out}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
