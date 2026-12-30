# Intake

Getting the frame out of Figma with enough recorded context that nobody has to re-open the file to
ask what was meant.

## Call order

1. `get_metadata` — file name, pages, current page. Record which file and page you read: copies and
   versions coexist, and an id alone will not tell anyone later which one it pointed at.
2. `get_selection` — identity only: frame name, size, parent page match the link. Do not use it as the
   tree reader.
3. `get_design_context` — start at depth 2–3, `detail: compact`, `dedupe_components: true`. Read layer
   names, component properties and hidden layers here; go deeper only where the tree is load-bearing.
4. `get_annotations` scoped to the frame — designer notes often state what the frame cannot draw
   (hover, max lines, "responsive", "same as X"). Copy each into plan §7 or the row it concerns.
5. `scan_text_nodes` and `scan_nodes_by_types` scoped to the frame — every string and every
   icon/vector, for the inventory in the [plan](plan-template.md).
6. Split the frame into **sections** (plan §1): the parts a reader would name, each small enough for
   one `get_nodes_info` answer. Then `get_nodes_info` per section → `<section>.raw.json`.
7. Reference raster at the frame's size, scale 2: `save_screenshots`, or `get_screenshot` for a nested
   id. Written to the plan folder, never the repo.

Tool choice and size limits for each call: [call policy](figma-mcp-tools.md#call-policy--the-one-place-this-is-decided).

## Record

File name, page, frame/layer name, declared frame size, capture date, hidden layers, and component
properties that expose variants the frame does not show. Write the identity as
`file › page › frame name (size, capture date)`. The node id is useful for one session; it is not an
identity, and it never goes into the skill.

## Several files and copies — identify by name

The NoteX design library exists in several files and copies, and every copy renumbers its frames. A
stored node id silently points at a different frame as soon as the file is duplicated, so:

- Identify a frame by **name, size, parent page**, and a distinctive child (a heading, a tab set).
- Confirm the selection by those attributes, or `search_nodes` by name — not by id.
- If two frames share a name, disambiguate by size and content, and say which one you used.
- When a frame is renamed, trust the structure (headings, children) and record both names. Renames are
  normal: `Kho tri thức/…` became `Thư viện tài liệu/…`.

## Ask for the Inspect CSS when you can

If a human has the frame open, ask for Figma's **Copy as code / Inspect** output for the node. It
states what pixels cannot be trusted to reveal: `gap` values per level, `opacity` per layer, border
style (`dashed` vs `dotted`), `display: none` children, and exact radii. It is design evidence, not
implementation: never paste its fixed `width`/`height`/`position` — translate it into the layout as
[build](build.md) describes.

Two traps it exposes immediately: a `display: none` sibling (checkbox, star, badge dot) is not a flex
item, so the gap you see is computed on the children that remain; and a border drawn for decoration
adds layout height that shifts centring — draw it with a pseudo-element instead.
## What the design cannot show

Hover, focus-visible, pressed, disabled, selected, loading, empty, filtered-empty, error, invalid,
transitions, a mobile or desktop frame that is missing, long-text overflow, and every translated
locale. A frame that draws none of these does not put them out of scope.

## Sparse responses

A sparse payload is not an implementation brief. Correlate the child node ids with the screenshot and
request the visible children in **one parallel batch** of `get_design_context` calls; implement only
from the high-fidelity responses.

## The screenshot

The visual target for comparison. It never becomes an asset, a background, or a crop in the code.

## Ask, don't invent

Behaviour of a control, meaning of copy, legal/error wording, a missing responsive frame, the product
(B2C or EE), and the branch are product or process facts. Ask once and record the answer.
Label design-evidence gaps `FIGMA_UNVERIFIED` and missing product facts `<cần bổ sung>` — a guess in
either place becomes a bug someone else has to trace.

## Avoid

- `get_node` / `search_nodes` on huge groups — they time out; read `get_design_context` (compact) instead.
- Base64 images pasted into components.
- Screenshots committed to the repo.
