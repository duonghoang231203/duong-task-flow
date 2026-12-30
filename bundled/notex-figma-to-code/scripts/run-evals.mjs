#!/usr/bin/env node
// Re-run the box diff on every eval case and compare with the previous run.
// Usage (from the app checkout, app running):
//   node run-evals.mjs [--cases <evals/cases.json>] [--only name1,name2] [--base http://localhost:3020]
//                      [--repo <checkout, default cwd>]
// --base rewrites each case url's origin, so cases written for :3020 run against another port.
// Exit 0: no case got worse than the previous run. 1: at least one regressed or failed to run.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};

const casesPath = path.resolve(arg('cases', path.join(here, '..', 'evals', 'cases.json')));
const evalDir = path.dirname(casesPath);
const resultsPath = path.join(evalDir, 'results.json');
const only = arg('only') ? new Set(arg('only').split(',').map((s) => s.trim())) : null;
const base = arg('base');
const repo = arg('repo', process.cwd());

const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8')).filter((c) => !only || only.has(c.name));
if (!cases.length) {
  console.log(`No cases to run in ${casesPath}${only ? ` matching --only` : ''}. See evals/README.md to add one.`);
  process.exit(0);
}
const previous = fs.existsSync(resultsPath) ? JSON.parse(fs.readFileSync(resultsPath, 'utf8')) : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notex-evals-'));

const results = {};
let worse = 0;
for (const c of cases) {
  let url = c.url;
  if (base) {
    const u = new URL(c.url);
    const b = new URL(base);
    u.protocol = b.protocol;
    u.host = b.host;
    url = u.toString();
  }
  const report = path.join(tmp, `${c.name}.json`);
  const args = [
    path.join(here, 'figma-box-diff.mjs'),
    '--url', url,
    '--figma', path.resolve(evalDir, c.boxes),
    '--width', String(c.width ?? 1440),
    '--repo', repo,
    '--json', report,
  ];
  if (c.ignore) args.push('--ignore', c.ignore);
  if (c.css) args.push('--css', c.css);
  const run = spawnSync(process.execPath, args, { encoding: 'utf8' });
  if (!fs.existsSync(report)) {
    const lines = (run.stderr || run.stdout || 'no output').trim().split('\n').map((l) => l.trim()).filter(Boolean);
    results[c.name] = { error: lines.find((l) => /net::|Timeout|Required|not found|ENOENT|Cannot find|Error:/.test(l)) ?? lines.find((l) => /error/i.test(l)) ?? lines[0] };
    console.log(`  ! ${c.name.padEnd(28)} did not run: ${results[c.name].error}`);
    worse++;
    continue;
  }
  const r = JSON.parse(fs.readFileSync(report, 'utf8'));
  const failing = r.results.filter((x) => x.status !== 'ok').map((x) => x.name);
  const ok = r.results.length - failing.length;
  results[c.name] = { ok, total: r.results.length, failing, at: new Date().toISOString() };
  const prev = previous[c.name];
  const newFails = prev?.failing ? failing.filter((n) => !prev.failing.includes(n)) : [];
  const fixed = prev?.failing ? prev.failing.filter((n) => !failing.includes(n)) : [];
  const regressed = prev && !prev.error && (ok < prev.ok || newFails.length > 0);
  if (regressed) worse++;
  const mark = failing.length ? '✗' : '✓';
  const delta = [newFails.length && `${newFails.length} new: ${newFails.join(', ')}`, fixed.length && `${fixed.length} fixed`].filter(Boolean).join('; ');
  console.log(`  ${mark} ${c.name.padEnd(28)} ${ok}/${r.results.length}${delta ? `  (${delta})` : ''}${regressed ? '  ← REGRESSION' : ''}`);
}

fs.writeFileSync(resultsPath, JSON.stringify({ ...previous, ...results }, null, 2));
console.log(`\n${cases.length} case(s), ${worse} worse than last run. Results → ${resultsPath}`);
process.exit(worse ? 1 : 0);
