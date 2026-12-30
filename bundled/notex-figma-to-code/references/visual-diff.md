# Visual diff — Figma PNG vs rendered element

One command turns a Figma export and a rendered element into: a mismatch percentage, a
side-by-side sheet (Figma | render | diff), a band table, and hotspot cells. It is a **locator** —
it tells you where to measure, never that the build is right. Acceptance still comes from the edge
and band tables in [verification](verification.md#measure-edges-not-ink).

## Setup, once

```sh
npm ci --ignore-scripts --prefix "$SKILL/scripts"
```

`pixelmatch` and `pngjs` resolve from the skill's own `node_modules`; Playwright resolves from the
target repo (`--repo`, default: the current directory — run from the checkout) so nothing is installed into the
checkout. Not installed → the script says which package is missing.

## Command

```sh
node "$SKILL/scripts"/figma-diff.mjs \
  --url http://localhost:3020/notes \
  --repo "$REPO" --figma "$WORK/figma@2x.png" \
  --selector "[data-figma='share-sheet']" \
  --width 375 --scale 2 --aa --out "$WORK/diff"
```

| Flag | Meaning |
| ---- | ------- |
| `--url` | page URL; `file:///…` works for static demos |
| `--figma` | Figma node exported as PNG |
| `--selector` | element to capture; omit for full-page |
| `--width` / `--height` | CSS viewport (height defaults 900) |
| `--scale` | device pixel ratio; **must equal the Figma export scale** |
| `--out` | output dir (default: next to the Figma PNG) |
| `--threshold` | pixelmatch colour tolerance, default `0.1` |
| `--aa` | count anti-aliased pixels — use it on text-heavy UI |
| `--max-hotspots` | cells listed, default 200 |
| `--allow-size-mismatch` | pad instead of exiting 2 — only for diagnosing |
| `--repo` | repo that owns `node_modules/playwright` (default: current directory) |
| `--css` / `--css-file` | test-only CSS injected before capture (parity clamps) |
| `--keep-dev-overlay` | keep the Next.js dev overlay (hidden by default) |

Export the frame at exactly `width × scale` pixels. A `375 × 768` frame at `--scale 2` is a 750 ×
1536 PNG; the frame's own declared size, not a guessed device, sets `--width`.

## Reading the output

- `sizeMatches: true` is a precondition, not a nice-to-have — the tool exits **2** otherwise.
- `mismatchPercent` — ink that differs; compare only numbers produced with the same flags.
- `bandsCssPx` — 64 CSS px bands with cell counts. A clean band is a real result: on the share sheet
  every band below 384 px was empty, so the CTA and the footer were proven untouched.
- `hotspotsCssPx` — top-left corner of each 16 CSS px cell that exceeded 15% diff.
- `files.sideBySide` — import it into the answer; a reader can see the three panels at once.

## Calibrated on real frames (2026-12-10)

| Frame | default | `--aa` | strict per-channel table |
| ----- | ------- | ------ | ------------------------ |
| note item, 343 × 50 @3x | 5.35% | 11.54% | 12.79% |
| share sheet, 375 × 768 @2x | 2.00% | 3.93% | 4.58% |

The default metric is roughly half the strict one because `includeAA: false` drops every
anti-aliased edge — which is most of a text glyph. Quote the flag with the number or the number is
not comparable to anything.

## Traps

1. **A scale mismatch used to pass.** 3× Figma against 2× render reported 7.58% and
   `sizeMatches: false`: the padded white canvas matches a white card, so the error hides. The
   script now exits 2 with both sizes and the expected export size.
2. **Hotspots are capped and ordered by scan.** The original 40-cell cap hid everything below
   y = 192 on a 768 px sheet — exactly where a footer CTA mismatch lives. Use `bandsCssPx` for
   coverage and `--max-hotspots` when you need every cell.
3. **Repeat before quoting.** Same input, same flags: 5.35, 5.35, 5.35; a cold first browser gave
   5.38. Treat > 0.3 pp between runs as an unstable capture — web-font swap, an animation the
   style tag did not kill, or a dev overlay — and fix the capture before reading the number.
4. **Never quote a dev-server number as evidence.** The script hides the Next dev overlay so dev runs
   are fine for locating problems, but react-scan and dev-only CSS can still differ. For the number in
   the handoff, build,
   then `npx next start -p 3020`.
5. **Auth routes need `storageState`.** Waiting for the selector does not sign you in; a redirect to `/signin`
   renders the wrong page and every pixel differs.
6. **`document.fonts.ready` is awaited, but a late CSS `@font-face` swap still shifts.** If the
   number moves between runs, wait for a specific selector's font or capture twice and compare.
7. **A low percentage is not a pass.** See trap 3 of "Measure edges": antialiasing and an ellipsis
   move 15–20% of pixels without changing one edge.

## The bug this catches and geometry misses

The note item demo scored 5.35% and the geometry tables were clean: every edge matched. The frame
showed `Biên bản hội nghị kỳ họp quốc hội…`; the demo held that exact truncated string, so
`.title` measured `clientWidth 263 = scrollWidth 263` — the text fitted, no ellipsis was drawn, and
the row looked subtly wrong for a reason no gap measurement can express.

Rule: **an ellipsis in a Figma text layer is a truncation result, never content.** Put the real
string in the code and let CSS truncate it; then the cut point is comparable. Verify with
`scrollWidth > clientWidth` on the clamped element, not by eye.

## Report line

Record, with the number: pixel dimensions, `--scale`, `--threshold`, whether `--aa` was used, the
top three bands, and the edge table. That is the evidence behind the `RENDERED` label; without it the
label is a claim.
