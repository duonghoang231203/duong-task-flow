# The conversion plan — one file per frame

Every step writes into one file, and later steps read only from it. "Record" anywhere in this skill
means "write it here". The plan is what lets BUILD run without re-opening Figma, lets VERIFY check
against a list instead of a memory, and lets a second agent (or tomorrow's session) pick the work up:
analyse → plan → build → verify can each be a separate run, handing over this file.

## Where it lives

```
$WORK/
  plan.md            ← this template, filled in
  <section>.raw.json    ← get_nodes_info answer for ONE section (input to both scripts)
  <section>.layout.md   ← figma-spacing.mjs output, reviewed, pasted into §3
  <section>.boxes.json  ← figma-boxes.mjs output
  figma@2x.png       ← reference raster
  diff/              ← box/pixel diff output
```

Never inside the repo. `<frame-slug>` is the frame name in kebab-case (`thu-vien-tai-lieu-danh-sach`).

## Template

```markdown
# <frame name>

## 1. Identity            (INTAKE)
- Figma: <file> › <page> › <frame name> (<w>×<h>, captured <date>)
- Repo: <branch> @ <sha>, status clean/dirty
- Product: B2C | EE | <cần bổ sung>   · Replaces / adds to: <screen or route>
- Group coordinate mode for this file: parent | frame   (from the box builder)
- Design readiness: good | mixed | poor | unknown — auto layout on X/Y *declaring* containers (from
  `figma-spacing.mjs`). `unknown` means the capture carries no `layoutMode` (figma-mcp-go omits it):
  it is a limit of the payload, never evidence that the file has no auto layout.

### Sections — the unit of work for steps 3–7
Split the frame into sections a reader would name (header, filter bar, list row, bottom bar).
Each section gets its own raw.json, layout tree, box diff. Order: leaves and repeated parts first
(the list row before the list), the shell last.

| # | Section (data-figma root) | Node (this session) | Repeats? | Order | Status |
| - | ------------------------- | ------------------- | -------- | ----- | ------ |
| S1 | doc-row                  | 46284:29345         | ×N in list | 1   | plan / built / ✓ |
| S2 | doc-list                 | …                   | —        | 2     |        |

## 2. Inventory           (INTAKE → NORMALIZE; ticked in BUILD and VERIFY)
Every visible thing the frame draws. Sources: get_design_context, plus every string from
scan_text_nodes and every icon/vector from scan_nodes_by_types — nothing those scans return may be
missing here.

| # | Name path (data-figma)        | Kind   | What it draws                         | Built | Measured |
| - | ----------------------------- | ------ | ------------------------------------- | ----- | -------- |
| 1 | doc-row                       | frame  | row, radius 16, Quiet Surface         | [ ]   | [ ]      |
| 2 | doc-row/title                 | text   | Caption Regular 14/20, Deep Ink, "…" → truncate inferred | [ ] | [ ] |
| 3 | doc-row/divider               | rect   | 1px line, Fine Divider (a node, not a border) | [ ] | [ ] |
| 4 | doc-row/more-icon             | icon   | overflow glyph 20×20 → asset #A2       | [ ]   | [ ]      |

Hidden layers and absent states go to §7, not here.

## 3. Layout tree         (NORMALIZE — generated, then reviewed; rules in layout-decisions.md)
One tree per section, pasted from `figma-spacing.mjs --in <section raw.json>` and then corrected by
hand where a `(measured)` guess is wrong. BUILD translates it line by line; it is the contract
between analysis and code.

```
### S1 doc-row
- `doc-row` [frame 343×50] → `flex px-3 py-1.75 gap-3 items-center` (measured)
  - visual: fill Main Color/Light/Natural · radius 16 → §4
  - `doc-row/badge` [frame 32×32] → `flex items-center justify-center size-8` (measured)
  - `doc-row/body` [frame 243×36] → `flex flex-col gap-0.5` (measured)
    - sizing: flex-1 min-w-0 (confirmed)
    - `doc-row/body/title` [text] → `truncate` (inferred from "…")
  - `doc-row/more` [ICON 20×20] → `size-5 shrink-0` → asset #A2
```

Review every `(measured)` line against the screenshot, mark it `(confirmed)` or correct it, and
resolve every `NEEDS_DECISION` before BUILD starts on that section. Colour and type classes are not
in the tree — they come from §4 by name.

## 4. Tokens              (NORMALIZE — normalize.md, target-mapping.md)
| Figma (style + raw value) | NoteX target | Decision | Deviation |

## 5. Controls            (DECIDE — decide.md)
| Control | REUSE / COMPOSE / ADAPT / NEW / NEEDS_DECISION | Evidence (file, export, consumer) |

## 6. Assets              (ASSETS — assets-and-icons.md)
| # | Slot (data-figma) | Option A/B | Source (icon-map row / export tool + format) | Path | Size |

## 7. Open                (any step)
- FIGMA_UNVERIFIED: <design evidence missing — states, letterSpacing, hidden layers…>
- <cần bổ sung>: <product facts missing>
- NEEDS_DECISION: <unmapped value or intent, proposed mapping, who decides>

## 8. Verification log    (VERIFY)
| Run | Section | Server (dev / build) | Check | Command flags | Result |
| 1   | S1      | dev                  | box diff | --width 343 --ignore "doc-row/button/*" | 14/17, 3 ✗ |
| 2   | S1      | dev                  | box diff | same | 17/17 ✓ |
- Ignored by --ignore (not measured): <names>
- Parity CSS used: <rules or none>
- Evidence run (production build): box diff <n/n>, pixel diff <x%> (scale, threshold, --aa)
```

## Rules

- **BUILD reads the plan, not Figma.** If BUILD needs a fact the plan lacks, go back and add the row
  — do not fetch it ad hoc and forget to record it.
- **The inventory is the definition of done for content.** A row with an empty *Built* box is a
  missing detail; a row with an empty *Measured* box was not checked by the box diff (ignored, or
  outside the measured section) and must be named in the handoff.
- **Names are the join key.** The inventory's name path is the `data-figma` attribute and the box
  builder's output name. Use the builder's `--names` output to fill the column, so the three agree.
- **No node ids as identity** — ids may appear in a working column for this session only.
- The [handoff](handoff.md) is assembled from §1, §5, §6, §7 and §8; nothing in it should be new.
