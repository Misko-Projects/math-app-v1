/**
 * The ink-furniture scan (Felt & Stitch slice 11). Finds every border, outline, ring or stroke drawn
 * in an ink colour in child-facing CSS and components, so `inkFurniture.test.ts` can hold each one
 * to the allowlist (`inkAllowlist.ts`). Pure string work: no CSS engine, no React.
 *
 * A hit is keyed by file and place, never by line number, so edits elsewhere do not churn the list:
 * - CSS: the rule's selector (whitespace collapsed), inside any at-rule;
 * - TSX/TS: the top-level component or function it sits in.
 */

/** Ink and the pre-felt dark furniture edges. Navy/teal literals that are also today's sunset sea
 * tokens (#236779, #1b5163, #2b8789) are left out: they are felt edges now. */
const INK_VALUE =
  /var\(--color-ink(?:-soft)?\)|#3a2d29\b|#5a4a42\b|rgba?\(\s*58[\s,]+45[\s,]+41\b|rgba?\(\s*90[\s,]+74[\s,]+66\b|#264653\b|#3d6170\b|#1f7a8c\b|#17606e\b|#2f5a29\b|rgba?\(\s*38[\s,]+70[\s,]+83\b/i;
/** In a component, ink also arrives through the palette helpers and local constants. */
const INK_EXPR = new RegExp(
  `${INK_VALUE.source}|\\bINK\\b|\\bink\\b(?!-)|['"]ink(?:-soft)?['"]|FELT\\.ink\\b`,
  'i',
);

/** CSS properties that draw an edge, ring or stroke. */
const EDGE_PROP =
  /^(?:border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|box-shadow|stroke|-webkit-text-stroke(?:-color)?|column-rule(?:-color)?)$/;
/** The same, as JSX attributes or style-object keys. */
const EDGE_KEY =
  /^(?:stroke|border(?:Top|Right|Bottom|Left|Block|Inline)?(?:Start|End)?(?:Color)?|outline(?:Color)?|boxShadow|WebkitTextStroke(?:Color)?|columnRule(?:Color)?)$/;
/** Tailwind edge utilities in ink, with any variant prefix (focus-visible:outline-ink). */
const TW_INK =
  /(?:^|[\s"'`{])(?:[\w-]+:)*(?:border(?:-[trblxyse])?|outline|ring|stroke|divide(?:-[xy])?)-ink(?:-soft)?\b/g;

export interface InkHit {
  /** Repository-relative path. */
  file: string;
  /** The CSS selector, or the component/function name in a TSX/TS file. */
  where: string;
  /** What draws it: `border: 3px solid var(--color-ink)`, `stroke={INK}`, `class outline-ink`. */
  what: string;
}

/** Every ink edge in one CSS file. */
export function scanCss(file: string, source: string): InkHit[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const hits: InkHit[] = [];
  const stack: string[] = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      stack.push(css.slice(start, i).trim().replace(/\s+/g, ' '));
      start = i + 1;
    } else if (c === ';' || c === '}') {
      const decl = css.slice(start, i).trim();
      const colon = decl.indexOf(':');
      const selector = stack.at(-1) ?? '';
      if (colon > 0 && !selector.startsWith('@')) {
        const prop = decl.slice(0, colon).trim().toLowerCase();
        const value = decl
          .slice(colon + 1)
          .trim()
          .replace(/\s+/g, ' ');
        if (EDGE_PROP.test(prop)) {
          // One hit per ink layer, so a second ink ring added to an allowed shadow list counts.
          const layers = value.match(new RegExp(INK_VALUE.source, 'gi'))?.length ?? 0;
          for (let n = 0; n < layers; n++) {
            hits.push({ file, where: selector, what: `${prop}: ${value}` });
          }
        }
      }
      if (c === '}') stack.pop();
      start = i + 1;
    }
  }
  return hits;
}

/** The top-level function or constant each line belongs to. */
function ownersOf(lines: string[]): string[] {
  let owner = '(module)';
  return lines.map((line) => {
    const m =
      /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s+(\w+)|(?:const|let)\s+(\w+)\b)/.exec(
        line,
      );
    if (m) owner = m[1] ?? m[2] ?? owner;
    return owner;
  });
}

/** The balanced `{…}` or quoted value starting at `at`. */
function valueAt(src: string, at: number): string {
  const open = src[at];
  if (open === '"' || open === "'" || open === '`') {
    const end = src.indexOf(open, at + 1);
    return src.slice(at, end < 0 ? undefined : end + 1);
  }
  if (open !== '{') return '';
  let depth = 0;
  for (let i = at; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(at, i + 1);
  }
  return src.slice(at);
}

/** A style-object value: up to the next `,` or `}` at depth 0. */
function styleValueAt(src: string, at: number): string {
  let depth = 0;
  let quote = '';
  for (let i = at; i < src.length; i++) {
    const c = src[i] as string;
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return src.slice(at, i);
      depth--;
    } else if (c === ',' && depth === 0) return src.slice(at, i);
  }
  return src.slice(at);
}

/** Every ink edge in one component file: SVG stroke props, style objects and Tailwind classes. */
export function scanTsx(file: string, source: string): InkHit[] {
  // Blank out comments (keeping offsets) so a comment that mentions ink is never a hit.
  const src = source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p: string) => p + ' '.repeat(m.length - p.length));
  const lines = src.split('\n');
  const owners = ownersOf(lines);
  const lineStarts: number[] = [];
  let pos = 0;
  for (const l of lines) {
    lineStarts.push(pos);
    pos += l.length + 1;
  }
  const ownerAt = (offset: number) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((lineStarts[mid] as number) <= offset) lo = mid;
      else hi = mid - 1;
    }
    return owners[lo] as string;
  };
  const hits: InkHit[] = [];
  // JSX attributes: stroke="…", stroke={…}.
  for (const m of src.matchAll(/\b(stroke|outline|border)=(?=["'{])/g)) {
    const at = (m.index as number) + m[0].length;
    const value = valueAt(src, at);
    if (INK_EXPR.test(value)) {
      hits.push({
        file,
        where: ownerAt(m.index as number),
        what: `${m[1]}=${value.replace(/\s+/g, ' ')}`,
      });
    }
  }
  // Style objects: borderColor: '…', boxShadow: `…`, stroke: INK.
  for (const m of src.matchAll(/\b([A-Za-z]+)\s*:\s*(?=[^\s])/g)) {
    if (!EDGE_KEY.test(m[1] as string)) continue;
    const at = (m.index as number) + m[0].length;
    const value = styleValueAt(src, at).trim();
    if (value && INK_EXPR.test(value)) {
      hits.push({
        file,
        where: ownerAt(m.index as number),
        what: `${m[1]}: ${value.replace(/\s+/g, ' ')}`,
      });
    }
  }
  // Spread art helpers that return a stroke: {...stroke('ink', 2)}, {...line('ink-soft', 1.2)}.
  // Only the colour argument matters, so any width expression after it is fine.
  for (const m of src.matchAll(/\{\s*\.\.\.\s*(stroke|line)\(\s*(['"])ink(?:-soft)?\2/g)) {
    const at = m.index as number;
    hits.push({ file, where: ownerAt(at), what: valueAt(src, at).replace(/\s+/g, ' ') });
  }
  // Tailwind classes.
  for (const m of src.matchAll(TW_INK)) {
    hits.push({
      file,
      where: ownerAt(m.index as number),
      what: `class ${m[0].trim().replace(/^["'`{]/, '')}`,
    });
  }
  return hits;
}
