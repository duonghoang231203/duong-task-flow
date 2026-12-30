# Figma value → NoteX target

Read `DESIGN.md` first; this page is the lookup table for turning what Figma publishes into what
`notex-interface` already owns. Every path below was verified once (2026-12-10,
`chore/cleanup-unused-code`); **verify again on your branch** before citing it.

Path shorthand used below: `ui/<file>`, `common/<file>`, `layout/<file>`, `modal/<file>` are relative
to `src/shared/components/`.

## How to use

For each visual slot, write one row in your plan:

| Figma (style name + raw value) | NoteX target (token/primitive + import) | Decision | Deviation |
| ------------------------------ | --------------------------------------- | -------- | --------- |

Then resolve the target in source before coding: does the import resolve, does the component export
the prop you need, does a consumer already use it that way. A mapping you could not resolve is
`NEEDS_DECISION`, not a licence to hard-code the Figma value.

## Colour

Tokens live only in `styles/globals.css` (Tailwind v4, `@theme inline`, no `tailwind.config.ts`).
Utility name = token name without the leading `--`.

| Role (DESIGN.md)   | Token(s)                                    | Light value | Use for                                     |
| ------------------ | ------------------------------------------- | ----------- | ------------------------------------------- |
| Clean Canvas       | `--background`                              | `#FFFFFF`   | page/shell canvas                           |
| Deep Ink           | `--foreground`                              | `#101010`   | primary text, default primary action        |
| Quiet Surface      | `--secondary`, `--muted`, `--main-surface`  | `#F6F6F6`   | grouped content, secondary buttons          |
| Raised Surface     | `--card`                                    | `#FFFFFF`   | cards, bordered input/card interiors        |
| Fine Divider       | `--border`, `--input`                       | `#E5E5E5`   | dividers, control outlines                  |
| Muted Graphite     | `--main-muted`                              | `#9F9F9F`   | metadata, subdued text and icons            |
| NoteX Blue         | `--main-accent`, `--ring`                   | `#3069FE`   | branded emphasis, focus ring                |
| Summary Gold       | `--main-summary`                            | `#FFB054`   | editor/markdown highlight                   |
| Status             | `--tag-error/success/warning/info/premium`  | per DESIGN.md | status only, always with text or icon     |
| Saydi note type    | `--tag-saydi`                               | `#FF6C47`   | Saydi icon/label, `bg-tag-saydi/10` surface |
| Premium            | `bg-gradient-upgrade`, `bg-gradient-blue`   | gradient    | upgrade/premium value exchange only         |
| Editor prose       | `--md-*`                                    | per DESIGN.md | TipTap and markdown views only            |

Verified utility hits in `src/`: `text-main-muted`, `bg-main-accent`, `text-tag-success`,
`bg-background`, `border-border`, `bg-secondary`. Zero hits for `text-muted-foreground`, `bg-muted`,
`bg-card`, `bg-main-surface` at the same commit — **grep the class before using a name you have not
seen in the tree**; a misspelled token compiles to nothing with no warning.

Legacy names still declared: `--main-primary`, `--main-secondary`, `--main-natural`, `--grey`,
`--main-border`. Prefer the DESIGN.md name; use a legacy one only because the surrounding code
already does, and say so.

Rules:

- No hex, `oklch()`, `rgb()`, `hsl()`, `color-mix()` or palette class in a component. Derive a shade
  with `--alpha(var(--token) / 20%)`, never with a new colour.
- Figma paint styles map by role, not by value: two Figma styles with the same hex may be different
  roles, and one Figma style may need two tokens (text vs surface).

## Typography

`src/shared/components/common/Typography.tsx` is the Figma-backed type scale. Use the component;
do not re-derive size/weight classes.

| Figma size / weight          | Component                                                |
| ---------------------------- | -------------------------------------------------------- |
| 36→48px hero display         | `HeadingHero`                                             |
| 32→40px page title           | `Heading1` (one per page)                                 |
| 28→32px section/modal title  | `Heading2`                                                |
| 22→24px group/card title     | `Heading3`                                                |
| 20px secondary heading       | `Heading4`                                                |
| 16px compact component title | `Heading5`                                                |
| 16/24 at 700 / 500 / 400     | `BodyBold` / `BodyMedium` / `BodyRegular`                 |
| 14/20 at 700 / 500 / 400     | `CaptionBold` / `CaptionMedium` / `CaptionRegular`        |
| 12/18 at 500 / 400           | `SmallMedium` / `SmallRegular`                            |
| 10/14 at 500 / 400           | `TinyMedium` / `TinyRegular` — non-critical metadata only |
| monospace                    | `--font-mono` (Geist Mono)                                |

Family is Inter (`--font-sans`, `font-inter`); headings use `tracking-tight`. Keep semantic rank
when changing the rendered element. A screenshot whose text is smaller than 12px for a decision,
label, or error is a design problem: implement the nearest semantic size and log the deviation.

## Shape, spacing, elevation

- Controls `rounded-lg`; cards `rounded-2xl`; pills/avatars/icon buttons `rounded-full` only where
  the design intends a pill. Do not make every button pill or gradient.
- Card regions use `p-6` (24px). Prefer primitive padding and Tailwind spacing over a new scale.
- Elevation = surface contrast + fine border + `shadow-xs`/inset highlight. No large shadow to
  create hierarchy.
- Mobile-first; `md` and `lg` are the responsive breakpoints in play. Test the mobile branch as
  deliberately as desktop.

## Controls and overlays

| Figma element              | Target                                                                          |
| -------------------------- | ------------------------------------------------------------------------------- |
| Button / icon button       | `src/shared/components/ui/button.tsx` (variants + `size`; `gradient` = premium)  |
| Text field, textarea       | `src/shared/components/ui/input.tsx`, `form-field.tsx` for label/help/error      |
| Dropdown menu              | `src/shared/components/AppDropdownMenu.tsx`, `ui/menu.tsx`                       |
| Select (folder, plan, …)   | `AppSelect` on the branches that have it; otherwise `ui/menu.tsx` + `popover.tsx` |
| Dialog / modal             | `src/shared/components/modal/BaseModal.tsx` (+ `confirm-dialog.tsx` for confirms) |
| Drawer / sheet             | `AppDrawer` + `ui/drawer.tsx`                                                    |
| Tooltip / hint             | `ui/tooltip.tsx`: `TooltipHint`, `LabelWithTooltip`                              |
| Toggle                     | `ui/switch.tsx`                                                                  |
| Table / list rows          | `ui/table.tsx`, `ui/scroll-area.tsx`                                             |
| Loading placeholder        | `ui/shimmering-text.tsx`, radial spinner, the existing skeleton used by the screen |
| Icons                      | export from Figma by default; `lucide-react` only through [icon map](icon-map.md) — see [assets and icons](assets-and-icons.md) |

Contracts (`scripts/component-contracts/`) cover `button`, `input`, `field-input`, `form-field`,
`menu`, `app-select`, `select-folder`, `app-date-picker`, `base-modal`, `confirm-dialog`,
`action-items-demo`, `folder-page-range`. Read the fixture before assuming a prop or state.

## Anti-patterns seen in this repo

- `oklch(1 0 0)` / `#282828` / `bg-neutral-950` inside a primitive — the gate baseline may not cover
  it yet; it is still a defect.
- Recreating a dialog instead of composing `BaseModal`, then losing its motion and responsive cap.
- Hand-rolled `z-index` where the shared `Z_INDEX` constant exists.
- Copying a Figma frame's absolute offsets instead of resolving an existing shell/layout.
- Claiming a modal is accessible because Figma drew a close button.
