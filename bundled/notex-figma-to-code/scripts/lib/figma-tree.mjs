// Shared walker for the raw node tree that get_node / get_nodes_info returns.
// figma-boxes.mjs and figma-spacing.mjs both use it, so the data-figma names they print are
// identical by construction — the names are the join key between the plan, the code and the diff.
//
// What the raw tree looks like, and why this exists:
//   - only `bounds` exists (no absoluteBoundingBox), and `bounds` is relative to the parent
//   - `lineHeight` / `letterSpacing` are `{unit, value}` objects
//   - `fills` is an array (often one colour repeated), `fillStyle` is a Figma style path
//   - `cornerRadius` can be the string "mixed"; a LINE has height 0
//   - sibling layers routinely share a name
//   - hidden layers (`visible: false`) and icon internals cannot be tagged in the DOM

export const VECTOR_TYPES = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON', 'ELLIPSE', 'LINE', 'REGULAR_POLYGON']);
export const GROUP_TYPES = new Set(['GROUP', 'BOOLEAN_OPERATION']);
const ICON_NAME = /icon|(^|[\s/_-])ico?([\s/_-]|$)/i;

export const slug = (name) =>
  String(name ?? 'node')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'node';

export const firstHex = (list) => {
  if (!Array.isArray(list) || !list.length) return undefined;
  const hit = list.find((c) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c));
  return hit ? hit.toUpperCase() : undefined;
};

export const pxOrPct = (v) => {
  if (v == null) return undefined;
  if (typeof v === 'number') return v;
  const unit = String(v.unit ?? '').toUpperCase();
  if (unit === 'AUTO') return undefined;
  const value = Number(v.value);
  if (!Number.isFinite(value)) return undefined;
  if (unit === 'PIXELS' || unit === 'PIXEL') return value;
  if (unit === 'PERCENT') return `${value}%`;
  return value;
};

// A node that paints nothing: isible: false, opacity 0, or — from the patched plugin — an
// bsoluteRenderBounds of null. That last one is what lets the manual isible:false edit go away.
export const isHidden = (node) =>
  node.visible === false ||
  Number(node.styles?.opacity ?? node.opacity) === 0 ||
  (node.absoluteRenderBounds === null && !(Array.isArray(node.children) && node.children.length));

// Only vector-ish descendants → it is artwork, not layout.
const onlyVectors = (node) => {
  const kids = Array.isArray(node.children) ? node.children : [];
  return (
    kids.length > 0 &&
    kids.every((k) => VECTOR_TYPES.has(k.type) || (GROUP_TYPES.has(k.type) && onlyVectors(k)) || (k.type === 'INSTANCE' && onlyVectors(k)))
  );
};

export const isIcon = (node, width, height) => {
  // A LINE is a divider — zero height, one stroke, no artwork to export. Treating it as an icon
  // made figma-spacing.mjs print `w-14.5 shrink-0` and "icon → asset" for it, and an exported
  // "asset" of a 0-height line is an empty file.
  if (node.type === 'LINE') return false;
  if (VECTOR_TYPES.has(node.type)) return true;
  if (!['INSTANCE', 'FRAME', 'GROUP', 'COMPONENT'].includes(node.type)) return false;
  const small = width <= 48 && height <= 48;
  return small && (ICON_NAME.test(node.name ?? '') || onlyVectors(node));
};

// Design-token bindings, when the payload carries them (patched plugin, field group D).
// Shape from the payload: styles.boundVariables = { fill: [{ collection, name, resolvedType, value }] }
// or a single object for scalar props (cornerRadius, itemSpacing). Kept property-keyed so a builder
// can say "use the token, not the hex" without re-reading the payload.
const tokenRefs = (node) => {
  const bound = node.styles?.boundVariables;
  if (!bound || typeof bound !== 'object') return undefined;
  const out = {};
  for (const [prop, raw] of Object.entries(bound)) {
    const list = (Array.isArray(raw) ? raw : [raw])
      .filter((v) => v && v.name)
      .map((v) => ({ collection: v.collection ?? null, name: v.name, value: v.value ?? null }));
    if (list.length) out[prop] = Array.isArray(raw) ? list : list[0];
  }
  return Object.keys(out).length ? out : undefined;
};

// Component identity, when the payload carries it (field group E, opt-in). `set` is the parent
// COMPONENT_SET — that is the name a component-map entry is keyed by.
const componentOf = (node) => {
  const c = node.component;
  if (!c || (!c.name && !c.set)) return undefined;
  const properties = c.properties && Object.keys(c.properties).length ? c.properties : undefined;
  return { set: c.set ?? null, name: c.name ?? null, key: c.key ?? null, properties };
};

const styleOf = (node, box, warnings) => {
  const s = node.styles ?? {};
  const style = {};
  if (node.type === 'TEXT') {
    if (s.fontFamily) style.fontFamily = s.fontFamily;
    if (s.fontSize != null) style.fontSize = Number(s.fontSize);
    if (s.fontWeight != null) style.fontWeight = Number(s.fontWeight);
    const lh = pxOrPct(s.lineHeight);
    if (lh != null) style.lineHeight = lh;
    const ls = pxOrPct(s.letterSpacing);
    if (ls != null) style.letterSpacing = ls;
    const color = firstHex(s.fills);
    if (color) style.color = color;
    if (s.textStyle) style.figmaTextStyle = s.textStyle;
    if (s.fillStyle) style.figmaFillStyle = s.fillStyle;
    // textTruncation is "DISABLED" | "ENDING": a non-empty string is not a yes.
    // textAutoResize is the real answer when the patched plugin sends it: TRUNCATE means the
    // layer ends with an ellipsis, WIDTH_AND_HEIGHT means it hugs, NONE/HEIGHT means fixed width.
    const autoresize = String(s.textAutoResize ?? '').toUpperCase();
    if (autoresize) style.textAutoResize = autoresize;
    const trunc = String(s.textTruncation ?? '').toUpperCase();
    if (trunc === 'ENDING' || Number(s.maxLines) > 0) style.truncate = true;
    else if (trunc === 'DISABLED') style.truncate = false;
    // otherwise leave it unset: set "inferred" by hand when the frame shows "…"
  } else {
    const bg = firstHex(s.fills);
    if (bg) style.background = bg;
    if (s.fillStyle) style.figmaFillStyle = s.fillStyle;
  }
  const stroke = firstHex(s.strokes);
  if (stroke) style.borderColor = stroke;
  if (s.strokeStyle) style.figmaStrokeStyle = s.strokeStyle;
  if (s.strokeWeight != null) style.borderWidth = Number(s.strokeWeight);
  if (typeof s.cornerRadius === 'number') style.radius = s.cornerRadius;
  else if (s.cornerRadius === 'mixed') warnings.push(`${node.name} (${node.id}): cornerRadius "mixed" — per-corner radii not supported, omit or extend`);
  if (s.opacity != null) style.opacity = Number(s.opacity);
  // Padding on an icon instance is its internal auto-layout inset, not a layout property of the
  // placed node: the exported art already carries that whitespace, so comparing it is noise.
  const childTypes = (node.children ?? []).map((c) => c.type);
  const vectorOnly =
    node.type === 'INSTANCE' &&
    childTypes.length > 0 &&
    childTypes.every((t) => ['VECTOR', 'GROUP', 'BOOLEAN_OPERATION', 'ELLIPSE', 'RECTANGLE'].includes(t));
  if (s.padding && !vectorOnly) {
    style.padding = { t: s.padding.top, r: s.padding.right, b: s.padding.bottom, l: s.padding.left };
  }
  const layoutMode = String(s.layoutMode ?? node.layoutMode ?? '').toUpperCase();
  if (layoutMode === 'HORIZONTAL' || layoutMode === 'VERTICAL') style.layoutMode = layoutMode;
  if (s.itemSpacing != null) style.gap = Number(s.itemSpacing);
  // `counterAxisSpacing` is the gap between wrapped lines: with layoutWrap NO_WRAP it is a default
  // 0 and means nothing. The plugin sends it anyway, and taking it at face value made every
  // non-wrapping container fail the diff with "wrap gap: figma 0px, code 4px".
  // Size constraints: real values a builder needs (max-w-60 for a 240px cap), not decoration.
  for (const key of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) {
    const v = s[key] ?? node[key];
    if (v != null && Number.isFinite(Number(v))) style[key] = Number(v);
  }  const wrap = String(s.layoutWrap ?? node.layoutWrap ?? '').toUpperCase();
  if (wrap === 'WRAP' && s.counterAxisSpacing != null) style.counterGap = Number(s.counterAxisSpacing);
  if (!Number.isFinite(box.width) || !Number.isFinite(box.height)) warnings.push(`${node.name} (${node.id}): bounds missing width/height — skipped`);
  return style;
};

/**
 * Walk the raw tree.
 * @param raw            get_nodes_info answer (array of trees) or a single tree
 * @param opts.rootArg   id or name of the root; default: first tree
 * @param opts.maxDepth  stop below this depth (root = 0)
 * @param opts.keepIconChildren  descend into icons
 * @param opts.groupMode 'parent' | 'frame' — see figma-boxes.mjs
 * @returns {{ root, order: string[], nodes: Record<string, Rec>, warnings: string[], skipped: string[] }}
 *   Rec = { name, id, type, layer, depth, x, y, width, height, style, icon, variables, component, parent, children: string[], raw }
 *   x/y are absolute (ancestor offsets summed); `raw` is the node's own `styles` object.
 *   `variables` (boundVariables, field group D) and `component` (INSTANCE identity, group E) are
 *   undefined on an unpatched payload — every consumer must treat them as optional.
 */
export function walkTree(raw, opts = {}) {
  const { rootArg, maxDepth = Infinity, keepIconChildren = false, groupMode = 'parent' } = opts;
  const roots = Array.isArray(raw) ? raw : [raw];
  const root = rootArg ? roots.find((n) => n.id === rootArg || n.name === rootArg) : roots[0];
  if (!root) {
    const err = new Error(`Root not found. Available: ${roots.map((n) => `${n.id} (${n.name})`).join(', ') || 'none'}`);
    err.code = 'ROOT';
    throw err;
  }
  const warnings = [];
  const skipped = [];
  const nodes = {};
  const order = [];
  const seen = new Set();
  let absOrigin = null;

  // frameX/frameY = origin of the nearest non-group ancestor (used by groupMode 'frame')
  const walk = (node, parentX, parentY, frameX, frameY, parentType, parentPath, indexAmongSiblings, depth) => {
    const b = node.bounds ?? node.absoluteBoundingBox ?? {};
    // A patched payload carries absoluteBoundingBox: take the coordinate from it instead of
    // summing `bounds` down the path (which double-counts GROUP offsets). Old payloads keep the
    // summation, so both builds stay usable.
    const abs = node.absoluteBoundingBox;
    const hasAbs = abs && [abs.x, abs.y, abs.width, abs.height].every((v) => Number.isFinite(v));
    if (hasAbs && !absOrigin) absOrigin = { x: abs.x, y: abs.y };
    const relToFrame = groupMode === 'frame' && GROUP_TYPES.has(parentType);
    const x = hasAbs ? abs.x - absOrigin.x : (relToFrame ? frameX : parentX) + Number(b.x ?? 0);
    const y = hasAbs ? abs.y - absOrigin.y : (relToFrame ? frameY : parentY) + Number(b.y ?? 0);
    const width = Number(b.width);
    const height = Number(b.height);
    const base = `${parentPath ? `${parentPath}/` : ''}${slug(node.name)}`;
    let name = base;
    if (seen.has(name)) name = `${base}[${indexAmongSiblings}]`;
    let n = 2;
    while (seen.has(name)) name = `${base}[${indexAmongSiblings}-${n++}]`;
    seen.add(name);

    const style = styleOf(node, { width, height }, warnings);
    const icon = depth > 0 && isIcon(node, width, height);
    if (icon) style.icon = true;
    const variables = tokenRefs(node);
    const component = componentOf(node);
    const rec = { name, id: node.id, type: node.type, layer: node.name, depth, x, y, width, height, style, icon, variables, component, parent: parentPath || null, children: [], raw: node.styles ?? {} };
    nodes[name] = rec;
    order.push(name);
    if (parentPath && nodes[parentPath]) nodes[parentPath].children.push(name);

    const kids = Array.isArray(node.children) ? node.children : [];
    if (icon && !keepIconChildren) return; // one leaf box: the DOM has one <img>/<svg> here
    if (depth + 1 > maxDepth) {
      if (kids.length) skipped.push(`${name}: ${kids.length} child(ren) below --max-depth ${maxDepth}`);
      return;
    }

    // Heuristic for the group coordinate model: children positioned relative to the group stay
    // inside its box; frame-relative children usually fall outside it.
    if (GROUP_TYPES.has(node.type) && groupMode === 'parent') {
      const outside = kids.filter((k) => {
        const kb = k.bounds ?? {};
        return (
          Number(kb.x) + Number(kb.width) > width + 1 ||
          Number(kb.y) + Number(kb.height) > height + 1 ||
          Number(kb.x) < -1 ||
          Number(kb.y) < -1
        );
      });
      if (outside.length) warnings.push(`${name}: group children look frame-relative (${outside.length} outside the group box) — rerun with --groups frame`);
    }

    const childFrameX = GROUP_TYPES.has(node.type) ? frameX : x;
    const childFrameY = GROUP_TYPES.has(node.type) ? frameY : y;
    const counters = {};
    for (const kid of kids) {
      if (isHidden(kid)) {
        const why =
          kid.visible === false
            ? 'visible:false'
            : kid.absoluteRenderBounds === null && !(kid.children ?? []).length
              ? 'absoluteRenderBounds null = paints nothing'
              : 'opacity 0';
        skipped.push(`${name}/${slug(kid.name)}: hidden — ${why}`);
        continue;
      }
      const key = slug(kid.name);
      const i = counters[key] ?? 0;
      counters[key] = i + 1;
      walk(kid, x, y, childFrameX, childFrameY, node.type, name, i, depth + 1);
    }
  };

  walk(root, 0, 0, 0, 0, null, '', 0, 0);
  return { root: order[0], order, nodes, warnings, skipped };
}

// Shared CLI helpers
export const cliArgs = (argv) => {
  const arg = (k, d) => {
    const i = argv.indexOf(`--${k}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
  };
  const flag = (k) => argv.includes(`--${k}`);
  return { arg, flag };
};

export const walkOptsFromCli = ({ arg, flag }) => {
  const groupMode = arg('groups', 'parent');
  if (!['parent', 'frame'].includes(groupMode)) throw new Error('--groups must be "parent" or "frame"');
  return {
    rootArg: arg('root'),
    maxDepth: arg('max-depth') != null ? Number(arg('max-depth')) : Infinity,
    keepIconChildren: flag('keep-icon-children'),
    groupMode,
  };
};
