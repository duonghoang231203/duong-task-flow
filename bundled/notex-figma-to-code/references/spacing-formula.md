# The spacing formula

A frame's spacing is a set of numbers, not an aesthetic. Copy the numbers; reproduce them with one
mechanism per axis; verify with a table. That is the whole formula.

## 0. Let the script measure

`node <skill>/scripts/figma-spacing.mjs --in <section>.raw.json [--spacing 4]` applies sections 1–3
below to every container: direction, padding, gaps as scale steps, cross alignment, child sizing, and
a `NEEDS_DECISION` for any value off the grid. Values read from auto layout are exact; values marked
`(measured)` were computed from child bounds and need a look at the screenshot. The formula below is
what the script does, and what to do by hand when it cannot run.

## 1. Measure, per level

For a parent `P` with children `c1 … cn` laid out in flow:

```
padding-top(P)    = top(c1)  − top(P)
gap(P, i→i+1)     = top(c(i+1)) − ( top(ci) + height(ci) )
padding-bottom(P) = bottom(P) − ( top(cn) + height(cn) )
```

Take `top`/`height` from Figma's Inspect panel (auto-layout numbers are exact). When the frame has no
auto layout, measure at a stated render scale and subtract the antialiased edge (1 render px at 3×).

Do **not** average these into a scale. On the share sheet the seven gaps were 14 · 10 · 12 · 22 · 7 · 16 ·
24 CSS px: a uniform `gap: 24px` put the second pill 36px low, and a uniform 12px would have put it 20px
high.

## 2. Encode each gap on the spacing scale — no per-screen tokens

Tailwind v4 derives every numeric spacing utility from one variable: `gap-n` = `n × --spacing`, and
`n` may be any multiple of 0.25. So a measured gap is written as a scale step, not as a pixel and not
as a new variable. Read `--spacing` in `styles/globals.css` first (Tailwind's default is `0.25rem` =
4px; if the repo overrides it, divide by that value instead).

```
n = measured px ÷ spacing px        14 ÷ 4 = 3.5  → gap-3.5
                                     7 ÷ 4 = 1.75 → gap-1.75
                                    22 ÷ 4 = 5.5  → mt-5.5 / gap-5.5
```

| Measured | Write          | Never                                 |
| -------- | -------------- | ------------------------------------- |
| 14px     | `gap-3.5`      | `gap-[14px]`, `--gap-header-invite: 14px` |
| 7px      | `gap-1.75`     | rounding to `gap-2` because it "looks the same" |
| 0.5px    | `NEEDS_DECISION` — not on the scale; log it, do not write `[0.5px]` | |

This keeps the hard rule "no measured pixel copied into a component" and the system rule "no token
added to satisfy a single frame": the number comes from the scale, and nothing new enters
`styles/globals.css`. If several screens repeat the same rhythm, propose a semantic spacing token as a
separate, approved change — never inside a Figma task.

- One mechanism per axis per level: either the parent's `gap` or the child's `margin`, never both.
- `margin` is for optical insets only (the member row insets its avatar 4px inside the gutter).
- `padding` belongs to the block's own box (a 48px pill with 8px padding and a 32px icon); it is not a
  gap.
- If the frame repeats a rhythm (a list), put the rhythm in the parent's `gap` and the row's insets in
  the row's padding.

## 3. Derive the height, don't set it

`height = padding-top + content + padding-bottom`, where content is the line boxes or the fixed icons.
A pill that is `8 + 32 + 8 = 48` is right; `height: 48px` hides the mistake until the text wraps.
Set `min-height` only where the design fixes a touch target.

## 4. Dynamic means "same proportions", not "same numbers"

If the frame exists at one width, implement the measured values exactly and let text truncate. When the
design has several widths, give each breakpoint its own token set taken from its own frame; use
`clamp()` only between two measured values, never as a substitute for measuring. Widths are dynamic
(`flex: 1`, `min-width: 0`); spacing is not, unless the design says so.

## 5. Verify with a band table, not a vibe

For every block: `top`, `height`, and the delta against the frame. Accept ≤1 CSS px per level; a larger
delta is a spacing bug even when the screen "looks close".

Worked example (share sheet, 375 wide, measured at 2× then halved):

| Block                | frame top | built top | Δ |
| -------------------- | --------- | --------- | - |
| title ink            | 21.5      | 21.5      | 0 |
| invite pill          | 82        | 82        | 0 |
| access label         | 141.5     | 141.5     | 0 |
| member avatar        | 171       | 171       | 0 |
| view label           | 231.5     | 232       | 0.5 |
| select pill          | 256       | 257       | 1 |
| CTA bottom edge      | 743.5     | 743.5     | 0 |

The run that produced that table moved the whole-screen diff from 6.6% to 4.6%, with the CTA box
identical and the invite pill band identical — the remaining difference sits in type rasterisation and
the two missing assets (avatar, logo), not in spacing.

## 6. The traps this formula catches

- Two spacing mechanisms stacked (`gap: 4px` + `margin-left: 4px` = 8px where the frame says 4).
- A decoration drawn with `border-bottom` adding a layout pixel and shifting every child by 0.67px.
- A uniform column gap applied to an uneven rhythm.
- A fixed `height` that matches the frame today and breaks on the first long string.
- A `100vw`-derived width inside a cropped narrow render, which silently bakes in a scrollbar.
