# demo-recorder — scene spec → narrated, captioned mp4

You **author `scenes.js`**. The pipeline turns it into a narrated, captioned,
1080p demo video. You never drive the browser or ffmpeg directly.

## Pipeline (what happens to your file — read-only context)

```
scenes.js ──► capture (playwright) ──► out/raw/scene-XX.webm + timestamps.json
          ──► post ──► edge-tts per scene → freeze-pad clips to VO length
                    → captions.ass → ffmpeg concat → out/demo.mp4
```

- Each scene = one clip. `vo` text becomes the voiceover AND the caption
  (override with `caption`). If VO is longer than the clip, the last frame is
  freeze-held to fit — the video never desyncs.
- Card scenes render `card.html` (title card) for `duration` seconds.

## Isolation — safe to run unattended

- **Zero screen impact**: everything runs headless, including extensions
  (pipeline auto-uses full chromium's `--headless=new` when `--extension` is
  passed). The user's screen is never taken over; safe to run in the
  background or on CI.
- **No ambient audio**: capture records page frames only — no mic, no system
  audio. All sound in the output comes from generated TTS.

## Scene schema — the contract

```ts
type Scene = {
  name: string;                    // required, for logs
  url?: string;                    // page to open (exactly one of url|card)
  card?: {
    title?: string; sub?: string; foot?: string; kicker?: string;
    image?: string;                                // local PNG/JPG path (full-bleed card)
    figma?: { file: string; node: string; scale?: 1|2|3|4 };  // optional plugin
    // style overrides for the HTML template — pick per project, don't default:
    accent?: string; bg1?: string; bg2?: string; theme?: "light";
  };
  duration?: number;               // card scenes only — seconds on screen (default 3)
  actions?: Action[];              // url scenes only
  vo?: string;                     // voiceover + caption text for this scene
  caption?: string;                // caption override (vo still speaks)
};

type Action =
  | { type: "goto"; url: string }              // in-page navigation
  | { type: "fill"; sel: string; text: string; typewrite?: boolean; delay?: number }
  | { type: "type"; sel: string; text: string; delay?: number }   // real key events
  | { type: "click"; sel: string }
  | { type: "hover"; sel: string }
  | { type: "wait"; ms: number }
  | { type: "waitFor"; sel: string; timeout?: number }            // default 10s
  | { type: "scrollIntoView"; sel: string }
  | { type: "exec"; js: string }               // arbitrary page JS — last resort
  | { type: "screenshot"; path: string };
```

## Commands

```bash
node record-demo.js scenes.js --check        # validate only — run this first, always
node record-demo.js scenes.js --dry          # capture only, inspect out/timestamps.json
node record-demo.js scenes.js                # full run → out/demo.mp4
node record-demo.js scenes.js --extension=path/to/ext --headed --voice=en-US-AndrewNeural
```

`--extension` loads an **unpacked** MV3 extension dir into Chromium.
The pipeline auto-switches to the full chromium build (`--headless=new`),
so extensions work **fully headless — no display needed, zero screen impact**.
`--headed` is for live debugging only.

`--no-cursor` disables the synthetic cursor (on by default: a DOM-injected
arrow flies to each target before click/fill, with a click ripple — needed
because capture has no OS cursor).

## Hard rules — the ways models break this

1. **Validate before running**: `--check` is free. Fix every ✗.
2. **`waitFor` before interacting** — never `click`/`fill` a selector that
   might not exist yet. `page.goto` waits for DOM only, not your widget.
3. **VO budget**: ~2.5 words/sec reads naturally. A scene's visible duration
   should roughly match its VO — long VO = frozen frame staring at the viewer.
   Total hackathon demos: 30–60s, 4–8 scenes.
4. **Captions are derived from `vo`** — write VO as clean, captionable prose.
   Put punctuation in; it becomes subtitle phrasing.
5. **`typewrite: true`** on `fill` for visible typing (nicer on camera) — but
   it slows the scene; use it only where typing is the point.
6. **No surprise navigations** — stay on the URLs you were given or the user's
   own project. Never browse to arbitrary third-party sites.
7. **One idea per scene.** If a scene needs >4 actions, split it.
8. Card scenes: `kicker` defaults to "demo". Keep titles ≤ 5 words.

## Worked example — scenes/phishlens.js

A real scene file that produced a submitted hackathon demo video:

```js
// scenes/phishlens.js
module.exports = [
  { name: "title",
    card: { title: "PhishLens", kicker: "TLN Cybersecurity Challenge 2026",
            sub: "Private, explainable phishing detection — in your browser",
            foot: "MIT · github.com/Georgefifth/phishlens" },
    duration: 3,
    vo: "PhishLens spots phishing links before you click — no cloud, no tracking." },
  { name: "analyzer", url: "https://georgefifth.github.io/phishlens/",
    actions: [
      { type: "waitFor", sel: "#u" },
      { type: "fill", sel: "#u", text: "http://paypa1-secure-login.tk/verify/account/update", typewrite: true },
      { type: "click", sel: "#go" },
      { type: "wait", ms: 2000 },
      { type: "scrollIntoView", sel: "#out" },
      { type: "wait", ms: 1500 },
    ],
    vo: "Paste a suspicious link and it explains exactly why — lookalike characters, free TLDs, credential bait." },
  { name: "bait", url: "https://georgefifth.github.io/phishlens/web/demo/paypal-verify.html",
    actions: [ { type: "wait", ms: 3000 } ],
    vo: "Inside a real browser, the extension warns you before you type a password." },
  { name: "endcard",
    card: { title: "PhishLens", kicker: "local · explainable · free",
            foot: "github.com/Georgefifth/phishlens — MIT" },
    duration: 3,
    vo: "Open source, MIT licensed. The link is below." },
];
```

## Visual direction — choose deliberately

Do NOT default every video to dark-teal "premium SaaS." Pick a visual
language that fits the project before authoring cards or slides. Rough
archetypes to mix from:

| Archetype | Feels like | Palette cue | Type cue |
|---|---|---|---|
| Terminal/brutalist | hacker tools, security | mono green on black, hard edges | mono font, no rounding |
| Editorial serif | research, reports | off-white paper, ink black, one red | serif headlines + sans body |
| Playful | edu, kids, games | warm paper + saturated primaries | rounded sans, big friendly numerals |
| Swiss minimal | enterprise, fintech | white, single accent, strict grid | one sans, tight tracking |
| Dark premium | dev tools, AI | deep navy + one neon accent | giant bold sans, glow accents |

Apply via `card.accent`/`bg1`/`bg2`/`theme` on the HTML template, or design
fully custom cards in Figma (`card.figma`) / as images (`card.image`).

## Optional plugin: Figma cards

Core pipeline has zero external deps. If a card should be a designed frame
from Figma instead of the HTML template:

```js
{ name: "title", duration: 3,
  card: { figma: { file: "5uARhJgnKzq2BnITnskraX", node: "1:2" } },
  vo: "..." }
```

- Requires `FIGMA_TOKEN` env (personal access token: figma.com → Settings → Security).
- Frame exports are cached in `out/cards/` — re-runs don't re-download.
- `node` is the frame's node ID (right-click frame → Copy link → `node-id=1%3A2` → `1:2`).
- `card.image` takes a local path directly — skip Figma entirely if the PNG already exists.

## Iteration loop

```bash
node record-demo.js my-scenes.js --check     # schema OK?
node record-demo.js my-scenes.js --dry       # capture works? check timestamps.json
node record-demo.js my-scenes.js             # ship it → out/demo.mp4
```

If a scene errors, capture logs `!` and keeps going — check `timestamps.json`
for entries with `error` and fix the selector or timing.

## Runtime deps (already installed on this machine)

`playwright` (chromium), `ffmpeg`/`ffprobe`, `edge-tts`. All local, no API keys.
