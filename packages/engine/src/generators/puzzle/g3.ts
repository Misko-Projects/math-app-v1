// puzzle.grid, K02 slice 6g (grade 3 puzzles):
// - `rect-ways` (PUZ.08, garden plots): the rectangles of whole squares with area `area`, a
//   rectangle and its turn the same garden. array-build `new-way` lists `found` of the ones that
//   fit its 10 × 10 board and the child builds another; puzzle-grid `rect-ways` has a row of two
//   factor boxes for every rectangle, filled from a tray of the area's factors.
// - `missing-digit` (PUZ.10): a column sum or difference of two `digits`-digit numbers `a` and `b`
//   (the result has as many digits, its first never 0), with `missing` digits missing, at most one
//   in a column. Working from the ones, each column's one missing digit follows from the column
//   and the ten carried in or traded away, so every puzzle has exactly one solution (g3.test.ts
//   proves it over the whole range). A missing digit is never a leading 0: every row's first
//   digit is 1–9.
import type { LessonStep, ParamValues, ResponseValue } from '@number-island/shared';
import { DIGITS } from '../../formats/puzzle-grid';
import type { Rng } from '../../rng';
import { asNum, asStr } from '../common';

type Cell = [number, number];

export const G3_VARIANTS = ['rect-ways', 'missing-digit'] as const;
export type G3Variant = (typeof G3_VARIANTS)[number];
export const isG3Variant = (v: string): v is G3Variant =>
  (G3_VARIANTS as readonly string[]).includes(v);

// ---------- rect-ways ----------

/** The board array-build gives a garden: always 10 × 10, so its size tells nothing. */
export const GARDEN_BOARD = 10;
/** The puzzle-grid rows (one a rectangle): 2 to 4. */
export const RECT_WAYS_MAX = 4;

/** Every rectangle of area `area`, as [shorter, longer] side, shortest first. */
export function rectanglesOfArea(area: number): Cell[] {
  const out: Cell[] = [];
  for (let r = 1; r * r <= area; r += 1) if (area % r === 0) out.push([r, area / r]);
  return out;
}

/** The rectangles that fit the garden board (both sides at most 10). */
export const boardRectangles = (area: number): Cell[] =>
  rectanglesOfArea(area).filter(([, c]) => c <= GARDEN_BOARD);

/** Every factor of `area`, smallest first (the tray of a rect-ways puzzle). */
export const factorsOf = (area: number): number[] =>
  Array.from({ length: area }, (_, i) => i + 1).filter((d) => area % d === 0);

/** The rectangles listed as found on array-build: the first `found` that fit, fewest rows first. */
export function foundGardens(p: ParamValues): Cell[] {
  return boardRectangles(asNum(p.area)).slice(0, asNum(p.found));
}

function rectValid(p: ParamValues, format: string): boolean {
  const area = asNum(p.area);
  if (!Number.isInteger(area) || area < 4 || area > 99) return false;
  if (format === 'array-build') {
    const found = asNum(p.found);
    // At least one garden listed, and at least one more that fits the board to build.
    return found >= 1 && found <= 2 && boardRectangles(area).length > found;
  }
  if (format === 'puzzle-grid') {
    const n = rectanglesOfArea(area).length;
    return n >= 2 && n <= RECT_WAYS_MAX;
  }
  return false;
}

// ---------- missing-digit ----------

/** The digits of `n`, written in `width` places (leading zeros if it is shorter). */
export const digitsIn = (n: number, width: number): number[] =>
  String(n)
    .padStart(width, '0')
    .split('')
    .map((d) => Number(d));

/** The three rows of a column sum: a, b and the result. */
export function columnRows(p: ParamValues): [number, number, number] {
  const a = asNum(p.top);
  const b = asNum(p.bottom);
  return [a, b, asStr(p.op) === '-' ? a - b : a + b];
}

/** Whether a column needs a ten carried into the next one (+) or a ten traded from it (−). */
export function regroups(p: ParamValues): boolean[] {
  const d = asNum(p.digits);
  const [a, b] = columnRows(p);
  const da = digitsIn(a, d);
  const db = digitsIn(b, d);
  const out: boolean[] = new Array<boolean>(d).fill(false);
  let carry = 0;
  for (let col = d - 1; col >= 0; col -= 1) {
    const x = da[col] as number;
    const y = db[col] as number;
    if (asStr(p.op) === '-') {
      carry = x - carry < y ? 1 : 0;
    } else {
      carry = x + y + carry >= 10 ? 1 : 0;
    }
    out[col] = carry === 1;
  }
  return out;
}

function digitValid(p: ParamValues, format: string): boolean {
  if (format !== 'puzzle-grid' && format !== 'number-pad') return false;
  // On number-pad the sentence boxes one digit (the pad answers one number).
  if (format === 'number-pad' && blankCount(p) !== 1) return false;
  const d = asNum(p.digits);
  if (d !== 2 && d !== 3) return false;
  const lo = 10 ** (d - 1);
  const hi = 10 ** d - 1;
  const [a, b, r] = columnRows(p);
  const op = asStr(p.op);
  if (op !== '+' && op !== '-') return false;
  const blanks = asNum(p.missing);
  const pattern = asStr(p.pattern, 'random');
  const pinned =
    pattern === 'random' ||
    (pattern.length === d && /^[012-]+$/.test(pattern) && /[012]/.test(pattern));
  // Every row has `d` digits and a first digit 1–9; one to `d` digits are missing.
  return [a, b, r].every((n) => n >= lo && n <= hi) && blanks >= 1 && blanks <= d && pinned;
}

/** How many digits are missing: the pinned pattern's boxes, else `missing`. */
function blankCount(p: ParamValues): number {
  const pattern = asStr(p.pattern, 'random');
  return pattern === 'random' ? asNum(p.missing) : [...pattern].filter((ch) => ch !== '-').length;
}

/**
 * Which cell of each column is missing (the row, or -1): drawn once per item, or pinned by
 * `pattern` (a character a column: 0, 1 or 2 for the row, - for none; misconception examples).
 */
export function blankRows(p: ParamValues, rng: Rng): number[] {
  const d = asNum(p.digits);
  const pattern = asStr(p.pattern, 'random');
  if (pattern !== 'random') return [...pattern].map((ch) => (ch === '-' ? -1 : Number(ch)));
  const cols = rng.shuffle(Array.from({ length: d }, (_, i) => i)).slice(0, asNum(p.missing));
  return Array.from({ length: d }, (_, col) => (cols.includes(col) ? rng.int(0, 2) : -1));
}

// ---------- dispatch ----------

export function g3Accepts(p: ParamValues, format: string): boolean {
  return asStr(p.variant) === 'rect-ways' ? rectValid(p, format) : digitValid(p, format);
}

export interface G3Build {
  vars: Record<string, string | number>;
  math: Record<string, number>;
  // biome-ignore lint/suspicious/noExplicitAny: the widget union is checked by `finish`.
  widget: any;
  // biome-ignore lint/suspicious/noExplicitAny: the answer union is checked by `finish`.
  answer: any;
}

export function g3Build(p: ParamValues, format: string, rng: Rng): G3Build {
  if (asStr(p.variant) === 'rect-ways') {
    const area = asNum(p.area);
    if (format === 'array-build') {
      const found = foundGardens(p);
      return {
        vars: { area },
        math: { product: area / 10, 'factor.over5': found.some(([r]) => r > 5) ? 1 : 0 },
        widget: {
          format: 'array-build',
          maxRows: GARDEN_BOARD,
          maxCols: GARDEN_BOARD,
          mode: 'new-way',
          total: area,
          found,
          orientationMatters: false,
          sprite: 'leaf',
          gridShown: true,
        },
        answer: { kind: 'state', checker: 'array.area', target: { total: area, found } },
      };
    }
    const ways = rectanglesOfArea(area);
    const cells = ways.flatMap((_, r) => [
      { r, c: 0, blank: true },
      { r, c: 1, blank: true },
    ]);
    const constraints = ways.map((_, r) => ({
      kind: 'line-product' as const,
      cells: [
        [r, 0],
        [r, 1],
      ] as Cell[],
      product: area,
    }));
    const palette = factorsOf(area);
    return {
      vars: { area },
      math: { 'ways.over2': ways.length - 2, product: area / 10 },
      widget: {
        format: 'puzzle-grid',
        variant: 'rect-ways',
        rows: ways.length,
        cols: 2,
        cells,
        constraints,
        palette,
        uniqueSolution: false,
      },
      answer: {
        kind: 'state',
        checker: 'puzzle.satisfies',
        target: {
          variant: 'rect-ways',
          rows: ways.length,
          cols: 2,
          cells,
          constraints,
          palette,
        },
      },
    };
  }
  const d = asNum(p.digits);
  const rows = columnRows(p);
  const missing = blankRows(p, rng.fork('blanks'));
  const op = asStr(p.op) as '+' | '-';
  const math = {
    regroup: regroups(p).some(Boolean) ? 1 : 0,
    three: d === 3 ? 1 : 0,
    'ops.subtract': op === '-' ? 1 : 0,
  };
  if (format === 'number-pad') {
    // The sentence top op bottom = result, one digit of one number boxed (03 §5.2 `digits`).
    const col = missing.findIndex((r) => r >= 0);
    const row = missing[col] as number;
    const number = (r: number) =>
      r === row
        ? {
            t: 'digits' as const,
            d: digitsIn(rows[r] as number, d).map((v, c): number | 'blank' =>
              c === col ? 'blank' : v,
            ),
            id: 'x',
          }
        : { t: 'num' as const, v: rows[r] as number };
    const expr = {
      tokens: [
        number(0),
        { t: 'op' as const, v: op },
        number(1),
        { t: 'rel' as const, v: '=' as const },
        number(2),
      ],
    };
    return {
      vars: {},
      math,
      widget: {
        format: 'number-pad',
        stimulus: { kind: 'none' },
        expression: expr,
        blanks: [{ id: 'x', maxDigits: 1 }],
      },
      answer: { kind: 'number', value: digitsIn(rows[row] as number, d)[col] as number },
    };
  }
  const cells = rows.flatMap((n, r) =>
    digitsIn(n, d).map((v, c) =>
      missing[c] === r ? { r, c, blank: true } : { r, c, given: v as number },
    ),
  );
  const constraints = [{ kind: 'column-arith' as const, op: asStr(p.op) as '+' | '-' }];
  const palette = [...DIGITS];
  const places = asStr(p.places, 'no') === 'yes';
  return {
    vars: {},
    math,
    widget: {
      format: 'puzzle-grid',
      variant: 'missing-digit',
      rows: 3,
      cols: d,
      cells,
      constraints,
      palette,
      uniqueSolution: true,
      ...(places ? { places: true } : {}),
    },
    answer: {
      kind: 'state',
      checker: 'puzzle.satisfies',
      target: { variant: 'missing-digit', rows: 3, cols: d, cells, constraints, palette },
    },
  };
}

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

const PLACE_LINES = [
  'gen.puzzle.grid.digit-hundreds',
  'gen.puzzle.grid.digit-tens',
  'gen.puzzle.grid.digit-ones',
];

export function g3Solution(
  p: ParamValues,
  // biome-ignore lint/suspicious/noExplicitAny: a built widget config.
  w: any,
): LessonStep[] {
  if (asStr(p.variant) === 'rect-ways') {
    const area = asNum(p.area);
    if (w.format === 'array-build') {
      const found = foundGardens(p);
      const [rows, cols] = boardRectangles(area).find(
        ([r, c]) => !found.some(([a, b]) => (a === r && b === c) || (a === c && b === r)),
      ) as Cell;
      return [
        say('gen.puzzle.grid.garden-look', {}),
        say(
          'gen.puzzle.grid.garden-new',
          { rows, cols, area },
          { op: 'drag-rect', args: { rows, cols } },
        ),
      ];
    }
    const steps: LessonStep[] = [say('gen.puzzle.grid.rect-start', {})];
    for (const [r, [a, b]] of rectanglesOfArea(area).entries()) {
      steps.push(
        say(
          'gen.puzzle.grid.rect-row',
          { rows: a, cols: b, area },
          {
            op: 'fill',
            args: { r, c: 0, value: a },
          },
        ),
        say('gen.puzzle.grid.rect-fill', {}, { op: 'fill', args: { r, c: 1, value: b } }),
      );
    }
    return steps;
  }
  const d = asNum(p.digits);
  const rows = columnRows(p);
  const carried = regroups(p);
  const pad = w.format === 'number-pad';
  const blank: { r: number; c: number }[] = pad
    ? (() => {
        const tokens = w.expression.tokens as { t: string; d?: (number | 'blank')[] }[];
        const numbers = tokens.filter((x) => x.t === 'num' || x.t === 'digits');
        const r = numbers.findIndex((x) => x.t === 'digits');
        return [{ r, c: (numbers[r]?.d ?? []).indexOf('blank') }];
      })()
    : (w.cells as { r: number; c: number; blank?: boolean }[]).filter(
        (x) => (x as { blank?: boolean }).blank,
      );
  const steps: LessonStep[] = [say('gen.puzzle.grid.digit-look', {})];
  for (let col = d - 1; col >= 0; col -= 1) {
    const cell = blank.find((x) => x.c === col);
    if (!cell) continue;
    const place = PLACE_LINES[3 - d + col] as string;
    steps.push(say(place, {}));
    // The column before (to its right) carried a ten in, or traded one away.
    if (col < d - 1 && carried[col + 1]) {
      steps.push(
        say(
          asStr(p.op) === '-' ? 'gen.puzzle.grid.digit-traded' : 'gen.puzzle.grid.digit-carried',
          {},
        ),
      );
    }
    const v = digitsIn(rows[cell.r] as number, d)[col] as number;
    steps.push(
      say(
        'gen.puzzle.grid.digit-fill',
        { n: v },
        pad
          ? { op: 'type', args: { blank: 'x', value: v } }
          : { op: 'fill', args: { r: cell.r, c: col, value: v } },
      ),
    );
  }
  return steps;
}

export function g3Example(p: ParamValues, format: string): ResponseValue {
  if (asStr(p.variant) === 'rect-ways') {
    const area = asNum(p.area);
    if (format === 'array-build') {
      const found = foundGardens(p);
      const [rows, cols] = boardRectangles(area)[found.length] as Cell;
      return { kind: 'state', value: { rows, cols } };
    }
    return { kind: 'state', value: { fill: rectanglesOfArea(area).map(([a, b]) => [a, b]) } };
  }
  const d = asNum(p.digits);
  return { kind: 'state', value: { fill: columnRows(p).map((n) => digitsIn(n, d)) } };
}

export const G3_NARRATION = [
  'gen.puzzle.grid.garden-look',
  'gen.puzzle.grid.garden-new',
  'gen.puzzle.grid.rect-start',
  'gen.puzzle.grid.rect-row',
  'gen.puzzle.grid.rect-fill',
  'gen.puzzle.grid.digit-look',
  ...PLACE_LINES,
  'gen.puzzle.grid.digit-carried',
  'gen.puzzle.grid.digit-traded',
  'gen.puzzle.grid.digit-fill',
];
