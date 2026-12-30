# Normalize

Turning what Figma publishes into what NoteX already owns. One row per visual slot, resolved in
source before it is used in code. All rows go into the [plan](plan-template.md).

## First: the inventory is complete

Missed details start here, not in BUILD. Before mapping anything, check the plan's inventory (§2)
against the two scans from intake:

- every string `scan_text_nodes` returned has a text row (placeholder copy included — the row says
  what it draws, the copy itself goes to the catalogue);
- every node `scan_nodes_by_types` returned for `VECTOR` / `BOOLEAN_OPERATION` / icon `INSTANCE` is
  inside an icon row with an asset number;
- dividers drawn as rectangles or lines, decorative shapes, background images, and effects (shadow,
  blur) each have a row — they are the details a "layout looks right" pass drops.

A scan result with no row is either added or listed in §7 with the reason (hidden, out of scope).

| Figma (style name + raw value) | NoteX target (token/primitive + import) | Decision | Deviation |
| ------------------------------ | --------------------------------------- | -------- | --------- |

## Rules

- Utility name = token name without the leading `--` (`--main-accent` → `text-main-accent`). Grep the
  class in `src/` before using one you have not seen: a misspelled token compiles to nothing, with no
  error and no warning.
- No hex, `oklch()`, `rgb()`, `hsl()`, `color-mix()`, or palette class (`bg-neutral-950`) in a
  component. Derive a shade with `--alpha(var(--token) / 20%)`.
- **Map by Figma style name first, value second.** A layer with `fillStyle: Main Color/Grey` maps
  through the style table in [Figma inventory](figma-system-inventory.md#colour-taxonomy--repo-token)
  even when its hex is off; only a raw, unstyled value falls back to role-by-value. Check
  [accepted deviations](accepted-deviations.md) before raising a `NEEDS_DECISION`: an approved entry
  for that style is already decided.
- **Map by role, not by value.** Two Figma styles can share a hex and mean different things; one
  Figma style can need two tokens (text vs surface). Real case: Figma `Main Color/Grey` `#868686`
  against token `--main-muted` `#9F9F9F` — that gap is a deviation, not a silent substitution.
- Status colour always pairs with text, icon, or an accessible label.
- The premium gradient exists only where a user evaluates or buys premium value.
- Legacy tokens (`--main-primary`, `--main-secondary`, `--main-natural`, `--grey`, `--main-border`)
  only where the surrounding code already uses them — and say so in the handoff.
- A value with no token is `NEEDS_DECISION`: propose the mapping, get approval, then write it. Do not
  hard-code the Figma value while waiting.
- Every mismatch goes in the deviation report with input evidence, chosen mapping, impact, owner.

## Map by variable before hex

A patched `figma-mcp-go` sends the design-token bindings, so the row is decided by the variable and not
by a mode-dependent hex:

- `figma-spacing.mjs` prints one line per binding — `fill var Color/Surface/Default = #FFFFFF`,
  `cornerRadius var Radius/MD = 8`. That name is the token to look up; the value after `=` is only what
  this mode resolves to.
- `figma-boxes.mjs` writes the same bindings into the boxes spec as `figmaVariables`, keyed by the Figma
  property (`fills`, `cornerRadius`, `itemSpacing`, …), so a later pass can re-read the token without
  going back to Figma.
- The value is per-mode by construction: `Dark` and `Light` resolve the same variable to different
  hexes, so **a difference between that hex and a repo token is not a deviation** when the variable name
  matches the token name. Compare names; compare values only when no binding exists.
- When the payload carries no `boundVariables` (unpatched plugin, or a layer with a raw value), say so
  in §7 and continue with the style-name rule above — absence of the field is not evidence that the
  designer used a raw hex.

## Where the values live

The lookup tables — colour roles, the type scale, shape and spacing, control and overlay targets —
are in [target mapping](target-mapping.md). Read it after this page, not instead of it.
