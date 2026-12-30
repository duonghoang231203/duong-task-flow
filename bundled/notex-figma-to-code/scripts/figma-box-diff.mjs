#!/usr/bin/env node
// Box diff: compare Figma node boxes (+ optional styles) with DOM elements tagged data-figma="<name>".
// No anti-aliasing noise: it compares numbers, and prints exactly what to fix.
//
// Install: npm i --prefix <skill>/scripts  (playwright comes from --repo)
// Usage:
//   node figma-box-diff.mjs --url http://localhost:3020/files \
//     --figma .figma/file-card.boxes.json --width 1440 [--tolerance 1] [--json out.json]
//     [--repo <checkout, default cwd>] [--height 900]
//     [--ignore "card/button/*,*/badge"]  skip spec nodes the DOM cannot carry (inside a primitive)
//     [--css "<rules>"] [--css-file <path>]  test-only CSS (parity clamps), never in shipped source
//     [--keep-dev-overlay]                 the Next.js dev overlay is hidden by default
//     [--accept <ledger.json>] [--no-accept]  approved Figma→code deviations (default:
//                                          <skill>/references/accepted-deviations.json); a match is
//                                          printed as an "accepted" note instead of failing the run.
//
// A node in boxes.json may also carry "accepted": { "color": "#9F9F9F", "fontWeight": 600 } for a
// deviation approved for that node only.
//
// Truncation in boxes.json: true (Figma says ENDING / maxLines), "inferred" (the frame shows "…"
// but the node data has no flag — set by hand), false (Figma says DISABLED), or unset (unknown).
// Only true/"inferred" demand a truncate in code; only false forbids one.
//
// Build the boxes.json with figma-boxes.mjs from the raw get_nodes_info answer — do not
// hand-write it. That tree has `bounds` relative to the parent, `{unit,value}` style
// objects and array `fills`, all of which this script cannot interpret from a flat file.
//
// A non-finite number in boxes.json is reported as an issue, never skipped: NaN fails every
// comparison silently, so an unguarded script prints ✓ for garbage and exits 0.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};
const url = arg('url');
const figmaPath = arg('figma');
if (!url || !figmaPath) {
  console.error('Required: --url <page url> --figma <boxes.json>');
  process.exit(2);
}
const width = Number(arg('width', 1440));
const height = Number(arg('height', 900));
const tol = Number(arg('tolerance', 1));
const jsonOut = arg('json');

const here = createRequire(import.meta.url);
const repo = createRequire(path.join(arg('repo', process.cwd()), 'noop.js'));
const ignoreGlobs = String(arg('ignore', ''))
  .split(',')
  .map((g) => g.trim())
  .filter(Boolean)
  .map((g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'));
const ignored = (name) => ignoreGlobs.some((re) => re.test(name));
const globRe = (g) => new RegExp('^' + String(g).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
const defaultLedger = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'references', 'accepted-deviations.json');
const ledgerPath = argv.includes('--no-accept') ? null : arg('accept', fs.existsSync(defaultLedger) ? defaultLedger : null);
const ledger = ledgerPath ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) : {};
const ledgerColors = Array.isArray(ledger.colors) ? ledger.colors : [];
const ledgerValues = Array.isArray(ledger.values) ? ledger.values : [];
const extraCss = [arg('css', ''), arg('css-file') ? fs.readFileSync(arg('css-file'), 'utf8') : ''].filter(Boolean).join('\n');
let chromium;
try {
  ({ chromium } = here('playwright'));
} catch {
  ({ chromium } = repo('playwright'));
}

const spec = JSON.parse(fs.readFileSync(figmaPath, 'utf8'));
const rootName = spec.root;
if (!rootName || !spec.nodes?.[rootName]) {
  console.error(`boxes.json must have "root" and nodes["${rootName}"]`);
  process.exit(2);
}

const finite = (v) => Number.isFinite(v);
const boxOf = (n) => {
  const b = n.absoluteBoundingBox ?? n.bounds ?? n.box ?? n;
  return {
    x: Number(b.x),
    y: Number(b.y),
    width: Number(b.width ?? b.w),
    height: Number(b.height ?? b.h),
  };
};
const fRoot = boxOf(spec.nodes[rootName]);
const skippedByIgnore = [];
const figma = Object.entries(spec.nodes)
  .filter(([name]) => {
    if (name !== rootName && ignored(name)) {
      skippedByIgnore.push(name);
      return false;
    }
    return true;
  })
  .map(([name, n]) => {
    const b = boxOf(n);
    return { name, x: b.x - fRoot.x, y: b.y - fRoot.y, width: b.width, height: b.height, style: n.style ?? {}, accepted: n.accepted ?? {} };
  });
const badBoxes = figma.filter((f) => ![f.x, f.y, f.width, f.height].every(finite)).map((f) => f.name);
if (badBoxes.length) {
  console.error(
    `boxes.json has non-finite boxes for: ${badBoxes.join(', ')}\n` +
      'Rebuild it with figma-boxes.mjs — raw node data uses `bounds` (parent-relative), not x/y.',
  );
  process.exit(2);
}

// ---------- measure DOM ----------
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
// networkidle hangs on an app with SSE/websocket/polling; the selector wait is the real gate.
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForSelector(`[data-figma="${rootName}"]`, { timeout: 20000 });
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
if (!argv.includes('--keep-dev-overlay')) await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
if (extraCss) await page.addStyleTag({ content: extraCss });

const dom = await page.evaluate((rootName) => {
  const rootEl = document.querySelector(`[data-figma="${CSS.escape(rootName)}"]`);
  if (!rootEl) return { error: `No element with data-figma="${rootName}"` };
  const r0 = rootEl.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Normalise any CSS colour (rgb, oklch, color-mix…) to [r,g,b,a]
  const rgba = (c) => {
    if (!c || c === 'transparent') return [0, 0, 0, 0];
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  };
  const num = (v) => (v === 'normal' ? null : parseFloat(v));
  const px = (v) => parseFloat(v) || 0;
  const out = {};
  const dupes = [];
  for (const el of [rootEl, ...rootEl.querySelectorAll('[data-figma]')]) {
    const name = el.getAttribute('data-figma');
    if (out[name]) {
      dupes.push(name);
      continue;
    }
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    out[name] = {
      x: r.left - r0.left,
      y: r.top - r0.top,
      width: r.width,
      height: r.height,
      style: {
        fontFamily: cs.fontFamily,
        fontSize: parseFloat(cs.fontSize),
        fontWeight: Number(cs.fontWeight),
        lineHeight: num(cs.lineHeight),
        letterSpacing: num(cs.letterSpacing) ?? 0,
        color: rgba(cs.color),
        background: rgba(cs.backgroundColor),
        radius: px(cs.borderTopLeftRadius),
        borderWidth: px(cs.borderTopWidth),
        borderColor: rgba(cs.borderTopColor),
        opacity: Number(cs.opacity),
        padding: { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) },
        rowGap: num(cs.rowGap) ?? 0,
        columnGap: num(cs.columnGap) ?? 0,
        truncate: cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp !== 'none' && cs.webkitLineClamp !== ''),
        overflowing: el.scrollWidth > el.clientWidth + 1,
      },
    };
  }
  return { nodes: out, dupes };
}, rootName);
await browser.close();

if (dom.error) {
  console.error(dom.error);
  process.exit(2);
}

// ---------- compare ----------
const hexToRgba = (hex) => {
  let h = String(hex).replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) : 255];
};
const toHex = (c) =>
  '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase() +
  (c[3] < 255 ? c[3].toString(16).padStart(2, '0').toUpperCase() : '');
const colorClose = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3);
const COLOR_KEYS = new Set(['color', 'background', 'borderColor']);
const numEq = (a, b) => Math.abs(Number(a) - Number(b)) <= 0.5;
// Is this exact Figma→code difference an approved deviation? Returns a description or null.
const acceptedFor = (f, key, figmaVal, codeVal) => {
  const isColor = COLOR_KEYS.has(key);
  const codeMatches = (v) =>
    isColor ? colorClose(hexToRgba(v), codeVal) : key === 'fontFamily' ? String(codeVal).toLowerCase().includes(String(v).toLowerCase()) : numEq(v, codeVal);
  if (f.accepted && f.accepted[key] != null && codeMatches(f.accepted[key])) return 'approved for this node in boxes.json';
  const figmaMatches = (v) =>
    isColor ? colorClose(hexToRgba(v), hexToRgba(figmaVal)) : key === 'fontFamily' ? String(v).toLowerCase() === String(figmaVal).toLowerCase() : numEq(v, figmaVal);
  const styleOk = (e) => !e.figmaStyle || [f.style.figmaFillStyle, f.style.figmaTextStyle, f.style.figmaStrokeStyle].some((s) => s && String(s).includes(e.figmaStyle));
  const describe = (e) => [e.token && `→ ${e.token}`, `approved ${e.approved || '(no date)'}`, e.note].filter(Boolean).join(' · ');
  if (isColor) {
    const e = ledgerColors.find((e) => (!e.property || e.property === key) && figmaMatches(e.figma) && codeMatches(e.code) && styleOk(e));
    if (e) return describe(e);
  }
  const v = ledgerValues.find((e) => e.property === key && globRe(e.node ?? '*').test(f.name) && figmaMatches(e.figma) && codeMatches(e.code) && styleOk(e));
  return v ? describe(v) : null;
};
// Accepts number, "20px", "150%", {unit:"PIXELS"|"PERCENT", value}
const pctOrPx = (v, base) => {
  if (v && typeof v === 'object') v = String(v.unit ?? '').toUpperCase() === 'PERCENT' ? `${v.value}%` : Number(v.value);
  if (typeof v === 'string' && v.trim().endsWith('%')) return (parseFloat(v) / 100) * base;
  return Number(v);
};
const r1 = (n) => Math.round(n * 10) / 10;

// Parent = closest ancestor by name prefix ("a/b/c" → "a/b" → "a")
const parentOf = (name) => {
  const parts = name.split('/');
  for (let i = parts.length - 1; i > 0; i--) {
    const p = parts.slice(0, i).join('/');
    if (spec.nodes[p]) return p;
  }
  return null;
};
const offsets = {};
for (const f of figma) {
  const d = dom.nodes[f.name];
  if (d) offsets[f.name] = { dx: d.x - f.x, dy: d.y - f.y };
}

const results = [];
for (const f of figma) {
  const d = dom.nodes[f.name];
  if (!d) {
    results.push({
      name: f.name,
      status: 'missing',
      issues: [`missing in DOM: add data-figma="${f.name}" or build this element`],
    });
    continue;
  }
  const issues = [];
  const notes = [];
  const dx = d.x - f.x;
  const dy = d.y - f.y;
  const dw = d.width - f.width;
  const dh = d.height - f.height;
  const p = parentOf(f.name);
  const po = p && offsets[p];
  const inheritX = po && Math.abs(po.dx) > tol && Math.abs(po.dx - dx) <= tol;
  const inheritY = po && Math.abs(po.dy) > tol && Math.abs(po.dy - dy) <= tol;
  if (Math.abs(dx) > tol)
    issues.push(
      `shifted ${dx > 0 ? 'right' : 'left'} ${r1(Math.abs(dx))}px (x: figma ${r1(f.x)}, code ${r1(d.x)})` +
        (inheritX ? ` ← same as parent "${p}", fix the parent` : ''),
    );
  if (Math.abs(dy) > tol)
    issues.push(
      `shifted ${dy > 0 ? 'down' : 'up'} ${r1(Math.abs(dy))}px (y: figma ${r1(f.y)}, code ${r1(d.y)})` +
        (inheritY ? ` ← same as parent "${p}", fix the parent` : ''),
    );
  if (Math.abs(dw) > tol)
    issues.push(`${dw > 0 ? 'wider' : 'narrower'} by ${r1(Math.abs(dw))}px (w: figma ${r1(f.width)}, code ${r1(d.width)})`);
  if (Math.abs(dh) > tol)
    issues.push(`${dh > 0 ? 'taller' : 'shorter'} by ${r1(Math.abs(dh))}px (h: figma ${r1(f.height)}, code ${r1(d.height)})`);

  const s = f.style;
  const c = d.style;
  const fsz = Number(s.fontSize ?? c.fontSize);
  const bad = [];
  for (const key of ['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'radius', 'borderWidth', 'opacity']) {
    if (s[key] != null && !finite(pctOrPx(s[key], fsz))) bad.push(key);
  }
  const flagStyle = (key, figmaVal, codeVal, msg) => {
    const why = acceptedFor(f, key, figmaVal, codeVal);
    if (why) notes.push(`accepted: ${msg} (${why})`);
    else issues.push(msg);
  };
  if (bad.length) issues.push(`invalid style value(s) in boxes.json: ${bad.join(', ')} — rebuild with figma-boxes.mjs`);
  else {
    if (s.fontFamily && !c.fontFamily.toLowerCase().includes(String(s.fontFamily).toLowerCase()))
      flagStyle('fontFamily', s.fontFamily, c.fontFamily, `font-family: figma "${s.fontFamily}", code "${c.fontFamily}"`);
    if (s.fontSize != null && Math.abs(c.fontSize - Number(s.fontSize)) > 0.1)
      flagStyle('fontSize', s.fontSize, c.fontSize, `font-size: figma ${s.fontSize}px, code ${c.fontSize}px`);
    if (s.fontWeight != null && c.fontWeight !== Number(s.fontWeight))
      flagStyle('fontWeight', s.fontWeight, c.fontWeight, `font-weight: figma ${s.fontWeight}, code ${c.fontWeight}`);
    if (s.lineHeight != null) {
      const lh = pctOrPx(s.lineHeight, fsz);
      if (c.lineHeight == null) issues.push(`line-height: figma ${r1(lh)}px, code "normal" (not set)`);
      else if (Math.abs(c.lineHeight - lh) > 0.5) flagStyle('lineHeight', lh, c.lineHeight, `line-height: figma ${r1(lh)}px, code ${r1(c.lineHeight)}px`);
    }
    if (s.letterSpacing != null) {
      const ls = pctOrPx(s.letterSpacing, fsz);
      if (Math.abs(c.letterSpacing - ls) > 0.05)
        flagStyle(
          'letterSpacing',
          ls,
          c.letterSpacing,
          `letter-spacing: figma ${Math.round(ls * 100) / 100}px (${r1((ls / fsz) * 1000) / 1000}em), code ${c.letterSpacing}px`,
        );
    }
    for (const key of ['color', 'background', 'borderColor']) {
      if (s[key] == null) continue;
      const want = hexToRgba(s[key]);
      if (!colorClose(want, c[key])) flagStyle(key, s[key], c[key], `${key}: figma ${String(s[key]).toUpperCase()}, code ${toHex(c[key])}`);
    }
    for (const key of ['radius', 'borderWidth']) {
      if (s[key] != null && Math.abs(c[key] - pctOrPx(s[key], fsz)) > 0.5)
        flagStyle(key, pctOrPx(s[key], fsz), c[key], `${key}: figma ${s[key]}px, code ${c[key]}px`);
    }
    if (s.opacity != null && Math.abs(c.opacity - Number(s.opacity)) > 0.01)
      flagStyle('opacity', s.opacity, c.opacity, `opacity: figma ${s.opacity}, code ${c.opacity}`);
  }

  if (s.padding) {
    for (const [side, label] of [['t', 'top'], ['r', 'right'], ['b', 'bottom'], ['l', 'left']]) {
      const want = Number(s.padding[side]);
      if (finite(want) && Math.abs(c.padding[side] - want) > tol)
        issues.push(`padding-${label}: figma ${want}px, code ${c.padding[side]}px`);
    }
  }
  // Main-axis gap: HORIZONTAL auto layout → column-gap, VERTICAL → row-gap, unknown → either may match.
  if (s.gap != null) {
    const want = Number(s.gap);
    const ok = (v) => Math.abs(v - want) <= tol;
    if (s.layoutMode === 'HORIZONTAL' && !ok(c.columnGap)) issues.push(`column-gap: figma ${want}px (horizontal auto layout), code ${c.columnGap}px`);
    else if (s.layoutMode === 'VERTICAL' && !ok(c.rowGap)) issues.push(`row-gap: figma ${want}px (vertical auto layout), code ${c.rowGap}px`);
    else if (!s.layoutMode && !ok(c.rowGap) && !ok(c.columnGap))
      issues.push(`gap: figma ${want}px, code row ${c.rowGap}px / column ${c.columnGap}px`);
  }
  if (s.counterGap != null && s.layoutMode) {
    const v = s.layoutMode === 'HORIZONTAL' ? c.rowGap : c.columnGap;
    if (Math.abs(v - Number(s.counterGap)) > tol) issues.push(`wrap gap: figma ${s.counterGap}px, code ${v}px`);
  }

  const wantsTruncate = s.truncate === true || s.truncate === 'inferred';
  if (wantsTruncate && !c.truncate)
    issues.push(`figma truncates this text (${s.truncate === true ? 'node data' : 'inferred from "…"'}) but code has no truncate/line-clamp`);
  if (s.truncate === false && c.truncate) issues.push('code truncates this text but figma says truncation is DISABLED');
  // Absence of truncation metadata is not proof that the design shows the full string, so
  // this direction is a note, never a failure.
  if (s.truncate == null && c.truncate) notes.push('code truncates; figma node carries no truncation metadata (set "truncate": "inferred" if the frame shows "…")');
  if (c.overflowing && !c.truncate) issues.push('content overflows its box horizontally');

  results.push({ name: f.name, status: issues.length ? 'mismatch' : 'ok', issues, notes });
}

const figmaNames = new Set(figma.map((f) => f.name));
const extra = Object.keys(dom.nodes).filter((n) => !figmaNames.has(n) && !ignored(n));

// ---------- report ----------
const bad = results.filter((r) => r.status !== 'ok');
console.log(`Box diff @ ${width}px, tolerance ${tol}px: ${results.length - bad.length}/${results.length} nodes OK\n`);
for (const r of results) {
  if (r.status === 'ok') console.log(`  ✓ ${r.name}`);
  else {
    console.log(`  ✗ ${r.name}`);
    for (const i of r.issues) console.log(`      - ${i}`);
  }
  for (const n of r.notes ?? []) console.log(`      · ${n}`);
}
if (extra.length) console.log(`\n  ? in DOM but not in figma spec: ${extra.join(', ')}`);
if (dom.dupes.length) console.log(`  ! duplicate data-figma names (only first measured): ${[...new Set(dom.dupes)].join(', ')}`);
if (spec.warnings?.length) console.log(`  ! boxes.json warnings: ${spec.warnings.length} (see the builder output)`);
const acceptedCount = results.reduce((n, r) => n + (r.notes ?? []).filter((x) => x.startsWith('accepted:')).length, 0);
if (ledgerPath || acceptedCount) console.log(`  · accepted deviations: ${acceptedCount} matched${ledgerPath ? ` (ledger: ${ledgerPath})` : ''}`);
if (skippedByIgnore.length) console.log(`  - ignored by --ignore: ${skippedByIgnore.length} node(s): ${skippedByIgnore.join(', ')}`);
console.log(
  '\nHint: fix the outermost mismatch first (parent padding/gap errors shift every child). ' +
    'A text that is only wider/narrower usually means font-size/weight/letter-spacing/font loading.',
);

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ width, tolerance: tol, results, extra, dupes: dom.dupes }, null, 2));
process.exit(bad.length ? 1 : 0);
