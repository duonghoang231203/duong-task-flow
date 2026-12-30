# The NoteX UI conversion system

A system view of how a Figma frame is allowed to become NoteX code. This is the skill's own copy of
the model, written for conversion decisions — the web app's `DESIGN.md` stays the visual source of
truth for values, and wins wherever the two disagree about a colour, size, or shape. This file wins on
process: what may be created, reused, and claimed.

## 1. Requirements

**Functional.** Any frame or node can be taken from Figma to a shipped screen that uses the app's
tokens, primitives, copy catalogue, and slice boundaries — including the states the frame never draws.

**Non-functional.** Every conversion passes the repo gates; the diff is reviewable; the screen works at
mobile and desktop; it holds in seven locales; it adds no parallel design system; and the next agent
can re-do it from the recorded evidence without opening Figma.

**Constraints (2026-12-10).** One frontend repo; coss/Base UI primitives with Radix in legacy corners;
Tailwind v4 CSS-first with no `tailwind.config.ts`; light-only runtime; `en` is the copy source; branches
diverge enough that `DESIGN.md` cites files that no longer exist; the gates are local, not CI-enforced.

## 2. High-level design

```
Figma frame ──► intake record ──► decision (REUSE/COMPOSE/ADAPT/NEW)
                    │                     │
                    ▼                     ▼
              deviation ledger ◄── normalize ──► token contract
                                                    │
             ┌──────────────────────────────────────┴───────────────┐
             ▼                    ▼                ▼                ▼
      token layer          primitive layer   composite layer   feature slice
   styles/globals.css      ui/<name>.tsx     App*/BaseModal    features/<s>/ui
             │                    │                │                │
             └──────────────► route/shell ◄───────┴────────────────┘
                                   │
                                   ▼
                        gates + rendered proof
```

One frame flows left to right and nothing skips a layer: a frame entry may not write a token, a feature
may not extend a primitive's colour, and a token may not be added to satisfy a single frame.

## 3. Layer contracts

| Layer            | Owns                                                      | May change a frame for                  | Owner file                                      |
| ---------------- | --------------------------------------------------------- | --------------------------------------- | ----------------------------------------------- |
| Token            | semantic colour, type scale, radius, elevation, motion     | never — map to an existing token        | `styles/globals.css`                            |
| Primitive        | one control, its variants, states, sizes, `data-slot`      | rarely: a variant the system needs      | `src/shared/components/ui/*`                    |
| Composite        | overlay, menu, select, drawer, modal shells                | compose, not fork                       | `AppDropdownMenu`, `AppDrawer`, `modal/BaseModal` |
| Typography       | semantic type scale                                        | never; choose the semantic rank         | `src/shared/components/common/Typography.tsx`   |
| Feature slice    | this screen's UI, state, data access                       | freely, inside the slice                | `features/<slice>/ui`                           |
| Route/shell      | composition, layout, guards                                | only with the feature                   | `src/app/**`, providers                         |
| Copy             | `messages/<locale>/<domain>.json`                          | add keys, never literals                | catalogue + `next-intl`                         |
| Asset            | images, SVG, icons, Lottie                                 | add files, never temp URLs              | `public/**`                                     |

Cross-layer rules: `src/shared` never imports a feature; callers use published entries; a new token,
primitive, or registry is a separate authorised change, never a side effect of one frame.

## 4. Contracts in detail

The Figma side of this map — which sheet styles exist, which components have no repo primitive, and
the dark set that cannot ship — is in [the Figma inventory](figma-system-inventory.md). This section
states the contracts; that one states what the library currently offers against them.

- **Token.** Utility = token name minus `--`. Namespaces: `--main-*`, `--tag-*`, `--md-*`, `--mk-*`
  (marketing), plus the structural set (`--background`, `--foreground`, `--card`, `--border`, `--input`,
  `--ring`, `--secondary`, `--muted`, `--main-surface`). A class that does not resolve compiles to
  nothing; `design:check` catches token typos, and catches raw colour only inside `ui/**`.
- **Primitive.** Variants and `size` before `className`; coss conventions (semantic tokens, `flex
  flex-col gap-*`, `size-*`, `data-slot`, no numeric icon size, ghost close buttons); twelve fixtures
  in `scripts/component-contracts/` describe the contracted surface.
- **State.** hover, focus-visible, pressed, selected, disabled, loading, empty, filtered-empty, error,
  invalid, reduced motion. A state is part of the contract even when the frame omits it.
- **Copy.** `en` authored first, then translated; ICU arguments must match across locales
  (`i18n:verify`); the frame's strings are placeholders.
- **Asset.** Exported at node size, named by role, referenced by a local path; SVG keeps its root
  width/height; decorative images carry empty `alt` and `aria-hidden`.
- **Overlay.** Compose `BaseModal`/`AppDrawer`; the modal shell still lacks `role="dialog"`,
  `aria-modal`, focus trap, Escape dismissal, and focus return — new modal work adds them.

## 5. Scale and reliability

The system stays healthy in proportion to three feedback loops:

1. **Reuse proof** — every control states why an existing capability did not fit. Without it, the
   second screen grows a second button.
2. **Deviation ledger** — every Figma-vs-implementation mismatch is recorded with owner and impact.
   The ledger is how a real design drift becomes visible instead of becoming tribal knowledge.
3. **Shrinking baselines** — `scripts/design-tokens-baseline.json` and
   `scripts/ui-color-literals-baseline.json` may only shrink. A gate with a baseline that can grow is
   decoration.

Failure modes, in the order they actually appear: token drift (a new hex "just for this screen"), a
one-off component that later gets copied, a state that only exists in code, a frame that silently
overwrites an implemented screen, and a branch where the cited file no longer exists. Each is caught by
a gate, a ledger entry, or the preflight path check — never by memory.

## 6. Trade-offs

| Decision                         | Alternative                  | Chosen because                                            | Cost                                     |
| -------------------------------- | ---------------------------- | --------------------------------------------------------- | ---------------------------------------- |
| Token/role mapping               | pixel-match the frame        | survives rebrand, dark reserved gen, and contrast fixes    | one mapping decision per new value        |
| Reuse proof before new code      | write it and see             | keeps one control vocabulary                               | slower first screen, cheaper tenth        |
| Deviation ledger                 | fix silently / ignore        | makes drift auditable and reversible                       | a document someone must read              |
| Thin skill + references          | one long instruction file    | loads only the step in play                                | links to maintain                        |
| Own system copy in the skill     | point at `DESIGN.md` only    | conversion rules travel with the skill, not the repo state | two documents can drift — this one loses |
| Light-only verification          | claim dark checked           | the runtime forces light; a dark claim would be false      | dark variants stay unverified            |

## 7. What to revisit as this grows

- **A third product surface** (marketing, EE console, mobile app) — the `--mk-*` and `--md-*`
  namespaces already imply separate contracts; this file only covers app surfaces.
- **Dark mode ships** — every "verify light only" rule becomes a two-theme rule, and the reserved
  generation gets its own gate.
- **A component catalogue becomes generated** — the twelve fixtures are hand-authored; if a generator
  appears, [decide](decide.md) must stop describing manual reads.
- **Figma publishes a design-token export** — the normalize step could diff Figma variables against
  `styles/globals.css` mechanically instead of by eye.
- **MCP behaviour changes** — this file assumes selection-driven context and file-writing screenshots;
  re-check [preflight](preflight.md) when the server updates.
