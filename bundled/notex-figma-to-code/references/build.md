# Build

Writing the screen once the mapping and decisions are settled.

## Home

The owning feature slice, `features/<slice>/ui/`, unless the part is genuinely shared. Callers use
published entries — the slice's root index module, a file directly in the slice root, or a facet with
its own index module — never a deep path. `src/shared` never imports a feature: it publishes a port
and the composition root binds the adapter.

## Order — one section at a time, leaves first

Build the sections in the order of plan §1 (leaves and repeated parts first, the shell last), and run
the box diff on each section before starting the next — not once at the end. A wrong padding found in
the first row is one fix; found after the whole screen is built, it is a fix plus every layout that
was tuned around it.

```
for each section in plan §1:
  translate its §3 layout tree to JSX (classes as written, colour/type from §4, controls from §5)
  tag data-figma names from the tree
  figma-boxes.mjs + figma-box-diff.mjs on that section (dev server) → fix → ≤ 3 rounds
  mark the section ✓ in §1 and its rows Built + Measured in §2
then compose the shell, and run the evidence pass (step 7) on the whole frame
```

## Layout

Translate the section's §3 layout tree, line by line: each line is one element with its classes. Where
the tree is silent or a line is still `(measured)`, fall back to [layout decisions](layout-decisions.md)
for which signal to trust and which cases are legitimately absolute. Mobile-first; test the mobile
branch as deliberately as the desktop one. If the frame can only be expressed with fixed positioning,
say why in the handoff instead of hiding the decision in CSS.

## Text

`Typography` components from `src/shared/components/common/Typography.tsx`, chosen by semantic rank
before style. Do not re-derive size/weight classes for reusable type, and keep one H1 per page.

## Copy

A key in `messages/en/*.json` (`en` is the source), consumed with `useTranslations` from `next-intl`.
No user-facing literal, no English sentence inline. `npm run i18n:verify` compares catalogues, ICU
arguments, and shape. The frame's own strings are placeholder copy — never paste them into components.

## Controls

coss conventions: semantic tokens before palette, variants and `size` props before `className`,
`flex flex-col gap-*` over `space-*`, `size-*` for squares, `data-slot` selectors, no numeric icon
`size`, `variant="ghost"` for overlay close buttons. Radix is legacy: no new imports; migrate on touch.

## Overlays

Compose `BaseModal`, `AppDrawer`, `AppDropdownMenu`, `AppSelect`, `TooltipHint` / `LabelWithTooltip`.
`BaseModal` carried no `role="dialog"`, `aria-modal`, focus trap, Escape dismissal, or focus return at
2026-12-10 — new modal work adds them, and never describes them as present.

## Sizing

A Figma frame's pixel box is evidence, not a layout instruction. Implement **intrinsic** sizing:
`width: 100%` inside the parent, `min-height` from the padding plus line boxes, `flex` with `min-width: 0`
so children truncate instead of pushing, and `gap` from the spacing scale. Never ship `width: 343px`.

- **One source of spacing per edge.** Never stack `gap` with `margin` on the same axis: a 4px `gap`
  plus a 4px `margin-left` renders 8px where the frame has 4px. Pick one mechanism per edge and, if a
  nested element needs different spacing, change the gap, not both.
- **Use the formula.** Spacing comes from the measured deltas, one scale step per gap (`gap-3.5` for
  14px on the default 4px scale) — see [spacing formula](spacing-formula.md). No per-screen spacing
  variables, no `[14px]`, and do not flatten a rhythm into one gap.
- **Derive the vertical rhythm, don't guess a scale.** Measure the top edge of each block in the frame
  (a pill's grey band, a row's ink) at the render scale, then set one `gap` per level to reproduce the
  deltas. On the bottom sheet this moved the second pill from 292→258 CSS against the frame's 256 and
  the whole-screen diff from 6.6% to 5.6%; the first guess (24px everywhere) was 36px out.
- **Decoration must not move boxes.** A `border-bottom` used as an underline adds a pixel of layout
  height and shifts the whole row's centring (measured: every child dropped 0.67px). Draw decorations
  with a pseudo-element or an inset shadow, then re-check the edge table.
- **Mirror the frame's nesting.** If Figma groups `[icon][text]` inside one auto-layout with gap 4 and
  puts that group beside the overflow action with gap 8, reproduce both levels; one flat row with a
  single gap cannot express two spacings.
- **Check spacing by coordinates, not by eye.** After rendering, measure the edge pairs the frame
  pins (icon right → text left, text left → icon left) at the same scale and compare the deltas. An
  eye check passed an 8px gap against a 4px design; the coordinate table caught it immediately.
**Parity clamps live in the test harness, not in the source.** When Figma fixed one box (a title at
240px) and the code is fluid, clamp it only for the comparison:
`--css "[data-figma='row/title']{flex:0 1 240px}"` on `<skill>/scripts/figma-box-diff.mjs` / `<skill>/scripts/figma-diff.mjs`
(or `--css-file` for several rules). Nothing test-only ships. Then prove the fluid build by rendering
at several widths, without the clamp, and checking that the row height stays constant while text
truncates.

## Type fit and truncation

- **Read the real `letterSpacing`** from the text style before adopting one. If the payload does not
  expose it, say so and mark `FIGMA_UNVERIFIED` — a hand-tuned `-0.2px` is a guess, and it tightens a
  title and its metadata by different amounts.
- **Normalise the unit before using a number.** Node data returns `lineHeight` as
  `{"unit":"PIXELS","value":20}` and, where a `letterSpacing` appears at all, the same
  `{unit, value}` shape. `PERCENT` is a fraction of the font size → `em` (`value / 100` em); `PIXELS`
  → `px`. Never paste `"-0.5%"` into `px`, never treat the object as a number, and never mix units
  across sibling text styles.
- **A `…` in Figma is a truncation result, not content.** Put the real string in the data and let CSS
  cut it: `truncate` (or `line-clamp-*`) on the text, `min-w-0` on **every** flex/grid ancestor that
  would otherwise push. Verify `scrollWidth > clientWidth` on the clamped node — a string that fits
  renders no ellipsis and the row silently looks different.
- **Read truncation from the payload first.** A patched `figma-mcp-go` sends `textTruncation`
  (`ENDING` / `DISABLED`) and `textAutoResize`, and the builder turns them into `truncate: true` /
  `false` for you. `textAutoResize` is the tie-breaker a name cannot give: `WIDTH_AND_HEIGHT` means
  the layer hugs its text (no `truncate`), `HEIGHT` / `NONE` mean a fixed width that can cut, and
  `TRUNCATE` is Figma's own ellipsis on that layer. Only when **neither** field is present (an
  unpatched plugin) derive it from the frame's rendered `…` and set `"truncate": "inferred"` on that
  node in the boxes spec, noting it in the plan. Writing `true` because a title looks long is a guess.
- **`next/font` needs `subsets: ['latin', 'vietnamese']`.** Vietnamese copy without the `vietnamese`
  subset falls back per glyph; diacritics change advance widths, so every measured edge drifts.
- Type is the first thing to suspect when a text-heavy diff stays high after the boxes line up — see
  [visual diff](visual-diff.md).

## States

hover, focus-visible, pressed, selected, disabled, loading, empty, filtered-empty, error, invalid,
reduced motion. Pair every state with a non-colour signal. Loading and empty search results are
different states, not one.

## Theme

The app ships light only (`ThemeContext` forces `data-theme="light"`). Verify light and say so; never
claim a dark check you could not perform.
