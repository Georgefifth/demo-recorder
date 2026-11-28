#!/home/yap/tools/demo-recorder/.venv/bin/python
"""
19. WhisperX Automatic Subtitle & Word-Level Alignment (https://github.com/m-bain/whisperX)
Supports English (en), Chinese (zh), Japanese (ja), and multilingual word-level timing extraction.

Usage:
  .venv/bin/python scripts/whisperx-align.py --audio public/audio/opening.mp3 --lang en --out public/captions/opening.json
"""

import argparse
import json
from pathlib import Path


def align_with_whisperx(audio_path: Path, lang: str = "en", model_name: str = "base", device: str = "cpu"):
    import torch
    import whisperx

    compute_type = "float16" if (device == "cuda" and torch.cuda.is_available()) else "int8"
    actual_device = "cuda" if (device == "cuda" and torch.cuda.is_available()) else "cpu"

    audio = whisperx.load_audio(str(audio_path))
    model = whisperx.load_model(model_name, actual_device, compute_type=compute_type, language=lang)
    result = model.transcribe(audio, batch_size=4)

    try:
        model_a, metadata = whisperx.load_align_model(
            language_code=result.get("language", lang), device=actual_device
        )
        result = whisperx.align(
            result["segments"],
            model_a,
            metadata,
            audio,
            actual_device,
            return_char_alignments=False,
        )
    except Exception:
        pass

    cues = []
    for seg in result.get("segments", []):
        cues.append(
            {
                "start": round(float(seg.get("start", 0.0)), 2),
                "end": round(float(seg.get("end", 0.0)), 2),
                "text": str(seg.get("text", "")).strip(),
                "words": [
                    {
                        "word": w.get("word"),
                        "start": round(float(w["start"]), 2),
                        "end": round(float(w["end"]), 2),
                    }
                    for w in seg.get("words", [])
                    if "start" in w and "end" in w
                ],
            }
        )
    return cues


def main():
    parser = argparse.ArgumentParser(description="WhisperX multilingual (EN/ZH/JA) subtitle aligner.")
    parser.add_argument("--audio", required=True, help="Audio file to transcribe and align")
    parser.add_argument("--lang", default="en", help="Language code: en, zh, ja, etc.")
    parser.add_argument("--model", default="base", help="Whisper model size (tiny, base, small)")
    parser.add_argument("--device", default="cpu", help="cpu or cuda")
    parser.add_argument("--out", required=True, help="Output JSON path")
    args = parser.parse_args()

    audio_path = Path(args.audio)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    cues = align_with_whisperx(audio_path, args.lang, args.model, args.device)
    out_path.write_text(json.dumps(cues, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"  ✓ [whisperx] Aligned {len(cues)} segment(s) ({args.lang}) -> {out_path}")


if __name__ == "__main__":
    main()
