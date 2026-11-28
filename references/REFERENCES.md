# REFERENCES — visual swatches, layouts & slide templates

Always inspect these visual assets with `read` before authoring a demo video so
your output has a distinct, intentional visual identity.

## 1. Preset Swatches (`references/presets/*.png`)

Rendered by `node tools/swatches.js`. Each preset pairs a distinct color
palette with real Google Fonts (`Fraunces`, `Space Grotesk`, `Plus Jakarta Sans`,
`JetBrains Mono`, `Syne`, `Cormorant Garamond`) and surface treatments:

- `references/presets/dark-premium.png` — deep navy + neon teal
- `references/presets/terminal.png` — CRT phosphor green + scanlines
- `references/presets/editorial.png` — warm cream paper + literary serif
- `references/presets/swiss.png` — crisp white architectural grid + orange accent
- `references/presets/playful.png` — warm cream + expressive display type
- `references/presets/neo-brutal.png` — dotted stone + hard black borders & offset shadow
- `references/presets/luxury.png` — deep plum + champagne gold serif

## 2. Structural Card Layouts (`references/layouts/*.png`)

Built into `card.html` via `card.layout`:

- `references/layouts/hero.png` — `layout: "hero"`
- `references/layouts/split.png` — `layout: "split"`
- `references/layouts/compare.png` — `layout: "compare"`
- `references/layouts/metrics.png` — `layout: "metrics"`
- `references/layouts/steps.png` — `layout: "steps"`
- `references/layouts/terminal.png` — `layout: "terminal"`

## 3. Ready-to-Use HTML Slide Templates (`references/templates/`)

When authoring custom `slides.html` decks (or loading live HTML slides via
`card: { html: "...", slide: "#id" }`), study and adapt these 4 reference decks
instead of defaulting to dark-slate + emerald:

- `references/templates/editorial-clinical.html` (`editorial-clinical.png`)
- `references/templates/swiss-grid.html` (`swiss-grid.png`)
- `references/templates/neo-brutal-pitch.html` (`neo-brutal-pitch.png`)
- `references/templates/cyber-terminal.html` (`cyber-terminal.png`)
- `references/templates/scene-arcs.js` — 4 narrative arc patterns (`coldOpen`, `editorialProof`, `startupPitch`, `devSecurity`)

## 4. Using a user-supplied reference image

If the user drops a PNG/JPG here (e.g. `references/brand-slide.png`):

1. `read` the file — you can see it
2. Extract: bg tone (light/dark), accent hue, type feel (serif/sans/mono,
   weight, tracking), spacing density, radius, decoration motifs
3. Either pick the closest preset + overrides, or write a custom card
   HTML/slide that mimics it — then screenshot and compare side-by-side
   before recording.
