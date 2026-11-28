---
name: demo-recorder
description: "Author a data-driven Remotion storyboard.json (or scenes.js) with Fact Validation and render a 1080p30 technical presentation / hackathon demo video using demo-recorder (Remotion + React SVG + Three.js/GSAP 3D + Playwright + Edge-TTS/GPT-SoVITS + WhisperX + Librosa + FFmpeg). Use for Stage 4 / Stage 6 demo videos and technical presentations."
---

# demo-recorder (Remotion Technical Presentation Engine + Playwright Live Capture)

`demo-recorder` is a code-driven Technical Presentation Video Engine built on **Remotion (React + TypeScript)**, **React SVG**, **Three.js + GSAP 3D**, **Playwright (live web prototype capture with Bezier cursor & spotlight)**, **Edge-TTS / GPT-SoVITS**, **WhisperX**, **Librosa**, **Blender**, **Manim**, and **FFmpeg**.

It eliminates static wall-of-text slides ("小作文") and stiff transitions by separating **Fact Validation (`project/facts.json`)**, **Data-Driven Storyboard (`planning/storyboard.json`)**, and **Frame-Accurate Remotion Components (`src/scenes/` & `src/components/`)**.

## 8-Stage Agent Production Workflow

1. **Ingestion (`project/facts.json`)**: Audit the project codebase and record verified claims (`allowed_in_video: true`, `evidence: [...]`) vs unverified/out-of-scope claims (`status: "unverified"`, `allowed_in_video: false`).
2. **Script (`planning/script.md`)**: Write concise narration (`<= 3.2` words/sec). Wrap 1–2 key technical terms per sentence in `'single quotes'` and include concrete metrics (`1.8ms`, `100%`, `420Hz`) for automatic accent highlighting.
3. **Storyboard (`planning/storyboard.json`)**: Choose a visual preset (`dark-premium`, `editorial`, `swiss`, `terminal`, `neo-brutal`, `playful`, `luxury`) and map each scene to a choreographed `visual_type`:
   - `opening_title` (`<OpeningScene />`)
   - `problem_flow` (`<ProblemScene />` — animated SVG bottleneck diagram)
   - `exploded_view` (`<ConceptScene />` — multi-layer isometric assembly separation & leader-line callouts)
   - `three_3d_stage` (`<ThreeAnatomyStage />` — real Three.js + GSAP 3D exploded assembly & particle cloud)
   - `engineering_concept` (`<ConceptScene />` — programmatic SVG system diagram with packet flow)
   - `real_footage_with_annotations` (`<PrototypeScene />` — real video/Playwright capture + timed HUD reticles, arrows, zoom & step tracker)
   - `technical_validation` (`<ValidationScene />` — animated benchmark chart + explicit scope limitations)
   - `development_roadmap` (`<RoadmapScene />` — milestone timeline)
   - `closing_summary` (`<ConclusionScene />`)
4. **Assets (`public/`)**: Place SVG schematics, real photos, or prototype clips in `public/images/`, `public/models/`, `public/footage/`, OR specify `live_capture: { url, session, actions }` on a scene to auto-record a live web app via Playwright.
5. **Timed Animations (`animations[]`)**: Drive viewer attention inside each scene using `{ type: "highlight" | "label" | "explode" | "zoom", target: "...", text: "...", start: 0.8, duration: 2.2 }`.
6. **Voice & Captions**: `scripts/generate-voice.py` synthesizes per-scene audio at a calm natural pace (`-2%`), automatically extends scene durations (`audio_dur + 1.6s` breathing room), and writes synchronized subtitle cues.
7. **Render**: Render single-scene previews (`--scene=ID`) or the full 1080p30 MP4 (`record-demo.js` / `scripts/render.sh`).
8. **Visual QA**: Extract frames with `ffmpeg` and inspect them with `read` to confirm crisp typography, zero overlapping labels, and accurate annotations.

## Commands

```bash
# Mode A (Recommended): Remotion Data-Driven Storyboard Pipeline
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --facts=project/facts.json --check
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --scene=exploded_view --out=output/preview/exploded_view.mp4
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --facts=project/facts.json --bgm --out=submission/assets/demo.mp4

# Mode B: Convert an existing scenes.js into a Remotion Technical Presentation
node ~/tools/demo-recorder/record-demo.js demo/scenes.js --engine=remotion --bgm --out=submission/assets/demo.mp4

# Mode C: Legacy Playwright + Floating macOS Frame Pipeline (for pure browser walkthroughs)
node ~/tools/demo-recorder/record-demo.js demo/scenes.js --bgm --out=submission/assets/demo.mp4
```
