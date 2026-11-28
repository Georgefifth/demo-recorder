# demo-recorder — Code-Driven Technical Presentation Video Engine

`/home/yap/tools/demo-recorder` is a **Remotion + React SVG + Playwright + GPT-SoVITS/edge-tts + FFmpeg** video production pipeline designed for Coding Agents building hackathon and engineering competition videos.

## Why This Architecture Exists (No More Static "小作文" Slides)

1. **Data-Driven `storyboard.json` + `project/facts.json`**:
   - Never hardcode walls of text into one-off slides.
   - Author `project/facts.json` first (every claim requires evidence; `allowed_in_video: false` or `status: "unverified"` claims are blocked by `scripts/validate-facts.ts`).
   - Author `planning/storyboard.json` to drive Remotion scenes (`opening_title`, `problem_flow`, `exploded_view`, `engineering_concept`, `real_footage_with_annotations`, `technical_validation`, `development_roadmap`, `closing_summary`) and timed animations (`highlight`, `label`, `explode`, `zoom` with `start` and `duration` in seconds).
2. **Frame-Accurate Remotion Components (`src/scenes/` & `src/components/`)**:
   - `<ExplodedView />`: Separates multi-layer hardware/software assemblies with `spring()` physics and highlights individual layers on cue.
   - `<TechnicalDiagram />`: Programmatic SVG architecture & bottleneck diagrams with animated signal packets and timed node callouts.
   - `<PrototypeScene />` + `<Callout />`: Plays real prototype video (`footage/*.mp4`) or live Playwright web app captures with timed HUD bounding reticles, SVG leader arrows, zoom lenses, and right-hand step trackers.
   - `<DataChart />` & `<Timeline />`: Empirical benchmark bars with baseline markers, explicit scope limitation cards, and milestone timelines.
3. **Hybrid Support (Remotion Storyboard + Playwright Live Web Capture)**:
   - Any scene in `storyboard.json` can include `live_capture: { url, session, actions }`. `record-demo.js` automatically captures the live web UI via headless Playwright (`lib/capture.js`), converts focus coordinates into timed HUD annotations, and composites the result inside Remotion's `<PrototypeScene />`!
   - Legacy `scenes.js` files remain 100% supported (`node record-demo.js scenes.js` or `node record-demo.js scenes.js --engine=remotion`).

---

## 8-Stage Agent Production Workflow

| Stage | Task | Output File |
| :--- | :--- | :--- |
| **1. Ingestion** | Extract verified metrics, components & unverified scope limits from repo | `project/facts.json`, `project/brief.md` |
| **2. Script** | Write concise explanatory narration (`'single quotes'` around key terms) | `planning/script.md` |
| **3. Storyboard** | Define scenes, `visual_type`, assets, and timed `animations[]` | `planning/storyboard.json` |
| **4. Asset** | Prepare SVG schematics, real photos, or live Playwright captures | `public/images/`, `public/footage/`, `public/models/` |
| **5. Animation** | Configure `exploded_parts`, `diagram`, `metrics`, `milestones`, `animations` | `planning/storyboard.json` / `src/scenes/` |
| **6. Voice** | Generate per-scene audio (GPT-SoVITS v2ProPlus or `edge-tts`) & captions | `public/audio/`, `public/captions/` |
| **7. Render** | Render scene previews (`--scene=ID`) and full 1080p30 MP4 | `output/preview/`, `output/final/` |
| **8. QA** | Run `npm run validate` + extract PNG frames with `ffmpeg` & inspect via `read` | `output/qa_report.md` |

---

## Storyboard JSON Schema (`planning/storyboard.json`)

```json
{
  "project_name": "AeroPulse Micro-Actuator",
  "preset": "dark-premium",
  "fps": 30,
  "width": 1920,
  "height": 1080,
  "bgm": "cyber-pulse",
  "scenes": [
    {
      "scene_id": "exploded_view",
      "kicker": "MECHANICAL & DSP ARCHITECTURE",
      "title": "Four-Layer Exploded Assembly",
      "subtitle": "Coaxial sensor shroud, deterministic FPGA compute core, and piezo stage",
      "duration": 5.2,
      "narration": "Our 'Main Assembly' FPGA links coaxial optics to a 420Hz piezo stage.",
      "visual_type": "exploded_view",
      "fact_ids": ["fact_exploded_assembly", "fact_closed_loop_latency"],
      "assets": ["models/assembly_schematic.svg"],
      "exploded_parts": [
        {
          "id": "optical_shroud",
          "name": "Optical Sensor Shroud",
          "spec": "CNC 6061-T6 · COAXIAL PORT",
          "role": "Shields photodiode array from ambient thermal drift",
          "layer": -1.6
        },
        {
          "id": "main_component",
          "name": "Main Assembly · FPGA DSP Core",
          "spec": "CORTEX-M7 + LATTICE FPGA",
          "role": "Executes deterministic sensor fusion loop in 1.8ms",
          "layer": -0.5
        }
      ],
      "animations": [
        { "type": "explode", "target": "assembly", "start": 0.2, "duration": 4.8 },
        { "type": "highlight", "target": "main_component", "text": "1.8ms FPGA Controller", "start": 0.8, "duration": 2.1 }
      ]
    }
  ]
}
```

### Supported `visual_type` Values
- `"opening_title"` → `<OpeningScene />` (Hero schematic/photo + core objective + spec badges + timed callout)
- `"problem_flow"` → `<ProblemScene />` (Animated node/edge workflow diagram highlighting bottlenecks & latency spikes)
- `"exploded_view"` → `<ConceptScene />` (`<ExplodedView />` multi-layer isometric separation with leader lines & active layer focus)
- `"engineering_concept"` → `<ConceptScene />` (`<TechnicalDiagram />` system architecture with animated packet flow)
- `"real_footage_with_annotations"` → `<PrototypeScene />` (Video/photo viewport + timed HUD reticles, arrows, zoom & step sequence sidebar; supports `live_capture` via Playwright)
- `"technical_validation"` → `<ValidationScene />` (`<DataChart />` animated empirical bars vs baseline + explicit scope limitation cards)
- `"development_roadmap"` → `<RoadmapScene />` (`<Timeline />` completed/current/planned milestones & deliverables)
- `"closing_summary"` → `<ConclusionScene />` (Verified baseline banner + 3–4 engineering value pillars)

---

## Commands

```bash
# 1. Validate facts, assets, anti-"小作文" density, and audio sync
npm run validate

# 2. Render a single scene preview (fast check)
./scripts/render.sh --scene=exploded_view

# 3. Full render (Fact Validation -> Voice -> Captions -> Remotion 1080p30 MP4)
npm run render

# 5.Render any storyboard.json or scenes.js with sidechain-ducked BGM via record-demo.js
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --bgm --out=output/final/presentation.mp4

# 6. Legacy scenes.js (Playwright + FFmpeg) or scenes.js -> Remotion bridge
node ~/tools/demo-recorder/record-demo.js demo/scenes.js --bgm --out=evidence/stage-4-demo/demo.mp4
node ~/tools/demo-recorder/record-demo.js demo/scenes.js --engine=remotion --bgm --out=evidence/stage-4-demo/demo.mp4

# 7. 3D, Math, Audio & Beat-Sync Extensions
npm run blender -- --frames 45 --out public/footage/blender_exploded.mp4
npm run manim -- --out public/footage/manim_formula.mp4
npm run openverse -- --query "whoosh transition" --out public/audio/sfx_whoosh.mp3
npm run beats -- --audio public/audio/opening.mp3 --out public/audio/beats.json
npm run whisperx -- --audio public/audio/opening.mp3 --lang en --out public/captions/opening_words.json
```

---

## Installed 20-Module Full Stack (技能 → 场景 → 动作 → 声音 → 完成)

- **Skills (5 suites, 18 skills in `~/.agents/skills/`)**:
  - `motion-design` (`LottieFiles/motion-design-skill` — Disney 12 principles, timing & easing)
  - `remotion-*` (`remotion-dev/skills` — 13 official Remotion skills)
  - `hairline-create` & `hairline-adopt` (`lucasmarkes/hairline` + `@lucasmarkes/hairline`)
  - `anatomy` (`wheresryan22/anatomy` + `anatomy-figures`)
  - `anatomy-reveal` (`annnguyentt/anatomy-reveal-skill`)
- **3D, Physics & VFX**:
  - **Blender 4.2.8 LTS** (`/home/yap/.local/bin/blender` + `scripts/blender-render.py`)
  - **Three.js + `@remotion/three` + `@react-three/fiber` + `@react-three/drei`** (`src/components/ThreeAnatomyStage.tsx`, `visual_type: "three_3d_stage"`)
  - **`@react-three/rapier`** (3D rigid-body physics)
  - **`@react-three/postprocessing` + `postprocessing`** (Bloom, DOF, vignette)
  - **`three.quarks`** (3D particle trails & emitters)
  - **`tweakpane`** (live parameter tuning)
- **Motion & Vector Engines**:
  - **Motion (`motion`)** & **GSAP (`gsap`)** (spring physics & frame-accurate timeline choreography)
  - **Remotion (`remotion@4.0.541`, `@remotion/transitions`, `@remotion/lottie`, `@remotion/three`)**
  - **Manim Community v0.22.1** (`/home/yap/.local/bin/manim` + `scripts/manim-render.py`)
  - **Lottie (`lottie-web` + `@remotion/lottie`)**
- **Audio, Beat-Sync, Subtitles & Export**:
  - **Openverse API** (`scripts/openverse-audio.py` — keyless CC0/CC-BY SFX & music search/download)
  - **`librosa`** (`scripts/beat-sync.py` — BPM & beat/onset timestamp extraction)
  - **`WhisperX`** (`/home/yap/.local/bin/whisperx` + `scripts/whisperx-align.py` — multilingual EN/ZH/JA word-level alignment)
  - **FFmpeg** (`/usr/bin/ffmpeg` — H.264/AAC 1080p30 export & sidechain audio ducking)
