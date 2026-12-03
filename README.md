# Demo Recorder (v2 Director Kit)

Programmatic Playwright capture + multi-provider TTS + FFmpeg ducking/speed-ramping + Remotion editorial motion kit for hackathon and product demo videos.

## Environment, Tools & Setup

### Required System Binaries
| Tool | Minimum / Notes | Used For |
|---|---|---|
| `node` | `>= 20` | Capture CLI (`record-demo.js`), retiming (`retime-clips.mjs`), audio mix (`audio-mix.mjs`), verification (`verify-demo.mjs`), Remotion render |
| `python3` | `>= 3.9` | Multi-provider TTS router (`kit/tts-prep.py`), CC0 asset generator (`kit/build-audio-assets.py`), photo fetcher (`kit/fetch-photo.py`) |
| `ffmpeg` & `ffprobe` | Must include `loudnorm`, `sidechaincompress`, and `drawtext` (libfreetype) | Clip transcoding/speed-ramping, BGM ducking + `-16 LUFS` loudness, decode/silence checks, timestamped 24-frame contact sheet |

Verify FFmpeg filters before first run:
```bash
ffmpeg -hide_banner -filters | grep -E "drawtext|loudnorm|sidechaincompress"
```

### Python & Node / Remotion Dependencies
- **Free TTS fallback:** `pip install edge-tts` (required when no paid TTS API keys are set; Vultr and Alibaba Cloud TTS run via Python stdlib `urllib` with zero extra SDK installs).
- **Browser capture (`demo-recorder` repo root):**
  ```bash
  npm install
  npx playwright install chromium   # or set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ```
- **Remotion render workspace (per video's `remotion/` folder):** needs `remotion` (`4.x`), `@remotion/cli`, `@remotion/media`, `@remotion/captions`, `react`, `react-dom` (or symlink an existing shared `node_modules`).
- **Built-in audio beds & SFX:** already bundled under `kit/assets/audio/` (`bgm-editorial.mp3`, `bgm-tech.mp3`, `bgm-clinical.mp3`, `sfx-*.wav`), reproducible anytime with `python3 kit/build-audio-assets.py`.

### Optional Environment Variables (Paid TTS Routing)
Zero API keys are required to run — unset providers are skipped automatically and routed to `edge-tts`:

| Variable | Default / Accepted Values | Purpose |
|---|---|---|
| `DEMO_TTS_PROVIDERS` | `vultr,alibaba,edge-tts` | Priority routing order for `kit/tts-prep.py` |
| `DEMO_ON_EXHAUSTED` | `fallback` \| `pause` | `fallback` switches to next provider on `401/402/403/429`; `pause` exits with code `42` for key swap |
| `VULTR_INFERENCE_API_KEY` / `VULTR_API_KEY` | — | Vultr Serverless Inference `/v1/audio/speech` API key |
| `VULTR_TTS_MODEL` / `VULTR_TTS_VOICE` | Auto-discovered (`tts-1` / `alloy` fallback) | Override Vultr TTS model or voice |
| `DASHSCOPE_API_KEY` / `ALIBABA_API_KEY` | — | Alibaba Cloud Model Studio (DashScope) API key |
| `DASHSCOPE_TTS_MODEL` / `DASHSCOPE_TTS_VOICE` | `qwen3-tts-flash` / `Ethan` | Alibaba TTS model & voice |
| `DASHSCOPE_REGION` | `ap-southeast-1` \| `cn-beijing` | Switches between `dashscope-intl.aliyuncs.com` and `dashscope.aliyuncs.com` |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` | Auto-detected | Explicit path to system Chrome/Chromium binary if needed |

### End-to-End Quick Start
```bash
REC=/path/to/demo-recorder
node "$REC/record-demo.js" scenes.cjs --check
node "$REC/record-demo.js" scenes.cjs --dry --out=capture

python3 "$REC/kit/tts-prep.py" --beats beats.json --out-dir remotion/public/audio --out-beats beats.prepared.json
node "$REC/kit/retime-clips.mjs" --beats beats.prepared.json --out-timeline remotion/src/timeline.json \
  --public-dir remotion/public --timestamps capture/timestamps.json --out-srt captions.en.srt

# Render 1920x1080 MP4 in your remotion/ directory, then verify:
(cd remotion && npx remotion render src/index.jsx CompositionId ../demo.mp4 --codec=h264 --crf=18)
node "$REC/kit/verify-demo.mjs" --video demo.mp4 --out-dir verify \
  --voice-only remotion/public/audio/voice-only.m4a --timeline remotion/src/timeline.json --srt captions.en.srt
```

---

## Architecture

1. **Browser Capture (`record-demo.js`, `lib/capture.js`, `lib/schema.js`)**:
   - Deterministic DOM-cursor, click-ripple, session-continuous Playwright video capture (`--dry`).
   - Automatic CSS palette & font extraction into `capture/detected-theme.json`.
   - `{ type: "fastForward", speed, label, actions }` interval logging for wait-time speed ramps.
   - `{ type: "measure", id, sel, padPx }` exact viewport bounding-box capture.
2. **Audio & Voice (`kit/tts-prep.py`, `kit/audio-mix.mjs`, `kit/assets/audio/`)**:
   - Priority routing (`vultr -> alibaba -> edge-tts`), `--rate +6%` default, SHA-256 disk caching (`~/.cache/demo-recorder/tts-cache`), and built-in CC0 BGM + SFX beds.
   - Piecewise breath timing (`--head-pad 0.18 --tail-pad 0.55 --act-gap 0.70 --overlap-frames 8`) so cross-dissolves never eat into inter-beat speech pauses.
   - FFmpeg sidechain ducking + EBU R128 `-16 LUFS` loudness normalization.
3. **Remotion Editorial Kit (`kit/remotion/`)**:
   - `FullBleedStage` (desktop), `MobileSplitStage` (portrait mobile), `SceneTransition`, 4 domain hooks (`CardFlipStamp`, `DotMatrixScale`, `AlertWallQuiz`, `WaveformStat`), 3 engineering proofs (`BenchmarkBars`, `CodePipelineSync`, `LiveDataFlow`), `CallbackClosing`, and adaptive `slim-bottom` / `off` / `.srt` captions.
4. **Capped L1 + L2 Quality Verification (`kit/verify-demo.mjs`)**:
   - Automated FFprobe/decode/`-16 LUFS`/silence/WPM/product-first checks + bottom-corner timestamped 4×6 `contact-24.jpg`.

---

## Operational Rules for Next Agent (MUST READ BEFORE RUNNING)

### 1. Universal Credit-Exhaustion Circuit Breaker (TTS & OpenCode LLM/VLM)
- **Never loop-retry on exhausted credits or quota errors.** Any HTTP `401`, `402`, `403`, `429` or provider error matching quota/credit/balance exhaustion trips an immediate circuit breaker with **zero retries on that provider**.
- **TTS (`kit/tts-prep.py`)**:
  - Defaults to `--providers vultr,alibaba,edge-tts --on-exhausted fallback`, so paid credits are used in order (`vultr` first, then `alibaba`, then free `edge-tts`) with SHA-256 caching so re-renders never double-bill.
  - If running with `--on-exhausted pause`, the script exits cleanly with **code `42`** and logs full diagnostics to `provider-errors.json`. Do NOT keep retrying — either prompt the user to swap API keys / top up credits and re-run (cached beats resume instantaneously), or switch `--providers alibaba,edge-tts` / `edge-tts`.
- **LLM/VLM Calls (including `verify-demo.mjs` L2 inspection or OpenCode stages)**:
  - Apply the exact same rule: persist structured provider/quota failures to `provider-errors.json` or `review-warnings.md`, switch to fallback or pause cleanly so the human can rotate keys/providers.

### 2. Retry & Token Budget Cap (Prevent Stalls & Token Spikes)
- **Hard cap of 2 repair rounds total** (`--max-attempts 2`) across L1 + L2 verification.
- For VLM L2 visual inspection, inspect **ONLY 1 image (`verify/contact-24.jpg`) + up to 2 close-up `verify/frames/f*.png` images**. Never pass dozens of full frames into an LLM context.
- If attempt 2 still reports `exhaustedRetries: true`, **STOP immediately**, preserve `verify/demo-errors.json` and `verify/review-warnings.md`, and surface the best `.mp4` + error summary to the human.

### 3. 30-Minute Heartbeat Supervising Convention
- Long autonomous pipeline runs may be supervised via ~30-minute heartbeat checks. Always write machine-readable progress and failure logs to disk (`capture/timestamps.json`, `public/audio/tts-summary.json`, `public/audio/provider-errors.json`, `verify/verification.json`, `verify/demo-errors.json`, `verify/review-warnings.md`) so any supervising agent or human inspecting on a heartbeat can immediately see whether the run succeeded, stalled on missing credits (`exit 42`), or hit the 2-round QC cap without re-running expensive steps.

## Tests

```bash
node test/smoke.js
node test/v2-kit.test.mjs
```
