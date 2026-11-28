# DESIGN.md — visual direction & layout archetypes for demo videos

Distilled from slide-design research (pitch-deck guides, color-psychology
references, and open-source style selectors). Read BEFORE authoring scenes.

## Why demos look "samey" (and how to break the habit)

Models default to `#0B0F17` dark slate + `#10B981` emerald green + centered
text whenever they author slides without looking at visual references first.
**Never author blind.** Look at the rendered swatches and reference templates
first, then commit to ONE distinct archetype and vary your **card layouts**
across the video.

## 1. Look → extract → mimic (vision workflow)

Always inspect visual references with `read` before writing `scenes.js`:

1. **Theme Presets (`references/presets/*.png`)** — 7 distinct palettes &
   font pairings (`dark-premium`, `terminal`, `editorial`, `swiss`, `playful`,
   `neo-brutal`, `luxury`). Regenerate with `node tools/swatches.js`.
2. **Built-in Card Layouts (`references/layouts/*.png`)** — 6 structural
   layouts (`hero`, `split`, `compare`, `metrics`, `steps`, `terminal`) built
   directly into `card.html`.
3. **Full HTML Reference Decks (`references/templates/*.png` & `*.html`)** —
   4 complete, live-animated slide decks with radically different aesthetics:
   - `references/templates/editorial-clinical.html` (warm paper, Fraunces serif, evidence bars)
   - `references/templates/swiss-grid.html` (architectural white grid, Space Grotesk, giant KPIs)
   - `references/templates/neo-brutal-pitch.html` (hard black borders, offset shadows, yellow highlights)
   - `references/templates/cyber-terminal.html` (CRT phosphor green, scanlines, HUD trace)
4. **Narrative Arcs (`references/templates/scene-arcs.js`)** — 4 distinct
   storytelling structures (`coldOpen`, `editorialProof`, `startupPitch`,
   `devSecurity`) so videos don't all follow the same 4-scene skeleton.

## 2. The decision protocol — ask or pick?

1. **Brief implies a clear register** → pick the preset, state it in one line
   ("using `editorial` because clinical dosing tool"), move on:
   - security / hacker / CLI / compilers → `terminal`
   - developer SaaS / AI infrastructure → `dark-premium`
   - finance / enterprise / benchmarks → `swiss`
   - healthcare / research / policy / journalism → `editorial`
   - education / consumer / community → `playful`
   - startup pitch / bold opinionated consumer app → `neo-brutal`
   - luxury / creative studio / awards → `luxury`
2. **Ambiguous or brand-visible** → ask the user, offering 2–3 presets with
   one-line mood descriptions. Do not silently default to `dark-premium`.
3. **Never** mix palettes across scenes. One preset for the whole video.
4. **Vary card layouts across scenes**: never use `layout: "hero"` for two
   cards in a row. Alternate `hero` (cover) → `compare` (problem) → `steps`
   (architecture) → `metrics` (impact).

## 3. Built-in Card Layouts (`card.layout`)

Every card scene supports `preset` + `layout` without writing custom HTML:

| `card.layout` | Fields used | Best for |
|---|---|---|
| `"hero"` (default) | `kicker`, `title`, `sub`, `foot` | Cover slide, bold section statement, closing CTA |
| `"split"` | `kicker`, `title`, `sub`, `items: ["Head::Body", ...]` | Explaining core thesis on the left + 2–3 numbered pillars on the right |
| `"compare"` | `kicker`, `title`, `leftTitle`, `rightTitle`, `left: [...]`, `right: [...]` | Status Quo (red ×) vs. Our Approach (accent ✓) |
| `"metrics"` | `kicker`, `title`, `sub`, `items: ["99.4%::Accuracy", ...]` | Big KPI numbers, latency benchmarks, unit economics |
| `"steps"` | `kicker`, `title`, `sub`, `items: ["Ingest::Parse DOM", ...]` | 3–4 stage architecture or workflow pipeline |
| `"terminal"` | `kicker`, `title`, `sub`, `termTitle`, `code` | CLI invocation, scanner trace, SDK snippet |

Or pass a live animated HTML deck directly:
```js
{ name: "evidence", duration: 4.5,
  card: { html: "references/templates/editorial-clinical.html", slide: "#editorial-1" },
  vo: "..." }
```

## 4. Universal design rules

- One idea per slide/scene. The headline states the point, not the topic.
- 3-second comprehension: biggest element = the takeaway.
- Caption safe area: burned-in subtitles occupy the bottom ~140px of 1080p.
  Keep card content above that zone.
- Action titles ("Weight-based dosing fails before the syringe") beat labels ("Problem").
