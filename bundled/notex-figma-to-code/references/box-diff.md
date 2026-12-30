# Box diff — numbers first, pixels second

Two checks, in this order, because a percentage can hide a 4 px gap and a gap can fake a percentage.

1. **Box diff (primary).** Compare every element's box and key style values against the Figma node
   data. Output is a list of `x / y / w / h` deltas per node — no anti-aliasing, no noise.
2. **Pixel diff (secondary).** [Visual diff](visual-diff.md) for what boxes cannot see: shadows,
   gradients, images, icons, z-order, line wrapping.

A screen is not done when the pixel number is low; it is done when every box is within 1 px **and**
the pixel diff shows nothing but text antialiasing.

## 1. Build the spec from the node tree

Never hand-write the boxes spec from a screenshot, and never paste raw MCP output into it: that tree has
`bounds` **relative to the parent**, `{unit, value}` style objects, array `fills`, `cornerRadius:
"mixed"`, and sibling layers that share a name. `<skill>/scripts/figma-boxes.mjs` handles all of it.

```sh
# save the get_nodes_info answer for ONE section to raw.json first, then:
node "$SKILL/scripts"/figma-boxes.mjs \
  --in "$WORK/raw.json" --out "$WORK/frame.boxes.json" --names
```

**Scope it to one section.** The agent can only get the MCP answer onto disk by re-typing it, so every
node costs tokens and a chance to mistype a number. One card, one list row, one sheet body — not the
screen ([call policy](figma-mcp-tools.md#call-policy--the-one-place-this-is-decided)).

It prints the `data-figma` name for every node — `share-sheet`, `share-sheet/body`,
`share-sheet/body/tab[1]` — with the node id and layer name, so the same names go into the code. It
also prints what it left out and why, and warnings (a `"mixed"` corner radius, a missing box) rather
than silently dropping them.

What the builder decides for you:

| Node | Becomes | Why |
| ---- | ------- | --- |
| `visible: false` or opacity 0 | left out, listed under "left out" | hidden layers are not built, so they would be "missing" forever |
| `absoluteRenderBounds: null` (patched payload) | left out, listed as "absoluteRenderBounds null = paints nothing" | the layer paints nothing, so it is not built — **no hand-typed `visible: false` needed** |
| icon (vector-only instance/frame ≤ 48px, or a name containing `icon`) | **one leaf box** marked `ICON`, children dropped | the DOM has one `<img>`/`<svg>` there; `--keep-icon-children` overrides |
| below `--max-depth` | left out, listed | keeps the spec to what you are checking |
| `textTruncation: ENDING` / `maxLines` | `truncate: true` | from node data |
| `textTruncation: DISABLED` | `truncate: false` | code must **not** truncate |
| `textAutoResize` | `style.textAutoResize` (`HEIGHT`, `WIDTH_AND_HEIGHT`, `NONE`, `TRUNCATE`) | says whether the layer hugs or has a fixed box; `TRUNCATE` is the layer's own ellipsis setting |
| `boundVariables` | `figmaVariables` on the box | normalize maps by token instead of hex — see [normalize](normalize.md#map-by-variable-before-hex) |
| `component` on an INSTANCE | a `component <set> (props)` line in the layout tree | the set name is the key for [component map](component-map.md); the first three properties print, the rest are counted |
| no truncation field, frame shows `…` | unset — **set `"truncate": "inferred"` by hand** | only for an **unpatched** plugin; with `textTruncation` / `textAutoResize` present the builder decides this itself |
| auto-layout `layoutMode` | `style.layoutMode` | the diff compares `itemSpacing` to `column-gap` (horizontal) or `row-gap` (vertical) |

Coordinates are written **absolute** (the ancestor offsets are already summed) and the diff makes them
relative to the root, which is what makes the delta readable.

**Groups — only for an old payload.** Figma's Plugin API positions children of a `GROUP` /
`BOOLEAN_OPERATION` relative to the nearest frame, not the group, so summing `bounds` down the path
counts the group offset twice. A patched `figma-mcp-go` sends `absoluteBoundingBox` per node and the
builder takes the coordinate straight from it — no `--groups` decision, nothing to note in the plan.
On an **unpatched** payload (only `bounds`) the builder warns `group children look frame-relative`;
rerun with `--groups frame` and note which mode the file needed.

## 2. Tag the DOM, then run

```sh
node "$SKILL/scripts"/figma-box-diff.mjs \
  --url http://localhost:3020/notes --figma "$WORK/frame.boxes.json" --repo "$REPO" --no-accept \
  --width 375 --tolerance 1 --json "$WORK/report.json"
```

- `--width` is the frame's width, `--height` only sets the viewport.
- Playwright resolves from `--repo` (default: the current directory — run it from the checkout).
- `--ignore "share-sheet/body/button/*,*/badge-dot"` skips spec nodes the DOM cannot carry — the
  inside of a coss primitive you must not edit to add `data-figma`. Ignored names are printed; record
  them in the plan so the reviewer knows what was not measured.
- `--css "<rules>"` / `--css-file <path>` inject test-only CSS (parity clamps, see
  [build](build.md#sizing)). The Next.js dev overlay is hidden by default (`--keep-dev-overlay` to keep).
- Exit **0** all boxes OK, **1** mismatches, **2** usage or invalid spec.

## 3. Reading and fixing

```
  ✗ share-sheet/body/tab[0]/title
      - shifted down 4px (y: figma 88, code 92) ← same as parent "share-sheet/body", fix the parent
      - font-size: figma 14px, code 15px
```

Fix in this order, one round at a time:

1. **missing** — an element the spec has and the DOM does not.
2. **outermost box** — parent padding, gap, sizing mode.
3. **children** — only after the parent's numbers are clean. A child marked
   `← same as parent` inherits its parent's error; patching the child hides the cause and breaks when
   the parent is fixed. Never add a margin or an offset to make a number match.

**Accepted deviations.** A line printed as `· accepted: …` matched an approved entry in
[accepted deviations](accepted-deviations.md) (or a per-node `"accepted"` in the spec) and does not
fail the run. A known deviation that is *not* yet approved stays ✗ — record it in the plan §7 and the
deviation report; do not add a ledger entry to make the run green. `--no-accept` shows everything.

Stop at 1 px. Do at most 3 rounds, then report what is left. `data-figma` attributes can stay in the
code — they are inert.

## 4. Traps this pair of scripts exists to avoid

- **A non-finite number used to pass.** `Number(undefined)` is `NaN`, and every `Math.abs(NaN) > tol`
  comparison is `false`, so a spec built from raw `bounds` printed `✓` and exited 0. The diff now
  checks finiteness and exits 2 with the offending names.
- **`bounds` is parent-relative.** Subtracting only the root's coordinates puts every level-2 node off
  by its parent's offset — which is exactly the "same as parent" bug it would then report as real.
  Sum the offsets (the builder does).
- **A 1 px inside stroke is not free.** `border` shifts absolutely positioned children by 1 px, while
  Figma's `INSIDE` stroke does not. That is why the default tolerance is 1 px — and why a "perfect"
  fixture can sit exactly at the limit. Prefer an inset shadow or `outline-offset: -1px` when the
  stroke must not move anything.
- **`lineHeight` and `letterSpacing` are objects** — `{"unit":"PIXELS","value":20}` or
  `{"unit":"PERCENT","value":-1}`. `Number({})` is `NaN`, so an unguarded comparison skips them
  silently. The diff normalises both (`PERCENT` → % of font size) and reports an invalid value instead
  of ignoring it.
- **`fills` is an array and repeats a colour** (`["#101010","#00000033","#00000033","#00000033"]`).
  Take the first solid; it is not a gradient.
- **`cornerRadius` can be `"mixed"`, a `LINE` has `height: 0`.** Both are warned, not guessed.
- **Sibling layers share names** (three rows all called `tab`). Names are derived per sibling with an
  `[i]` index; a duplicate `data-figma` in the DOM is reported (`! duplicate … only first measured`).
- **A TEXT node's width is its layer box, not its glyph width.** A text layer set to fill its parent is
  wider than the characters inside it: on the note item, `Đã tải lên …` is 195 px in Figma and renders
  162 px of glyphs at the same font. So a text that is `narrower by Npx` with matching start edge means
  the CSS box is shrink-to-fit — give it `flex: 1 1 auto` to mirror a fill-width layer — and a text that
  is `wider by Npx` usually means a sibling the code omitted, not a font problem. Only `x`, `y` and the
  start edge carry font evidence; width alone does not.
- **Truncation the design does not record is a note, not a failure.** Node data has no
  `truncate: true`; with the field unset the diff prints `· code truncates; figma node carries no
  truncation metadata` without failing the run. `true` / `"inferred"` make a missing truncate an
  issue; `false` (Figma `DISABLED`) makes a truncate in code an issue.
- **`networkidle` hangs on an app with SSE/polling.** The diff waits for `domcontentloaded` plus the
  root `[data-figma]` selector instead.

## 5. What each check does not cover

| Check | Blind to |
| ----- | -------- |
| box diff | shadows, gradients, images, icon shape, z-order, where a line wraps inside a fixed box |
| pixel diff | which number is wrong, and why |

So the box diff cannot bless a screen on its own, and neither can the pixel diff. The pair, with the
edge table from [verification](verification.md), is the evidence behind the `RENDERED` label.

## 6. Measured proof (2026-12-10)

Built from a real frame (`More option`, 228×144) with a faithful HTML fixture:

- spec built from a 17-node raw tree → the boxes spec with absolute offsets and one `[1]` index on the
  duplicated `tab` name;
- first run `16/17` — it caught a missing 3 px padding on the icon instance;
- after the fix `17/17`, exit 0;
- negative control, one `font-size: 14px → 15px`: two nodes ✗ with
  `font-size: figma 14px, code 15px`, exit 1.

First real run on an older demo (note item, 343×50, 11 tagged nodes): `5/11` — it found a missing
`border-radius: 24px` on the file badge, a separator dot at `#9F9F9F` where Figma has `#868686`, and a
timestamp box 32.8 px narrower than the layer. After the three fixes `9/11`, with the two left being
deliberate omissions (the demo has no favourite star, and the exported icon already carries the
instance's padding as artwork).
