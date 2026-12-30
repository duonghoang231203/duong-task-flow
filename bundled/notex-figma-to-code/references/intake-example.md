# Worked example — a mobile Knowledge Base list

One real intake run, kept as evidence of what the MCP returns and what stays unknown. It is **not** an
approved mapping: no product owner confirmed the screen, so nothing here authorises code.

**Identified by name, not id.** The file was a `(Copy)` of the NoteX app design file — copies are
renamed per branch and version, and every copy renumbers its frames. The frame was the mobile list
titled `Kho tri thức/Danh sách các tài liệu`, since relabelled `Thư viện tài liệu/…`. Re-find it by
frame name and size; a stored node id would already be wrong.

| Field      | Value                                                              |
| ---------- | ------------------------------------------------------------------ |
| File       | a `(Copy)` of the NoteX app design file, name not used as identity  |
| Page       | `🟡 In Review`                                                      |
| Frame      | `Kho tri thức/Danh sách các tài liệu` — 375×812 (mobile only)       |
| Captured   | 2026-12-10                                                         |
| Screenshot | 375×812 at scale 2, PNG, written to a workspace path                |

Calls used, in order: `get_metadata` → `get_selection` → `get_design_context` (depth 2, compact,
`dedupe_components`) → `save_screenshots`.

## What this environment's MCP actually does

- It is **selection-driven**: `get_design_context` takes no node id and reads the current selection.
  Select the frame in Figma, then confirm with `get_selection` that the returned root is the frame you
  meant — check its name and size, not an id.
- `get_selection` returned the whole tree on this small frame, but it spills and times out on large
  ones; the [call policy](figma-mcp-tools.md#call-policy--the-one-place-this-is-decided) now limits it
  to identity and reads structure with `get_design_context`.
- `get_screenshot` returns base64 in the response; `save_screenshots` writes a file and returns
  metadata. Prefer the file for anything larger than a thumbnail.
- `dedupe_components` collapses repeated instances into a `componentDefs` map plus per-instance
  `overrides` — a twenty-row list becomes readable.

## What the frame showed, and what it hid

Shown: status bar, page title with search and AI-chat actions, two filter pills, a sort control, a list
of document rows (type badge, title, uploader · timestamp, star, overflow), the overflow menu already
open with six actions, and the five-tab bottom bar.

Hidden or absent — record these before coding:

- A layer named `auto-record` at `visible: false`. Do not build hidden layers.
- The overflow menu is drawn **open**; its closed state and the trigger's active state are not designed.
- The row component exposes `Show checkbox`, `Show star`, and `show more` as properties, so a
  multi-select checkbox mode exists in the system but appears in no frame here.
- No empty list, no loading skeleton, no error state, no search results, no sort menu open, no upload
  progress, no long-title overflow sample, no dark variant.

## Normalisation sketch (illustrative, unapproved)

| Figma style                | Candidate NoteX target             | Note                                    |
| -------------------------- | ---------------------------------- | --------------------------------------- |
| `Main Color/Blue`          | `--main-accent`                    | matches DESIGN.md NoteX Blue             |
| `Main Color/Light/Natural` | `--secondary` / `--main-surface`   | Quiet Surface; pick the row's actual one |
| `Main Color/Grey`          | `--main-muted`                     | darker grey in Figma → deviation entry   |
| `Tag Color/*`              | status/tag tokens                  | five file types drawn as five colours    |
| `Caption/Regular` (14/20)  | `CaptionRegular`                   | row title                                |
| `Tiny/Regular` (10/14)     | `TinyRegular`                      | metadata only, never a decision          |
| Row radius 16              | `rounded-2xl`                      | card-scale, not control-scale            |
| Pill radius 24             | `rounded-full`                     | filter pills                             |

Copy in the frame is Vietnamese placeholder text; the catalogue sources `en`, so keys are authored in
English and translated. Do not copy the frame's strings into components.

## What was still unknown at hand-off

- Product (B2C vs EE) and whether the screen sits behind the EE knowledge-base flag.
- Whether this mobile frame replaces an existing library screen or adds a breakpoint to it.
- Branch and worktree to edit.
- Copy owner for the six menu actions and the empty/loading states.

Unanswered questions are the correct output of an intake run that stops before code. Answering them by
guessing is what this skill exists to prevent.
