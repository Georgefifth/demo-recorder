#!/usr/bin/env python3
"""
Captions Pipeline (Stage 6b):
  Aggregates per-scene caption timings from planning/storyboard.json
  into global timeline files under public/captions/captions.json and captions.vtt.
"""

import argparse
import json
import os
from pathlib import Path


def format_vtt_time(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = max(0.0, seconds % 60)
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def main():
    parser = argparse.ArgumentParser(description="Build global synchronized captions.")
    parser.add_argument("--storyboard", default="planning/storyboard.json")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    sb_path = (root / args.storyboard).resolve() if not os.path.isabs(args.storyboard) else Path(args.storyboard)
    storyboard = json.loads(sb_path.read_text(encoding="utf-8"))

    cap_dir = root / "public" / "captions"
    cap_dir.mkdir(parents=True, exist_ok=True)

    global_cues = []
    offset = 0.0

    for scene in storyboard.get("scenes", []):
        dur = float(scene.get("duration", 4.0))
        sid = scene.get("scene_id", "scene")
        cues = scene.get("captions") or []
        if not cues and scene.get("narration"):
            cues = [
                {
                    "start": 0.15,
                    "end": max(0.5, dur - 0.15),
                    "text": scene["narration"],
                }
            ]
        for c in cues:
            global_cues.append(
                {
                    "scene_id": sid,
                    "start": round(offset + float(c["start"]), 2),
                    "end": round(min(offset + dur, offset + float(c["end"])), 2),
                    "text": c["text"],
                }
            )
        offset += dur

    json_out = cap_dir / "captions.json"
    json_out.write_text(json.dumps(global_cues, indent=2) + "\n", encoding="utf-8")

    vtt_lines = ["WEBVTT", ""]
    for idx, c in enumerate(global_cues, 1):
        vtt_lines.append(str(idx))
        vtt_lines.append(f"{format_vtt_time(c['start'])} --> {format_vtt_time(c['end'])}")
        vtt_lines.append(c["text"])
        vtt_lines.append("")

    vtt_out = cap_dir / "captions.vtt"
    vtt_out.write_text("\n".join(vtt_lines), encoding="utf-8")
    print(f"  [captions] {len(global_cues)} synchronized cues -> public/captions/captions.json & .vtt")


if __name__ == "__main__":
    main()
