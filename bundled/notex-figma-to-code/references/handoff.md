# Hand off

Report in this order, and only with commands you actually ran. Everything below is copied from the
[plan](plan-template.md); give its path too.

1. Figma file, page, node id(s), frame name, capture date.
2. Inventory: rows built / total, rows measured / total, and every unmeasured row by name (ignored
   inside a primitive, outside the measured section).
3. Files changed, grouped by their `REUSE` / `COMPOSE` / `ADAPT` / `NEW` decision.
4. Token, primitive, or contract gaps that needed approval — and who approved them.
5. Assets added, with path and intended slot.
6. Each gate: the exact command and its result. A gate you skipped is named as skipped.
7. Screenshot paths and the viewport(s) rendered; the responsive branch you checked.
8. Deviations, each with evidence, contract, mapping, impact and owner.
9. What remains `FIGMA_UNVERIFIED` or `<cần bổ sung>`.

## Claims and their limits

`SOURCE_REFERENCED` means you read the file. `PUBLIC_EXPORT_RESOLVED` means the barrel exports it with
the expected type. `RENDERED` means you produced the screen in a browser at a stated viewport and
compared it. Only the last supports "matches"; none of them means a product owner approved anything.

## Never

- Report a screen as matching from a passing build, a type check, or a screenshot of the wrong branch.
- Bury an unanswered question under a green checklist — unresolved items go in the handoff, by name.
- Fix an out-of-scope mismatch quietly; record it and leave it.
