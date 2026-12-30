# Figma MCP — the 73 tools

The tool surface of the server registered as `figma` in this workspace: 73 tools, counted in the live
session on 2026-12-10. Names change with server version, so **re-count before relying on a name** —
if `get_selection` or `scan_text_nodes` no longer exists, stop and report it rather than guessing an
equivalent.

This skill is read-mostly: it needs the read, scan, export and screenshot names. The write half is
listed so you recognise it and do not call it by accident while converting a design.

## Read & metadata — 14

| Tool                   | Use                                                        |
| ---------------------- | ---------------------------------------------------------- |
| `get_metadata`         | file name, pages, current page                             |
| `get_pages`            | page ids and names, lightweight                            |
| `get_document`         | full tree of the **current page** — large; avoid           |
| `get_selection`        | selected nodes; cheapest way to prove the frame            |
| `get_node`             | one node, full detail                                      |
| `get_nodes_info`       | several ids in one round-trip; prefer over `get_node` ×N   |
| `get_design_context`   | depth-limited tree of the selection; no node id argument   |
| `get_viewport`         | scroll centre, zoom, visible bounds                        |
| `get_fonts`            | fonts used on the page, by frequency                       |
| `get_local_components` | components defined in the file                             |
| `get_annotations`      | dev-mode annotations, optionally scoped to a node          |
| `get_reactions`        | prototype reactions on a node                              |
| `get_styles`           | local paint / text / effect / grid styles                  |
| `get_variable_defs`    | variable collections, modes, values                        |

## Images & export — 4

| Tool                   | Use                                                   |
| ---------------------- | ----------------------------------------------------- |
| `get_screenshot`       | PNG/SVG/JPG/PDF as **base64** in the response          |
| `save_screenshots`     | same, written to disk, returns metadata only           |
| `export_frames_to_pdf` | ordered frames → one multi-page PDF                    |
| `export_tokens`        | every variable + paint style as JSON or CSS            |

## Find & scan — 3

`search_nodes` (name substring, optional type) · `scan_nodes_by_types` (all nodes of a type in a
subtree) · `scan_text_nodes` (every string in a subtree — the fastest way to read copy).

## Create — 9

`create_frame` · `create_rectangle` · `create_ellipse` · `create_text` · `create_section` ·
`create_component` (converts an existing FRAME in place) · `clone_node` · `group_nodes` ·
`import_image` (base64 into a rectangle).

## Layer & geometry — 14

`rename_node` · `batch_rename_nodes` · `move_nodes` · `resize_nodes` · `rotate_nodes` ·
`reorder_nodes` · `reparent_nodes` · `set_auto_layout` · `set_constraints` · `lock_nodes` ·
`unlock_nodes` · `ungroup_nodes` · `detach_instance` · `swap_component`.

## Style & text, written directly — 10

`set_fills` · `set_strokes` · `set_effects` · `set_opacity` · `set_blend_mode` ·
`set_corner_radius` · `set_text` · `set_visible` · `apply_style_to_node` · `find_replace_text`.

## Style library — 6

`create_paint_style` · `create_text_style` · `create_effect_style` · `create_grid_style` ·
`update_paint_style` (paint only; re-create text/effect/grid to change) · `delete_style`.

## Variables — 6

`create_variable_collection` · `create_variable` · `add_variable_mode` · `set_variable_value`
(needs `modeId`) · `bind_variable_to_node` · `delete_variable`.

## Prototype — 2

`set_reactions` (replace or append) · `remove_reactions`.

## Page — 3

`add_page` · `rename_page` · `navigate_to_page`.

## Delete — 2

`delete_nodes` · `delete_page` — **cannot be undone from the API.**

## What node data looks like

`get_node` / `get_nodes_info` return a nested tree with style names, not a flat box list. Real sample,
frame `More option` 228×144 on `🟡 In Review`, 2026-12-10:

```json
{"id":"46284:29344","name":"More option","type":"FRAME",
 "bounds":{"x":-14135,"y":88137,"width":228,"height":144},
 "styles":{"cornerRadius":16,"fillStyle":"Main Color/Light/Secondary","fills":["#ffffff"],
           "strokeStyle":"Main Color/Line","strokes":["#9f9f9f1f"],
           "padding":{"top":8,"right":8,"bottom":8,"left":8}},
 "children":[{"id":"46284:29345","name":"tab","type":"INSTANCE",
              "bounds":{"x":8,"y":8,"width":212,"height":40},
              "children":[{"id":"I46284:29345;36895:227255","name":"Icon","type":"INSTANCE", ...}]}]}
```

| Fact | Consequence |
| ---- | ----------- |
| `bounds` is **relative to the parent** — `tab` sits at y 8/52/96 inside a frame whose padding is 8 | page coordinates need the offsets summed down the path; subtracting the root's x/y is wrong from level 2 down |
| no `absoluteBoundingBox`, and no flat `x`/`y`/`width`/`height` — `bounds` is the only box | read `bounds.width` / `bounds.height`; a script expecting `absoluteBoundingBox` silently writes `undefined` |
| a `VECTOR` carries **no path data**, only `bounds` + `fills`/`strokes`/`cornerRadius` | **an SVG cannot be rebuilt from node data** — export it with `format: 'SVG'`; a path-rebuilding script has nothing to read |
| icons are nested `INSTANCE → GROUP/BOOLEAN_OPERATION → VECTOR` (`Icon` 20×20 holding a 17.74×14.96 vector at 1.13,2.52) | measure the outer `INSTANCE`; the vector box is inset by the instance's padding (3/1/1/3) |
| text nodes expose `fontFamily`, `fontSize`, `fontStyle`, `fontWeight`, `lineHeight`, `textStyle` | `lineHeight` is an **object** — `{"unit":"PIXELS","value":20}` — never write it as a number; normalise `unit` + `value` before comparing |
| the sampled text styles carry **no `letterSpacing`** and **no `truncate`/`textTruncation` flag** | neither can be copied; a value for either is an inference — mark it `inferred` in the record, or leave it empty, never `true` by default |
| `fills` can repeat one colour 4× (`["#101010","#00000033","#00000033","#00000033"]`) | take the first solid fill; it is not a gradient |
| `fillStyle` / `strokeStyle` are Figma style paths (`Main Color/Light/Primary`, `Neutral/300 [day]`) | strip the `[day]` suffix, then map through `DESIGN.md`; never a NoteX token name |
| `cornerRadius` is a number **or** `"mixed"`; a `LINE` has `height: 0` | guard both before doing arithmetic on a box |
| sibling layers share names (three rows all named `tab`; three text layers named `Move to folder`) | a name-path selector collides — index it (`tab[2]/title`) or ask for a rename |
| `get_nodes_info([...])` returns `[]` for an id from another copy | treat an empty array as "id drifted", not as "no children" |
| a layer can be in the answer with **no `visible` flag** and still paint nothing — on `list` 46408:67756 the row's `Checkbox`, `Icon` (⋮) and `noti` dot all have their boxes, and the raster is empty there | the JSON is not proof a layer is drawn: check the 2x export before giving it a DOM element |
| the cheapest visibility test is an **export** of that node — it fails with *"Failed to export node. This node may not have any visible layers"*, while a successful export proves the layer paints | export every doubtful layer, then set `"visible": false` on it in the saved raw copy so `figma-boxes` lists it under "hidden" and drops it |
| skipping that makes `<frame>.boxes.json` demand nodes no render can satisfy — 85 expected against 70 measurable, and the diff never goes green | build only what the raster shows; record what it hides (⋮ action, selection ring, 3 of 5 stars) as a design gap, never as a silent omission |
| `styles` carries the auto-layout set — `layoutMode`, `itemSpacing`, `layoutWrap`, `primaryAxisAlignItems`, `counterAxisAlignItems`, `counterAxisSpacing`, `layoutSizingHorizontal`/`Vertical`, `layoutGrow`, `layoutAlign`, `layoutPositioning`, `min/maxWidth/Height` — **only with the patched plugin** (check live capabilities) | the stock 0.1.3 plugin sends none of it: every direction/gap is then inferred from bounds and `figma-spacing` prints `Design readiness: unknown`. Check it in one call (preflight) |
| `layoutPositioning: "ABSOLUTE"` marks an out-of-flow child — the `noti` dot sits at 323,8 inside a 343×50 row | the parent gets `relative`, the child `absolute` + insets, and it must not vote on direction, gap or fill |
| `counterAxisSpacing` arrives even with `layoutWrap: "NO_WRAP"` (default 0) | it only means something with `WRAP`; the boxes builder records `counterGap` solely then, otherwise every row fails with "wrap gap: figma 0px, code 4px" |

## No writes, no deletes

A conversion is read-only. **22 of the 73 tools are allowed**: the 14 read, the 4 image/export, the 3
find/scan, and `navigate_to_page` — which only changes which page is on screen. The other 51 change the
file and are banned while converting; if the design truly must change, ask before the call, not after.

The seven that destroy work in one call:

| Tool                 | What it destroys                                            |
| -------------------- | ----------------------------------------------------------- |
| `delete_nodes`       | nodes — no undo from the API                                |
| `delete_page`        | an entire page                                              |
| `delete_style`       | a style every screen in the file may use                    |
| `delete_variable`    | one variable, or a whole collection                         |
| `find_replace_text`  | every match on the page when `nodeId` is omitted            |
| `batch_rename_nodes` | every layer whose name matches                              |
| `set_text`           | copy, with no undo path in the response                     |

The rest of the write half is banned by the same rule: every `create_*`, `add_page`, `add_variable_mode`,
`clone_node`, `group_nodes`, `ungroup_nodes`, `detach_instance`, `swap_component`, `import_image`, all
`set_*` (fills, strokes, effects, opacity, blend, corner radius, constraints, auto layout, visible,
reactions, variable value), `remove_reactions`, `move_nodes`, `resize_nodes`, `rotate_nodes`,
`reorder_nodes`, `reparent_nodes`, `rename_node`, `rename_page`, `lock_nodes`, `unlock_nodes`,
`apply_style_to_node`, `bind_variable_to_node`, `update_paint_style`.

## SVG is a parameter, not a tool

There is no `export_svg` tool, and none is needed: `get_screenshot` and `save_screenshots` both take
`format: PNG | SVG | JPG | PDF`, per item in `save_screenshots`.

1. `save_screenshots` with `format: 'SVG'` writes the file directly — first choice for an icon.
2. A nested id (`I46408:…;…`) makes it time out; the same id works through `get_screenshot` with
   `format: 'SVG'`, which returns base64. Decode it to the file, then optimise.
3. If an SVG already exists in `public/figma/icons/` for that icon, use that file first and say so.
4. PNG at `scale: 3` is the last resort. Every icon that ends up as PNG goes into the handoff as a
   replacement request — a 3× PNG is a screenshot of a vector, not the vector.

## Rules for this skill

1. **Read-only, always.** No write or delete tool during a conversion, including `import_image`.
2. **Warn before anything that produces a side effect on disk or network**, and name the tool.
3. **Name the tool you used** in the handoff for anything you read, so the next session can reproduce
   the intake.

## Traps

- `get_design_context` takes **no node id** — it reads the selection. Confirm with `get_selection`
  first (frame name, size, parent page); a node id copied from the URL goes stale on every duplicate.
- Nested ids (`I46408:…;…`) make `save_screenshots` time out after 10 s. Use `get_screenshot`, which
  returns base64 — for an SVG it can hand back base64 too, so decode before assuming it is markup.
- `get_document`, `get_selection` and `get_nodes_info` can spill tens of KB — which is why the
  [call policy](#call-policy--the-one-place-this-is-decided) limits each to one job and one scope.
- `add_variable_mode` fails on a Figma free plan with `Limited to 1 modes only`; fall back to
  name-prefixed variables (`light/…`, `dark/…`) and say so.
- Writes need the file open with edit rights; a read-only share returns permission errors that read
  like network failures.
- `search_nodes` and `get_selection` **time out on this file** (observed twice in a row on
  2026-12-10, page `🟡 In Review`, `TopSpotAI_App_NoteX (Copy)`): they walk the page server-side. Retry
  at most once, then narrow the question — `get_design_context` on the current selection, a
  `scan_nodes_by_types` scoped to a subtree, or ask for a fresh selection — and report the timeout
  instead of looping.

## Call policy — the one place this is decided

Other pages link here instead of restating it. One question, one tool, one size limit:

| Question                          | Tool                                                        | Size discipline                                                                                       |
| --------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Is the selection the right frame? | `get_selection`                                             | identity only: name, type, size, parent page. Not a tree reader. Timeout or spill → retry once, then ask the user to select just the frame (not its page or section) |
| What is in it?                    | `get_design_context` — depth 2–3, `detail: compact`, `dedupe_components: true` | go deeper only on load-bearing children, in one parallel batch                     |
| Exact boxes for the box diff      | `get_nodes_info` on the **section** root(s) you are checking | one section per run, never the whole screen: the answer is re-typed into a local `<raw>.json`, so every node costs tokens and a chance to mistype |
| Every string                      | `scan_text_nodes` scoped to the frame                       | feeds the inventory                                                                                   |
| Every icon / vector               | `scan_nodes_by_types` (`VECTOR`, `BOOLEAN_OPERATION`, `INSTANCE`) scoped to the frame | feeds the inventory and the asset list                                         |
| A value is ambiguous              | `get_styles`, `get_variable_defs`                           | once per file, not per frame                                                                          |
| Reference raster                  | `save_screenshots` (plain id) · `get_screenshot` (nested `I…;…` id) | see the trap below                                                                            |
| Find a frame by name              | `search_nodes` with a type filter                           | last resort — walks the page server-side and times out on large pages; prefer a fresh selection        |

Avoid `get_document` and `get_node` on large groups. Everything outside this table is for authoring
design, not converting it.
