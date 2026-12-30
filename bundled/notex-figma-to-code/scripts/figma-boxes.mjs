#!/usr/bin/env node
// Build a boxes.json for figma-box-diff.mjs from the RAW node tree that
// get_node / get_nodes_info returns. The tree quirks it handles are listed in lib/figma-tree.mjs.
//
// Usage:
//   node figma-boxes.mjs --in frame.json --out frame.boxes.json [--root <id|name>] [--names]
//                        [--max-depth N] [--keep-icon-children] [--groups parent|frame]
//
// --max-depth N          stop N levels below the root (root = 0); deeper nodes are left out
// --keep-icon-children   descend into icons too (default: an icon is one leaf box)
// --groups parent|frame  how GROUP / BOOLEAN_OPERATION children are positioned. `parent` (default)
//                        sums the group's offset like any other parent. Figma's Plugin API places
//                        children of a group relative to the nearest frame instead; if the builder
//                        warns "group children look frame-relative", rerun with --groups frame.
//
// Save the MCP answer to disk first (copy the JSON — only the subtree you are checking).
// The printed table maps every generated data-figma name to its node id: tag the DOM with
// exactly those names, then run figma-box-diff.mjs. figma-spacing.mjs prints the same names.

import fs from 'node:fs';
import { walkTree, cliArgs, walkOptsFromCli } from './lib/figma-tree.mjs';

const { arg, flag } = cliArgs(process.argv.slice(2));
const inPath = arg('in');
const outPath = arg('out');
if (!inPath || !outPath) {
  console.error(
    'Required: --in <raw nodes.json> --out <boxes.json> [--root <id|name>] [--names] ' +
      '[--max-depth N] [--keep-icon-children] [--groups parent|frame]',
  );
  process.exit(2);
}

let tree;
try {
  tree = walkTree(JSON.parse(fs.readFileSync(inPath, 'utf8')), walkOptsFromCli({ arg, flag }));
} catch (e) {
  console.error(e.message);
  process.exit(2);
}

const nodes = {};
for (const name of tree.order) {
  const r = tree.nodes[name];
  const box = { x: r.x, y: r.y, width: r.width, height: r.height, style: r.style };
  // Design-token bindings travel with the box so normalize.md can map by variable instead of by
  // the resolved hex, which changes with the mode. Absent on an unpatched payload.
  if (r.variables) box.figmaVariables = r.variables;
  nodes[name] = box;
}
const out = { root: tree.root, nodes, warnings: tree.warnings, skipped: tree.skipped };
if (!tree.order.length) {
  console.error('No nodes produced — is this the output of get_nodes_info (an array of trees)?');
  process.exit(2);
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));

console.log(`boxes.json: ${tree.order.length} nodes → ${outPath}`);
console.log(`root: ${out.root}`);
if (flag('names')) {
  console.log('\ndata-figma names (tag the DOM with these):');
  for (const name of tree.order) {
    const n = tree.nodes[name];
    console.log(`  ${name.padEnd(40)} ${(n.icon ? 'ICON ' : '') + n.type.padEnd(20)} ${n.layer}  (${n.id})`);
  }
}
if (tree.skipped.length) {
  console.log('\nleft out:');
  for (const s of tree.skipped) console.log(`  - ${s}`);
}
if (tree.warnings.length) {
  console.log('\nwarnings:');
  for (const w of tree.warnings) console.log(`  ! ${w}`);
}
console.log('\nNext: node figma-box-diff.mjs --url <page> --figma <boxes.json> --width <frame width>');
