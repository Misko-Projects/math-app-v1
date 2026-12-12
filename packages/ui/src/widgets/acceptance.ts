// The per-widget acceptance criteria of #12, #13 and #14, read from the widget and story sources.
// `acceptance.test.ts` walks every format with these rules; the story play functions themselves
// run (with axe) in the `ui-stories` project. A rule here proves that a story for the criterion
// exists and asserts the right things; ui-stories proves the story passes.

import type { ItemFormat, Tier } from '@number-island/shared';

const C: Tier = 'concrete';
const P: Tier = 'pictorial';
const A: Tier = 'abstract';

/** The Tiers column of 03 §5.5 (Summary). */
export const FORMAT_TIERS: Record<ItemFormat, readonly Tier[]> = {
  'tap-count': [C, P],
  'make-set': [C],
  'dot-flash': [P],
  'numeral-pick': [P, A],
  'number-pad': [P, A],
  compare: [C, P, A],
  order: [P, A],
  'tenframe-fill': [C, P],
  'number-bond': [C, P],
  rekenrek: [C],
  'number-line-place': [P],
  'number-line-jump': [C, P],
  'hundred-chart': [P],
  'base-ten-build': [C, P],
  'base-ten-trade': [C, P],
  'expanded-form': [P, A],
  'array-build': [C, P],
  'equal-groups': [C, P],
  'equal-share': [C],
  'fraction-cut': [C],
  'fraction-pick': [P, A],
  'fraction-line': [P],
  'clock-set': [C],
  'clock-read': [P],
  'coin-pay': [C],
  'coin-count': [P],
  'make-change': [C],
  'measure-length': [C, P],
  'compare-length': [C, P],
  'area-tiles': [C, P],
  'perimeter-walk': [P],
  'shape-compose': [C, P],
  'shape-sort': [C, P],
  'pattern-extend': [C, P, A],
  balance: [C, P],
  'bar-graph-read': [P],
  'bar-graph-build': [C, P],
  'story-problem': [P, A],
  'puzzle-grid': [P, A],
};

/**
 * Formats with nothing to drag, so no touch-drag path: each with the 03 §5.5 reason. Tap and
 * keyboard apply to every format. A format listed here must not use the drag hook.
 */
export const NO_DRAG: Partial<Record<ItemFormat, string>> = {
  'tap-count': 'C: tappable objects with marks; P: answer only (ops tap, count-aloud, ring)',
  'dot-flash': 'P only: a flashed picture and an answer (ops flash, show, circle-groups)',
  'numeral-pick': 'P, A: pick a numeral (ops highlight, tap)',
  'number-pad': 'P, A: type on a pad (ops type, highlight, show-stimulus)',
  'number-line-jump': 'C: the Pebbling hops by tap; P: answer (ops hop, label-landing, highlight)',
  'hundred-chart': 'P only: tap cells (ops tap, highlight-row/col, slide)',
  'fraction-pick': 'P, A: pick an option (ops highlight, overlay, count-parts)',
  'clock-read': 'P only: read the clock (ops point-hour, point-minute, count-fives)',
  'coin-count': 'P only: count the coins shown (ops sort-coins, count-up, say-running)',
  'area-tiles': 'C: tap a cell to place a tile (ops place-tile, fill-row, draw-split)',
  balance: 'C, P: tap a term onto a pan (ops place, tilt, level, highlight-side)',
  'bar-graph-read': 'P only: read the graph (ops point-bar, read-axis, count-pictures)',
  'story-problem': 'P, A: a scene and an answer (ops show-scene, act-out, draw-bar)',
  'puzzle-grid': 'P, A: fill cells by tap and pad (ops fill, highlight-cage, check-line)',
};

export type Path = 'touch-drag' | 'tap' | 'keyboard';

/** Input calls per path, as they appear in a play function. */
export const INPUT: Record<Path, RegExp> = {
  'touch-drag': /touchDrag\w*\(|pointerType:\s*'touch'|,\s*'touch'\s*[,)]/,
  tap: /userEvent\.(click|dblClick|pointer)\(|\.click\(|\btap\w*\(/,
  keyboard: /userEvent\.(keyboard|type|tab)\(|new KeyboardEvent\(/,
};

/**
 * A matcher that does not prove something happened: one of nothing (`toEqual([])`,
 * `toHaveBeenCalledTimes(0)`, ...) or an upper bound (`toBeLessThan(1)` is none at all, #35).
 */
const SILENT = (matcher: string, arg: string) =>
  /^to(BeUndefined|BeNull|BeFalsy|BeLessThan|BeLessThanOrEqual)$/.test(matcher) ||
  (/^to(HaveLength|HaveBeenCalledTimes|Be|Equal|StrictEqual)$/.test(matcher) &&
    /^\s*(0|\[\s*\]|''|""|false)\s*$/.test(arg));

/**
 * An expectation statement that proves something happened: no `.not.`, no silent matcher. An
 * assertion helper with no matcher (`expectTraceOrdered(...)`) counts.
 */
function proves(statement: string): boolean {
  const m = [...statement.matchAll(/\.(not\.)?(to\w+)\(/g)].at(-1);
  if (!m) return /^\s*(?:await\s+)?expect\w+\(/.test(statement);
  const arg = statement.slice((m.index ?? 0) + m[0].length).replace(/\)\s*$/, '');
  return m[1] === undefined && !SILENT(m[2] ?? '', arg);
}

/** A reader of the spy: `lastState(args.onResponse)`, `traceOf(args.onInteract)`, `.mock.calls`. */
const reader = (spy: string) =>
  `(?:\\b(?!expect\\b)\\w+\\(\\s*(?:args\\.)?${spy}\\s*[,)]|${spy}(?:\\s+as\\b[^)]*\\))?\\.mock\\.calls)`;

/**
 * The spy is checked: an expectation on it, a reader of it inside an expectation (`expect` or an
 * `expect…` assertion helper such as `expectTraceOrdered`), or a reader's result kept in a name
 * that an expectation then uses. A bare read checks nothing; neither does an expectation of no
 * call or an empty trace (`toHaveBeenCalledTimes(0)`, `toHaveLength(0)`), nor a `.not.` one.
 */
export function checks(spy: string, body: string): boolean {
  const statements = body.split(';').filter((st) => /\bexpect\w*\(/.test(st));
  const r = reader(spy);
  const on = [
    new RegExp(`expect\\(\\s*[\\w.?!]*${spy}[\\w.?!]*\\s*\\)`),
    new RegExp(`expect\\w*\\([^;]*${r}`),
  ];
  for (const m of body.matchAll(new RegExp(`(?:const|let)\\s+(\\w+)\\s*=[^;]*${r}`, 'g')))
    on.push(new RegExp(`expect\\w*\\([^;]*\\b${m[1]}\\b`));
  return statements.some((st) => on.some((re) => re.test(st)) && proves(st));
}

/** The response is checked (see `checks`). */
export const RESPONSE = { test: (body: string) => checks('onResponse', body) };
/** The trace is checked (see `checks`). */
export const TRACE = { test: (body: string) => checks('onInteract', body) };

/** An expectation on the AudioManager spy (`spyAudio()`): `say`, `sayPhrases`, `sayText`. */
const SPEECH_EXPECT =
  /expect\([^;\n]*(?:\bsaid\w*\(|\.(?:say|sayPhrases|sayText)\b)[^;\n]*\)\s*\.(?!not\b)(to\w+)\(([^)]*)\)/g;
/** Speech: an expectation that something was said (a silence check does not count). */
export const SPEECH = {
  test: (body: string) =>
    [...body.matchAll(SPEECH_EXPECT)].some((m) => !SILENT(m[1] ?? '', m[2] ?? '')),
};
/**
 * The size rules of 06 §4–§6, as the story helpers measure them: a target's width and height
 * (`expectTargetSize`, `expectTarget`, or `expectControls`, which also checks the gaps). Gaps alone
 * (`expectTargetGaps`) leave the controls' size unmeasured, and `expectHit` only checks where a
 * tap lands (#35).
 */
export const SIZE = /expectTarget(Size)?\(|expectControls\(/;

/** Removes comments, so a rule never matches prose. Keeps strings (a URL has no `//` here). */
export function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

export interface Decl {
  name: string;
  exported: boolean;
  text: string;
}

/** Top-level declarations (a line starting at column 0), in order. */
export function declarations(src: string): Decl[] {
  const lines = stripComments(src).split('\n');
  const out: Decl[] = [];
  const head = /^(export\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|function\*?|class)\s+(\w+)/;
  let cur: Decl | null = null;
  for (const line of lines) {
    const m = head.exec(line);
    if (m || /^(export\s+default|import)\b/.test(line)) {
      if (cur) out.push(cur);
      cur = m ? { name: m[2] ?? '', exported: m[1] !== undefined, text: line } : null;
      continue;
    }
    if (cur) cur.text += `\n${line}`;
  }
  if (cur) out.push(cur);
  return out;
}

export interface Story {
  name: string;
  /** The story's own text (args, parameters, play). */
  own: string;
  /** Its text plus every top-level helper it calls, transitively (one file). */
  body: string;
  hasPlay: boolean;
}

/** The exported stories of one stories file, each with the helpers its play function calls. */
export function stories(src: string): Story[] {
  const decls = declarations(src);
  const byName = new Map(decls.map((d) => [d.name, d]));
  const expand = (start: Decl) => {
    const seen = new Set([start.name]);
    const queue = [start];
    let body = '';
    while (queue.length > 0) {
      const d = queue.shift() as Decl;
      body += `\n${d.text}`;
      for (const id of d.text.match(/\b[A-Za-z_]\w*(?=\s*[(.])/g) ?? []) {
        const next = byName.get(id);
        if (next && !seen.has(id)) {
          seen.add(id);
          queue.push(next);
        }
      }
    }
    return body;
  };
  return decls
    .filter((d) => d.exported && /^[A-Z]/.test(d.name))
    .map((d) => ({
      name: d.name,
      own: d.text,
      body: expand(d),
      hasPlay: /\bplay\s*:/.test(d.text),
    }));
}

/** The meta's default tier (`args: { tier }` in the default export), if any. */
export function metaTier(src: string): Tier | undefined {
  const meta = /(?:^const meta\b|^export default\b)[\s\S]*?^\}/m.exec(stripComments(src));
  return meta ? (/\btier:\s*'(\w+)'/.exec(meta[0])?.[1] as Tier | undefined) : undefined;
}

/** The tier a story renders: its own `tier:` arg, else the meta default. */
export function storyTier(story: Story, fallback: Tier | undefined): Tier | undefined {
  return (/\btier:\s*'(\w+)'/.exec(story.own)?.[1] as Tier | undefined) ?? fallback;
}

/** A play story that drives `path` and asserts both the response and the trace. */
export const provesPath = (s: Story, path: Path) =>
  s.hasPlay && INPUT[path].test(s.body) && RESPONSE.test(s.body) && TRACE.test(s.body);

export const provesSpeech = (s: Story) => s.hasPlay && SPEECH.test(s.body);

/**
 * Area helpers that measure every control's target size and gaps (each calls `expectTargetSize`
 * or `expectControls`; the test reads them to keep this list honest), by test-support module.
 */
export const SIZE_HELPERS: Record<string, readonly string[]> = {
  twoStepStory: ['expectAreaFit'],
  chartArea: ['expectFitsArea'],
  fractionStoryArea: ['expectFitsArea'],
  widgetStory: ['expectFitsArea'],
};

/** The SIZE_HELPERS a stories file imports. */
export function sizeHelpersIn(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'[./]*test-support\/(\w+)'/g)) {
    const names = (m[1] ?? '').split(',').map((n) => n.trim().split(/\s+as\s+/)[0]);
    for (const helper of SIZE_HELPERS[m[2] ?? ''] ?? [])
      if (names.includes(helper)) out.push(helper);
  }
  return out;
}

export const provesSize = (s: Story, helpers: readonly string[] = []) =>
  s.hasPlay && (SIZE.test(s.body) || helpers.some((h) => new RegExp(`\\b${h}\\(`).test(s.body)));

/** The widget source uses the kit's drag hook. */
export const usesDragHook = (widgetSrc: string) =>
  /\buseDragToTarget\(/.test(stripComments(widgetSrc));

/** The widget binds its demo implementation (03 §6.3). */
export const bindsDemo = (widgetSrc: string) => /\buseWidgetDemo\(/.test(stripComments(widgetSrc));
