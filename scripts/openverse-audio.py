#!/usr/bin/env python3
"""
17. Openverse Audio Pipeline (https://api.openverse.org/v1/audio/)
Keyless search and download of CC0 / CC-BY sound effects, ambient beds, and music tracks.

Usage:
  python3 scripts/openverse-audio.py --query "mechanical keyboard click" --out public/audio/sfx_click.mp3
  python3 scripts/openverse-audio.py --query "ambient synth pad" --license cc0 --out public/audio/bgm_openverse.mp3
"""

import argparse
import json
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

OPENVERSE_API = "https://api.openverse.org/v1/audio/"


def search_openverse_audio(query: str, license_Filter: str = "cc0,by", max_duration: int = 180):
    params = {
        "q": query,
        "license": license_Filter,
        "page_size": 10,
    }
    url = f"{OPENVERSE_API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "demo-recorder/1.0 (Technical Presentation Engine)"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    results = data.get("results") or []
    filtered = [
        r
        for r in results
        if r.get("url") and (not r.get("duration") or int(r["duration"]) <= max_duration * 1000)
    ]
    return filtered or results


def download_audio(url: str, out_path: Path) -> bool:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".raw_dl")
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "demo-recorder/1.0 (Technical Presentation Engine)"},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        tmp_path.write_bytes(resp.read())

    # Normalize via ffmpeg to clean 48kHz stereo MP3/WAV
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(tmp_path),
            "-ar",
            "48000",
            "-ac",
            "2",
            str(out_path),
        ],
        check=True,
    )
    tmp_path.unlink(missing_ok=True)
    return out_path.exists()


def main():
    parser = argparse.ArgumentParser(description="Search & download free audio via Openverse API.")
    parser.add_argument("--query", required=True, help="Search query (e.g. 'whoosh transition', 'ambient电子')")
    parser.add_argument("--license", default="cc0,by", help="License filter (default: cc0,by)")
    parser.add_argument("--out", default="", help="Destination file path under public/audio/")
    parser.add_argument("--list-only", action="store_true", help="Print top matches as JSON without downloading")
    args = parser.parse_args()

    matches = search_openverse_audio(args.query, args.license)
    if not matches:
        print(f"[openverse] No matches found for '{args.query}'")
        return

    if args.list_only or not args.out:
        summary = [
            {
                "title": m.get("title"),
                "creator": m.get("creator"),
                "license": m.get("license"),
                "duration_ms": m.get("duration"),
                "url": m.get("url"),
            }
            for m in matches[:5]
        ]
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        if not args.out:
            return

    out_path = Path(args.out)
    for m in matches[:5]:
        audio_url = m.get("url")
        if not audio_url:
            continue
        try:
            if download_audio(audio_url, out_path):
                print(
                    f"  ✓ [openverse] Downloaded '{m.get('title')}' ({m.get('license')}) -> {out_path}"
                )
                return
        except Exception:
            continue

    raise RuntimeError(f"Failed to download any audio stream for query '{args.query}'")


if __name__ == "__main__":
    main()
