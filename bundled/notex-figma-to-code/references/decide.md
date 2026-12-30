# Decide

Every control in the frame gets exactly one label before it is built.

- **REUSE** — a contracted or source-backed component already does this.
- **COMPOSE** — existing primitives combine at the feature boundary.
- **ADAPT** — an existing component needs a variant or prop, deliberately extended.
- **NEW** — nothing fits; the smallest new surface, justified.
- **NEEDS_DECISION** — the mapping or the intent is unresolved. Block the dependent work, not the
  whole task.

## Look up before you search

The [component map](component-map.md) is checked first. A Figma component with a row is `REUSE` for the
variants in that row, and the row is the evidence. An unmapped variant, or an unmapped component, goes
through the evidence bar below — and if it ends as `REUSE`/`ADAPT` with variants checked, propose the
row in plan §7 for RETRO.

## Evidence bar

Read, in this order, in the checkout you are editing:

- `scripts/component-contracts/` — available fixtures (if present); `npm run contracts:check` validates them.

For each candidate record: source file and owner, public import path (or `NONE`), declaration
location, at least one current consumer, matched states, decision, evidence level.

## Boundaries

- Uncontracted control: read its source and record `uncontracted, source-inspected at <file>`. Absent
  from the catalogue is not forbidden; unexamined is.
- Never author contract metadata or a second registry inside a Figma task — that is a separate,
  authorised change.
- Adding a coss primitive: `npx shadcn@latest add @coss/<component>`, then correct the generated
  imports by hand. The CLI writes the primitive, not this repo's conventions.
- No new abstraction because two JSX blocks look similar.
