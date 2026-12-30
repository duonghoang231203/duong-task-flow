# Optimising an SVG exported from Figma

Figma exports carry precision nobody needs — long decimals, redundant groups, white `DOC` letters
split into three paths — and an icon of 3 KB is often 1 KB of actual drawing. Optimise after export,
before commit, and prove the drawing did not move.

## The script

```
npm ci --ignore-scripts --prefix <skill>/scripts                       # svgo, once
node <skill>/scripts/optimize-svg.mjs icon.svg       # -> icon.min.svg, medium preset
node .../optimize-svg.mjs icon.svg --check --preset low --out public/images/icons/
```

`--check` refuses to save when the geometry contract changes: root `viewBox`, root `width`/`height`,
and the number of `opacity` groups must survive. That contract is why this skill does not use a bare
`svgo` invocation — the defaults happily drop all three.

## Presets

| Preset   | Settings                          | Use for                                                    |
| -------- | --------------------------------- | ---------------------------------------------------------- |
| `medium` | `multipass`, `floatPrecision: 2`  | default for every icon and illustration                     |
| `high`   | no multipass, `floatPrecision: 5` | artwork where a subdivision seam or fine curve is visible    |
| `low`    | `multipass`, `floatPrecision: 1`  | small decorative glyphs after a visual check; never text or logos with fine detail |

Measured on two real Figma exports from this repo (96×96 render at 3×, compared pixel by pixel against
the original):

| File            | Raw → medium        | Render diff | Raw → low          | Render diff |
| --------------- | ------------------- | ----------- | ------------------ | ----------- |
| `more-icon.svg` | 1390 → 476 B (−66%) | 0.05%       | 1390 → 434 B (−69%) | 0.09%      |
| `doc-badge.svg` | 3104 → 1294 B (−58%)| 0.05%       | 3104 → 914 B (−71%) | 0.25%      |

`medium` is visually identical at this size. `low` moved a shape edge by up to 118/255 — acceptable
for a decorative glyph, not for a mark a user recognises.

## What must survive

- `viewBox` and root `width`/`height` — the icon's slot and its layout size.
- `opacity` groups — a 0.6 group is why the glyph reads `#6C6C6C`, not `#101010`.
- ids referenced by `clipPath` / `use` / `mask` — `cleanupIds` keeps referenced ones; do not hand-strip.
- `fill`/`stroke` a token depends on, including `currentColor` where the icon is meant to inherit.

## Embedded raster

SVGO cannot compress a base64 bitmap. If the SVG contains `<image href="data:image/…">`, either
re-export that layer as a separate image asset, or run a raster pass (Sharp: cap to the frame's
`width`/`height`, no upscale, WebP `quality 80, effort 4`) before the SVG pass. The NoteX tooling in
`AI-NoteX-Admin-FE` does exactly this — client SVGO in a worker for files over 100 KB, a server route
for raster payloads. A skill run only needs the local SVGO step; reach for the raster pass when the
exported file is image-heavy, and say so in the handoff.

## Downstream conversions

- **Inline JSX**: `class`→`className`, `for`→`htmlFor`, kebab attributes→camelCase except `data-*` and
  `aria-*`, and keep `viewBox`. Only for icons that must inherit `currentColor`.
- **Data URI** (`data:image/svg+xml,…`): for CSS backgrounds. Prefer `<img>`/static import for shipped
  assets.
- **Prettify**: for review only; the shipped file stays minified.

## Verify

Render the original and the optimised file at the same size and pixel-diff them (≤0.1% at 3×, edges
only). A size win with a visible edge shift is a regression, not an optimisation. Compare the
optimised file against the **original export**, never against a screenshot taken earlier.

## Don't

- Don't optimise before the Figma comparison; the comparison target is the original render.
- Don't strip dimensions to make an icon stretch — size the wrapper.
- Don't inline SVG from an untrusted source without sanitising; SVGO is a compressor, not a sanitiser.
