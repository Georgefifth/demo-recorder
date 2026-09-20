# REFERENCES — where to look for style

Canonical deck/presentation references a model can browse (webfetch) or that
a user can drop into this folder as images (model: use `read` on the image
file to actually see it).

## Preset swatches (self-generated)

`references/presets/*.png` — rendered by `node tools/swatches.js`.
Look at these before choosing `card.preset`. Regenerate after editing
themes.js or card.html.

## Classic decks (structure > decoration)

- Airbnb seed deck — problem→solution mirror; ~10 slides, no fluff
- Buffer seed deck — traction-first, real numbers, transparency
- Front Series A — 7/20 slides are metrics; the "proof block"
- CB Insights "29 unicorn decks" roundup — browseable gallery

Structure rules these share: problem first, traction before features,
one idea per slide, action titles, bottom-up numbers.

## Visual galleries

- Behance "presentation design" tag — real agency decks, current trends
- awwwards/Red Dot presentation cases — what's winning awards this year

## Using a user-supplied reference image

If the user drops a PNG/JPG here (e.g. `references/brand-slide.png`):

1. `read` the file — you can see it
2. Extract: bg tone (light/dark), accent hue, type feel (serif/sans/mono,
   weight, tracking), spacing density, radius, decoration motifs
3. Either pick the closest preset + overrides, or write a custom card
   HTML/slide that mimics it — then screenshot and compare side-by-side
   before recording.
