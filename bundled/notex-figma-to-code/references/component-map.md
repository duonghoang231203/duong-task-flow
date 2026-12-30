# Component map — Figma component → NoteX component

This skill's stand-in for Figma Code Connect (the MCP server here has none). A row turns a DECIDE
search into a lookup: when a frame uses a mapped Figma component, the label is `REUSE` with this row
as evidence, and BUILD writes the mapped props instead of re-deriving them. Starts empty on purpose —
a row is added after someone checked the variants against the code, not because the names match.

Candidates to check first are in the [Figma inventory](figma-system-inventory.md#component-inventory--repo)
(button grid → `ui/button.tsx`, toggle → `ui/switch.tsx`, tooltip → `ui/tooltip.tsx`, input field →
`ui/input.tsx` + `form-field.tsx`, dialog → `modal/BaseModal.tsx`). They are not rows until their
variants are mapped.

## How to add a row

1. Read the Figma component's properties (`get_design_context` shows variant and boolean props) and
   the code component's props (source or its fixture in `scripts/component-contracts/`).
2. Map every Figma property value to a prop value. A Figma variant with no code equivalent is either
   `ADAPT` work or a deviation — write which, do not leave it blank.
3. Render one instance of each mapped variant and compare with Figma (box diff on a fixture page).
4. Add the row with date and who checked it. Propose rows in plan §7; add them in RETRO (step 8).

| Figma component (name, not id) | Figma props → code props | NoteX component (public import) | Evidence | Checked (date, by) |
| ------------------------------ | ------------------------ | ------------------------------- | -------- | ------------------ |
|                                |                          |                                 |          |                    |

Example of a filled row (illustrative — not a real mapping):

| `Button` | `Type=Primary`→`variant="default"`, `Type=Secondary`→`variant="secondary"`, `Size=M`→`size="default"`, `State=*`→ (states are CSS, not props), `Icon left=true`→ child `<Icon data-slot>` | `@/shared/components/ui/button` | fixture `button`, consumer `features/<slice>/ui/…` | 2026-12-.., … |

## Rules

- A mapped component is `REUSE` only for the variants in its row. An unmapped variant is a DECIDE
  question again (`ADAPT` or a deviation).
- Figma interaction states (hover, pressed, disabled) are CSS states in code, never props — map them
  to "states are CSS" so nobody adds a `state` prop.
- When the code component changes its props, update the row in the same change.
