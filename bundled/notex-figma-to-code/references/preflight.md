# Preflight

Everything to establish before the first edit. Skipping a line here is how a Figma task produces code
in the wrong branch against a stale doc.

## Tool boundaries

- Figma MCP reads the design; local file reads inspect the repo.
- **Warn before** running a dev server, a production build, Playwright or any browser capture,
  anything that touches the network, or anything that writes outside the task's own files — and name
  the tool you are about to use.
- Do not run a gate the task does not need. A gate that takes six minutes needs a reason.

## Figma MCP in this workspace

Use the configured Codex Figma connector with fileKey and nodeId from the link. Inspect live tool schemas. Confirm file, node and variant before using data. Try Figma MCP Go or Framelink for missing data. The selection rules below and figma-mcp-tools.md describe only selection-based Go versions. Do not require them for direct node access.

- It is **selection-driven**: `get_design_context` takes no node id and reads the current selection.
  Select the frame in Figma, then confirm with `get_selection` that the selection is the frame the link
  names — compare frame name, size, and parent page. A node id from the URL is a fast hint, and copies
  invalidate it silently.
- `get_selection` proves identity; it is not the tree reader. Structure comes from
  `get_design_context` with `dedupe_components` (repeated instances collapse into a `componentDefs`
  map plus per-instance `overrides` — a 20-row list becomes readable).
- Screenshots: plain id → `save_screenshots`; nested id (`I46408:…;…`) → `get_screenshot`, because
  `save_screenshots` times out after 10 s on those. Two timeouts mean a dead path, not a slow one.
- **Auto layout needs the patched plugin, and one call proves it.** `get_nodes_info` on any auto-layout
  frame must show `styles.layoutMode` on a container. If absent, report missing layout data and label inferred spacing as measured. Do not infer plugin version from missing fields.
- If a reader fails, try another available reader. Report any missing evidence and continue independent work.

### One call tells you which plugin is running

`get_metadata` is the cheapest call in the set, so it is the preflight. A patched plugin answers with
`pluginMeta`:

```json
{"pluginMeta":{"name":"figma-mcp-go","version":"0.1.3+payload-completeness",
              "capabilities":["autoLayout","renderBounds","absoluteBounds","textProps","boundVariables","componentInfo"]}}
```

Read it, then subtract. Every missing capability has a named fallback — say which one you are on in
plan §1, and never guess the fact the field would have given you:

| Missing from `capabilities` | What you lose | Fallback that keeps the plan honest |
| --- | --- | --- |
| whole `pluginMeta` | nothing (stock 0.1.3 build) | every row below applies at once |
| `autoLayout` | `layoutMode`, `itemSpacing`, `padding` | `Design readiness: unknown`, all lines `(measured)`, gaps from bounds only |
| `absoluteBounds` | `absoluteBoundingBox` | coordinates summed from `bounds`; `GROUP` children may double-count → try `--groups frame` |
| `renderBounds` | `absoluteRenderBounds` | **hand-set** `"visible": false` on layers that paint nothing (icon-only art, zero-opacity groups) |
| `textProps` | `textTruncation`, `maxLines`, `textAutoResize` | set `"truncate": "inferred"` by hand from the frame's rendered `…` |
| `boundVariables` | token bindings | map by Figma style name, then by value; note "no variable data" in §7 |
| `componentInfo` | `component` on INSTANCE | map the component by layer name; a set name is not available |

Two failure modes are not capability problems and the fix is different:

- **A tool hangs for 30 s, twice.** The plugin is stale or loaded in the wrong tab — `get_metadata`
  still answers while every node tool times out. Reload the plugin **in the tab of the file you are
  reading**, then retry once. Do not retry a third time, and do not "work around" it by reading a
  screenshot.
- **`pluginMeta.version` is not the version you built.** Figma caches the bundle per run, so a rebuilt
  `dist/code.js` does nothing until the plugin is run again. Rebuilding while the plugin is open is
  the usual cause of "the field is still missing".

## Figma's own skill

Load `figma-design-to-code` before the first `get_design_context` call. If it is not installed,
follow its rules inline: screenshot in the same call, batch children on sparse responses, assets only
from provider output. Precedence when the two disagree: the Figma skill wins on MCP mechanics and
asset handling; this skill wins on tokens, components, copy, and gates.

## Owner documents — read in the checkout you will edit

`DESIGN.md`, `docs/styling-standards.md (if present)`, `docs/design-tokens.md`, the UI/UX section of `AGENTS.md`,
and `docs/i18n-guide.md` when copy changes.

## Record the environment

`git branch --show-current`, `git rev-parse --short HEAD`, `git status --short`, and the script list
in `package.json`. Put them in the handoff: a screenshot from the wrong branch has wasted this team's
time before.

## `DESIGN.md` is a decision source, not a map

It states intent; it does not prove a file still exists. Verify every path you plan to cite or use.
Known stale at 2026-12-10 on `chore/cleanup-unused-code`: `ui/card.tsx`, `AppSelect.tsx`,
`AppPagination.tsx`, `layout/ThreeColumnLayout.tsx`, and the `page-gutter` utility are cited but
absent; `design:check`, `contracts:check`, and `docs:check` were absent on the older hotfix worktree.
Re-check on your branch and record what you found rather than trusting either list.

## Answer before coding

Branch/worktree, product (B2C or EE), and whether the frame replaces a screen or adds to one are
product decisions, not defaults. Use confirmed context first. Ask only about material unresolved choices.
