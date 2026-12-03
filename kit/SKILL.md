---
name: demo-recorder
description: Plan, record, edit, and verify real browser product demos and hackathon videos with the local demo-recorder CLI. Use for screen walkthroughs, narrated demos with captions, animated system architecture diagrams, and revisions for pacing or cursor accuracy.
---

# Demo Recorder

## 1. Direct the three-act story around real product evidence

Read the app's source, CSS tokens, and running build before writing a shot list. Act as director first — never force a rigid template or fabricate features/backends not present in code.

Default **3-act order** for product & hackathon videos:

1. **Act 1 — Real photo opening (6–12s)**: Start in a concrete human situation that explains the problem immediately. Fetch a real, licensed landscape photo online using `/home/yap/tools/demo-recorder/kit/fetch-photo.py` (records `attribution.json`; never use AI-generated images). Fall back to kinetic typography only when offline or no fitting real photo exists.
2. **Act 2 — Middle tech stack & truthful architecture (10–16s, BEFORE live walkthrough)**: Show how the product works from real source code using `<FlowDiagram>` with explicit build tooling, runtime boundary (e.g. browser vs worker/server), and storage/data flow revealed in narration order via labeled directed arrows. Client-only apps show browser UI, local logic, and `localStorage` / Blob output with zero invented backend.
3. **Act 3 — Hybrid-studio live walkthrough & payoff (>=50% runtime)**: Show the wide interface in a 2-column studio frame (`<CameraStage>` + `<StepRail>`), push smoothly into `1.1x–1.35x` close-ups (`zoomKeyframes`) on decisive clicks and compact results (or expand temporarily to full width `expandWindows` for dense desktop workspaces), prove real undo/reopen/reload persistence, and end cleanly on the verified outcome + live URL.

**Voiceover rules (BBC *Writing News* style):** write complete natural spoken sentences as if explaining to one person (object, action, visible result, and why it matters). No disconnected ad slogans; preserve user-approved narration verbatim unless told to revise.

## 2. Extract brand palette & build with the Director Kit

Never default to dark-purple/cyan AI cliché styling. Extract the target app's real colors and fonts from its `design/tokens.css` or stylesheets into `<ThemeRoot theme={...}>`.

Toolkit docs and API signatures live in `/home/yap/tools/demo-recorder/kit/README.md`. Installed local assets:
- Recorder CLI: `/home/yap/tools/demo-recorder/record-demo.js`
- Director Kit scripts & Remotion primitives: `/home/yap/tools/demo-recorder/kit/`
- Shared Remotion `node_modules` (symlink into your Remotion directory): `/home/yap/Test/photo-tells-remotion/node_modules`

## 3. Capture real browser actions (`--dry` only for final films)

Write a CommonJS array of scenes (`session` shared across shots that keep state, stable selectors/testids, `waitFor` before/after actions, `{ type: "measure", id, sel, padPx }` to record exact DOM bounding boxes for spotlights, real Blob/reload verification). Run:

```bash
recorder=/home/yap/tools/demo-recorder
node "$recorder/record-demo.js" "$scenes" --check
node "$recorder/record-demo.js" "$scenes" --dry --out="$capture_dir"
```

Verify `timestamps.json`: every expected shot must map to an existing `.webm` with no `error` field (even when the CLI exits `0`). Never submit `record-demo.js --out=demo.mp4` direct export as a final hackathon deliverable — use `kit/tts-prep.py`, `kit/retime-clips.mjs`, and Remotion for editorial control.

**Cursor, zoom & measured spotlight rule:**
- The DOM cursor and click ripple use viewport coordinates; `<CameraStage>` keeps a locked `16:9` viewport (`object-fit: fill`) so measured viewport percentages map 1:1 to `<SpotlightCallout>`.
- **Never hand-guess `xPct/yPct/wPct/hPct`** — always emit `{ type: "measure", id, sel, padPx }` in `scenes.cjs` and render `<SpotlightCallout rect={B[id].spotlights?.name} ... />`.
- **Never hold a `<SpotlightCallout>` across a click, scroll, or navigation** — end `toFrame` strictly before the DOM mutates.

## 4. Audio pacing, captions, and mandatory verification

- Run `python3 /home/yap/tools/demo-recorder/kit/tts-prep.py` so Edge TTS keeps one consistent voice, emits `.srt`, trims trailing Edge TTS silence, and generates `click.wav`.
- Run `node /home/yap/tools/demo-recorder/kit/retime-clips.mjs` (`setpts` retiming at 30fps, `~0.5–0.9s` between beats, zero long freeze-pad tails) to output `timeline.json`, `captions.en.srt`, and `voice-only.m4a`.
- Place captions exclusively via `<CaptionBar>` inside the bottom safe zone; confirm no cue overlaps controls, clips text, or flashes briefly.
- Sync `click.wav` + visual pulse/spotlight to mapped `clickFrames`.
- Verify every final MP4 before delivery with `node /home/yap/tools/demo-recorder/kit/verify-demo.mjs --video <out.mp4> --out-dir verify --voice-only <voice-only.m4a> --timeline timeline.json`: confirm clean `ffprobe`/decode, zero unintended voice silence `> 1.2s`, and **visually inspect** extracted frames (opening photo + credit, complete architecture diagram, click before/after zoom, result + persistence, ending) before signing off.
