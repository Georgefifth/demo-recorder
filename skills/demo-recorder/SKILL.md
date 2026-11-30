---
name: demo-recorder
description: Plan, record, edit, and verify real browser product demos and hackathon videos with the local demo-recorder CLI. Use for screen walkthroughs, narrated demos with captions, animated system architecture diagrams, and revisions for pacing or cursor accuracy.
---

# Demo Recorder

## Design the video around what the viewer needs to see

Read the app's source, test the running build, and identify the result the demo needs to prove. For a hackathon video, a useful structure is the problem in context, how the build works, a real app walkthrough, and the outcome. Put the technical segment where it best supports the story. Give each shot a visible purpose and vary the framing across photos, diagrams, the app, and close-ups. Use the wide app view for orientation, then push in on an action or result when it improves readability.

Start with a concrete situation and explain the problem early. A relevant, credited photo can establish context before the app appears. If using found assets, keep a record of their source and usage terms. When working from a reference video, identify the particular cut, framing, or action sequence to adapt. TravelBuddy shows how photos and a technical explanation can frame a live workflow. Figma's Quick Add demo at 1:40 gives the viewer an action followed by a visible result. [TravelBuddy](https://youtu.be/faeFNYilWSY) · [Figma Quick Add](https://www.youtube.com/watch?v=xf9oTpeoZYQ&t=100s)

Write the voiceover as complete explanations people can understand when spoken aloud. Name the action, the effect, and why it matters where relevant. Avoid disconnected teaser fragments, slogans, and lines that repeat a visible button without explaining the result. Use screen titles to orient and captions to follow the actual speech. Put narration, the matching visual, and the intended timing next to each other when drafting the shot list. If revising approved narration, preserve its wording unless the brief calls for a rewrite.

## Show the architecture with components and data flow

If the brief calls for a technical section, build a component diagram from the actual source and runtime. Use boxes or icons for components and label arrows with the data or calls they carry. Group components by runtime boundary, such as browser, server, worker, or external provider. When they matter to the explanation, show build-time tooling, browser runtime, and local or remote storage as separate regions. Give distinct paths, such as read, transform, and verify, their own visual treatment when it helps the viewer follow the flow. Include only real infrastructure. A client-only app can show input, browser UI, processing and verification, and local output without inventing a server or database.

Reveal groups in narration order and hold the full diagram long enough to read. In Remotion, make the diagram a separate composition if it needs to be exported as a standalone visual. Use color or line styling consistently when it distinguishes meaningful flows, with a legend when needed.

## Capture real browser actions

Locate the checkout that contains `record-demo.js`. Inspect its `record-demo.js`, `lib/schema.js`, and relevant `scenes/` examples. Capture needs Playwright and Chromium. Built-in narrated export also needs Edge TTS with network access, FFmpeg, and FFprobe.

Export a CommonJS array of scenes. Give each scene a `name`, use `url` to open a page, and share `session` across shots that must preserve browser state. Use `vo` for built-in narration. Choose stable selectors. Wait for the relevant element before the action and for the actual expected state afterward. Use fixed waits for deliberately readable holds. When an export is part of the demo, verify the artifact the app actually generated. For example, Photo Tells reopens the same JPEG Blob created by Save and waits for the app's clean verdict. The browser-only capture can omit the native file chooser while still showing the app reading the file.

```bash
node "$recorder/record-demo.js" "$scenes" --check
node "$recorder/record-demo.js" "$scenes" --dry --out="$capture_dir"
```

`--check` validates syntax. After `--dry`, inspect `timestamps.json`: every expected shot should have an existing recording and no `error`, even when the process exits successfully. For a shared recording use the entries' `range` values to separate footage. Each entry's `focus[].t` is relative to that shot. For a simple narrated export, omit `--dry` and set `--out=/absolute/path/demo.mp4`. For B-roll, diagrams, and close control of timing, edit the dry capture in Remotion or the project's existing editor.

The recorder draws a fixed DOM cursor using viewport coordinates. If using CSS zoom for readability, zoom the app container and keep the cursor and click ripple outside it. For alignment problems, account for the drawn SVG cursor's hotspot and compare its tip to the real `pointerdown.clientX/Y` and the button's viewport bounds at press time. Keep the cursor and app in the same recorded image when reframing in post. For a decisive click, show enough of the interface to orient the viewer, cut or push into a close-up as the cursor approaches, and hold until the visible response can be read. Frame the button label and cursor tip together. If the result is elsewhere on screen, reframe after the press. Check the action frame in the final MP4 as well as the app's result.

## Edit and verify the finished MP4

- Time actions and related captions against the recorded footage and audible voiceover. The built-in exporter treats capture length and scene `duration` as floors, so a lower `duration` will leave long capture tails in place. With a custom edit, measure the last audible speech in each narration clip, including silence already baked into the file, and trim around that point while preserving the time needed to see the clicked control and the result. Roughly 0.6–0.9 seconds between narrated beats is a starting point. Reading a complex result can need a longer deliberate hold.
- Generate caption cues from the actual narration. Recalculate timestamps after cuts and check for overlaps, missing lines, and captions hiding the controls or result. If using supplemental music or sound effects, keep speech intelligible and check voice timing separately where the mix masks silence.
- Use `ffprobe` to check the exported streams and duration. For a voice-only mix, run `ffmpeg -hide_banner -i "$video" -af silencedetect=noise=-42dB:d=0.8 -vn -f null -` to find suspicious gaps, then review them against the picture. Sample frames from the opening, complete diagram, real clicks, and final result. Repair failed checks and rerun them before declaring the film complete.
- Deliver a playable MP4 and relevant evidence, such as decisive frames, a caption sidecar, or timing measurements. If a planning, animation, or caption skill was requested or used, state its concrete contribution and point to the resulting artifact.
