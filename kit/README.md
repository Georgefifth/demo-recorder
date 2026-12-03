# Demo Recorder v2 Director Kit (`/home/yap/tools/demo-recorder/kit`)

Modular CLI scripts, built-in CC0 BGM/SFX pack (`kit/assets/audio/`), theme resolver, and Remotion v2 primitives for ICE-Hacks-grade product & hackathon demos.

## 1. CLI Scripts

1. **Generate/verify built-in audio pack (`build-audio-assets.py`)**:
   Deterministic 48kHz stereo CC0 SFX (`sfx-click.wav`, `sfx-stamp.wav`, `sfx-whoosh.wav`, `sfx-chime.wav`, `sfx-alert.wav`) and loopable BGM beds (`bgm-editorial.mp3`, `bgm-tech.mp3`, `bgm-clinical.mp3`) under `kit/assets/audio/`.

2. **Multi-provider cached TTS + circuit breaker (`tts-prep.py`)**:
   ```bash
   python3 /home/yap/tools/demo-recorder/kit/tts-prep.py \
     --beats beats.json --out-dir public/audio \
     [--providers vultr,alibaba,edge-tts] [--on-exhausted fallback|pause] \
     [--voice en-US-ChristopherNeural] [--rate +6%]
   ```
   - Priority chain defaults to `vultr -> alibaba -> edge-tts` (honors `VULTR_INFERENCE_API_KEY`, `DASHSCOPE_API_KEY`, skips unconfigured keys without error).
   - SHA-256 disk cache (`~/.cache/demo-recorder/tts-cache`) prevents double-billing on visual re-renders.
   - Circuit breaker catches HTTP `401/402/403/429` or quota messages with zero retry loops, logs `provider-errors.json`, and either falls back (`fallback`) or exits `42` (`pause`).
   - Copies all 5 `sfx-*.wav` (plus `click.wav` compat alias) into `--out-dir` and writes `tts-summary.json`.

3. **Retime clips + speed-ramps + ducked BGM mix (`retime-clips.mjs` & `audio-mix.mjs`)**:
   ```bash
   node /home/yap/tools/demo-recorder/kit/retime-clips.mjs \
     --beats beats.prepared.json --out-timeline timeline.json --public-dir public \
     --timestamps capture/timestamps.json --head-pad 0.18 --tail-pad 0.55 --act-gap 0.70 --overlap-frames 8 --bgm editorial
   ```
   - Piecewise `fastForward` speed-ramping emits exact `fastForwardWindows` for `<FullBleedStage>`.
   - Writes `timeline.json` (with `firstLiveSec`, `liveRatio`, `estimatedWpm`, `mixAudioFile`, `bgmDuckedFile`), `captions.en.srt`, `public/audio/voice-only.m4a`, `public/audio/mix.m4a` (`-16 LUFS` sidechain-ducked), and `public/audio/bgm-ducked-only.m4a`.

4. **L1 Automated Verification & 24-Frame Sheet (`verify-demo.mjs`)**:
   ```bash
   node /home/yap/tools/demo-recorder/kit/verify-demo.mjs \
     --video final.mp4 --out-dir verify --voice-only public/audio/voice-only.m4a \
     --timeline timeline.json --srt captions.en.srt --attempt 1 --max-attempts 2
   ```
   - Checks streams/width (`>=1280`), clean decode, integrated LUFS (`-16 +-2.5`), voice silence max gap (`<=3.0s`), product-first timing (`<=45s`), live ratio (`>=45%`), WPM (`125-185`), spotlight bounds, and SRT cues.
   - Emits timestamped 4×6 `verify/contact-24.jpg` (+ `verify/contact.jpg`), `verify/verification.json`, `verify/demo-errors.json`, and `verify/review-warnings.md`.

5. **Optional Real Photo Fetcher (`fetch-photo.py`)**:
   ```bash
   python3 /home/yap/tools/demo-recorder/kit/fetch-photo.py \
     --query "packed suitcase travel" --out-dir public --name opening
   ```

## 2. Remotion v2 Primitives (`kit/remotion/`)

Copy `kit/remotion` into `src/kit`. Use `resolveTheme(detectedThemeJson, 'editorial-light' | 'clinical-dark' | 'terminal-dark')` with `<ThemeRoot theme={theme}>`.

- **Flow & Transitions:** `SceneTransition({ durationInFrames, fadeInFrames, fadeOutFrames, slidePx, children })`
- **Live Stages:**
  - `FullBleedStage({ videoSrc, zoomKeyframes, clickFrames, fastForwardWindows, cornerPill, topBar, children })` — edge-to-edge 16:9 default desktop stage
  - `MobileSplitStage({ brand, kicker, deviceLabel, videoSrc, logItems, headline, subline, clickFrames, children })` — portrait mobile phone + live streaming log
  - `CornerPill({ kicker, text, position })`
  - `SpotlightCallout({ rect, label, variant = 'subtle' | 'classic', fromFrame, toFrame })`
  - *(Legacy retained: `CameraStage`, `StepRail`, `PhotoOpening`, `FlowDiagram`, `MetricFlip`)*
- **4 Domain-Native Opening Hooks:**
  - `CardFlipStamp({ brand, kicker, headline, subline, frontCard, backCard, stampText, stampTone, flipAtFrame, stampAtFrame, sfx })`
  - `DotMatrixScale({ brand, kicker, headline, subline, totalDots, highlightCount, columns, statNumber, statLabel, highlightLegend, baselineLegend, sourceNote, sfx })`
  - `AlertWallQuiz({ brand, kicker, headline, tiles, question, revealAnswer, revealAtFrame, sfx })`
  - `WaveformStat({ brand, kicker, headline, subline, stats, waveType, sourceNote })`
- **3 Engineering Proof Primitives:**
  - `BenchmarkBars({ brand, kicker, headline, bars, limitations, sourceNote })`
  - `CodePipelineSync({ brand, kicker, headline, steps, activeStepFrames, codeFile, codeLines, highlightRanges })`
  - `LiveDataFlow({ brand, kicker, headline, steps, sampleStates, stepFrames, footerStats })`
- **Closing & Captions:**
  - `CallbackClosing({ brand, headline, subline, delta, liveUrl, repoUrl, qrSrc, footnote })`
  - `CaptionBar({ captions, fps, mode = 'slim-bottom' | 'pill' | 'off' })`
