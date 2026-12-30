# Choosing the layout

Figma's x/y is a snapshot of where a layer sits, not a statement about how it should be built. Two
frames that look identical can mean "a row of three items with an 8px gap" or "three things someone
dragged onto a canvas", and only one of them survives a resize, a translation, or a new locale.

## Read the intent, in this order

`figma-spacing.mjs` reads signals 1 and 4 for you and labels each container `(auto layout)` or
`(measured)`, flagging overlapping children; this page is how to judge what it could not decide.

1. **Auto layout on the parent** (`display: flex` + `gap`/`padding` in Inspect, "Auto layout" in the
   right panel) — this is spacing intent. Rebuild it as flex or grid with the same gap and padding at
   the same nesting level. This is the strongest signal and the one to trust by default
   (build-design figma.md: *auto layout over absolute positions*).
2. **Constraints** (pin left/right, stretch, center) when the tooling exposes them — these say how the
   piece behaves in a wider or narrower parent. Translate to `flex: 1`, `margin-inline: auto`,
   `inset`, `minmax()`, never to a fixed offset.
3. **Sibling structure** — repeated rows/columns with the same rhythm are a list or a grid, even when
   the file drew them by hand.
4. **Free-floating layers with absolute x/y and no auto layout** — the weakest signal. Treat the
   positions as a picture of the result, rebuild the flow, and keep absolute positioning only for the
   cases in the table below.
5. **The Inspect CSS `position: absolute` with percentage offsets** — usually not layout at all: inside
   a fixed-size frame Figma reports every child that way, including plain text. Do not copy it.

## Decision table

| What the frame shows                                       | Build it as                                   | Why / trap                                                                |
| ---------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------- |
| Row of items, equal spacing                                 | `display: flex` + `gap`                        | the gap belongs to the parent, not each child                              |
| Stacked title + metadata                                    | `flex-direction: column`                       | line boxes decide the height, not a fixed `height`                         |
| Item fills the leftover width                               | `flex: 1 1 auto` + `min-width: 0`              | without `min-width: 0` the text pushes the row instead of truncating       |
| List of rows, aligned columns across rows                   | `grid-template-columns` (or a shared column set)| per-row flex drifts as soon as one row's content differs                  |
| Fixed rail + fluid content                                  | `grid-template-columns: 240px minmax(0, 1fr)`   | `1fr` must be `minmax(0, 1fr)` or long words blow out the track             |
| Element anchored to a corner (badge, notification dot)       | `position: absolute` inside a `relative` parent | legitimate: the element is *attached*, not in the flow                     |
| Overlay: modal, drawer, menu, toast                         | portal/fixed shell from the design system      | never recreate the backdrop locally                                        |
| Decorative shape behind content                             | `position: absolute`, `aria-hidden`, `pointer-events: none` | legitimate, but it must not take clicks                        |
| Glyph inside a 20×20 icon                                   | absolute *inside the SVG*                      | that is artwork, not page layout                                           |
| Sticky header or bar                                        | `position: sticky` + the scroll container's edge | not `fixed`: fixed ignores the container and the keyboard                  |
| Media that keeps its ratio                                  | `aspect-ratio` + `object-fit`                  | height from a frame crops on the next font                                   |
| Designed overlap (image crossing a section boundary)        | absolute, documented                           | the exception: keep it, say why, and check it at two widths                 |

**Absolute is for attachment, overlays, decorations and artwork.** A text block, a row of controls or a
column of items is never absolute, however the file drew it.

## When the design has no auto layout at all

Rebuild the flow, then diff the edges against the frame. In this repo that is the common case for
older frames: the exported CSS then contains nothing but `position: absolute` + `left/top` percentages,
and every one of them is a red herring. Start from the visual grouping — same left edge, same baseline,
repeated spacing — and write the flex/grid that produces those groups. If the result differs by more
than 2px on a gap or size, it is a finding to report, not a number to force (build-design §2).

## Record the choice

The plan carries one row per element: `element · signal (auto layout / constraint / free) · chosen
layout · deviation`. A layout decision that is not written down gets "fixed" by the next person.

## Verify both axes

- Narrow and wide render: the row height must not change, text must truncate rather than overflow, and
  nothing absolute may clip.
- Edge table ([verification](verification.md)): left/right for every horizontal neighbour at both
  widths; a layout that only matches at the frame's exact width is not a layout.
- Stacking: an absolute decoration or badge must not swallow clicks, and its `z-index` must come from
  the shared scale, not a number invented per screen.
