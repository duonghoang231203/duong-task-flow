# Step 8 — RETRO: make the next conversion cheaper

Steps 1–7 deliver one screen. This step turns what that screen taught into something the next run
reads, so the same defect is not found and fixed again by hand. It runs after the handoff, and its
changes to this skill land as a separate change — never mixed into the feature diff.

## In

The plan (§7 Open, §8 Verification log), the deviation report, review comments on the PR.

## Do

| Found during the run | Goes to | Condition |
| -------------------- | ------- | --------- |
| A deviation a person approved (colour, weight, family…) | [accepted deviations](accepted-deviations.md) (`references/accepted-deviations.json`) | `approved` has a date and who |
| An icon that fell to Option B only because no mapping existed, glyphs compared | [icon map](icon-map.md) | side-by-side checked |
| A Figma component mapped to a code component, variants checked | [component map](component-map.md) | every listed variant rendered |
| The same defect found twice (in this run or across runs) | the reference page that owns it — a new trap, rule or table row | say which run found it |
| A script misread the node data | the script, plus a case in `scripts/selftest.mjs` | the case fails before the fix |
| A path or file `DESIGN.md` cites that no longer exists | the stale list in [preflight](preflight.md) | with branch and date |
| File-quality problems: no auto layout (only when the capture declares `layoutMode` — otherwise the readiness line reads `unknown`), detached instances, unnamed or duplicated layers, unstyled colours | a short note to the designer (below) | from the readiness line and §7 |
| A frame worth guarding (new pattern, or it caught a bug) | a case in [`evals/`](../evals/README.md) | its section passes the box diff |

### Note to the designer

Keep it to what blocked or slowed the conversion, with layer names, not node ids:

```
Frame <file › page › frame>, <date>
- Auto layout on 0/3 containers in "Note item" — spacing was measured from bounds (≈1px risk).
- "Main Color/Grey" differs from the shipped token (#868686 vs #9F9F9F) — approved as a deviation; please align the library.
- Three rows named "tab" — please name by role (tab/move, tab/share, tab/delete).
- "Heading 4 - 20 Semibold" drawn at weight 400.
```

## Out

Updated ledger/maps/references/scripts (separate change), the designer note, eval cases.

## Done when

Every item in plan §7 has a destination: promoted to a file above, sent to the designer, or closed
with a reason. An item left "for later" is lost — the plan lives in `$WORK`.
