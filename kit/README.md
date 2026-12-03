# Demo Recorder Director Kit (`/home/yap/tools/demo-recorder/kit`)

Reusable engineering scripts and theme-aware Remotion motion primitives. Layouts, palette tokens, narrative script, and shot timing remain the director's responsibility per project.

## 1. Scripts

1. **Fetch real attributed opening photo (`fetch-photo.py`)**:
   ```bash
   python3 /home/yap/tools/demo-recorder/kit/fetch-photo.py \
     --query "packed suitcase travel" --out-dir public --name opening
   ```
   Searches Openverse (fallback: Wikimedia Commons) for wide landscape CC/PD photos (`>= 1000px`), saves `public/opening.jpg`, and records metadata in `public/attribution.json`. Never uses AI-generated images.

2. **Prepare Edge TTS voiceover + `.srt` + `click.wav` (`tts-prep.py`)**:
   ```bash
   python3 /home/yap/tools/demo-recorder/kit/tts-prep.py \
     --beats beats.json --out-dir public/audio --voice en-US-ChristopherNeural
   ```
   Each beat in `beats.json` has `{ "id", "kind", "vo", "minSeconds", "segment"? }`. Outputs `<id>.mp3` (trailing Edge TTS silence trimmed), `<id>.srt`, `click.wav`, and `beats.prepared.json`.

3. **Retime live clips & build `timeline.json` + voice-only track (`retime-clips.mjs`)**:
   ```bash
   node /home/yap/tools/demo-recorder/kit/retime-clips.mjs \
     --beats beats.prepared.json --out-timeline timeline.json --public-dir public \
     --timestamps capture/timestamps.json --tail-pad 0.48
   ```
   (Supports `--events events.json` from custom Playwright scripts OR `--timestamps capture/timestamps.json` from `record-demo.js --dry`). Transcodes live footage to CFR 30fps `public/clip-<segment>.mp4`, maps click/focus events to frames, writes `timeline.json`, `captions.en.srt`, and `public/audio/voice-only.m4a`.

4. **Verify finished MP4 (`verify-demo.mjs`)**:
   ```bash
   node /home/yap/tools/demo-recorder/kit/verify-demo.mjs \
     --video final.mp4 --out-dir verify --voice-only public/audio/voice-only.m4a --timeline timeline.json
   ```
   Runs `ffprobe`, full decode validation, `silencedetect` on both final mix and `voice-only.m4a`, extracts 8 keyframes + `verify/contact.jpg`, and writes `verify/verification.json`.

## 2. Remotion Primitives (`kit/remotion/`)

Copy into your Remotion project (`cp -r /home/yap/tools/demo-recorder/kit/remotion src/kit`) and extract your app's exact colors into `<ThemeRoot theme={...}>`:
- `ThemeRoot({ theme, children })` — sets `--demo-bg`, `--demo-surface`, `--demo-ink`, `--demo-muted`, `--demo-accent`, `--demo-accent-soft`, `--demo-warn`, `--demo-warn-soft`, `--demo-rule`, `--demo-stage-bg`, `--demo-stage-ink`, `--demo-font-display`, `--demo-font-sans`, `--demo-font-mono`.
- `PhotoOpening({ brand, kicker, headline, subline, image, credit, durationFrames })`
- `FlowDiagram({ brand, kicker, headline, stackPills, regions, arrows, footerStats })`
- `CameraStage({ brand, chapter, urlBar, videoSrc, zoomKeyframes, expandWindows, clickFrames, rail, children })`
- `SpotlightCallout({ xPct, yPct, wPct, hPct, rect, label, tagPosition = 'top' | 'bottom' | 'right', fromFrame, toFrame })` — pass DOM-measured `rect` from `timeline.json` (captured via `{ type: "measure", id, sel, padPx }`).
- `MetricFlip({ label, value, keyPrefix })`
- `StepRail({ steps, activeIndex, headline, detail, children })`
- `CaptionBar({ captions, fps })`
