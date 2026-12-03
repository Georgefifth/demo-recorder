---
name: demo-recorder
description: Plan, capture, narrate, edit, and verify ICE-Hacks-grade product demos and hackathon videos with the demo-recorder v2 Director Kit. Use for narrated browser or mobile walkthroughs, domain-native visual hooks, synced code/benchmark proof slides, ducked audio mixing, and automated L1+L2 QC.
---

# Demo Recorder v2 — Director Kit

This single unified skill consolidates the Remotion motion grammar, sound-design punctuation, FFmpeg ducking/speed-ramping, and capped self-review gates needed to produce studio-grade hackathon demos without manual editing.

## 1. Default Story Shape: Product-First Championship Flow

Lead with real proof fast. Never open with a generic logo card, a static stock photo with dimmed text, or a long architecture wall before the judge sees the working product.

1. **Act 1 — Domain-Native Visual Hook (12–22s)**: Put the concrete user pain on screen in domain language (card flip + stamp, scale dot-matrix, alert wall quiz, or telemetry waveform). *(`PhotoOpening` is optional only when authentic photography materially beats a data visual; legacy `preset: "editorial-classic"` moves architecture before live UI only if explicitly requested.)*
2. **Act 2 — Live Product FIRST (`<= 45s` entry mark, `>= 50%` total runtime)**: Show the working desktop app edge-to-edge in `<FullBleedStage>` (zero permanent browser bezel, zero 35% static `StepRail` sidebar!). Guide eyes with gentle camera zoom keyframes, light corner annotations (`CornerPill`), and `fastForward` (`4x–8x`) ramps over slow waits. Use `<MobileSplitStage>` (phone frame + live streaming log) **only** for portrait mobile UIs. Reserve `<SpotlightCallout variant="subtle">` strictly for tiny dense controls — never slap heavy dim red boxes over every shot.
3. **Act 3 — How It Works & Real Code (`15–28s`)**: Reveal how it is actually built using `<CodePipelineSync>` (pipeline step synced to real highlighted repo source lines) or `<LiveDataFlow>` (pipeline steps paired with live transforming payload data), backed strictly by actual source code.
4. **Act 4 — Quantified Engineering Proof (`12–22s`)**: Present verified baseline comparisons / test fixture metrics with `<BenchmarkBars>` (plus honest scope boundaries when known). Zero invented numbers.
5. **Act 5 — Callback & Shipped Closing (`8–12s`)**: Close with `<CallbackClosing>` echoing the opening metric delta and displaying **Live URL + GitHub Repo** clearly side by side.

**Narration rules (BBC plain-speech, 135–175 WPM):** One crisp idea per sentence, present tense, active voice, object + action + visible proof. Zero superlatives or generic slogans.

## 2. Anti-Template Theme & Primitive Routing

Every video must inherit its app's real visual DNA. During `record-demo.js --dry`, `lib/capture.js` automatically extracts CSS colors and fonts into `capture/detected-theme.json`. Pass it through `resolveTheme(detected, preset)` into `<ThemeRoot theme={...}>`.

Select the Hook + Proof pair that fits the domain (do NOT reuse the same opening across projects):
- **Compliance / Verification / Consumer Risk** → `CardFlipStamp` + `LiveDataFlow`
- **DevTools / Observability / Infra / Incident Triage** → `AlertWallQuiz` + `CodePipelineSync`
- **Workflow / Automation / Step Reduction** → `DotMatrixScale` (`N → 1` callback) + `BenchmarkBars`
- **Health / Bio / Finance / Time-Series** → `WaveformStat` + `BenchmarkBars`

## 3. Capture Real Browser Actions (`record-demo.js --dry`)

- Author CommonJS `scenes.cjs` using shared `session` strings for continuous flows, `waitFor` stability guards, `{ type: "fastForward", speed: 5, label: "...", actions: [...] }` around slow fetches/processing, and `{ type: "measure", id, sel, padPx }` whenever a precise spotlight rect is needed.
- Always run:
  ```bash
  recorder=/home/yap/tools/demo-recorder
  node "$recorder/record-demo.js" "$scenes" --check
  node "$recorder/record-demo.js" "$scenes" --dry --out "$capture_dir"
  ```
- Inspect `capture/timestamps.json`: confirm every scene maps to an existing `.webm` with no `error`. Never submit `record-demo.js --out=demo.mp4` direct export as a final hackathon deliverable.

## 4. Motion Choreography, Audio Routing & Circuit Breakers

- **Motion & Transitions:** Wrap every scene in `<SceneTransition durationInFrames={...}>` (smooth fade + micro-slide). Never use linear easing for UI spatial motion; use spring or `easeOut`. Pair visual beats with built-in SFX (`audio/sfx-whoosh.wav`, `audio/sfx-stamp.wav`, `audio/sfx-click.wav`, `audio/sfx-chime.wav`, `audio/sfx-alert.wav`).
- **Multi-Provider TTS & Zero Double-Billing (`kit/tts-prep.py`):**
  - Default routing chain: `vultr -> alibaba -> edge-tts` (`--rate +6%`). Uses SHA-256 disk caching so visual re-renders never re-charge paid TTS.
  - **Credit Circuit Breaker:** On `401/402/403/429` or quota/credit errors, `tts-prep.py` stops retrying that provider immediately, logs to `provider-errors.json`, and either switches to the next provider (`--on-exhausted fallback`, default) or exits with code **`42`** (`--on-exhausted pause`) so the user can swap keys and resume from cache.
- **Ducked BGM Mixing (`kit/retime-clips.mjs` + `kit/audio-mix.mjs`):**
  - Default `--head-pad 0.18 --tail-pad 0.55 --act-gap 0.70 --overlap-frames 8 --bgm editorial` (`tech`, `clinical`, `editorial`, or custom MP3) gives every beat an unhurried breath (never eaten by visual cross-dissolves), sidechain-ducks BGM under narration, and targets `-16 LUFS`.
- **Captions:** Export standard `.srt` via `retime-clips.mjs` and default `<CaptionBar mode="slim-bottom" />` (or `mode="off"` if typography fills the frame + YouTube `.srt`). Never let captions obscure primary UI controls or cards.

## 5. Capped L1 + L2 Quality Control (Token-Safe Self-Review)

Prevent runaway self-review token loops: **maximum 2 repair rounds total**.

1. **L1 Automated Script Gate (0 LLM tokens):** Run:
   ```bash
   node /home/yap/tools/demo-recorder/kit/verify-demo.mjs \
     --video out.mp4 --out-dir verify --voice-only public/audio/voice-only.m4a \
     --timeline timeline.json --srt captions.en.srt --attempt 1 --max-attempts 2
   ```
   Verifies stream resolution (`>=1280px`), clean decode, integrated loudness (`-16 +-2.5 LUFS`), max voice silence (`<=3.0s`), product-first live entry (`<=45s`), live ratio (`>=45%`), WPM (`125-185`), spotlight bounds, and generates `verify/contact-24.jpg` (4x6 timestamped sheet).
2. **L2 Visual Inspection (strict image budget):** Read **ONLY 1 image** (`verify/contact-24.jpg`) plus **at most 2** full-res `verify/frames/f*.png` zoom frames if needed. Never dump 20+ individual PNGs into context.
3. **Stop-Loop Cap:** On failure, repair once and re-run `--attempt 2`. If `--attempt 2` still fails (`exhaustedRetries: true`), **STOP** immediately and hand `verify/review-warnings.md`, `verify/demo-errors.json`, and the best rendered `.mp4` to the human.

Full component signatures and CLI flags live in `/home/yap/tools/demo-recorder/kit/README.md` and `/home/yap/tools/demo-recorder/README.md`.
