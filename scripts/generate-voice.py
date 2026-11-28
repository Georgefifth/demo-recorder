#!/usr/bin/env python3
"""
Voice Pipeline (Stage 6):
  planning/storyboard.json
    -> Sentence segmentation
    -> GPT-SoVITS v2ProPlus (http://127.0.0.1:9880/tts) with automatic fallback to edge-tts
    -> Individual audio files under public/audio/<scene_id>.mp3 (or .wav)
    -> Audio duration analysis via ffprobe
    -> Optional storyboard timing adjustment + per-scene caption cues
"""

import argparse
import json
import os
import re
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

PRESET_VOICES = {
    "dark-premium": "en-US-AndrewMultilingualNeural",
    "terminal": "en-US-BrianMultilingualNeural",
    "editorial": "en-US-AvaMultilingualNeural",
    "swiss": "en-GB-RyanNeural",
    "playful": "en-US-EmmaMultilingualNeural",
    "neo-brutal": "en-US-AriaNeural",
    "luxury": "en-GB-SoniaNeural",
}


def probe_duration(file_path: Path) -> float:
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "quiet",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                str(file_path),
            ],
            text=True,
        ).strip()
        return float(out)
    except Exception:
        return 0.0


def try_gpt_sovits(text: str, out_wav: Path, api_url: str, ref_audio: str) -> bool:
    """Attempt synthesis against local GPT-SoVITS v2ProPlus API (api_v2.py)."""
    if not ref_audio or not os.path.exists(ref_audio):
        return False
    params = {
        "text": text,
        "text_lang": "en",
        "ref_audio_path": ref_audio,
        "prompt_lang": "en",
        "media_type": "wav",
        "streaming_mode": "false",
    }
    url = f"{api_url.rstrip('/')}/tts?{urllib.parse.urlencode(params)}"
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status == 200:
                out_wav.write_bytes(resp.read())
                return out_wav.exists() and out_wav.stat().st_size > 256
    except Exception:
        return False
    return False


def run_edge_tts(text: str, out_mp3: Path, out_vtt: Path, voice: str, rate: str = "-2%") -> bool:
    # Strip single-quote highlight markers so TTS reads cleanly
    clean_text = re.sub(r"'([^']+)'", r"\1", text).strip()
    raw_mp3 = out_mp3.with_suffix(".raw.mp3")
    cmd = [
        "edge-tts",
        f"--voice={voice}",
        f"--rate={rate}",
        f"--text={clean_text}",
        f"--write-media={out_mp3.with_suffix('.raw.mp3')}",
        f"--write-subtitles={out_vtt}",
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    # Trim only excessive leading dead air while preserving natural sentence cadence
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(raw_mp3),
            "-af",
            "silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB",
            str(out_mp3),
        ],
        check=True,
    )
    raw_mp3.unlink(missing_ok=True)
    return out_mp3.exists()


def parse_vtt(vtt_path: Path, raw_narration: str, max_dur: float, time_scale: float = 1.0):
    if not vtt_path.exists():
        return [{"start": 0.12, "end": max(0.5, max_dur - 0.1), "text": raw_narration}]
    content = vtt_path.read_text(encoding="utf-8").strip()
    blocks = re.split(r"\r?\n\r?\n", content)

    def to_sec(ts: str) -> float:
        m = re.search(r"(\d+):(\d+):(\d+)[,.](\d+)", ts)
        if not m:
            return 0.0
        return (int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3]) + int(m[4]) / 1000.0) * time_scale

    cues = []
    for b in blocks:
        lines = [ln.strip() for ln in b.splitlines() if ln.strip()]
        idx = next((i for i, ln in enumerate(lines) if "-->" in ln), -1)
        if idx == -1:
            continue
        t0_str, t1_str = lines[idx].split("-->")
        start = round(to_sec(t0_str), 2)
        end = round(min(max_dur, to_sec(t1_str) + 0.08), 2)
        txt = " ".join(lines[idx + 1 :]).strip()
        if txt and end > start + 0.15:
            cues.append({"start": start, "end": end, "text": txt})

    # If single cue, preserve original single-quote highlight markers from raw_narration
    if len(cues) == 1 and "'" in raw_narration:
        cues[0]["text"] = raw_narration
    return cues or [{"start": 0.12, "end": max(0.5, max_dur - 0.1), "text": raw_narration}]


def main():
    parser = argparse.ArgumentParser(description="Generate per-scene narration audio & timing.")
    parser.add_argument("--storyboard", default="planning/storyboard.json")
    parser.add_argument("--voice", default="auto")
    parser.add_argument("--rate", default="-2%")
    parser.add_argument("--sovits-url", default=os.environ.get("GPT_SOVITS_URL", "http://127.0.0.1:9880"))
    parser.add_argument("--sovits-ref", default=os.environ.get("GPT_SOVITS_REF_AUDIO", ""))
    parser.add_argument("--tail-pad", type=float, default=1.6, help="Breathing room (seconds) after narration ends before scene switch")
    parser.add_argument("--lock-duration", action="store_true", help="Do not auto-extend scene duration to fit natural audio + tail pad")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    sb_path = (root / args.storyboard).resolve() if not os.path.isabs(args.storyboard) else Path(args.storyboard)
    storyboard = json.loads(sb_path.read_text(encoding="utf-8"))

    preset = storyboard.get("preset", "dark-premium")
    voice = storyboard.get("voice") or (
        PRESET_VOICES.get(preset, "en-US-AndrewMultilingualNeural")
        if args.voice == "auto"
        else args.voice
    )

    audio_dir = root / "public" / "audio"
    cap_dir = root / "public" / "captions"
    audio_dir.mkdir(parents=True, exist_ok=True)
    cap_dir.mkdir(parents=True, exist_ok=True)

    sb_stem = re.sub(r"(-storyboard)?(\.resolved)?$", "", sb_path.stem)
    prefix = "" if sb_stem in ("storyboard", "") else f"{sb_stem}_"

    updated = False
    for idx, scene in enumerate(storyboard.get("scenes", [])):
        sid = scene.get("scene_id", f"scene-{idx:02d}")
        file_stem = f"{prefix}{sid}"
        narration = (scene.get("narration") or "").strip()
        if not narration:
            continue

        wav_path = audio_dir / f"{file_stem}.wav"
        mp3_path = audio_dir / f"{file_stem}.mp3"
        vtt_path = cap_dir / f"{file_stem}.vtt"
        cue_json_path = cap_dir / f"{file_stem}.json"

        used_engine = "edge-tts"
        out_media = mp3_path
        rel_audio = f"audio/{file_stem}.mp3"

        if try_gpt_sovits(narration, wav_path, args.sovits_url, args.sovits_ref):
            used_engine = "gpt-sovits"
            out_media = wav_path
            rel_audio = f"audio/{file_stem}.wav"
        else:
            run_edge_tts(narration, mp3_path, vtt_path, voice, args.rate)

        dur = probe_duration(out_media)
        old_scene_dur = float(scene.get("duration", 4.0))
        scene_dur = old_scene_dur
        min_needed_dur = round(dur + args.tail_pad, 2)

        if not args.lock_duration and min_needed_dur > scene_dur:
            # Automatically extend scene duration so speech is never rushed and viewers get digest time!
            scale_ratio = min_needed_dur / max(1.0, old_scene_dur)
            scene["duration"] = min_needed_dur
            scene_dur = min_needed_dur
            # Proportionally scale timed animations so callouts stay aligned across the expanded scene
            for anim in scene.get("animations") or []:
                anim["start"] = round(float(anim.get("start", 0)) * scale_ratio, 2)
                anim["duration"] = round(float(anim.get("duration", 2)) * scale_ratio, 2)

        cues = parse_vtt(vtt_path, narration, scene_dur, 1.0)
        cue_json_path.write_text(json.dumps(cues, indent=2), encoding="utf-8")

        scene["audio_file"] = rel_audio
        scene["captions"] = cues
        updated = True
        print(f"  [voice:{used_engine}] {sid}: {dur:.2f}s audio / {scene_dur:.2f}s scene -> public/{rel_audio}")

    if updated:
        sb_path.write_text(json.dumps(storyboard, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
