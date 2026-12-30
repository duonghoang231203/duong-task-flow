# Accepted deviations — the ledger the box diff trusts

Some Figma values are deliberately not reproduced: the Figma grey `#868686` ships as `--main-muted`
(`#9F9F9F`), a `Heading 4` drawn at weight 400 ships at its named semibold. Without a record, the box
diff flags those forever, "all ✓" is never reachable, and real errors drown in known ones.

`references/accepted-deviations.json` (next to this page) is that record. `figma-box-diff.mjs` loads it by
default; a difference that matches an entry is printed as `· accepted: … (→ token · approved …)` and
does not fail the run. Everything else still fails.

## Two scopes

| Scope | Where | Use for |
| ----- | ----- | ------- |
| Every screen | `references/accepted-deviations.json` → `colors` / `values` | a library-wide decision (a Figma style that maps to a token with a different value) |
| One node | `"accepted": { "fontWeight": 600 }` on that node in `<section>.boxes.json` | a decision about this frame only; record it in the plan §7 too |

## Entry format

```json
{
  "colors": [
    { "figma": "#868686", "code": "#9F9F9F", "figmaStyle": "Main Color/Grey",
      "token": "--main-muted", "approved": "2026-12-11, <name/role>", "note": "Figma grey darker than token" }
  ],
  "values": [
    { "node": "*", "property": "fontWeight", "figma": 400, "code": 600, "figmaStyle": "Heading 4",
      "approved": "2026-12-11, <name/role>", "note": "library draws Heading 4 at 400; ship the named semibold" }
  ]
}
```

- `colors` match `color`, `background` and `borderColor` (optionally limited with `"property"`).
- `values` match one `property`: `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`,
  `letterSpacing`, `radius`, `borderWidth`, `opacity`; `node` is a glob over data-figma names.
- `figmaStyle` (optional) narrows the match to nodes whose Figma fill/text/stroke style name contains
  it — prefer it: a deviation belongs to a style, not to every node that happens to share a hex.
- Geometry (`x`, `y`, `width`, `height`, padding, gap) is never accepted here. A box that is in the
  wrong place is a bug or a recorded layout decision in the plan, not a ledger line.

## Rules

1. **Approved means a person approved it.** `approved` carries a date and who. An entry without one
   is not an approval — leave the deviation failing and put it in the deviation report.
2. **Add entries in RETRO, not mid-conversion.** During a conversion a new deviation goes to plan §7
   and the deviation report; step 8 promotes the approved ones to this file.
3. **Never use the ledger to make a run green.** If a value is simply wrong in code, fix the code.
4. Shrink it when the cause goes away (the design library fixes `Heading 4`, the token changes).
