# Assets and icons

Figma returns image and SVG layers as temporary URLs. Nothing temporary may survive into the tree:
the work is not done until every referenced asset is a local file with a stable path.

## 1. Enumerate before coding

From the `get_design_context` payload list every image/SVG layer with: node id, layer name, exported
size, format, and the slot it occupies. An asset with no slot is not used; a slot with no asset is a
missing export — ask for it, do not draw a substitute.

## 2. Export

- Export at the node's real size (e.g. an illustration node is `140×140`; a full-dialog screenshot is
  not an asset).
- **Primitives are CSS, not files**: a small `ELLIPSE` (dot, ≤12px) is `rounded-full` + a background,
  a zero-height `LINE` is a border. Exporting those produced empty or 2px files in an icon folder;
  `figma-spacing` now prints `dot — ... no export needed` / `divider` for them.
- Photos/illustrations: `.webp` (or `.png` when it must be exact), SVG for icons and vector art.
- Name by role, not by Figma layer name: `empty-state-illustration.svg`,
  `playbar-waveform-idle.svg`. Layer names in Figma are unreliable — swapped `back`/`next` labels
  have shipped before; verify the visual, not the name.
- Save the provider-downloaded file; do not re-export through a browser screenshot unless explicitly
  told to.

## 3. Place it where this branch keeps that section

Two patterns exist; pick the one your checkout actually has and say which in the handoff.

- App surfaces: `public/images/<area>/...`, imported as a public path (`/images/...`).
- Landing: `public/landing/design/<section>/...` with `public/landing/design/manifest.json` recording
  shipped sizes; sections import path strings through `next/image` with explicit `width`/`height`,
  `unoptimized` for SVG, and `alt=""` + `aria-hidden` when decorative. `figmaImagesMap` is a
  shrinking exception map for images with no owning section — delete an entry with its last importer,
  never add one for new work.

Verified at 2026-12-10: `public/images/landing/` and `public/animations/` exist; `public/landing/`
did not on `chore/cleanup-unused-code` (it exists on landing branches). Do not assume either.

## 4. Import

- Static, size-known art: `next/image` with explicit `width`/`height` (or a wrapper with a fixed
  aspect ratio), never a bare `<img>` for a shipped asset.
- Decorative image: empty `alt` + `aria-hidden="true"`. Informative image: `alt` from a translation
  key — not an English sentence inline.
- Lottie goes under `public/animations/`; video/audio under the existing media path for that feature.

## 5. SVGs

- Keep the root `width` and `height` from the export. Do not rewrite them to `100%` or strip them to
  make the SVG "responsive"; size the wrapper instead.
- Do not inline, redraw, re-path, recolour, or "clean up" a provided SVG. A needed colour comes from a
  token applied through the component that owns it — or from the designer.
- No base64 data URIs in components.

## 6. Icons — two options, choose on purpose

Every icon in the frame is one of two kinds of work. Decide per icon and record the choice in the
plan's asset table (§6); mixing the two inside one component without a note is how a screen ends up
with two stroke weights.

**The default is B.** "Looks like a lucide icon" is how a screen ships near-miss glyphs — the most
common icon defect this skill exists to stop. A is allowed only on evidence:

| Situation                                                                  | Option                    |
| -------------------------------------------------------------------------- | ------------------------- |
| The Figma icon component's name maps to a lucide name in **`references/icon-map.md`** (or the repo's equivalent) | **A — library icon** |
| The same Figma icon component is already rendered with that lucide icon by an existing consumer in `src/` — cite the file | **A** |
| Anything else: brand/product mark, file-type badge, multi-part or multi-colour glyph, internal opacity, custom overflow, no recorded mapping | **B — export from Figma** |
| Unsure                                                                      | **B**                     |

When an icon falls to B only because the mapping is missing, add a line to the plan's §7 proposing the
icon-map row, so the next screen can use A with evidence.

### Option A — library icon

- `lucide-react` for UI icons, only through a recorded mapping (above). Still confirm the glyph matches
  the frame's shape and stroke; a near-match is a deviation to record, never a silent substitution.
- Record the evidence in the plan: an icon-map row, or the consumer file that already pairs them.
- coss primitives size and dim their own SVGs: no numeric `size` prop, no manual opacity.
- Decorative icon → `aria-hidden="true"`. Meaningful icon → accessible name, and never the only signal
  for a status. Icon-only controls need a name and a ≥44px target; the target grows, the icon does not.

### Option B — export the icon from Figma and use it

1. **Look in `public/figma/icons/` first.** A designer-provided SVG there wins over any export: it is
   the source of truth, already named, and needs no round-trip. Record which file you used.
2. Select the **icon node itself**, not its row or container, and export it as SVG
   (`save_screenshots` with `format: 'SVG'`, or `get_screenshot` with `format: 'SVG'` for a nested id).
   A PNG of the row is not an icon.
3. Record node name and export size in the handoff.
4. Name by role in kebab-case — `more-icon.svg`, `file-type-doc.svg`, `star-filled.svg` — and place it
   where this branch keeps that component's assets (beside the component, or `public/images/<area>/`).
5. Use the export as-is: `<img>` or a static import, with explicit `width`/`height` equal to the export
   size, and keep the export's `viewBox`. Groups with `opacity` are the design's intent (a 0.6 group is
   why the glyph measures `#6C6C6C`, not `#101010`) — do not "clean" them.
6. Do not restyle the file: no fill overrides, no path edits, no re-export through a screenshot. If the
   design needs another colour, export that variant, or switch the `fill` to `currentColor` deliberately
   and say so.
7. Optimise it once, with the geometry contract checked — see [SVG optimisation](svg-optimization.md).
   A 3 KB Figma icon is routinely 1 KB of drawing; `--check` refuses a save that moved the viewBox,
   the root size, or an opacity group.
8. **Nested instance ids need the other export path.** An id shaped `I46408:67962;26392:14214` (an
   instance inside an instance) makes `save_screenshots` time out with "Unable to establish
   connection" — verified on five nested ids. `get_screenshot` with `format: "SVG"` returns base64 for
   the same id and works: decode it to the file, then optimise as usual. Only fall back to option A
   when both paths fail, and record which one you used.
9. **PNG is the last resort, and it is debt.** `get_screenshot` with `scale: 3` produces a raster of a
   vector: it cannot take a token colour, it is 5–20× the bytes, and it blurs on a 3× screen. Use it
   only when both SVG paths fail, and list every such icon in the handoff as a replacement request
   (`icon → needs SVG`). Silently shipping a 3× PNG is how a screen loses its icons later.
10. Verify: the file exists and is not empty, its dimensions equal the Figma bbox, it renders at that
   size, and its slot matches the frame. Replacing a hand-drawn approximation with the export should
   move the icon-region diff to roughly zero (it went 9.1% → 1.2% on one measured run).

Both options share: no icon drawn from scratch when an export exists, and no committed screenshots.


## 7. Proof, not vibes

For each asset, all four must be true before handoff: the local file exists and is not empty; it sits
in the design's slot (layer/position); it is referenced by the expected callsite; it renders at the
expected geometry (ratio, crop, optical size). A single substituted, stretched, or missing asset is a
failure, not a cosmetic note.

Screenshots taken for comparison are QA output, not repo content: write them to a temp directory
(e.g. `$WORK/`), never commit them.
