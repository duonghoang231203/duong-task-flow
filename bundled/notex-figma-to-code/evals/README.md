# Evals — know whether a change to this skill made conversions better or worse

Two layers, cheapest first.

## 1. `scripts/selftest.mjs` — the scripts read node data correctly (seconds, no browser)

```sh
node "$SKILL/scripts"/selftest.mjs
```

Fixtures in `scripts/test/fixtures/` encode every node-data trap the scripts handle (parent-relative
`bounds`, `textTruncation: DISABLED`, hidden layers, icon internals, group coordinates, off-grid
spacing, uneven gaps, overlapping children). Run it after any script change. When a script misreads a
real frame, add the smallest raw tree that reproduces it here first (RETRO, step 8).

## 2. `scripts/run-evals.mjs` — real sections still convert to ✓ (minutes, needs the app running)

Each case is a section that was converted and passed the box diff once. Re-running the box diff on
all of them after a change to the skill, the tokens, or a shared component shows regressions as a
table instead of as a bug report.

```
evals/
  cases.json                 ← the list (below)
  cases/<case>/boxes.json    ← the spec that passed (with any per-node "accepted")
  cases/<case>/figma@2x.png  ← the reference raster (for a pixel diff when needed)
  cases/<case>/notes.md      ← frame identity by name, what the case guards, date added
  results.json               ← last run, written by run-evals.mjs
```

`evals/cases.json`:

```json
[
  {
    "name": "doc-row",
    "frame": "TopSpotAI_App_NoteX › 🟡 In Review › Thư viện tài liệu/Danh sách các tài liệu (375×812)",
    "guards": "truncation inferred, file-type badge radius, icon padding",
    "url": "http://localhost:3020/app/library",
    "boxes": "cases/doc-row/boxes.json",
    "width": 375,
    "ignore": "doc-row/button/*"
  }
]
```

```sh
# from the notex-interface checkout, app running (production build for numbers you quote)
node "$SKILL/scripts"/run-evals.mjs [--only doc-row] [--base http://localhost:3020]
```

It prints one line per case — `✓ 17/17`, `✗ 15/17 (2 new)` — compared with the previous
`evals/results.json`, and exits 1 when any case got worse.

## What makes a good case

- One section, not a screen: a list row, a sheet body, a form field group.
- It guards something specific — write it in `guards`; "it looks right" is not a guard.
- Its spec passed with the code at the time it was added; record the commit in the case's `<case>/notes.md`.
- Identity by name; node ids drift between file copies.

Add a case in RETRO when a frame introduced a new pattern or caught a bug. Remove one when the screen
it guards is deleted, not when it starts failing.
