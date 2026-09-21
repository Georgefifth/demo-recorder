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
    image?: string;                                // local path OR https URL (downloaded+inlined)
    figma?: { file: string; node: string; scale?: 1|2|3|4 };  // optional plugin
    // style overrides — pick per project, don't default:
    preset?: "dark-premium"|"terminal"|"editorial"|"swiss"|"playful"|"neo-brutal"|"luxury";
    accent?: string; bg1?: string; bg2?: string; theme?: "light";
  };
  session?: string;                // share ONE browser page across consecutive
                                   // scenes with the same name — state persists
                                   // (logins, clicked-open panels, scroll pos).
                                   // A card scene inside a session renders as an
                                   // overlay ON that page — fades in/out, no reload.
  duration?: number;               // card scenes only — seconds on screen (default 3)
  actions?: Action[];              // url scenes only
  vo?: string;                     // voiceover + caption text for this scene
  caption?: string;                // caption override (vo still speaks)
  voice?: string;                  // per-scene TTS voice override (edge-tts name)
  pause?: number;                  // extra silent beat after the scene (seconds)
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
node record-demo.js scenes.js --check        # validate + VO-budget warnings
node record-demo.js scenes.js --dry          # capture only, inspect out/timestamps.json
node record-demo.js scenes.js                # full run → out/demo.mp4
node record-demo.js scenes.js --out=~/x/demo.mp4   # ~ expands; *.mp4 = filename
node record-demo.js scenes.js --extension=path/to/ext --headed --voice=en-US-AndrewNeural
node tools/frames.js slides.html             # HTML slide deck → PNGs for card.image
node test/smoke.js                           # regression: sessions, overlays, captions
```

`--extension` loads an **unpacked** MV3 extension dir into Chromium.
The pipeline auto-switches to the full chromium build (`--headless=new`),
so extensions work **fully headless — no display needed, zero screen impact**.
`--headed` is for live debugging only.

`--no-cursor` disables the synthetic cursor (on by default: a DOM-injected
arrow flies to each target before click/fill, with a click ripple — needed
because capture has no OS cursor).

`--no-zoom` disables focus zoom (on by default for url scenes): every aim
coordinate is logged to `timestamps.json`, and post.js animates a crop that
zooms ~1.55× toward each clicked/filled element, holds ~1.3s, then eases
out or pans to the next focus. This is the "attention directing" you see in
good demo videos — it happens automatically, no action syntax needed.

## Hard rules — the ways models break this

1. **Validate before running**: `--check` is free. Fix every ✗.
2. **`waitFor` before interacting** — never `click`/`fill` a selector that
   might not exist yet. `page.goto` waits for DOM only, not your widget.
3. **VO budget**: ~2.5 words/sec reads naturally. A scene's visible duration
   should roughly match its VO — long VO = frozen frame staring at the viewer.
   Total hackathon demos: 30–90s short-form is fine; up to ~4min if the video
   also carries plan/architecture sections (see Script & structure below).
4. **Captions are derived from `vo`** — write VO as clean, captionable prose.
   Put punctuation in; it becomes subtitle phrasing. Long captions are
   auto-chunked into ≤2-line cues (sentence-first, then word boundaries) —
   a 3-line caption means the VO itself is too long; split the scene.
5. **`typewrite: true`** on `fill` for visible typing (nicer on camera) — but
   it slows the scene; use it only where typing is the point.
6. **No surprise navigations** — stay on the URLs you were given or the user's
   own project. Never browse to arbitrary third-party sites.
7. **One idea per scene.** If a scene needs >4 actions, split it.
   Splitting ACROSS a product's interactive flow? Use `session: "x"` on the
   whole run — otherwise each url scene reloads the page and state is lost
   (e.g. a "start" button that reveals the real UI). Session scenes must be
   consecutive; the first one needs `url`, continuations may omit it.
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

## Visual direction — choose deliberately (see DESIGN.md)

Do NOT default every video to dark-teal "premium SaaS." Pick a visual
language that fits the project BEFORE authoring. Presets live in
`themes.js` — set `card.preset` or override with `accent`/`bg1`/`bg2`/`theme`.
DESIGN.md has the full archetype table + color psychology + selection rules.

Decision protocol: brief implies a register → pick, state it, move on.
Ambiguous or brand-visible → ASK the user with 2–3 preset options first.
One preset for the whole video — never blend.
If you can view images: `read` `references/presets/*.png` swatches (or any
reference image the user provides) before choosing — see DESIGN.md.

## Recommended structure — deck beats × live beats

The best demo videos **alternate designed slides and live action**:
slides make the argument, live scenes prove it.

```
card (cover)  →  card (problem)  →  LIVE (product in use)
→ card (how it works)  →  LIVE (the payoff moment)  →  card (CTA)
```

- **Presentation scenes** = `card`. Prefer **Figma-designed frames** for these:
  the visual ceiling of a designed slide beats the HTML template. Design the
  deck in Figma first (matching your chosen preset/archetype), then reference
  frames via `card.figma` — or export PNGs once and use `card.image`
  (the cover image is just another designed frame; same mechanism).
- **Demo scenes** = `url` + `actions`. Keep these for moments that must be
  *seen working* — typing, clicking, flipping, real output.
- Don't make every scene a card (static slideshow reads lazy) or every scene
  live (no narrative spine). Alternate.

## Optional plugin: Figma cards

Core pipeline has zero external deps. If a card should be a designed frame
from Figma instead of the HTML template:

```js
{ name: "title", duration: 3,
  card: { figma: { file: "5uARhJgnKzq2BnITnskraX", node: "1:2" } },
  vo: "..." }
```

- Requires `FIGMA_TOKEN` env — Figma → Settings → Security → Personal access
  tokens → generate with scope **File content: Read**. Persist via
  `export FIGMA_TOKEN=figd_...` in your shell rc, or prefix the command.
  Works fully headless (REST API — no Figma desktop needed).
- **Authoring slides in Figma via `use_figma` (MCP)**: the remote server
  (mcp.figma.com) needs `fileKey` as a **required** arg and an open editing
  session of that file — on Linux that's `figma-linux` (snap) or a browser
  tab logged into Figma with the file open. There is no official Linux
  desktop app. A "Failed to connect to MCP server" error from `use_figma`
  usually means the fileKey was missing or no client session has the file
  open — not a network problem.
- Frame exports are cached in `out/cards/` — re-runs don't re-download.
- `node` is the frame's node ID (right-click frame → Copy link → `node-id=1%3A2` → `1:2`).
- `card.image` takes a local path directly — skip Figma entirely if the PNG already exists.
- Frames pulled this way should match the video's chosen visual direction
  (DESIGN.md) — design them in the same file, same palette.

## Script & structure — learned from studying winning demos

**A demo video is the project's THINKING made visible, not a feature tour.**
A video that only shows the product working reads as a walkthrough, not a
pitch. Judges fund the reasoning: the problem, the insight, the plan, the
scaling path. If your scenes.js is only url+actions, it's incomplete.

**Write explanatory prose, not feature bullets.** Narrate *why*: "This
prevents the model from optimizing away the places we actually care about"
beats "Users can pin locations." Every on-screen action gets a reason.

**Structure that works** (~3–4 min budget):

1. **Hook** — problem/context montage or bold claim. A collage/photo/meme
   frame (`card.image`) can be a warmer opener than clean typography.
2. **Context slides** — 1–3 presentation beats establishing the problem and
   the insight BEFORE the product appears.
3. **Live demo** — the product doing the thing (use `session` to keep state
   across slide interruptions).
4. **How it's built** — architecture/stack with rationale ("local
   persistence first, cloud sync in week 3"). Hand-drawn diagrams
   (Excalidraw → PNG) read as authentic.
5. **Plan** — concrete timeline/roadmap; judges fund plans.
6. **Who + scale** — audience, before/after, expansion path.

**Presentation scenes deserve designed assets**, not just text cards:

- Prefer Figma/Stitch-designed frames (`card.figma` or exported PNGs via
  `card.image`) over the plain HTML template for narrative slides.
- **Caption safe area**: burned-in subtitles occupy the bottom ~180px of
  1080p. Keep slide text/footers above that zone — a footer at the very
  bottom WILL sit under the captions.
- **Bring in topical imagery** — `card.image` accepts https URLs, so a
  fitting photo/screenshot found on the web can sit inside a slide scene
  directly. Design richer composites in Figma when a bare image isn't enough.
- No real UI yet? Generate mockups in Google Stitch, polish in Figma,
  pull frames into scenes — fake-UI walkthroughs are legitimate for
  concept demos.

### Stitch → Figma → pipeline (manual upstream, automated downstream)

Stitch (stitch.withgoogle.com) has no API and needs a Google login — it is a
*manual* design step. The pipeline only consumes its output:

1. Stitch: prompt the screen/page → refine → **Copy to Figma** (built-in) or
   export PNG.
2. Figma: paste into your deck file, fix typography/spacing/palette to match
   the video's visual direction.
3. Export the frame (Figma → Export PNG, or keep in Figma and use
   `card.figma` node IDs).
4. `card.image: "assets/screen.png"` or `card.figma` → scene.

Same recipe for non-Stitch sources: hand-drawn diagram (Excalidraw), web
image (`card.image` takes https URLs directly), or authored HTML
(`slides.html` → `tools/frames.js`).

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
