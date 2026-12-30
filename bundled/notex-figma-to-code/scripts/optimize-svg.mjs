#!/usr/bin/env node
/**
 * Optimise an SVG exported from Figma without changing what it draws.
 *
 *   node optimize-svg.mjs <file.svg> [options]
 *
 * Options
 *   --preset medium|low|high   precision profile (default medium)
 *   --out <path>               output file or directory (default: <name>.min.svg)
 *   --strip-dimensions         drop the root width/height (NOT allowed for this skill's icons)
 *   --check                    verify viewBox + root size + opacity groups survived, then report
 *   --quiet                    only print the summary line
 *
 * Why the guard rails: a Figma export carries the design's geometry in viewBox, width/height and
 * `opacity` groups. SVGO will happily remove any of them; this skill's rules say those are intent.
 *
 * Install once:  npm i --prefix <skill>/scripts
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';

const PRESETS = {
  low: { multipass: true, floatPrecision: 1 },
  medium: { multipass: true, floatPrecision: 2 },
  high: { multipass: false, floatPrecision: 5 },
};

function parseArgs(argv) {
  const args = { file: null, preset: 'medium', out: null, strip: false, check: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--preset') args.preset = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--strip-dimensions') args.strip = true;
    else if (a === '--check') args.check = true;
    else if (a === '--quiet') args.quiet = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else if (!args.file) args.file = a;
    else throw new Error(`unexpected argument: ${a}`);
  }
  return args;
}

function root(attrs) {
  const pick = (re) => (attrs.match(re) || [])[1] || null;
  return {
    viewBox: pick(/\sviewBox="([^"]+)"/),
    width: pick(/\swidth="([^"]+)"/),
    height: pick(/\sheight="([^"]+)"/),
  };
}

async function loadSvgo() {
  try {
    return await import('svgo');
  } catch {
    throw new Error(
      'svgo is not installed. Run: npm i --prefix "' + resolve(import.meta.dirname, '.') + '"',
    );
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.file) {
    console.log('usage: node optimize-svg.mjs <file.svg> [--preset low|medium|high] [--out path] [--check] [--strip-dimensions]');
    process.exit(args.help ? 0 : 1);
  }
  if (!PRESETS[args.preset]) throw new Error(`unknown preset: ${args.preset}`);

  const inputPath = resolve(args.file);
  const source = await readFile(inputPath, 'utf8');
  if (extname(inputPath).toLowerCase() !== '.svg') throw new Error('input must be .svg');

  const before = root(source);
  if (!before.viewBox) throw new Error('input has no viewBox — a Figma export always has one; do not optimise a guess');

  const { optimize } = await loadSvgo();
  const preset = PRESETS[args.preset];

  const { data, error } = optimize(source, {
    multipass: preset.multipass,
    floatPrecision: preset.floatPrecision,
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            // keep the geometry contract; these are the ones Figma exports depend on
            removeViewBox: false,
            cleanupIds: { preserve: 'none' },
            convertShapeToPath: false,
            mergePaths: false,
          },
        },
      },
      ...(args.strip ? ['removeDimensions'] : []),
    ],
  });
  if (error) throw new Error(`svgo: ${error}`);

  const after = root(data);
  if (args.check) {
    const problems = [];
    if (after.viewBox !== before.viewBox) problems.push(`viewBox changed: ${before.viewBox} -> ${after.viewBox}`);
    if (!args.strip && (after.width !== before.width || after.height !== before.height)) {
      problems.push(`root size changed: ${before.width}x${before.height} -> ${after.width}x${after.height}`);
    }
    const opacityBefore = (source.match(/opacity="/g) || []).length;
    const opacityAfter = (data.match(/opacity="/g) || []).length;
    if (opacityAfter < opacityBefore) problems.push(`opacity groups dropped: ${opacityBefore} -> ${opacityAfter}`);
    if (problems.length) throw new Error('check failed\n  ' + problems.join('\n  '));
  }

  const outPath = args.out
    ? args.out.endsWith('.svg')
      ? resolve(args.out)
      : join(resolve(args.out), basename(inputPath, '.svg') + '.min.svg')
    : join(dirname(inputPath), basename(inputPath, '.svg') + '.min.svg');

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, data, 'utf8');

  const bytesBefore = Buffer.byteLength(source, 'utf8');
  const bytesAfter = Buffer.byteLength(data, 'utf8');
  const saved = bytesBefore === 0 ? 0 : ((1 - bytesAfter / bytesBefore) * 100).toFixed(1);
  if (!args.quiet) {
    console.log(`in   ${inputPath}  ${bytesBefore} B`);
    console.log(`out  ${outPath}  ${bytesAfter} B  (-${saved}%, preset ${args.preset})`);
    console.log(`geometry  viewBox ${after.viewBox}  size ${after.width}x${after.height}`);
  } else {
    console.log(`${basename(inputPath)}: ${bytesBefore} -> ${bytesAfter} B (-${saved}%)`);
  }
}

main().catch((err) => {
  console.error('error:', err.message);
  process.exit(1);
});
