#!/usr/bin/env node
// Visual diff: Figma screenshot vs rendered page.
// Install: npm i --prefix <dir> pixelmatch pngjs  &&  (playwright from --repo)
// Usage:
//   node figma-diff.mjs --url http://localhost:3000/pricing \
//     --figma .figma/pricing-card.png --selector "[data-figma='pricing-card']" \
//     --width 1440 --scale 2 [--out .figma/diff] [--threshold 0.1] [--repo <checkout, default cwd>]
//
// Options: --height 900 (viewport)  --aa (count anti-aliased pixels: ~2x the
// default number on text-heavy UI)  --max-hotspots 200  --allow-size-mismatch
// --css "<rules>" or --css-file <path>: test-only CSS injected before capture (parity clamps);
//   never put parity CSS in the shipped source.
// --keep-dev-overlay: do not hide the Next.js dev overlay (hidden by default so a dev-server
//   run is usable while iterating; final evidence still comes from a production build).
// A size mismatch exits 2 instead of padding one image and reporting a low %.
//
// Tip: export the Figma node at the same scale as --scale (default 2).
// Use --selector to screenshot only the matching element (recommended: add data-figma="<name>").

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) {
      const next = arr[i + 1];
      // a bare flag (no value, or followed by another flag) means true
      acc.push([cur.slice(2), next === undefined || next.startsWith('--') ? true : next]);
    }
    return acc;
  }, [])
);

if (!args.url || !args.figma) {
  console.error("Required: --url <page url> --figma <figma screenshot png>");
  process.exit(1);
}

// playwright usually lives in the target repo's node_modules; pixelmatch/pngjs
// are installed next to this script. Resolve both without polluting the repo.
const here = createRequire(import.meta.url);
const repo = createRequire(path.join(typeof args.repo === 'string' ? args.repo : process.cwd(), 'noop.js'));
const load = (name) => {
  try {
    return here(name);
  } catch {
    return repo(name);
  }
};

const { chromium } = load('playwright');
const pixelmatch = load('pixelmatch').default ?? load('pixelmatch');
const { PNG } = load('pngjs');

const width = Number(args.width ?? 1440);
const height = Number(args.height ?? 900);
const scale = Number(args.scale ?? 2);
const outDir = args.out ?? path.join(path.dirname(args.figma), 'diff');
const threshold = Number(args.threshold ?? 0.1);
const includeAA = Boolean(args.aa);
const maxHotspots = Number(args['max-hotspots'] ?? 200);
fs.mkdirSync(outDir, { recursive: true });

const base = path.basename(args.figma, '.png');
const renderPath = path.join(outDir, `${base}.render.png`);
const diffPath = path.join(outDir, `${base}.diff.png`);
const sideBySidePath = path.join(outDir, `${base}.side-by-side.png`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
// networkidle never settles on an app with SSE/websocket/polling; wait for the target instead.
await page.goto(args.url, { waitUntil: 'domcontentloaded' });
if (args.selector) await page.waitForSelector(args.selector, { timeout: 20000 });
await page.evaluate(() => document.fonts.ready);
// Disable animations/transitions so screenshots are stable
await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
if (!args['keep-dev-overlay']) await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
const extraCss = [typeof args.css === 'string' ? args.css : '', typeof args['css-file'] === 'string' ? fs.readFileSync(args['css-file'], 'utf8') : '']
  .filter(Boolean)
  .join('\n');
if (extraCss) await page.addStyleTag({ content: extraCss });

if (args.selector) {
  const el = page.locator(args.selector).first();
  await el.waitFor();
  await el.screenshot({ path: renderPath });
} else {
  await page.screenshot({ path: renderPath, fullPage: true });
}
await browser.close();

const figma = PNG.sync.read(fs.readFileSync(args.figma));
const render = PNG.sync.read(fs.readFileSync(renderPath));

// A scale mismatch pads one image with white and still "passes" with a small
// percentage, so refuse it by default instead of reporting a fake number.
const sizeMatches = figma.width === render.width && figma.height === render.height;
if (!sizeMatches && !args['allow-size-mismatch']) {
  console.error(JSON.stringify({
    error: 'size-mismatch',
    figmaPx: [figma.width, figma.height],
    renderPx: [render.width, render.height],
    hint: `element is ${render.width / scale}x${render.height / scale} CSS px. Export the Figma node at ${scale}x (${(render.width / scale) * scale}px wide) or pass the --width/--scale that matches the export.`,
    render: renderPath,
  }, null, 2));
  process.exit(2);
}

// Pad both images to the same canvas (top-left aligned) so size differences show up in the diff.
const W = Math.max(figma.width, render.width);
const H = Math.max(figma.height, render.height);
const pad = (img) => {
  const out = new PNG({ width: W, height: H });
  out.data.fill(255);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
  return out;
};
const a = pad(figma);
const b = pad(render);
const diff = new PNG({ width: W, height: H });
const mismatched = pixelmatch(a.data, b.data, diff.data, W, H, { threshold, includeAA });
fs.writeFileSync(diffPath, PNG.sync.write(diff));

// Side-by-side image: figma | render | diff
const sbs = new PNG({ width: W * 3, height: H });
sbs.data.fill(255);
PNG.bitblt(a, sbs, 0, 0, W, H, 0, 0);
PNG.bitblt(b, sbs, 0, 0, W, H, W, 0);
PNG.bitblt(diff, sbs, 0, 0, W, H, W * 2, 0);
fs.writeFileSync(sideBySidePath, PNG.sync.write(sbs));

// Find mismatch bounding boxes in a coarse grid to point the AI at problem areas.
const cell = 16 * scale;
const hot = [];
for (let y = 0; y < H; y += cell) {
  for (let x = 0; x < W; x += cell) {
    let count = 0;
    for (let yy = y; yy < Math.min(y + cell, H); yy++)
      for (let xx = x; xx < Math.min(x + cell, W); xx++) {
        const i = (yy * W + xx) * 4;
        if (diff.data[i] === 255 && diff.data[i + 1] < 100) count++; // red diff pixels
      }
    if (count > cell * cell * 0.15) hot.push([x, y]);
  }
}
// Bands keep tall pages readable: a 40-cell cap used to hide everything below
// the fold, which is exactly where a footer or CTA mismatch lives.
const bandSize = 64;
const bands = {};
for (const [, y] of hot) {
  const key = Math.floor(y / scale / bandSize) * bandSize;
  bands[key] = (bands[key] ?? 0) + 1;
}
const bandsCssPx = Object.entries(bands)
  .sort((p, q) => Number(p[0]) - Number(q[0]))
  .map(([y, n]) => `${y}-${Number(y) + bandSize}px: ${n} cells`);

const regions = hot.map(([x, y]) => `(${Math.round(x / scale)},${Math.round(y / scale)})`);

const pct = ((mismatched / (W * H)) * 100).toFixed(2);
console.log(JSON.stringify({
  mismatchPercent: Number(pct),
  sizeFigma: [figma.width / scale, figma.height / scale],
  sizeRender: [render.width / scale, render.height / scale],
  sizeMatches,
  includeAA,
  hotspotCount: hot.length,
  bandsCssPx,
  hotspotsCssPx: regions.slice(0, maxHotspots),
  files: { render: renderPath, diff: diffPath, sideBySide: sideBySidePath },
}, null, 2));
