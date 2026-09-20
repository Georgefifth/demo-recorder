# DESIGN.md — visual direction for demo videos

Distilled from slide-design research (pitch-deck guides, color-psychology
references, and open-source style selectors). Read BEFORE authoring scenes.

## Look → extract → mimic (vision workflow)

If you can view images, use it — don't design blind:

1. `references/presets/*.png` — swatches of every preset (`node tools/swatches.js`
   to regenerate). READ them before choosing; don't pick by name alone.
2. User-supplied reference (screenshot, brand slide, mood image) → `read` it,
   extract its design tokens: bg tone, accent hue, type feel, spacing density,
   radius, decoration motifs → map to closest preset + overrides, or write a
   custom card HTML that mimics it.
3. Render one swatch of your result and compare against the reference
   side-by-side before committing to a full scene file.

External inspiration sources are listed in `references/REFERENCES.md`.

## The decision protocol — ask or pick?

1. **Brief implies a clear register** → pick the preset, state it in one line
   ("using `terminal` because security tool"), move on.
   - security/hacker/dev tools → `terminal` or `dark-premium`
   - finance/enterprise/briefing → `swiss`
   - research/report/journalism → `editorial`
   - education/kids/campaign → `playful`
   - startup pitch / bold opinion → `neo-brutal`
   - luxury/hospitality/awards → `luxury`
2. **Ambiguous or brand-visible** → ask the user, offering 2–3 presets with
   one-line mood descriptions. Do not silently default.
3. **Never** mix palettes across scenes. One preset for the whole video.
   A committed "wrong" choice still looks designed; a blend looks generated.

## Universal rules (apply under every preset)

- One idea per slide/scene. The headline states the point, not the topic.
- 3-second comprehension: biggest element = the takeaway.
- Three colors max: dominant + accent + neutral. Semantic red = warning only.
- Whitespace ≥ 40%. Crowded slides read as anxious.
- Type: one family, size does the hierarchy (headline 3–4× body). Two max.
- Action titles ("Detection has a ceiling") beat labels ("Analysis").

## Color psychology quick table

| Hue | Signals | Use for |
|---|---|---|
| navy/blue | trust, authority | corporate, health, gov |
| teal/green | growth, calm, "safe" | sustainability, verdicts |
| red/orange | urgency, energy | CTAs, warnings, bait |
| warm yellow | optimism, attention | education accents (sparingly) |
| black/charcoal | premium, serious | hero/section slides |
| purple/plum | creativity, ceremony | innovation, awards |

## Presets live in themes.js

`card.preset: "playful"` resolves accent/bg/theme automatically; individual
`accent`/`bg1`/`bg2` fields still override. Card radius/type hints in the
preset are guidance for any custom HTML/Figma cards you build alongside.
