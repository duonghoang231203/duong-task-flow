#!/usr/bin/env node
// Self-test for the node-data scripts — no browser, a few seconds.
//   node selftest.mjs
// Each case pins one trap the scripts handle. When a script misreads a real frame, add the smallest
// raw tree that reproduces it to test/fixtures/ and a case here BEFORE fixing the script.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (name) => path.join(here, 'test', 'fixtures', name);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notex-selftest-'));
let failed = 0;
let passed = 0;

const run = (script, args) => {
  const r = spawnSync(process.execPath, [path.join(here, script), ...args], { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
};
const boxes = (fixture, extra = []) => {
  const out = path.join(tmp, `${path.basename(fixture, '.json')}-${extra.join('_').replace(/\W/g, '')}.boxes.json`);
  const r = run('figma-boxes.mjs', ['--in', fx(fixture), '--out', out, ...extra]);
  return { ...r, spec: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null };
};
const spacing = (fixture, extra = []) => {
  const out = path.join(tmp, `${path.basename(fixture, '.json')}.layout.json`);
  const r = run('figma-spacing.mjs', ['--in', fx(fixture), '--json', out, ...extra]);
  return { ...r, json: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null };
};
const check = (label, cond, detail = '') => {
  if (cond) passed++;
  else {
    failed++;
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
};
const classesOf = (json, name) => (json.layout[name]?.classes ?? []).join(' ');
const sizingOf = (json, name) => (json.layout[name]?.sizing ?? []).join(' | ');

// ---- figma-boxes.mjs ----
{
  const { spec, out } = boxes('traps.json');
  check('boxes: runs', spec, out);
  if (spec) {
    check('boxes: textTruncation DISABLED → truncate false (not true)', spec.nodes['card/title']?.style.truncate === false, JSON.stringify(spec.nodes['card/title']?.style));
    check('boxes: hidden layer left out', !spec.nodes['card/auto-record'] && spec.skipped.some((s) => s.includes('auto-record')));
    check('boxes: icon is one leaf', spec.nodes['card/icon']?.style.icon === true && !spec.nodes['card/icon/vector']);
    check('boxes: parent-relative bounds summed', spec.nodes['card/title'].x === 116 && spec.nodes['card/title'].y === 116);
  }
}
{
  const parent = boxes('group.json');
  const frame = boxes('group.json', ['--groups', 'frame']);
  check('boxes: warns when group children look frame-relative', /frame-relative/.test(parent.out));
  check('boxes: --groups frame positions group children from the frame', frame.spec?.nodes['row/meta/label']?.x === 100, String(frame.spec?.nodes['row/meta/label']?.x));
  check('boxes: --groups parent double-counts (documented behaviour)', parent.spec?.nodes['row/meta/label']?.x === 200);
}
{
  const { spec } = boxes('auto-layout.json');
  check('boxes: duplicate sibling names indexed', spec?.nodes['more-option/tab[1]'] && spec?.nodes['more-option/tab[2]']);
  check('boxes: icon instance padding not compared', spec && !('padding' in spec.nodes['more-option/tab/icon'].style));
  check('boxes: lineHeight object normalised to px', spec?.nodes['more-option/tab/move-to-folder']?.style.lineHeight === 20);
  check('boxes: layoutMode recorded', spec?.nodes['more-option']?.style.layoutMode === 'VERTICAL');
}

// ---- figma-spacing.mjs ----
{
  const { json, out } = spacing('auto-layout.json');
  check('spacing: runs', json, out);
  if (json) {
    check('spacing: auto layout column with p-2 gap-1', classesOf(json, 'more-option') === 'flex flex-col p-2 gap-1', classesOf(json, 'more-option'));
    check('spacing: row px-3 py-2.5 gap-2 items-center', /flex px-3 py-2\.5 gap-2 items-center/.test(classesOf(json, 'more-option/tab')), classesOf(json, 'more-option/tab'));
    check('spacing: FILL child → flex-1 min-w-0', /flex-1 min-w-0/.test(sizingOf(json, 'more-option/tab/move-to-folder')));
    check('spacing: readiness good at 100% auto layout', json.readiness === 'good');
  }
}
{
  const { json } = spacing('no-auto-layout.json');
  if (json) {
    check('spacing: measured row direction, gap, centring', classesOf(json, 'note-item') === 'flex px-3 py-1.75 gap-3 items-center', classesOf(json, 'note-item'));
    check('spacing: single centred child → flex-centre + size', classesOf(json, 'note-item/badge') === 'flex items-center justify-center size-8', classesOf(json, 'note-item/badge'));
    check('spacing: leftover width → flex-1 min-w-0 (measured)', /flex-1 min-w-0 \(measured/.test(sizingOf(json, 'note-item/body')));
    check('spacing: no tautological self-stretch on the tallest child', !/self-stretch/.test(sizingOf(json, 'note-item/body')));
    // A payload without layoutMode cannot prove the file has no auto layout: figma-mcp-go omits
    // the field entirely, so "0% auto layout → poor" blamed the designer for a missing field.
    check('spacing: no layoutMode in payload → readiness unknown, not poor', json.readiness === 'unknown', json.readiness);
  } else check('spacing: no-auto-layout runs', false);
}
{
  const { json } = spacing('spacing-edge.json');
  if (json) {
    check('spacing: uneven gaps reported, not flattened', (json.layout.sheet.notes ?? []).some((n) => /uneven gaps 14 · 10\.5 · 7\.5/.test(n)));
    check('spacing: off-grid value → NEEDS_DECISION', json.decisions.length === 2, JSON.stringify(json.decisions));
    check('spacing: overlapping children → relative + note', classesOf(json, 'sheet/stack') === 'relative' && json.stats.free === 1);
  } else check('spacing: spacing-edge runs', false);
}
{
  const { json } = spacing('no-auto-layout.json', ['--spacing', '2']);
  check('spacing: --spacing changes the step', json && classesOf(json, 'note-item').includes('gap-6'), json && classesOf(json, 'note-item'));
}

// ---- real figma-mcp-go payload shapes (see references/figma-spacing-report.md) ----
{
  const { json, out } = spacing('mcp-no-layout.json');
  check('mcp: runs', json, out);
  if (json) {
    check('mcp: centred 32px badge in a 34px row → items-center (not stretch)', /items-center/.test(classesOf(json, 'panel')), classesOf(json, 'panel'));
    check('mcp: reasoned from bounds, readiness unknown', json.readiness === 'unknown');
    check('mcp: no bogus size note on the spanning child', !/[wh]-\d+\.\d+/.test(classesOf(json, 'panel')));
  }
}
{
  const { json, out } = spacing('mcp-fixed-text.json');
  check('mcp: fixed text box runs', json, out);
  if (json) {
    check(
      'mcp: 240 text in a 291 box → slack note, no pr-* padding',
      !/ pr-\d/.test(classesOf(json, 'title')) && (json.layout.title.notes ?? []).some((n) => /slack \(fixed box/.test(n)),
      `${classesOf(json, 'title')} | ${(json.layout.title.notes ?? []).join(' ; ')}`,
    );
  }
}
{
  const { json, out } = spacing('mcp-divider.json');
  check('mcp: divider frame runs', json, out);
  if (json) {
    check('mcp: LINE height 0 → divider, not an icon asset', /border-b/.test(classesOf(json, 'name/line-290')) && !/shrink-0/.test(classesOf(json, 'name/line-290')), classesOf(json, 'name/line-290'));
  }
  const { spec } = boxes('mcp-divider.json');
  check('boxes: LINE is not flagged as an icon asset', spec?.nodes['name/line-290']?.style.icon !== true, JSON.stringify(spec?.nodes['name/line-290']?.style));
}

// ---- auto-layout payload from the patched figma-mcp-go plugin (real frame data) ----
{
  const { json, out } = spacing('mcp-auto-layout.json');
  check('al: runs', json, out);
  if (json) {
    const note = 'item-note/noti';
    check(
      'al: horizontal auto layout → flex p-2 gap-2 items-center',
      /flex p-2 gap-2 items-center/.test(classesOf(json, 'item-note')),
      classesOf(json, 'item-note'),
    );
    check(
      'al: layoutPositioning ABSOLUTE → child absolute, parent relative',
      classesOf(json, note) === 'absolute size-1 rounded-full shrink-0' && /relative/.test(classesOf(json, 'item-note')),
      `${classesOf(json, note)} | ${classesOf(json, 'item-note')}`,
    );
    check(
      'al: absolute child reports insets against its parent',
      (json.layout[note].notes ?? []).some((n) => /out of flow — inset left 323, top 8 \(right 16, bottom 38\)/.test(n)),
      (json.layout[note].notes ?? []).join(' ; '),
    );
    check(
      'al: FILL child (layoutGrow 1) → flex-1 min-w-0',
      /flex-1 min-w-0 \(auto layout: fill\)/.test(sizingOf(json, 'item-note/content')),
      sizingOf(json, 'item-note/content'),
    );
    check(
      'al: HUG child → hug note and no width class',
      /hug \(no size class\)/.test(sizingOf(json, 'item-note/content/title-sub/description/name/thu-ky-nam')) &&
        !/ w-\d/.test(classesOf(json, 'item-note/content/title-sub/description/name/thu-ky-nam')),
      `${sizingOf(json, 'item-note/content/title-sub/description/name/thu-ky-nam')} | ${classesOf(json, 'item-note/content/title-sub/description/name/thu-ky-nam')}`,
    );
    check(
      'al: maxWidth 240 → max-w-60 (constraint, not a magic number)',
      /max-w-60/.test(classesOf(json, 'item-note/content/title-sub/title/bien-ban-hoi-nghi-ky-hop-quoc-hoi-khoa')),
      classesOf(json, 'item-note/content/title-sub/title/bien-ban-hoi-nghi-ky-hop-quoc-hoi-khoa'),
    );
    check(
      'al: dot primitive → rounded-full + CSS note, not an icon asset',
      /rounded-full/.test(classesOf(json, 'item-note/content/title-sub/description/ellipse-42123')) &&
        (json.layout['item-note/content/title-sub/description/ellipse-42123'].notes ?? []).some((n) => /no export needed/.test(n)),
      `${classesOf(json, 'item-note/content/title-sub/description/ellipse-42123')} | ${(json.layout['item-note/content/title-sub/description/ellipse-42123'].notes ?? []).join(' ; ')}`,
    );
    check(
      'al: readiness counts the containers that declare layoutMode',
      json.readiness === 'good' && json.stats.declared === json.stats.containers,
      `${json.readiness} ${json.stats.declared}/${json.stats.containers}`,
    );
  }
  const { spec } = boxes('mcp-auto-layout.json');
  check(
    'al: layoutWrap NO_WRAP → itemSpacing kept as gap, counterAxisSpacing NOT a wrap gap',
    spec?.nodes['item-note']?.style.gap === 8 && !('counterGap' in (spec.nodes['item-note']?.style ?? {})),
    JSON.stringify(spec?.nodes['item-note']?.style),
  );
}

// ---- payload completeness: the fields phase 1 added (plugin/src/serializers.ts A–E) ----
// Every check here replaces a manual step: no hand-typed visible:false, no --groups guess, no
// "truncate": "inferred" for a text node the payload already describes.
{
  const { json, out } = spacing('mcp-completeness.json');
  check('pc: runs', json, out);
  if (json) {
    const toks = (out.match(/var [A-Za-z]+\/[A-Za-z/]+/g) ?? []).join(' ');
    check('pc: boundVariables fill → `fill var <collection>/<name>`', /fill var Color\/Surface\/Default = #FFFFFF/.test(out), toks);
    check(
      'pc: a variable already namespaced by its collection is not prefixed twice',
      /cornerRadius var Radius\/MD = 8/.test(out) && !/Radius\/Radius/.test(out),
      toks,
    );
    check(
      'pc: INSTANCE component → `component <set> (props)`',
      /component Button \(Type=Primary, Size=M\)/.test(out),
      (out.match(/component .*/) ?? [''])[0],
    );
    check('pc: absoluteRenderBounds null → node left out as hidden, no hand edit', json.stats.containers === 2 && /card\/dot: hidden/.test(out), out.split('\n').filter((l) => l.includes('left out') || l.includes('card/dot')).join(' '));
    check('pc: textAutoResize + textTruncation ENDING → truncate', classesOf(json, 'card/title') === 'truncate', classesOf(json, 'card/title'));
  }
  const { spec } = boxes('mcp-completeness.json');
  check('pc: boxes carries figmaVariables for normalize.md to map by token', spec?.nodes['card']?.figmaVariables?.fills?.[0]?.name === 'Surface/Default', JSON.stringify(spec?.nodes['card']?.figmaVariables));
  check(
    'pc: a node with no absoluteRenderBounds still positions from absoluteBoundingBox',
    spec?.nodes['card/button']?.x === 16 && spec?.nodes['card/button']?.y === 16,
    `x=${spec?.nodes['card/button']?.x} y=${spec?.nodes['card/button']?.y}`,
  );
  check('pc: textAutoResize recorded on the box (HEIGHT = fixed width)', spec?.nodes['card/title']?.style?.textAutoResize === 'HEIGHT', JSON.stringify(spec?.nodes['card/title']?.style));
}

console.log(`\nselftest: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
