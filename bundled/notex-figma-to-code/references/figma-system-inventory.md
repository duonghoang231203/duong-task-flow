# Figma system inventory (by name)

What the NoteX design library defines, and what the repo has for each piece. Read this when a frame
uses a style or component you have not mapped; read [target mapping](target-mapping.md) for the values.

**No node ids here on purpose.** Several Figma files and copies are in circulation, ids are renumbered
when a frame is copied, duplicated into another version, or moved, and a stored id silently points at
the wrong frame. Sheets are identified by **name plus structure**, and every run records which file it
actually read.

## Detecting the sheets

1. `get_metadata` — list the pages; the library sits on a page named like `Design System`.
2. `search_nodes` for the frame name, then confirm by its headings (structure beats label):

   | Sheet name    | Headings you should see                                   | What it holds                                                    |
   | ------------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
   | `Light`       | Color · Main Color · Tag · Gradient · Typo · Icon         | token sheet, light values                                         |
   | `Dark`        | same headings, `Main Color/Dark/*` swatches, NEW/PRO tags  | token sheet, dark values                                         |
   | `Button`      | Button · Checkbox · Toggle · Toast · Tooltip              | control states, field examples, brand/payment/social logos        |
   | `Dialog/Card` | Dialog · Tag · Input field · Tooltip                      | tag taxonomy, dialog/field spec, tooltip copy, note callout       |

3. Names drift as much as ids (`Kho tri thức/…` has been renamed to `Thư viện tài liệu/…`). If a label
   does not match, trust the headings and record the name you actually saw.
4. Record file name, page name, sheet name, and capture date in the handoff. Never paste a node id
   back into this skill.

## Colour taxonomy → repo token

| Figma style                                 | Repo token                                 | Note                                                   |
| ------------------------------------------- | ------------------------------------------ | ------------------------------------------------------ |
| `Main Color/Blue`                           | `--main-accent`                            | branded emphasis and focus ring                        |
| `Main Color/Grey`                           | `--main-muted`                             | Figma grey is darker than the token → deviation        |
| `Main Color/Light/Primary`                  | `--foreground`                             | Deep Ink text and primary action                       |
| `Main Color/Light/{Secondary,Natural}`      | `--secondary`, `--muted`, `--main-surface` | Quiet Surface; pick the one the screen already uses     |
| `Main Color/Light/Hover`                    | hover state of a surface primitive         | not a standalone token — never invent one               |
| `Main Color/Light/Summary`                  | `--main-summary`                           | editor/markdown highlight                              |
| `Main Color/Line`                           | `--border`, `--input`                      | hairline divider                                        |
| `Main Color/Dark/*`                         | dark generation only                       | runtime forces light — do not implement, record it     |
| `Tag/{Red,Yellow,Green,Blue,Purple,Violet}` | `--tag-{error,warning,success,info,premium,…}` | map by meaning, never by Figma colour name        |
| `Gradient/New`                              | `bg-gradient-upgrade`                      | premium/upgrade value exchange only                     |
| `Icon` · `Small 1.5PX`                      | lucide or an SVG asset                     | 1.5px stroke is the library's icon weight               |

Hexes sit on the swatch nodes, not in the sheet's text. For implementation, the values in `DESIGN.md`
remain the authority; read a swatch only when you need to log a mismatch.

## Type scale → `Typography` component

`Heading hero 48` → `HeadingHero`; `Heading 1 40` → `Heading1`; `Heading 2 32` → `Heading2`;
`Heading 3 24` → `Heading3`; `Heading 4 20` → `Heading4`; `Heading 5 16` → `Heading5`;
`Body 16 {Bold,Medium,Regular}` → `BodyBold/Medium/Regular`; `Caption 14 {…}` → `Caption*`;
`Small 12 {Medium,Regular}` → `Small*`; `Tiny 10 {Medium,Regular}` → `Tiny*`.

Two library defects, not app rules: `Heading 4 - 20 Semibold` is drawn at weight 400, and one `PRO`
label uses Poppins. Implement the name (semibold, Inter) and log the deviation.

## Component inventory → repo

| Sheet component              | Repo owner                                     | Status on the checked branches            |
| ---------------------------- | ---------------------------------------------- | ----------------------------------------- |
| Button grid (variant × state) | `src/shared/components/ui/button.tsx`          | exists — confirm each variant first       |
| Checkbox (incl. indeterminate) | —                                            | **absent** → decision (NEW or ADAPT coss) |
| Toggle                       | `src/shared/components/ui/switch.tsx`          | exists (Toggle = switch)                  |
| Toast                        | `src/shared/lib/toast.tsx`                     | helper, **not** a primitive — inspect     |
| Tooltip                      | `src/shared/components/ui/tooltip.tsx`         | exists (`TooltipHint`, `LabelWithTooltip`) |
| Input field                  | `ui/input.tsx`, `ui/form-field.tsx`            | exists; chips and the counter are composed |
| Dialog                       | `src/shared/components/modal/BaseModal.tsx`    | exists, with the recorded a11y gap        |
| Tag (contextual set)         | —                                              | **no tag primitive** → compose from token + icon |
| Brand/payment/social marks   | `public/**`                                    | assets, not components — one file each    |

Checked on two branches (`chore/cleanup-unused-code`, `feat/notex-ee_enable-knowledge-base-tab`); a
third may differ. Re-run the check before declaring a gap.

## Rules this inventory adds

1. A frame set on `Main Color/Dark/*` is a dark-mode frame. The runtime cannot render it: do not build
   it, record the deviation, and ask whether light was intended.
2. A style that exists in Figma but not in the repo is `NEEDS_DECISION` — not a new token, not a literal.
3. A sheet component with no repo primitive (checkbox, tag, toast surface) gets a decision before code.
4. Colour families are not semantic tokens: `Rejected` is error, `Accessing` is warning, `Document` is
   info — the mapping follows meaning and must survive a palette change.
5. Logos and payment marks are assets with a fixed aspect ratio; never redraw or crop them to fit.

## Still unverified

Per-swatch hex values; whether the file you opened matches the implementation branch; whether checkbox
or tag primitives exist on other branches; whether a newer sheet has added styles this page lacks.
