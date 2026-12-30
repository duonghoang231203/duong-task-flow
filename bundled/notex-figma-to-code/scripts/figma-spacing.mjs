#!/usr/bin/env node
// Layout tree from the raw node tree: direction, padding, gaps (as spacing-scale steps), alignment
// and sizing per container — computed, not eyeballed. The output is pasted into plan §3; BUILD
// translates it to JSX line by line. Names are identical to figma-boxes.mjs (shared walker).
//
// Usage:
//   node figma-spacing.mjs --in raw.json [--spacing 4] [--json out.json] [--root <id|name>]
//                          [--max-depth N] [--groups parent|frame]
//
// --spacing  px per Tailwind spacing step: read `--spacing` in styles/globals.css (default 0.25rem = 4px)
//
// Every value says where it came from:
//   (auto layout)  read from the node's auto-layout properties — exact
//   (measured)     computed from child bounds because the frame has no auto layout — verify by eye
// A value off the 0.25-step grid prints NEEDS_DECISION instead of a rounded class.

import fs from 'node:fs';
import { walkTree, cliArgs, walkOptsFromCli } from './lib/figma-tree.mjs';

const { arg, flag } = cliArgs(process.argv.slice(2));
const inPath = arg('in');
if (!inPath) {
  console.error('Required: --in <raw nodes.json> [--spacing 4] [--json out.json] [--root <id|name>] [--max-depth N] [--groups parent|frame]');
  process.exit(2);
}
const unit = Number(arg('spacing', 4));
const jsonOut = arg('json');

let tree;
try {
  tree = walkTree(JSON.parse(fs.readFileSync(inPath, 'utf8')), walkOptsFromCli({ arg, flag }));
} catch (e) {
  console.error(e.message);
  process.exit(2);
}

const T = 1; // px tolerance for "equal"
const near = (a, b) => Math.abs(a - b) <= T;
// For "does this child touch the edge", 1px of tolerance is too generous: a 32px badge centred
// in a 34px row sits 1px in, which `near(x, 0)` would call flush and hide the centring.
const flush = (v) => Math.abs(v) < 0.5;
const r1 = (n) => Math.round(n * 100) / 100;
const decisions = [];

// px → spacing step ("3.5"), or null when it is not on the 0.25-step grid
const step = (px) => {
  const n = px / unit;
  const q = Math.round(n * 4) / 4;
  if (Math.abs(n - q) > 0.02) return null;
  return String(q);
};
const cls = (prefix, px, where) => {
  if (!Number.isFinite(px)) return null;
  if (Math.abs(px) < 0.01) return null;
  const s = step(px);
  if (s == null) {
    decisions.push(`${where}: ${prefix} ${r1(px)}px is off the ${unit}px/4 grid`);
    return `${prefix}-NEEDS_DECISION(${r1(px)}px)`;
  }
  return `${prefix}-${s}`;
};

const paddingClasses = (p, where) => {
  const { t, r, b, l } = p;
  if ([t, r, b, l].every((v) => near(v, t))) return [cls('p', t, where)].filter(Boolean);
  const out = [];
  if (near(l, r)) out.push(cls('px', l, where));
  else out.push(cls('pl', l, where), cls('pr', r, where));
  if (near(t, b)) out.push(cls('py', t, where));
  else out.push(cls('pt', t, where), cls('pb', b, where));
  return out.filter(Boolean);
};

const sizeClass = (rec, opts = {}) => {
  // An axis the box fills in its parent is `w-full`, not a number: emitting both put
  // `w-85.75` next to `w-full` for the same 343px row, and a reader cannot tell which to keep.
  const w = opts.skipWidth ? null : cls('w', rec.width, rec.name);
  const h = cls('h', rec.height, rec.name);
  if (!opts.skipWidth && near(rec.width, rec.height)) return cls('size', rec.width, rec.name);
  return [w, h].filter(Boolean).join(' ');
};

// minWidth / maxWidth / minHeight / maxHeight: real constraints, and 240px is `max-w-60`, not an
// arbitrary value. Off-grid numbers go through the same NEEDS_DECISION path as spacing.
const constraintClasses = (rec) => {
  const s = rec.style ?? {};
  const out = [];
  for (const [key, prefix] of [
    ['minWidth', 'min-w'],
    ['maxWidth', 'max-w'],
    ['minHeight', 'min-h'],
    ['maxHeight', 'max-h'],
  ]) {
    const value = s[key];
    if (value == null) continue;
    const n = Number(value);
    if (!Number.isFinite(n)) continue;
    const c = cls(prefix, n, rec.name);
    if (c) out.push(c);
  }
  return out;
};

// Direction from bounds: children that never overlap along x → row; along y → column.
const inferDirection = (kids) => {
  if (kids.length < 2) return null;
  const byX = [...kids].sort((a, b) => a.x - b.x);
  const byY = [...kids].sort((a, b) => a.y - b.y);
  const row = byX.every((k, i) => i === 0 || k.x >= byX[i - 1].x + byX[i - 1].width - T);
  const col = byY.every((k, i) => i === 0 || k.y >= byY[i - 1].y + byY[i - 1].height - T);
  if (row && !col) return 'HORIZONTAL';
  if (col && !row) return 'VERTICAL';
  if (row && col) return 'HORIZONTAL';
  return 'FREE';
};

const ALIGN_MAP = { MIN: 'items-start', CENTER: 'items-center', MAX: 'items-end', BASELINE: 'items-baseline' };
const JUSTIFY_MAP = { MIN: 'justify-start', CENTER: 'justify-center', MAX: 'justify-end', SPACE_BETWEEN: 'justify-between' };

// containers = boxes with children; declared = containers whose payload actually carries
// `layoutMode`. figma-mcp-go's get_nodes_info omits it, so a real capture declares 0 and the
// readiness verdict must say "unknown" instead of blaming the designer for "0% auto layout".
const stats = { containers: 0, declared: 0, autoLayout: 0, measured: 0, free: 0, uneven: 0 };
const layout = {};
const parentNameOf = (name) => {
  const i = name.lastIndexOf('/');
  return i > 0 ? name.slice(0, i) : null;
};

for (const name of tree.order) {
  const p = tree.nodes[name];
  const kids = p.children.map((c) => tree.nodes[c]);
  // `layoutPositioning: ABSOLUTE` takes a child out of the flow: it must not vote on direction,
  // padding, gap or fill, and the parent needs `relative` to anchor it.
  const isAbsolute = (k) => String(k.raw?.layoutPositioning ?? k.style?.layoutPositioning ?? '').toUpperCase() === 'ABSOLUTE';
  const flowKids = kids.filter((k) => !isAbsolute(k));
  const absKids = kids.filter(isAbsolute);
  const raw = p.raw;
  // a parent may already have written this child's sizing — keep it
  const entry = Object.assign(layout[name] ?? { classes: [], notes: [], sizing: [] }, { name, type: p.type, icon: p.icon, width: p.width, height: p.height, source: null });
  entry.classes ??= [];
  entry.notes ??= [];
  entry.sizing ??= [];
  layout[name] = entry;
  entry.classes.push(...constraintClasses(p));

  // A LINE (height 0, one stroke) is a divider: `w-full border-b`, never an asset.
  if (p.type === 'LINE') {
    entry.classes.push('w-full border-b');
    entry.notes.push('divider (LINE, height 0) — border, not an asset');
    continue;
  }
  if (p.icon) {
    // A primitive this simple is not an asset: a small ellipse is a dot (`rounded-full` + a
    // background), and a zero-height line above is a border. Exporting those produced empty or
    // 2px files sitting in an icon folder.
    const dot = p.type === 'ELLIPSE' && p.width <= 12 && p.height <= 12 && !(p.children ?? []).length;
    entry.classes.push(sizeClass(p), ...(dot ? ['rounded-full'] : []), 'shrink-0');
    entry.notes.push(
      dot
        ? 'dot — rounded-full + background colour, draw with CSS, no export needed'
        : 'icon → asset, fixed size',
    );
    continue;
  }
  if (p.type === 'TEXT') {
    const s = p.style;
    const size = s.fontSize ? (s.lineHeight != null ? `${s.fontSize}/${s.lineHeight}` : `${s.fontSize}px (line-height not in data)`) : null;
    const bits = [size, s.fontWeight, s.fontFamily].filter(Boolean);
    entry.notes.push(`text ${bits.join(' ')}${s.figmaTextStyle ? ` · ${s.figmaTextStyle}` : ''}`);
    if (s.truncate === true) entry.classes.push('truncate');
    else if (s.truncate == null) entry.notes.push('truncation unknown — "inferred" if the frame shows "…"');
  }
  if (!kids.length) continue;

  // Absolute children: the parent becomes `relative`, the child `absolute` + its insets. They
  // never enter the gap / direction / fill arithmetic below.
  if (absKids.length) {
    if (!entry.classes.includes('relative')) entry.classes.push('relative');
    for (const k of absKids) {
      const ke = (layout[k.name] ??= { name: k.name, classes: [], notes: [], sizing: [] });
      ke.classes ??= [];
      ke.notes ??= [];
      ke.sizing ??= [];
      if (!ke.classes.includes('absolute')) ke.classes.push('absolute');
      ke.notes.push(
        `out of flow — inset left ${r1(k.x - p.x)}, top ${r1(k.y - p.y)} ` +
          `(right ${r1(p.x + p.width - k.x - k.width)}, bottom ${r1(p.y + p.height - k.y - k.height)})`,
      );
    }
  }
  if (!flowKids.length) {
    entry.source = 'only absolute children';
    continue;
  }

  stats.containers++;
  const auto = String(raw.layoutMode ?? '').toUpperCase();
  const isAuto = auto === 'HORIZONTAL' || auto === 'VERTICAL';
  if (raw.layoutMode != null) stats.declared++;
  const dir = isAuto ? auto : inferDirection(flowKids);
  entry.source = isAuto ? 'auto layout' : 'measured';
  if (isAuto) stats.autoLayout++;
  else stats.measured++;

  // padding
  let pad;
  if (isAuto && raw.padding) pad = { t: +raw.padding.top || 0, r: +raw.padding.right || 0, b: +raw.padding.bottom || 0, l: +raw.padding.left || 0 };
  else
    pad = {
      t: Math.min(...flowKids.map((k) => k.y)) - p.y,
      l: Math.min(...flowKids.map((k) => k.x)) - p.x,
      b: p.y + p.height - Math.max(...flowKids.map((k) => k.y + k.height)),
      r: p.x + p.width - Math.max(...flowKids.map((k) => k.x + k.width)),
    };
  if (Object.values(pad).some((v) => v < -T)) {
    entry.notes.push('children overflow the box (negative inset) — clipping, mask or designed overlap?');
    Object.keys(pad).forEach((k) => (pad[k] = Math.max(0, pad[k])));
  }
  entry.padding = pad;

  if (!isAuto && flowKids.length === 1) {
    const kid = flowKids[0];
    const centred = near(pad.l, pad.r) && near(pad.t, pad.b);
    const pn = parentNameOf(name);
    const pp = pn ? tree.nodes[pn] : null;
    const ppad = pn ? layout[pn]?.padding : null;
    const spansW = !!(pp && ppad && near(p.width, pp.width - ppad.l - ppad.r));
    if (centred) {
      const size = [sizeClass(p, { skipWidth: spansW })].filter(Boolean);
      entry.classes.push('flex items-center justify-center', ...size);
      entry.notes.push('single child centred in a fixed box (measured) — size from the frame, not padding; drop the size if the box should hug');
    } else if (kid.type === 'TEXT') {
      // A fixed text box inside a wider frame: the slack is the box, not padding. Two rows of the
      // same component produced `pr-12.75` and `pr-8.75` — a number that tracks the content.
      const crossCentred = near(pad.t, pad.b) && pad.t > 0;
      entry.classes.push('flex', ...(crossCentred ? ['items-center'] : []));
      entry.notes.push(
        `text box ${r1(kid.width)} of ${r1(p.width)} — ${r1(pad.l + pad.r)}px slack (fixed box, not padding)`,
      );
    } else if (/toggle|switch/i.test(name)) {
      // A switch knob's position is a state, not a padding: `pl-5.5` moved the knob by geometry.
      entry.classes.push('relative');
      entry.notes.push('state-dependent child (switch knob) — position the child, do not pad the track');
    } else {
      entry.classes.push(...paddingClasses(pad, name));
      entry.notes.push('single child, off-centre (measured) — padding reproduces the offset');
    }
    continue;
  }

  if (dir === 'FREE') {
    stats.free++;
    entry.classes.push('relative');
    entry.notes.push('children overlap — no flex direction fits; see layout-decisions.md (absolute only for attachment, overlay, decoration)');
    entry.classes.push(...paddingClasses(pad, name));
    continue;
  }

  if (dir) entry.classes.push(dir === 'HORIZONTAL' ? 'flex' : 'flex flex-col');
  else entry.classes.push('flex flex-col');
  entry.classes.push(...paddingClasses(pad, name));

  // gaps along the main axis
  const main = dir === 'HORIZONTAL' ? ['x', 'width'] : ['y', 'height'];
  const sorted = [...flowKids].sort((a, b) => a[main[0]] - b[main[0]]);
  const gaps = sorted.slice(1).map((k, i) => k[main[0]] - (sorted[i][main[0]] + sorted[i][main[1]]));
  const between = String(raw.primaryAxisAlignItems ?? '').toUpperCase() === 'SPACE_BETWEEN';
  if (between) entry.classes.push('justify-between');
  else if (isAuto && raw.itemSpacing != null) {
    const g = cls('gap', Number(raw.itemSpacing), name);
    if (g) entry.classes.push(g);
  } else if (gaps.length) {
    const uniform = gaps.every((g) => near(g, gaps[0]));
    if (uniform) {
      const g = cls('gap', gaps[0], name);
      if (g) entry.classes.push(g);
    } else {
      stats.uneven++;
      entry.notes.push(
        `uneven gaps ${gaps.map(r1).join(' · ')}px → nest the groups that share a gap, or one margin per child (never gap + margin on one edge): ` +
          sorted.slice(1).map((k, i) => `${k.name.split('/').pop()} ${cls(dir === 'HORIZONTAL' ? 'ml' : 'mt', gaps[i], k.name) ?? '0'}`).join(', '),
      );
    }
  }
  if (isAuto && raw.primaryAxisAlignItems && !between && JUSTIFY_MAP[String(raw.primaryAxisAlignItems).toUpperCase()] && String(raw.primaryAxisAlignItems).toUpperCase() !== 'MIN')
    entry.classes.push(JUSTIFY_MAP[String(raw.primaryAxisAlignItems).toUpperCase()]);
  if (raw.layoutWrap === 'WRAP') {
    entry.classes.push('flex-wrap');
    if (raw.counterAxisSpacing != null) entry.classes.push(cls(dir === 'HORIZONTAL' ? 'gap-y' : 'gap-x', Number(raw.counterAxisSpacing), name));
  }

  // cross-axis alignment
  const inner = { x: p.x + pad.l, y: p.y + pad.t, w: p.width - pad.l - pad.r, h: p.height - pad.t - pad.b };
  const cross = dir === 'HORIZONTAL' ? ['y', 'height', inner.y, inner.h] : ['x', 'width', inner.x, inner.w];
  const counter = String(raw.counterAxisAlignItems ?? '').toUpperCase();
  if (isAuto && ALIGN_MAP[counter]) {
    if (counter !== 'MIN') entry.classes.push(ALIGN_MAP[counter]);
  } else if (flowKids.length) {
    // Per-child insets, not edges: a child that fills the cross box says nothing about the
    // alignment of the others. The old edge test reported "stretch" for a 34px row holding a
    // 32px badge 1px from the top, which is plainly `items-center`.
    const startOf = (k) => k[cross[0]] - cross[2];
    const endOf = (k) => cross[2] + cross[3] - (k[cross[0]] + k[cross[1]]);
    const fills = flowKids.filter((k) => flush(startOf(k)) && flush(endOf(k)));
    const voters = flowKids.filter((k) => !fills.includes(k));
    const atStart = voters.length > 0 && voters.every((k) => flush(startOf(k)) && !flush(endOf(k)));
    const atEnd = voters.length > 0 && voters.every((k) => flush(endOf(k)) && !flush(startOf(k)));
    const atCentre = voters.length > 0 && voters.every((k) => !flush(startOf(k)) && near(startOf(k), endOf(k)));
    if (!voters.length) entry.notes.push('children fill the cross axis (stretch)');
    else if (atCentre) entry.classes.push('items-center');
    else if (atEnd) entry.classes.push('items-end');
    else if (!atStart) {
      entry.notes.push('mixed cross alignment — set self-* per child');
      if (dir === 'HORIZONTAL') entry.notes.push('row children not aligned on one line');
    }
  }

  // child sizing
  const innerMain = dir === 'HORIZONTAL' ? inner.w : inner.h;
  const used = sorted.reduce((s, k) => s + k[main[1]], 0) + (gaps.length ? gaps.reduce((a, b) => a + b, 0) : 0);
  const fillsMain = near(used, innerMain) || between;
  for (const k of flowKids) {
    const ke = (layout[k.name] ??= { name: k.name, classes: [], notes: [] });
    ke.sizing = ke.sizing ?? [];
    const rs = k.raw ?? {};
    const sizH = String(rs.layoutSizingHorizontal ?? '').toUpperCase();
    const sizV = String(rs.layoutSizingVertical ?? '').toUpperCase();
    const grow = Number(rs.layoutGrow) === 1;
    const mainSizing = dir === 'HORIZONTAL' ? sizH : sizV;
    const crossSizing = dir === 'HORIZONTAL' ? sizV : sizH;
    if (k.icon) continue;
    if (mainSizing === 'FILL' || grow) ke.sizing.push(dir === 'HORIZONTAL' ? 'flex-1 min-w-0 (auto layout: fill)' : 'flex-1 (auto layout: fill)');
    else if (mainSizing === 'HUG') ke.sizing.push('hug (no size class)');
    else if (mainSizing === 'FIXED') ke.sizing.push(`fixed ${dir === 'HORIZONTAL' ? 'width' : 'height'} ${r1(k[main[1]])}px in Figma — keep only for media/controls, else fluid`);
    if (crossSizing === 'FILL' || String(rs.layoutAlign ?? '').toUpperCase() === 'STRETCH') ke.sizing.push('self-stretch');
    if (!mainSizing && !grow && !crossSizing) {
      if (dir === 'VERTICAL' && near(k.width, inner.w)) ke.sizing.push('w-full (measured: spans the column)');
    }
  }
  if (dir === 'HORIZONTAL' && fillsMain && !between && !flowKids.some((k) => String(k.raw?.layoutSizingHorizontal ?? '').toUpperCase() === 'FILL' || Number(k.raw?.layoutGrow) === 1)) {
    const candidates = flowKids.filter((k) => !k.icon && (k.type === 'TEXT' || k.children.length));
    if (candidates.length) {
      const widest = candidates.reduce((a, b) => (b.width > a.width ? b : a));
      layout[widest.name].sizing.push('flex-1 min-w-0 (measured: takes the leftover width — confirm)');
    }
  }
}

// ---------- report ----------
const lines = [];
for (const name of tree.order) {
  const rec = tree.nodes[name];
  const e = layout[name];
  const indent = '  '.repeat(rec.depth);
  const kind = rec.icon ? 'ICON' : rec.type.toLowerCase();
  const classes = [...(e.classes ?? []), ...((e.sizing ?? []).filter((s) => !/\(/.test(s)))].filter(Boolean);
  const sizingNotes = (e.sizing ?? []).filter((s) => /\(/.test(s));
  const src = e.source ? ` (${e.source})` : '';
  lines.push(`${indent}- \`${name}\` [${kind} ${r1(rec.width)}×${r1(rec.height)}]${classes.length ? ` → \`${classes.join(' ')}\`` : ''}${src}`);
  for (const s of sizingNotes) lines.push(`${indent}  - sizing: ${s}`);
  for (const n of e.notes ?? []) lines.push(`${indent}  - ${n}`);
  const st = rec.style;
  const visual = [st.figmaFillStyle && `fill ${st.figmaFillStyle}`, !st.figmaFillStyle && st.background && `fill ${st.background}`, st.radius && `radius ${st.radius}`, st.borderColor && `stroke ${st.figmaStrokeStyle ?? st.borderColor}${st.borderWidth ? ` ${st.borderWidth}px` : ''}`].filter(Boolean);
  if (visual.length && rec.type !== 'TEXT') lines.push(`${indent}  - visual: ${visual.join(' · ')} → map in plan §4`);
  // Design-token bindings: the token is the fact, the hex is one mode of it. Printed as
  // `fill var <collection>/<name>` so plan §4 maps by variable (normalize.md) and the hex never
  // becomes the source of truth. Absent on an unpatched payload (field group D).
  for (const [prop, raw] of Object.entries(rec.variables ?? {})) {
    for (const v of Array.isArray(raw) ? raw : [raw]) {
      // A variable inside the "Radius" collection is already named "Radius/MD": prefixing the
      // collection again printed "Radius/Radius/MD", which is not a name anyone can look up.
      const namespaced = v.collection && !String(v.name).startsWith(`${v.collection}/`);
      const full = namespaced ? `${v.collection}/${v.name}` : v.name;
      const val = v.value == null || typeof v.value === 'object' ? '' : ` = ${v.value}`;
      const lead = prop === 'fills' || prop === 'fill' ? 'fill' : prop;
      lines.push(`${indent}  - ${lead} var ${full}${val} → use the variable, not the raw value`);
    }
  }
  // Component identity (field group E): the set name is the key for component-map.md.
  if (rec.component) {
    const all = Object.entries(rec.component.properties ?? {}).map(([k, v]) => `${k}=${v}`);
    // A list row carries 8+ properties whose values are that row's data, not the component's
    // contract: printing all of them buried the one line the builder needs.
    const shown = all.length > 4 ? [...all.slice(0, 3), `+${all.length - 3} more`] : all;
    const props = shown.join(', ');
    // Name the set, not the variant: "Button (Type=Primary)" is a component-map key, while
    // "Button / Type=Primary, Size=M (Type=Primary, Size=M)" repeats itself.
    const label = rec.component.set ?? rec.component.name;
    const variant = rec.component.set && !props ? ` / ${rec.component.name}` : '';
    lines.push(`${indent}  - component ${label}${variant}${props ? ` (${props})` : ''} → reuse the mapped component, do not rebuild it`);
  }
}

const pct = stats.declared ? Math.round((stats.autoLayout / stats.declared) * 100) : 0;
const noPayloadLayout = stats.declared === 0 && stats.containers > 0;
const readiness = noPayloadLayout ? 'unknown' : pct >= 80 ? 'good' : pct >= 40 ? 'mixed' : 'poor';
console.log(`# Layout tree — ${tree.root} (spacing step ${unit}px)\n`);
console.log(lines.join('\n'));
if (noPayloadLayout) {
  console.log(
    `\nDesign readiness: unknown — this payload carries no layoutMode/itemSpacing (figma-mcp-go's ` +
      `get_nodes_info omits both), so all ${stats.containers} containers are inferred from bounds: ` +
      `${stats.free} with overlapping children, ${stats.uneven} with uneven gaps, ${stats.measured} measured. ` +
      `A verdict needs a payload that declares layoutMode.`,
  );
} else {
  console.log(
    `\nDesign readiness: ${readiness} — auto layout on ${stats.autoLayout}/${stats.declared} containers that declare it (${pct}%), ` +
      `${stats.measured} measured from bounds, ${stats.free} with overlapping children, ${stats.uneven} with uneven gaps.`,
  );
}
if (decisions.length) {
  console.log('\nNEEDS_DECISION (off the spacing grid):');
  for (const d of decisions) console.log(`  - ${d}`);
}
if (tree.skipped.length) {
  console.log('\nleft out:');
  for (const s of tree.skipped) console.log(`  - ${s}`);
}
if (tree.warnings.length) {
  console.log('\nwarnings:');
  for (const w of tree.warnings) console.log(`  ! ${w}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ root: tree.root, unit, stats, readiness, layout, decisions, warnings: tree.warnings, skipped: tree.skipped }, null, 2));
