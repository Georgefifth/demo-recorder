#!/usr/bin/env python3
"""Generate Edge TTS MP3s (trailing silence trimmed), SRT captions, and tactile click.wav.

Usage:
  python3 tts-prep.py --beats beats.json --out-dir public/audio [--voice en-US-ChristopherNeural] [--rate +4%]
"""

import argparse
import json
import math
import re
import struct
import subprocess
import sys
import wave
from pathlib import Path


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def normalize_to_srt(raw_sub: Path, srt_out: Path) -> None:
    text = raw_sub.read_text(encoding="utf-8").strip()
    if text.startswith("WEBVTT"):
        blocks = re.split(r"\r?\n\r?\n+", text)
        cues = []
        idx = 1
        for block in blocks[1:]:
            lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
            if not lines:
                continue
            if "-->" not in lines[0] and len(lines) > 1 and "-->" in lines[1]:
                lines = lines[1:]
            if "-->" not in lines[0]:
                continue
            timing = re.sub(r"(\d{2}:\d{2}:\d{2})\.(\d{3})", r"\1,\2", lines[0])
            if timing.count(":") == 2:
                timing = re.sub(r"(?<!\d:)(\b\d{2}:\d{2}),(\d{3})", r"00:\1,\2", timing)
            body = " ".join(lines[1:]).strip()
            if body:
                cues.append(f"{idx}\n{timing}\n{body}\n")
                idx += 1
        srt_out.write_text("\n".join(cues), encoding="utf-8")
    else:
        srt_out.write_text((text + "\n") if text else "", encoding="utf-8")


def trim_trailing_silence(mp3_path: Path) -> None:
    """Trim trailing Edge TTS silence while preserving leading subtitle timestamps."""
    tmp = mp3_path.with_suffix(".trimmed.mp3")
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(mp3_path),
            "-af",
            "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse",
            "-c:a",
            "libmp3lame",
            "-q:a",
            "2",
            str(tmp),
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode == 0 and tmp.exists():
        tmp.replace(mp3_path)


def synthesize_click_wav(out_path: Path) -> None:
    sample_rate = 48000
    duration = 0.032
    total_samples = int(sample_rate * duration)
    with wave.open(str(out_path), "w") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        buf = bytearray()
        for n in range(total_samples):
            t = n / sample_rate
            env = math.exp(-t * 210.0)
            tone = (
                0.55 * math.sin(2.0 * math.pi * 1250.0 * t)
                + 0.30 * math.sin(2.0 * math.pi * 2700.0 * t)
                + 0.15 * math.sin(2.0 * math.pi * 520.0 * t)
            )
            val = max(-1.0, min(1.0, env * tone * 0.42))
            s = int(val * 32767)
            buf.extend(struct.pack("<hh", s, s))
        wf.writeframes(bytes(buf))


def synth_one(text: str, mp3_path: Path, srt_path: Path, voice: str, rate: str) -> None:
    raw_sub = srt_path.with_suffix(".raw.sub")
    last_err = ""
    for _ in range(2):
        res = subprocess.run(
            [
                "edge-tts",
                "--voice",
                voice,
                f"--rate={rate}",
                "--text",
                text,
                "--write-media",
                str(mp3_path),
                "--write-subtitles",
                str(raw_sub),
                "--no-progress",
            ],
            capture_output=True,
            text=True,
        )
        if res.returncode == 0 and mp3_path.exists() and raw_sub.exists():
            normalize_to_srt(raw_sub, srt_path)
            raw_sub.unlink(missing_ok=True)
            trim_trailing_silence(mp3_path)
            return
        last_err = res.stderr or res.stdout
    raise RuntimeError(f"edge-tts failed for voice={voice}: {last_err}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Prepare trimmed TTS voiceover + SRT + click.wav.")
    ap.add_argument("--beats", required=True, help="Input beats JSON array")
    ap.add_argument("--out-dir", required=True, help="Audio output directory (e.g. public/audio)")
    ap.add_argument("--out-beats", help="Output prepared beats JSON (default: <beats-stem>.prepared.json)")
    ap.add_argument("--voice", default="en-US-ChristopherNeural", help="Consistent Edge TTS voice")
    ap.add_argument("--rate", default="+4%", help="TTS speaking rate")
    args = ap.parse_args()

    beats_path = Path(args.beats).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    out_beats = Path(args.out_beats).resolve() if args.out_beats else beats_path.with_name(f"{beats_path.stem}.prepared.json")

    beats = json.loads(beats_path.read_text(encoding="utf-8"))
    synthesize_click_wav(out_dir / "click.wav")

    prepared = []
    for beat in beats:
        item = dict(beat)
        vo = (item.get("vo") or "").strip()
        if vo:
            voice = item.get("voice") or args.voice
            mp3 = out_dir / f"{item['id']}.mp3"
            srt = out_dir / f"{item['id']}.srt"
            synth_one(vo, mp3, srt, voice, args.rate)
            dur = probe_duration(mp3)
            item["audioDuration"] = round(dur, 4)
            item["voice"] = voice
            print(f"  {item['id']:12s}: {dur:5.2f}s ({voice})")
        else:
            item["audioDuration"] = 0.0
        prepared.append(item)

    out_beats.write_text(json.dumps(prepared, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out_beats}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
