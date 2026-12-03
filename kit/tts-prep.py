#!/usr/bin/env python3
"""Multi-provider TTS narration generator with hash cache, credit circuit breaker, and built-in SFX pack.

Default provider routing chain: vultr -> alibaba -> edge-tts
- Prioritizes paid credits when API keys are configured, with SHA-256 disk caching so
  visual re-renders never double-bill.
- Detects 401/402/403/429 and quota/credit exhaustion errors immediately (zero retries),
  records structured diagnostics to provider-errors.json, and either falls back to the
  next provider (--on-exhausted fallback) or exits with code 42 (--on-exhausted pause)
  so keys/providers can be swapped and resumed from cache.

Usage:
  python3 tts-prep.py --beats beats.json --out-dir public/audio \
    [--providers vultr,alibaba,edge-tts] [--on-exhausted fallback|pause]
"""

import argparse
import base64
from datetime import datetime, timezone
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

QUOTA_PAT = re.compile(
    r"insufficient|quota|credit|balance|billing|limit.?exceeded|exhausted|arrearage|payment.?required|rate.?limit",
    re.I,
)
ASSETS_AUDIO_DIR = Path(__file__).resolve().parent / "assets" / "audio"
EXIT_QUOTA_PAUSED = 42


class ProviderExhaustedError(RuntimeError):
    def __init__(self, provider: str, status_code: int | None, message: str):
        super().__init__(message)
        self.provider = provider
        self.status_code = status_code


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


def parse_rate_multiplier(rate_str: str) -> float:
    m = re.match(r"^\s*([+-]?\d+(?:\.\d+)?)%\s*$", rate_str or "")
    if m:
        return max(0.65, min(1.6, 1.0 + float(m.group(1)) / 100.0))
    try:
        v = float(rate_str)
        return max(0.65, min(1.6, v))
    except Exception:
        return 1.08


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


def fmt_srt_time(ms_total: int) -> str:
    ms = max(0, int(round(ms_total)))
    h, ms = divmod(ms, 3600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_proportional_srt(text: str, duration_sec: float, srt_out: Path) -> None:
    """Split narration into natural readable clauses distributed proportionally by char length."""
    raw_clauses = [c.strip() for c in re.split(r"(?<=[.!?;:])\s+", text.strip()) if c.strip()]
    clauses: list[str] = []
    for cl in raw_clauses:
        if len(cl) <= 72:
            clauses.append(cl)
        else:
            words = cl.split()
            buf: list[str] = []
            for w in words:
                if buf and len(" ".join(buf)) + 1 + len(w) > 68:
                    clauses.append(" ".join(buf))
                    buf = [w]
                else:
                    buf.append(w)
            if buf:
                clauses.append(" ".join(buf))
    if not clauses:
        clauses = [text.strip()]
    total_chars = max(1, sum(len(c) for c in clauses))
    total_ms = max(400, int(round(duration_sec * 1000)))
    cur_ms = 0
    out_cues = []
    for idx, cl in enumerate(clauses, 1):
        share = int(round(total_ms * (len(cl) / total_chars)))
        end_ms = total_ms if idx == len(clauses) else min(total_ms, cur_ms + max(250, share))
        out_cues.append(f"{idx}\n{fmt_srt_time(cur_ms)} --> {fmt_srt_time(end_ms)}\n{cl}\n")
        cur_ms = end_ms
    srt_out.write_text("\n".join(out_cues), encoding="utf-8")


def trim_trailing_silence(mp3_path: Path) -> None:
    """Trim trailing TTS silence while keeping 48kHz stereo MP3 normalized."""
    tmp = mp3_path.with_suffix(".trimmed.mp3")
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(mp3_path),
            "-af",
            "areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse",
            "-ar",
            "48000",
            "-ac",
            "2",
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


def http_json(url: str, headers: dict[str, str], payload: dict | None = None, timeout: int = 30) -> tuple[int, dict | bytes, dict]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if payload is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            ctype = resp.headers.get("Content-Type", "")
            raw = resp.read()
            if "json" in ctype.lower():
                return resp.status, json.loads(raw.decode("utf-8")), dict(resp.headers)
            return resp.status, raw, dict(resp.headers)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise ProviderExhaustedError("http", exc.code, f"HTTP {exc.code}: {body[:300]}") from exc


def inspect_http_error(provider: str, exc: urllib.error.HTTPError) -> Exception:
    body = ""
    try:
        body = exc.read().decode("utf-8", errors="ignore")
    except Exception:
        pass
    msg = f"{provider} returned HTTP {exc.code}: {body[:320]}"
    if exc.code in (401, 402, 403, 429) or QUOTA_PAT.search(body):
        return ProviderExhaustedError(provider, exc.code, msg)
    return RuntimeError(msg)


def discover_vultr_tts(base_url: str, api_key: str, explicit_model: str | None, explicit_voice: str | None) -> tuple[str, str]:
    headers = {"Authorization": f"Bearer {api_key}", "Accept": "application/json"}
    model = explicit_model
    voice = explicit_voice
    if not model:
        try:
            req = urllib.request.Request(f"{base_url.rstrip('/')}/models", headers=headers)
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            items = data.get("data") if isinstance(data, dict) else data
            if isinstance(items, list):
                for item in items:
                    mid = str(item.get("id") or item.get("name") or "")
                    mods = item.get("modalities") or item.get("output_modalities") or []
                    if any("audio" in str(m).lower() for m in mods) or any(k in mid.lower() for k in ("tts", "kokoro", "speech", "orpheus")):
                        model = mid
                        break
        except urllib.error.HTTPError as exc:
            err = inspect_http_error("vultr", exc)
            if isinstance(err, ProviderExhaustedError):
                raise err
        except Exception:
            pass
    if not voice:
        try:
            req = urllib.request.Request(f"{base_url.rstrip('/')}/audio/voices", headers=headers)
            with urllib.request.urlopen(req, timeout=12) as resp:
                vdata = json.loads(resp.read().decode("utf-8"))
            voices = vdata.get("voices") or vdata.get("data") or vdata
            if isinstance(voices, list) and voices:
                first = voices[0]
                voice = first.get("id") or first.get("name") if isinstance(first, dict) else str(first)
        except urllib.error.HTTPError as exc:
            err = inspect_http_error("vultr", exc)
            if isinstance(err, ProviderExhaustedError):
                raise err
        except Exception:
            pass
    return model or "tts-1", voice or "alloy"


def synth_vultr(
    text: str,
    mp3_path: Path,
    srt_path: Path,
    model: str,
    voice: str,
    rate: str,
    api_key: str,
    base_url: str,
) -> str:
    url = f"{base_url.rstrip('/')}/audio/speech"
    speed = parse_rate_multiplier(rate)
    payload = json.dumps(
        {
            "model": model,
            "input": text,
            "voice": voice,
            "response_format": "mp3",
            "speed": round(speed, 2),
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "demo-recorder/2.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            audio_bytes = resp.read()
    except urllib.error.HTTPError as exc:
        raise inspect_http_error("vultr", exc) from exc

    if not audio_bytes:
        raise RuntimeError("vultr /audio/speech returned empty audio body")
    mp3_path.write_bytes(audio_bytes)
    trim_trailing_silence(mp3_path)
    dur = probe_duration(mp3_path)
    build_proportional_srt(text, dur, srt_path)
    return f"{model}:{voice}"


def synth_alibaba(
    text: str,
    mp3_path: Path,
    srt_path: Path,
    model: str,
    voice: str,
    api_key: str,
    base_url: str,
) -> str:
    url = f"{base_url.rstrip('/')}/services/aigc/multimodal-generation/generation"
    payload = json.dumps(
        {
            "model": model,
            "input": {"text": text, "voice": voice},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "demo-recorder/2.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise inspect_http_error("alibaba", exc) from exc

    if data.get("code") and QUOTA_PAT.search(json.dumps(data)):
        raise ProviderExhaustedError("alibaba", 402, f"alibaba error {data.get('code')}: {data.get('message')}")

    audio_info = (data.get("output") or {}).get("audio") or {}
    audio_url = audio_info.get("url")
    audio_b64 = audio_info.get("data")
    raw_file = mp3_path.with_suffix(".raw.audio")
    if audio_b64:
        raw_file.write_bytes(base64.b64decode(audio_b64))
    elif audio_url:
        with urllib.request.urlopen(audio_url, timeout=45) as dl:
            raw_file.write_bytes(dl.read())
    else:
        raise RuntimeError(f"alibaba TTS response missing output.audio: {json.dumps(data)[:240]}")

    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_file), "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-q:a", "2", str(mp3_path)],
        check=True,
    )
    raw_file.unlink(missing_ok=True)
    trim_trailing_silence(mp3_path)
    dur = probe_duration(mp3_path)
    build_proportional_srt(text, dur, srt_path)
    return f"{model}:{voice}"


def synth_edge_tts(text: str, mp3_path: Path, srt_path: Path, voice: str, rate: str) -> str:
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
            return voice
        last_err = res.stderr or res.stdout
    raise RuntimeError(f"edge-tts failed for voice={voice}: {last_err}")


def copy_builtin_sfx(out_dir: Path) -> list[str]:
    copied = []
    if not ASSETS_AUDIO_DIR.is_dir():
        return copied
    for src in sorted(ASSETS_AUDIO_DIR.glob("sfx-*.wav")):
        dst = out_dir / src.name
        shutil.copy2(src, dst)
        copied.append(src.name)
    click_src = out_dir / "sfx-click.wav"
    if click_src.exists():
        shutil.copy2(click_src, out_dir / "click.wav")
    return copied


def append_error_record(errors_path: Path, record: dict) -> None:
    existing: list[dict] = []
    if errors_path.exists():
        try:
            loaded = json.loads(errors_path.read_text(encoding="utf-8"))
            if isinstance(loaded, list):
                existing = loaded
        except Exception:
            existing = []
    existing.append(record)
    errors_path.parent.mkdir(parents=True, exist_ok=True)
    errors_path.write_text(json.dumps(existing, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Prepare cached multi-provider TTS voiceover + SRT + built-in SFX pack.")
    ap.add_argument("--beats", required=True, help="Input beats JSON array")
    ap.add_argument("--out-dir", required=True, help="Audio output directory (e.g. public/audio)")
    ap.add_argument("--out-beats", help="Output prepared beats JSON (default: <beats-stem>.prepared.json)")
    ap.add_argument("--providers", default=os.environ.get("DEMO_TTS_PROVIDERS", "vultr,alibaba,edge-tts"))
    ap.add_argument("--on-exhausted", choices=("fallback", "pause"), default=os.environ.get("DEMO_ON_EXHAUSTED", "fallback"))
    ap.add_argument("--cache-dir", default=str(Path.home() / ".cache" / "demo-recorder" / "tts-cache"))
    ap.add_argument("--errors-out", help="Structured provider error log path (default: <out-dir>/provider-errors.json)")
    ap.add_argument("--voice", default="en-US-ChristopherNeural", help="Default Edge TTS voice")
    ap.add_argument("--rate", default="+6%", help="TTS speaking rate (targets 145-152 WPM)")
    ap.add_argument("--vultr-model", default=os.environ.get("VULTR_TTS_MODEL"))
    ap.add_argument("--vultr-voice", default=os.environ.get("VULTR_TTS_VOICE"))
    ap.add_argument("--alibaba-model", default=os.environ.get("DASHSCOPE_TTS_MODEL", "qwen3-tts-flash"))
    ap.add_argument("--alibaba-voice", default=os.environ.get("DASHSCOPE_TTS_VOICE", "Ethan"))
    ap.add_argument("--alibaba-region", default=os.environ.get("DASHSCOPE_REGION", "ap-southeast-1"))
    args = ap.parse_args()

    beats_path = Path(args.beats).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    cache_dir = Path(args.cache_dir).expanduser().resolve()
    cache_dir.mkdir(parents=True, exist_ok=True)
    out_beats = Path(args.out_beats).resolve() if args.out_beats else beats_path.with_name(f"{beats_path.stem}.prepared.json")
    errors_path = Path(args.errors_out).resolve() if args.errors_out else (out_dir / "provider-errors.json")

    providers = [p.strip().lower() for p in args.providers.split(",") if p.strip()]
    vultr_key = os.environ.get("VULTR_INFERENCE_API_KEY") or os.environ.get("VULTR_API_KEY") or ""
    vultr_base = os.environ.get("VULTR_BASE_URL", "https://api.vultrinference.com/v1")
    alibaba_key = os.environ.get("DASHSCOPE_API_KEY") or os.environ.get("ALIBABA_API_KEY") or ""
    alibaba_default_base = (
        "https://dashscope.aliyuncs.com/api/v1"
        if args.alibaba_region.startswith("cn-")
        else "https://dashscope-intl.aliyuncs.com/api/v1"
    )
    alibaba_base = os.environ.get("DASHSCOPE_BASE_URL", alibaba_default_base)

    copied_sfx = copy_builtin_sfx(out_dir)
    beats = json.loads(beats_path.read_text(encoding="utf-8"))

    tripped: set[str] = set()
    vultr_resolved: tuple[str, str] | None = None
    usage_counts: dict[str, int] = {}
    cache_hits = 0
    total_audio_sec = 0.0
    total_words = 0

    prepared = []
    for beat in beats:
        item = dict(beat)
        vo = (item.get("vo") or "").strip()
        if not vo:
            item["audioDuration"] = 0.0
            prepared.append(item)
            continue

        total_words += len(vo.split())
        mp3 = out_dir / f"{item['id']}.mp3"
        srt = out_dir / f"{item['id']}.srt"
        chosen_provider = None
        chosen_voice = None
        last_err = None

        for prov in providers:
            if prov in tripped:
                continue
            if prov == "vultr" and not vultr_key:
                continue
            if prov == "alibaba" and not alibaba_key:
                continue

            if prov == "vultr":
                if vultr_resolved is None:
                    try:
                        vultr_resolved = discover_vultr_tts(vultr_base, vultr_key, args.vultr_model, args.vultr_voice)
                    except ProviderExhaustedError as exc:
                        tripped.add("vultr")
                        rec = {
                            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                            "stage": "tts",
                            "provider": "vultr",
                            "beatId": item["id"],
                            "statusCode": exc.status_code,
                            "errorType": "quota_or_auth",
                            "message": str(exc),
                            "actionTaken": args.on_exhausted,
                            "resumeHint": "Replace VULTR_INFERENCE_API_KEY or re-run with --providers alibaba,edge-tts (cached beats are preserved).",
                        }
                        append_error_record(errors_path, rec)
                        print(f"  ! circuit breaker tripped for vultr ({exc.status_code}): {exc}", file=sys.stderr)
                        if args.on_exhausted == "pause":
                            return EXIT_QUOTA_PAUSED
                        continue
                p_model, p_voice = vultr_resolved
                p_voice = item.get("vultrVoice") or p_voice
            elif prov == "alibaba":
                p_model = args.alibaba_model
                p_voice = item.get("alibabaVoice") or args.alibaba_voice
            elif prov == "edge-tts":
                p_model = "edge-tts"
                p_voice = item.get("voice") or args.voice
            else:
                continue

            cache_key = hashlib.sha256(
                json.dumps(
                    {"provider": prov, "model": p_model, "voice": p_voice, "rate": args.rate, "text": vo},
                    sort_keys=True,
                ).encode("utf-8")
            ).hexdigest()
            c_mp3 = cache_dir / f"{cache_key}.mp3"
            c_srt = cache_dir / f"{cache_key}.srt"

            if c_mp3.exists() and c_srt.exists():
                shutil.copy2(c_mp3, mp3)
                shutil.copy2(c_srt, srt)
                chosen_provider = prov
                chosen_voice = f"{p_model}:{p_voice}"
                cache_hits += 1
                break

            try:
                if prov == "vultr":
                    chosen_voice = synth_vultr(vo, mp3, srt, p_model, p_voice, args.rate, vultr_key, vultr_base)
                elif prov == "alibaba":
                    chosen_voice = synth_alibaba(vo, mp3, srt, p_model, p_voice, alibaba_key, alibaba_base)
                else:
                    chosen_voice = synth_edge_tts(vo, mp3, srt, p_voice, args.rate)
                shutil.copy2(mp3, c_mp3)
                shutil.copy2(srt, c_srt)
                chosen_provider = prov
                break
            except ProviderExhaustedError as exc:
                tripped.add(prov)
                rec = {
                    "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "stage": "tts",
                    "provider": prov,
                    "beatId": item["id"],
                    "statusCode": exc.status_code,
                    "errorType": "quota_or_auth",
                    "message": str(exc),
                    "actionTaken": args.on_exhausted,
                    "resumeHint": f"Swap key for {prov} or re-run without {prov} (cached beats will be reused automatically).",
                }
                append_error_record(errors_path, rec)
                print(f"  ! circuit breaker tripped for {prov} ({exc.status_code}): {exc}", file=sys.stderr)
                if args.on_exhausted == "pause":
                    return EXIT_QUOTA_PAUSED
                last_err = str(exc)
            except Exception as exc:
                append_error_record(
                    errors_path,
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                        "stage": "tts",
                        "provider": prov,
                        "beatId": item["id"],
                        "statusCode": None,
                        "errorType": "provider_error",
                        "message": str(exc),
                        "actionTaken": "fallback",
                    },
                )
                print(f"  ! {prov} error on beat '{item['id']}': {exc}", file=sys.stderr)
                last_err = str(exc)

        if not chosen_provider:
            raise RuntimeError(f"All TTS providers failed for beat '{item['id']}': {last_err}")

        dur = probe_duration(mp3)
        total_audio_sec += dur
        usage_counts[chosen_provider] = usage_counts.get(chosen_provider, 0) + 1
        item["audioDuration"] = round(dur, 4)
        item["voice"] = chosen_voice
        item["ttsProvider"] = chosen_provider
        print(f"  {item['id']:12s}: {dur:5.2f}s ({chosen_provider} / {chosen_voice})")
        prepared.append(item)

    out_beats.write_text(json.dumps(prepared, indent=2) + "\n", encoding="utf-8")
    est_wpm = round((total_words / (total_audio_sec / 60.0)), 1) if total_audio_sec > 0 else 0.0
    summary = {
        "providersConfigured": providers,
        "providerUsage": usage_counts,
        "cacheHits": cache_hits,
        "trippedProviders": sorted(tripped),
        "copiedSfx": copied_sfx,
        "totalAudioSec": round(total_audio_sec, 3),
        "totalWords": total_words,
        "estimatedWpm": est_wpm,
        "errorsFile": str(errors_path) if errors_path.exists() else None,
    }
    (out_dir / "tts-summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out_beats} (est {est_wpm} WPM, usage={usage_counts}, cacheHits={cache_hits})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
