---
name: notex-figma-to-code
description: "Convert a Figma frame or node into NoteX Interface (notex-interface) code — Next.js 16 App Router, React 19, Tailwind v4 CSS-first tokens, coss/Base UI primitives. Use when asked to implement, build, port or match a Figma design in the NoteX frontend, or when a TOPX ticket hands over a Figma link or node id. Routes Figma values onto DESIGN.md tokens, reuses primitives and component contracts, exports every asset, and proves the result with repo gates plus a rendered screenshot."
---

# NoteX — Figma frame to code

## Codex on macOS

Use the active NoteX checkout (including EE worktrees). Follow user scope, repo instructions and duong-task-flow for delivery. Never invoke the parent workflow recursively. For analysis or review, keep notes in the response and skip edits. For preview use an isolated prototype only. For implementation use the steps below. DESIGN.md and current components govern visual decisions. Treat bundled mappings and deviations as examples until confirmed for the target branch. Use --no-accept for box checks unless verified.

Use the available Figma design-to-code skill and actual connector schemas. Prefer direct fileKey/nodeId reads for links (convert 12-34 to 12:34). Use Go or Framelink as fallback. Selection, pluginMeta and Go-specific calls below apply only when supported. Confirm the intended frame. Only pass compatible node JSON to the layout scripts. If unavailable, compare screenshots and report unmeasured geometry. Continue independent work when a reader fails. Ask only when scope remains ambiguous.

For implementation run from the target checkout in zsh. Keep the same WORK across commands, recording its absolute path. In fresh shells restore it explicitly.

```sh
SKILL="${CODEX_HOME:-$HOME/.codex}/skills/notex-figma-to-code"
[ -f "$SKILL/SKILL.md" ] || SKILL="${CODEX_HOME:-$HOME/.codex}/skills/duong-task-flow/bundled/notex-figma-to-code"
REPO="$(git rev-parse --show-toplevel)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/notex-figma.XXXXXXXX")"
printf '%s\n' "$WORK"
```

Node 22, npm and the repo's Playwright with Chromium support the helpers. On a fresh install run `npm ci --ignore-scripts --prefix "$SKILL/scripts"` once. Check with `node "$SKILL/scripts/selftest.mjs"`. Pass `--repo "$REPO"` to both browser diffs. Use the actual local URL, an isolated browser and test data. Keep artifacts outside Git. Run only applicable package scripts and required repo gates. Report skipped checks, dev vs production, and any unresolved differences. External delivery templates are optional. Use references/handoff.md when absent.

**Use for:** implementing a Figma frame/node in the NoteX frontend, porting a design into an existing
screen, matching a screen to a Figma change.
**Not for:** authoring or updating the design in Figma, pure logic/data/script work, or redesigning a
screen that has no Figma node.

## Read only what the task needs

| When                                                       | Read                                                              |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| Planning a screen, or asking "how should this fit?"        | [UI conversion system](references/notex-ui-system.md)             |
| Which Figma MCP tool to call, or a tool name you doubt          | [Figma MCP tools](references/figma-mcp-tools.md)              |
| A Figma style or sheet component you have not mapped       | [Figma inventory](references/figma-system-inventory.md)           |
| Deciding flex / grid / absolute for a frame                 | [Layout decisions](references/layout-decisions.md)                |
| Shrinking an SVG exported from Figma                        | [SVG optimisation](references/svg-optimization.md)                |
| Getting padding / gap / margin to match the frame           | [Spacing formula](references/spacing-formula.md)                  |
| Always, before the first call                              | [preflight](references/preflight.md)                              |
| Always — where every step writes what it found             | [the plan](references/plan-template.md)                           |
| Using a lucide icon instead of the Figma export            | [icon map](references/icon-map.md)                                |
| A Figma component that may already exist in code           | [component map](references/component-map.md)                      |
| A known Figma-vs-code difference the box diff keeps flagging | [accepted deviations](references/accepted-deviations.md)        |
| After the handoff — what the run taught                    | [retro](references/retro.md), [evals](evals/README.md)            |
| Getting the frame out of Figma, recording what it hides    | [intake](references/intake.md), [worked example](references/intake-example.md) |
| Turning Figma values into tokens                           | [normalize](references/normalize.md), [target mapping](references/target-mapping.md) |
| Choosing REUSE / COMPOSE / ADAPT / NEW for a control        | [decide](references/decide.md)                                    |
| Images, SVGs, icons, screenshots                           | [assets and icons](references/assets-and-icons.md)                |
| Writing the component, layout, copy, states                | [build](references/build.md)                                      |
| Proving geometry with numbers before pixels                 | [Box diff](references/box-diff.md)                                |
| Diffing a render against the frame, pixel by pixel        | [visual diff](references/visual-diff.md)                          |
| Proving it works, reporting it                             | [verification](references/verification.md), [handoff](references/handoff.md) |

## Steps

Run in order. Each step has a **done when** gate: do not start the next step until it holds.
Everything a step finds is written into the [plan](references/plan-template.md)
(`$WORK/plan.md`); later steps read from the plan, not from memory.

### 1. PREFLIGHT — prove the ground
Make sure the work happens in the right checkout, against a live MCP and docs that still match the code.
- **In:** Figma link or TOPX ticket; the `notex-interface` checkout.
- **Do:** call one Figma read tool (use fallback above) · load Figma's `figma-design-to-code`
  if installed · read `DESIGN.md`, `docs/styling-standards.md (if present)`, `docs/design-tokens.md`, the UI section
  of `AGENTS.md` (+ `docs/i18n-guide.md` when copy changes) · record branch, SHA, `git status`, the
  `package.json` scripts · verify every path you plan to cite · confirm from context: product (B2C/EE), replaces or
  adds to which screen.
- **Out:** plan created; §1 Identity (environment, product answers).
- **Use:** [preflight](references/preflight.md), [Figma MCP tools](references/figma-mcp-tools.md) ·
  template [plan](references/plan-template.md).
- **Done when:** MCP answers, branch and product are known, cited paths are checked.

### 2. INTAKE — get the frame out of Figma
Capture enough that nobody re-opens Figma to ask what was meant.
- **In:** the frame selected in Figma; plan §1.
- **Do:** `get_metadata` (file, page) → `get_selection` (name, size, parent page match the link —
  mismatch: resolve by link before asking) → `get_design_context` (depth 2–3, compact, `dedupe_components`) →
  `scan_text_nodes` + `scan_nodes_by_types` (every string, every icon/vector) → reference raster @2x
  (`save_screenshots`; `get_screenshot` for a nested `I…;…` id) → `get_annotations` → list what the
  design cannot show (states, missing breakpoint, long text, locales, hidden layers) → **split the
  frame into sections** (leaves and repeated parts first) and save `get_nodes_info` per section to
  `<section>.raw.json`.
- **Out:** plan §1 Sections, §2 Inventory (draft), §7 Open; `figma@2x.png` and one `<section>.raw.json` per
  section in the plan folder.
- **Use:** [intake](references/intake.md), [worked example](references/intake-example.md),
  [call policy](references/figma-mcp-tools.md#call-policy--the-one-place-this-is-decided),
  [Figma inventory](references/figma-system-inventory.md) for an unfamiliar style or sheet.
- **Done when:** the frame is confirmed by name/size/page, the raster exists, every scan result
  appears in the draft inventory, and every section has its `<section>.raw.json`.

### 3. NORMALIZE — map every value onto what NoteX owns
Nothing raw survives, and nothing visible is dropped.
- **In:** plan §2; node data; `DESIGN.md`; `styles/globals.css`.
- **Do:** check the inventory is complete (every scanned string and icon, plus dividers, decorative
  shapes, effects) → per section, run `figma-spacing.mjs` and paste the **layout tree** into §3:
  direction, padding, gaps as scale steps, alignment, sizing, each marked `(auto layout)` or
  `(measured)` → review every `(measured)` line against the screenshot (`confirmed` or corrected) →
  map colour and type by **Figma style name first**, role second, to tokens and `Typography` → check
  [accepted deviations](references/accepted-deviations.md) before raising `NEEDS_DECISION`.
- **Out:** plan §2 complete, §3 Layout tree per section, §4 Tokens, readiness line in §1; deviations in §7.
- **Use:** [normalize](references/normalize.md), [target mapping](references/target-mapping.md),
  [layout decisions](references/layout-decisions.md), [spacing formula](references/spacing-formula.md),
  [Figma inventory](references/figma-system-inventory.md), [accepted deviations](references/accepted-deviations.md) ·
  script `scripts/figma-spacing.mjs`.
- **Done when:** every scan result has a row, every section has a reviewed tree with no unreviewed
  `(measured)` line, and every value has a target or a `NEEDS_DECISION`.

### 4. DECIDE — reuse before you write
One control vocabulary, every choice backed by evidence.
- **In:** plan §2–§4; source; component contracts.
- **Do:** for each control look it up in the [component map](references/component-map.md) first — a
  mapped variant is `REUSE` with the row as evidence → otherwise find the candidate, read its fixture
  or source → label exactly one
  of `REUSE` · `COMPOSE` · `ADAPT` · `NEW` · `NEEDS_DECISION` → record source file, public import,
  one current consumer, matched states.
- **Out:** plan §5 Controls.
- **Use:** [decide](references/decide.md), [component map](references/component-map.md), [UI conversion system](references/notex-ui-system.md),
  the repo's `scripts/component-contracts/` (`npm run contracts:check`).
- **Done when:** every control has a label and evidence. `NEEDS_DECISION` blocks only the work that
  depends on it.

### 5. ASSETS — every image and icon is a local, exact file
- **In:** the icon/image rows of plan §2; `public/figma/icons/` if it exists.
- **Do:** list slot, size, format per asset → icons default to **Option B**: export SVG from Figma
  (`save_screenshots` / `get_screenshot` with `format: 'SVG'`); **Option A** (lucide) only with an
  [icon map](references/icon-map.md) row → images at node size (WebP/PNG) → optimise SVGs with the
  geometry check → name by role, place where this branch keeps that section.
- **Out:** files under `public/**`; plan §6 Assets; PNG-fallback icons listed in §7 as "needs SVG".
- **Use:** [assets and icons](references/assets-and-icons.md), [icon map](references/icon-map.md),
  [SVG optimisation](references/svg-optimization.md) · script `scripts/optimize-svg.mjs`.
- **Done when:** each asset exists, sits in its slot at its size, and no temporary URL or base64 is left.

### 6. BUILD — one section at a time, from the plan, checked as you go
- **In:** plan §1–§6 — **the plan only**; a missing fact means going back to add a row, not an ad-hoc
  Figma call. Assets from step 5.
- **Do:** for each section in §1 order (leaves first, shell last): translate its §3 layout tree line by
  line — classes as written, colour/type from §4, controls from §5, `data-figma` names from the tree →
  home in `features/<slice>/ui/`, published imports, `Typography`, `next-intl` keys (`en` first), coss
  conventions, overlays composed from `BaseModal` / `AppDrawer`, the states Figma did not draw →
  **box diff that section on the dev server** (`figma-boxes.mjs` + `figma-box-diff.mjs`), fix
  missing → outer → children, at most 3 rounds → mark the section ✓. Then compose the shell.
- **Out:** code; plan §1 sections ✓, §2 *Built* and *Measured* ticked per section, §8 rounds logged.
- **Use:** [build](references/build.md), [layout decisions](references/layout-decisions.md),
  [spacing formula](references/spacing-formula.md), [target mapping](references/target-mapping.md),
  [box diff](references/box-diff.md) · scripts `figma-boxes.mjs`, `figma-box-diff.mjs`.
- **Done when:** every section passed its box diff on dev and every inventory row is ticked *Built*.

### 7. VERIFY + HAND OFF — the evidence pass on the whole frame
- **In:** the section specs from step 6; `figma@2x.png`; the plan.
- **Do:** **production build** → box diff every section again (same `--ignore`, the accepted-deviation
  ledger loads by default) → `figma-diff.mjs` on the frame for icons, shadows, gradients → fluid check
  at a narrow and a wide width → gates (format, typecheck, lint, design, architecture, contracts,
  i18n, build) → handoff assembled from the plan.
- **Out:** plan §8 Verification log, §2 *Measured* ticked; handoff report; deviation report.
- **Use:** [box diff](references/box-diff.md), [visual diff](references/visual-diff.md),
  [verification](references/verification.md), [handoff](references/handoff.md) · scripts
  `figma-boxes.mjs`, `figma-box-diff.mjs`, `figma-diff.mjs` · the deviation summary in handoff.md.
- **Done when:** box diff is all ✓ on the production build (accepted deviations listed as notes),
  gates are run (skipped ones named), unmeasured rows are named, and the result carries the
  `RENDERED` label.

### 8. RETRO — suggestions only
Summarize unresolved differences and proposed improvements in the response. Do not edit skills, approved deviations, evals or contact designers unless explicitly requested. This overrides any automatic promotion or sending instructions in references.

### At a glance

| Step | Plan sections | References | Scripts / templates | MCP tools |
| ---- | ------------- | ---------- | ------------------- | --------- |
| 1 Preflight | §1 | preflight, figma-mcp-tools | plan-template | one read call |
| 2 Intake | §1 + sections, §2 draft, §7 | intake, intake-example, figma-mcp-tools, figma-system-inventory | — | metadata, selection, design_context, annotations, scan ×2, screenshot, get_nodes_info per section |
| 3 Normalize | §2, §3 tree, §4, §7 | normalize, target-mapping, layout-decisions, spacing-formula, accepted-deviations | figma-spacing | styles, variable_defs when ambiguous |
| 4 Decide | §5 | decide, component-map, notex-ui-system | repo `contracts:check` | — |
| 5 Assets | §6, §7 | assets-and-icons, icon-map, svg-optimization | optimize-svg | screenshot tools, `format: 'SVG'` |
| 6 Build (per section) | §1 ✓, §2 *Built*/*Measured*, §8 | build, layout-decisions, spacing-formula, target-mapping, box-diff | figma-boxes, figma-box-diff (dev) | — (reads the plan) |
| 7 Verify + hand off | §8 | box-diff, visual-diff, verification, handoff, accepted-deviations | figma-box-diff (prod), figma-diff, deviation-report | — |
| 8 Retro | §7 emptied | retro, accepted-deviations, icon-map, component-map, evals | selftest, run-evals | — |

## Hard rules

- Figma's screenshot is the visual target, never a shipped asset.
- **No write or delete tool runs during a conversion.** Read, scan, screenshot and export only;
  `navigate_to_page` is the one exception (it changes which page is shown, nothing else). Editing the
  design needs an explicit yes, and the 7 dangerous names are listed in
  [Figma MCP tools](references/figma-mcp-tools.md#no-writes-no-deletes).
- No hex, `oklch()`, palette class, or measured pixel copied into a component.
- No new token, primitive, or abstraction without the reuse proof.
- Out-of-scope mismatches are recorded in the deviation report, not fixed.
- Only a rendered comparison supports the word "matches".
- An ellipsis in a Figma text layer is a truncation result, never content to copy.
- No icon from a library without an [icon map](references/icon-map.md) row; when unsure, export it.
- Spacing is a scale step (`gap-3.5`), never `[14px]` and never a per-screen variable.
- Test-only CSS (parity clamps) goes through the diff scripts' `--css`, never into the source.
- A deviation is accepted only with a date and an approver; the ledger never makes a wrong value green.
