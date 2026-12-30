# Verification

A Figma task is done when the gates pass **and** the rendered screen matches the frame at its
viewport. Static checks cannot certify geometry, clipping, crop, focus, or behaviour.

## Gates

Run from the repo root of the checkout you edited. Confirm each script exists in `package.json`
first — branches differ.

| Command                    | What it proves                                                     |
| -------------------------- | ------------------------------------------------------------------ |
| `npm run format:check`     | Prettier clean (run `npm run format` to fix)                       |
| `npm run typecheck`        | `next typegen && tsc --noEmit`                                     |
| `npm run lint`             | oxlint — **not** ESLint                                            |
| `npm run design:check`     | token typos everywhere + no raw colour in `src/shared/components/ui/**` |
| `npm run architecture:check` | slice boundaries + feature contracts + component contracts       |
| `npm run contracts:check`  | the 12 `scripts/component-contracts/` fixtures still resolve       |
| `npm run i18n:verify`      | catalogue parity, ICU arg drift, shape faults                      |
| `npm run docs:check`       | docs index consistency                                             |
| `npm run build`            | production build — the only build worth trusting for screenshots  |
| `npm run ci:check`         | the commit-facing chain (`format`, `typecheck`, `lint`, `design`, `docs`, `architecture`, `build`, `test:collection`) |

`npm run ci:check` does not run on their CI: a green pipeline is not a green gate. `design:check`
has two halves (`check-design-tokens.mjs`, `check-ui-color-literals.mjs`); the colour half only
scopes canonical primitives, so a raw colour in a feature file still passes — do not treat that as
approval.

Related, when the change is risky: `npm run test:unit`, `npm run test:int`, `npm run test:e2e`,
`npm run knip:ci`, `npm run lhci`.

## Rendered evidence

1. **Iterate on the dev server, prove on a production build.** The fix rounds (box diff → fix →
   box diff, at most 3) run against `npm run dev`: both diff scripts hide the Next.js dev overlay by
   default. Turn react-scan off for the session (its own toggle or env flag); if anything still
   draws over the UI, stop iterating on dev and build. A 3–6 min build per round turns three rounds
   into twenty minutes for no extra evidence.
2. **The evidence run** — the numbers that go into the handoff and support `RENDERED` — is one
   production build: `npm run build`, then `npx next start -p 3020` (port 3000 is usually taken).
   Liveness: `curl.exe -o NUL -w "%{http_code}" http://localhost:3020/` → 200/308. Say in the
   handoff which runs were dev and which was the build.
3. Playwright: set `page.setDefaultNavigationTimeout(180_000)` and `setDefaultTimeout(120_000)` —
   first compile of a route can exceed 90s; do not conclude "broken" early.
4. Auth: two-step sign-in (email → Enter → password → Enter → `**/app`), cache
   `context.storageState({ path: 'auth.json' })` and reuse; a redirect to `/signin` means the token
   expired.
5. Base UI menus are not `<button>` in the DOM: target `[role="menuitem"]` by text, wait for
   visibility, never `waitForTimeout` alone.
6. Screenshot at the frame's declared viewport, plus the responsive branch the frame implies (desktop
   and mobile). Save under a temp directory, not the repo.
7. Compare against the Figma screenshot from the intake step: layout, type, colour, radius, spacing,
   icon/asset geometry, overlay position, and the states the frame does not show.
8. Assert in the DOM as well — text rendered, control state changed, element hidden/shown — so the
   result survives a model that cannot see the image.

## Fluid proof

A single screenshot at the frame size proves parity, not behaviour. Render the same component at the
frame width **and** at one narrow and one wide width, then check: row height unchanged, text truncated
rather than overflowing, tap targets still at least 44px, and no horizontal scrollbar. Record each
width and the measured height.
## Measure edges, not ink

A pixel-diff percentage answers "how much ink differs"; it cannot answer "is the gap right". Text
antialiasing and the ellipsis substring move 15–20% of pixels without changing a single edge.

Measure geometry first, with numbers: [box diff](box-diff.md) builds a spec from the node tree and
reports the `x / y / w / h` delta of every element, so the acceptance number is a delta in CSS px, not
a percentage. Then the pixel diff ([visual diff](visual-diff.md)) for what boxes cannot see. Never read
the sheet as a verdict.

So measure the geometry: for each element report its left/right (top/bottom where the frame pins them)
from both rasters at the same scale, and use the delta in CSS px as the acceptance number. Pairs worth
printing every time: icon right → text left, text right, icon left, and the row's own box.

Report both: the edge table (geometry) and the diff percentage (rasterisation), and never let a low
diff percentage excuse a wrong gap.
## Rendering at a phone width

Chrome headless here does not honour `--window-size` for layout: a 375×768 request reported
`innerWidth = 504` while the screenshot came back 375 px wide, so the capture was a crop of a 504-wide
layout and every right-hand edge looked 16px off.

Capture with Playwright, which sets the layout viewport for real — the skill's own
the skill's `<skill>/scripts/figma-box-diff.mjs` and `<skill>/scripts/figma-diff.mjs` already do (`--width 375`). For a plain screenshot outside
those, use Playwright's `page.setViewportSize`, then print `window.innerWidth` and
`document.documentElement.scrollWidth` before believing the image.

Treat a mismatched `innerWidth` as a failed capture, not a rendering bug. With no
Playwright available: pin the component to the frame width, render at least that wide
(`--window-size=504,768`), crop the frame-wide column, and print `innerWidth` before believing the
result. The same trap makes `100vw` unreliable inside a narrow render.
## Comparing rasters

Two images can only be subtracted when they share a pixel grid. Make the comparison script prove it,
not a human's eye:

- Print both dimensions and **throw** when they differ. Never resize one silently to fit.
  `<skill>/scripts/figma-diff.mjs` exits 2 on a mismatch for this reason: padding a 2× render onto a
  3× export once scored a clean-looking 7.58%.
- Figma exports carry DPI metadata — a 3× export measures 216 dpi (72×3). Any tool that honours it
  draws the image at 44% scale, and GDI+ `DrawImage(image, x, y)` is one of them. Pass an explicit
  destination rectangle, or normalise the file to 96 dpi before use.
- Flatten transparency onto white on **both** sides. An unflattened alpha channel compares as
  transparent-black and inflates the score (one observed pair: 87% differing before flattening, 17%
  after).
- State the basis with the number: pixel dimensions, scale, threshold, viewport. A percentage without
  them is not evidence, and a comparison sheet with two differently scaled bands is worse than none.
- Draw the label into the sheet (`FIGMA … px`, `HTML … px`, `DIFF … %`) so the artifact cannot be
  misread later.
## Evidence labels

Use the repo's labels and add one for pixels:

- `SOURCE_REFERENCED` — you read the file.
- `PUBLIC_EXPORT_RESOLVED` — the barrel exports it with the expected type.
- `RENDERED` — you produced the screen in a browser at a stated viewport and compared it.

None of them means "business approved", and only `RENDERED` supports the word "matches".

## Deviations

Every mismatch between Figma and the implementation goes in the deviation report with input
evidence, existing contract, chosen mapping, impact, owner. Out-of-scope mismatches are recorded, not
fixed. Missing design evidence is `FIGMA_UNVERIFIED`, never a silent invention.

## Checklist before saying done

- [ ] Every inventory row in the [plan](plan-template.md) ticked *Built*; every unticked *Measured*
      row named in the handoff.
- [ ] Box diff all ✓ on the evidence run (production build), ignored names listed.
- [ ] Every gate above run, with its command and result in the handoff.
- [ ] Screen captured at the frame viewport and at the responsive branch.
- [ ] Every image/SVG confirmed local, in slot, referenced, and geometrically right.
- [ ] States checked: hover, focus-visible, pressed, selected, disabled, loading, empty, error.
- [ ] Light theme verified; dark not claimed.
- [ ] No temp Figma URL, base64 blob, or committed screenshot in the diff.
- [ ] Deviations and `FIGMA_UNVERIFIED` items listed.
