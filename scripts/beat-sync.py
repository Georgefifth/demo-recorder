#!/home/yap/tools/demo-recorder/.venv/bin/python
"""
18. Librosa Beat & Onset Detector (https://github.com/librosa/librosa)
Detects BPM, beat timestamps, and onset energy peaks from an audio track so Remotion
animations, camera cuts, and pulses can snap deterministically to musical beats.

Usage:
  .venv/bin/python scripts/beat-sync.py --audio public/audio/bgm.wav --out public/audio/beats.json
"""

import argparse
import json
from pathlib import Path
import librosa
import numpy as np


def analyze_beats(audio_path: Path) -> dict:
    y, sr = librosa.load(str(audio_path), sr=22050, mono=True)
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr)

    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    onset_frames = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, backtrack=False)
    onset_times = librosa.frames_to_time(onset_frames, sr=sr)

    bpm = float(np.ndim(tempo) and np.asarray(tempo).flat[0] or tempo)
    duration = float(librosa.get_duration(y=y, sr=sr))

    return {
        "audio_file": str(audio_path),
        "duration": round(duration, 3),
        "bpm": round(bpm, 2),
        "beat_count": len(beat_times),
        "beats": [round(float(t), 3) for t in beat_times],
        "onsets": [round(float(t), 3) for t in onset_times[:120]],
    }


def main():
    parser = argparse.ArgumentParser(description="Extract BPM & beat timestamps with librosa.")
    parser.add_argument("--audio", required=True, help="Input WAV/MP3 path")
    parser.add_argument("--out", default="public/audio/beats.json", help="Output JSON path")
    args = parser.parse_args()

    audio_path = Path(args.audio)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    result = analyze_beats(audio_path)
    out_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(
        f"  ✓ [librosa] BPM={result['bpm']} · {result['beat_count']} beats detected -> {out_path}"
    )


if __name__ == "__main__":
    main()
