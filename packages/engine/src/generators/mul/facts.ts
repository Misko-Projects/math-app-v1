// mul.facts (03 §5.6): the fact a × b, each factor 0–10 (FACTOR_MAX). Derived: `result` = a × b.
// K02 slice 3b builds the product facts and their strategies (MUL.06, MUL.07, MUL.13–15):
// - `family` keeps draws where a factor belongs to it (x0x1: 0 or 1; x2, x5, x10, x4, x8, x3, x6,
//   x9: that factor; squares: a = b; any). The family's factor is `a` when `a` belongs, else `b`.
// - `form`: `fact` asks a × b = ?; `turn-around` (MUL.06, the turn-around property) asks
//   a × b = b × ?, whose answer is `a`.
// - `strategy` writes the item as the strategy and asks each step, then the total (a `numbers`
//   answer in reading order). f is the family factor, o the other:
//   - `double` (f = 4 or 8): a × b = h × o + h × o = [p] + [q] = [x], h = f ÷ 2.
//   - `add-group` (f = 3, 6 or 9): 3 → 2 × o + o, 6 → 5 × o + o, 9 → 10 × o − o:
//     a × b = k × o ± o = [p] ± o = [x].
//   - `break-apart` (f = 6–9, the factor broken at 5): a × b = 5 × o + r × o = [p] + [q] = [x].
//   Products are written in the item's order (7 × 4 → 7 × 2 + 7 × 2).
// Formats:
// - number-pad: a picture from the representation (`array`: a rows of b; `groups`: a groups of b;
//   `number-line`: a jumps of b from 0, labelled only at 0; `symbols`: none) and the sentence.
// - equal-groups (`read`): a groups of b, the total asked (a 1–6, b 1–10).
// - array-build: `read` shows a rows of b and asks the total; `split` (break-apart or double)
//   shows o rows of f, the child places a split line anywhere and types the total (the solution
//   splits after 5 columns, or down the middle to double). The `tiles` representation draws the
//   grid.
// Abstract items (symbols) show no countable picture of the product, and the strategy sentences
// never show the total. No factor 0 is drawn on a picture: there is nothing to count (the turn-
// around and × 0 rows ask × 0 in symbols only).
// Not built yet (the division-facts slice adds them, MUL.08, MUL.09, MUL.17, MUL.21): `op` ÷ (a
// quotient from a known product), `unknown: factor` (a × ? = r) with its `unknown.factor` and `div`
// features, family `x7`; also the numeral-pick, area-tiles, number-line-jump and balance formats.

import type {
  ExpressionToken,
  ItemTemplate,
  LessonStep,
  ParamValues,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import { ARRAY_SIDE_MAX } from '../../formats/array-build';
import { GROUP_CAPACITY, GROUPS_MAX } from '../../formats/equal-groups';
import { numberOptionId } from '../../formats/numeral-pick';
import {
  asNum,
  asStr,
  correctFromAnswer,
  finish,
  type PartialOutput,
  pickVars,
  promptSays,
  sampleAll,
} from '../common';
import { SHARE_SPRITES } from '../div/share';
import { EQ_LETTERS, eqLetter } from '../equality/letter';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';
import { MUL_LINE_MAX, skipCounts } from './groups';

/** The largest factor of a fact (10 × 10). */
export const FACTOR_MAX = 10;
/** The largest product of three factors (MUL.16: 3 × 5 × 2; 2 × 5 × 10). */
export const THREE_PRODUCT_MAX = 100;
export const FACT_FAMILIES = [
  'x0x1',
  'x2',
  'x5',
  'x10',
  'x4',
  'x8',
  'x3',
  'x6',
  'x9',
  'x7',
  'squares',
  'any',
] as const;
export const FACT_STRATEGIES = ['none', 'double', 'add-group', 'break-apart'] as const;
const FORMS = ['fact', 'turn-around'] as const;
const CONTAINERS = ['raft', 'basket', 'plate', 'nest'] as const;
/** Families counted by their own factor (MUL.13): the skip-count line and solution go by f. */
const SKIP_FAMILIES = new Set(['x2', 'x5', 'x10']);

const FAMILY_FACTORS: Record<string, readonly number[]> = {
  x0x1: [0, 1],
  x2: [2],
  x5: [5],
  x10: [10],
  x4: [4],
  x8: [8],
  x3: [3],
  x6: [6],
  x9: [9],
  x7: [7],
};

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

const num = (v: number): ExpressionToken => ({ t: 'num', v });
const op = (v: '+' | '-' | '×' | '÷'): ExpressionToken => ({ t: 'op', v });
const eq: ExpressionToken = { t: 'rel', v: '=' };
const blank = (id: string): ExpressionToken => ({ t: 'blank', id });

/** The family factor f and the other factor o of a × b (f = a when a belongs to the family). */
export function familyFactor(a: number, b: number, family: string): { f: number; o: number } {
  const fs = FAMILY_FACTORS[family];
  if (fs && !fs.includes(a) && fs.includes(b)) return { f: b, o: a };
  return { f: a, o: b };
}

function inFamily(a: number, b: number, family: string): boolean {
  if (family === 'squares') return a === b;
  const fs = FAMILY_FACTORS[family];
  return !fs || fs.includes(a) || fs.includes(b);
}

/** Which factor a strategy works on, or null when the strategy cannot apply to a × b. */
function strategyFactor(a: number, b: number, strategy: string, family: string) {
  const ok = (f: number) => {
    if (strategy === 'double') return f === 4 || f === 8;
    if (strategy === 'add-group') return f === 3 || f === 6 || f === 9;
    if (strategy === 'break-apart') return f >= 6 && f <= 9;
    return true;
  };
  const first = familyFactor(a, b, family);
  if (ok(first.f)) return first;
  if (ok(first.o)) return { f: first.o, o: first.f };
  return null;
}

/** A product of the strategy's factor k with o, written in the item's order. */
const times = (k: number, o: number, fFirst: boolean): ExpressionToken[] =>
  fFirst ? [num(k), op('×'), num(o)] : [num(o), op('×'), num(k)];

export interface FactPlan {
  a: number;
  b: number;
  result: number;
  f: number;
  o: number;
  strategy: (typeof FACT_STRATEGIES)[number];
  /** The values asked, in reading order (the last is the total, or `a` for a turn-around). */
  values: number[];
  tokens: ExpressionToken[];
  /** add-group: the known number of groups k (2, 5 or 10) and whether one group is taken away. */
  k: number;
  takeAway: boolean;
  /** break-apart: the rest after 5. */
  rest: number;
  /** Three factors (c > 0): the pair multiplied first, its product, and the factor left. */
  c: number;
  pair: [number, number] | null;
  left: number;
  /** `op` ÷ or an unknown factor (K02 slice 3c): what the sentence asks, else 'result'. */
  unknown: (typeof FACT_UNKNOWNS)[number];
  op: (typeof FACT_OPS)[number];
  /**
   * The picture's rows (or groups) and the number in each: a and b, or for ÷ the divisor and the
   * quotient (the dividend shared into divisor rows).
   */
  rows: number;
  perRow: number;
}

export const FACT_OPS = ['×', '÷'] as const;
/** result: the product or quotient; factor: a missing factor (× ) or the divisor (÷); dividend: ? ÷ d = q. */
export const FACT_UNKNOWNS = ['result', 'factor', 'dividend'] as const;

/**
 * The pair of a × b × c to multiply first: the first pair (a b, b c, a c) whose product is a
 * multiple of ten, else a × b. Returns the pair's positions.
 */
export function easyPair(a: number, b: number, c: number): [0 | 1, 1 | 2] {
  const pairs: [0 | 1, 1 | 2][] = [
    [0, 1],
    [1, 2],
    [0, 2],
  ];
  const f = [a, b, c];
  return pairs.find(([i, j]) => ((f[i] as number) * (f[j] as number)) % 10 === 0) ?? [0, 1];
}

/** a × b × c = [p] × r = [x] (or r × [p] when the pair is b and c). */
function threePlan(a: number, b: number, c: number): FactPlan {
  const f = [a, b, c];
  const [i, j] = easyPair(a, b, c);
  const x = f[i] as number;
  const y = f[j] as number;
  const left = f[3 - i - j] as number;
  const part = x * y;
  const result = a * b * c;
  const rest: ExpressionToken[] =
    i === 1 ? [num(left), op('×'), blank('p')] : [blank('p'), op('×'), num(left)];
  return {
    a,
    b,
    c,
    result,
    f: a,
    o: b,
    strategy: 'none',
    k: 0,
    takeAway: false,
    rest: 0,
    pair: [x, y],
    left,
    unknown: 'result',
    op: '×',
    rows: left,
    perRow: part,
    values: [part, result],
    tokens: [num(a), op('×'), num(b), op('×'), num(c), eq, ...rest, eq, blank('x')],
  };
}

/** The item's sentence and asked values. */
export function factPlan(p: ParamValues): FactPlan {
  const a = asNum(p.a);
  const b = asNum(p.b);
  const c = asNum(p.c);
  if (c > 0) return threePlan(a, b, c);
  const result = a * b;
  const strategy = asStr(p.strategy, 'none') as FactPlan['strategy'];
  const family = asStr(p.family, 'any');
  const sf = strategyFactor(a, b, strategy, family) ?? familyFactor(a, b, family);
  const { f, o } = sf;
  const fFirst = f === a && o === b;
  const head: ExpressionToken[] = [num(a), op('×'), num(b), eq];
  const base = {
    a,
    b,
    c: 0,
    pair: null,
    left: 0,
    result,
    f,
    o,
    strategy,
    k: 0,
    takeAway: false,
    rest: 0,
    unknown: 'result' as FactPlan['unknown'],
    op: '×' as FactPlan['op'],
    rows: a,
    perRow: b,
  };
  const askOp = asStr(p.op, '×') as FactPlan['op'];
  const unknown = asStr(p.unknown, 'result') as FactPlan['unknown'];
  if (askOp === '÷') {
    // The dividend a × b shared by the family factor (a with family any): d = f, q = o.
    const d = f;
    const q = o;
    const div = { ...base, op: askOp, unknown, rows: d, perRow: q };
    if (unknown === 'factor') {
      return { ...div, values: [d], tokens: [num(result), op('÷'), blank('x'), eq, num(q)] };
    }
    if (unknown === 'dividend') {
      return { ...div, values: [result], tokens: [blank('x'), op('÷'), num(d), eq, num(q)] };
    }
    return { ...div, values: [q], tokens: [num(result), op('÷'), num(d), eq, blank('x')] };
  }
  if (unknown === 'factor') {
    // a × ? = r (at second) or ? × b = r (at first).
    const first = asStr(p.at, 'second') === 'first';
    return {
      ...base,
      unknown,
      values: [first ? a : b],
      tokens: first
        ? [blank('x'), op('×'), num(b), eq, num(result)]
        : [num(a), op('×'), blank('x'), eq, num(result)],
    };
  }
  if (asStr(p.form, 'fact') === 'turn-around') {
    return { ...base, values: [a], tokens: [...head, num(b), op('×'), blank('x')] };
  }
  switch (strategy) {
    case 'double': {
      const h = f / 2;
      const part = h * o;
      return {
        ...base,
        values: [part, part, result],
        tokens: [
          ...head,
          ...times(h, o, fFirst),
          op('+'),
          ...times(h, o, fFirst),
          eq,
          blank('p'),
          op('+'),
          blank('q'),
          eq,
          blank('x'),
        ],
      };
    }
    case 'add-group': {
      const takeAway = f === 9;
      const k = f === 3 ? 2 : f === 6 ? 5 : 10;
      const sign = op(takeAway ? '-' : '+');
      return {
        ...base,
        k,
        takeAway,
        values: [k * o, result],
        tokens: [
          ...head,
          ...times(k, o, fFirst),
          sign,
          num(o),
          eq,
          blank('p'),
          sign,
          num(o),
          eq,
          blank('x'),
        ],
      };
    }
    case 'break-apart': {
      const rest = f - 5;
      return {
        ...base,
        rest,
        values: [5 * o, rest * o, result],
        tokens: [
          ...head,
          ...times(5, o, fFirst),
          op('+'),
          ...times(rest, o, fFirst),
          eq,
          blank('p'),
          op('+'),
          blank('q'),
          eq,
          blank('x'),
        ],
      };
    }
    default:
      return { ...base, values: [result], tokens: [...head, blank('x')] };
  }
}

export const mulFacts: GeneratorDef = {
  id: 'mul.facts',
  formats: ['number-pad', 'numeral-pick', 'equal-groups', 'array-build'],
  params: {
    a: { type: 'int', default: { kind: 'int', min: 0, max: 10 }, doc: 'the first factor, 0–10' },
    b: { type: 'int', default: { kind: 'int', min: 0, max: 10 }, doc: 'the second factor, 0–10' },
    c: {
      type: 'int',
      default: { kind: 'const', value: 0 },
      doc: 'a third factor, 1–10 (MUL.16; 0 = two factors); a × b × c is at most THREE_PRODUCT_MAX',
    },
    family: {
      type: 'string',
      values: [...FACT_FAMILIES],
      default: { kind: 'const', value: 'any' },
      doc: 'keep draws with a factor in this family (x0x1: 0 or 1; squares: a = b; any)',
    },
    strategy: {
      type: 'string',
      values: [...FACT_STRATEGIES],
      default: { kind: 'const', value: 'none' },
      doc: 'write the fact as a strategy and ask each step: double (× 4, × 8), add-group (× 3, × 6, × 9), break-apart (a factor 6–9 at 5)',
    },
    form: {
      type: 'string',
      values: [...FORMS],
      default: { kind: 'const', value: 'fact' },
      doc: 'fact: a × b = ?; turn-around: a × b = b × ? (MUL.06)',
    },
    op: {
      type: 'string',
      values: [...FACT_OPS],
      default: { kind: 'const', value: '×' },
      doc: '÷: the dividend a × b shared by the family factor (a with family any), the quotient the other factor',
    },
    unknown: {
      type: 'string',
      values: [...FACT_UNKNOWNS],
      default: { kind: 'const', value: 'result' },
      doc: 'result; factor (× : a missing factor, see `at`; ÷ : the divisor); dividend (÷ only: ? ÷ d = q)',
    },
    at: {
      type: 'string',
      values: ['first', 'second'],
      default: { kind: 'const', value: 'second' },
      doc: '× with unknown factor: a × ? = r (second) or ? × b = r (first)',
    },
    letter: {
      type: 'string',
      values: ['none', ...EQ_LETTERS],
      default: { kind: 'const', value: 'none' },
      doc: 'ALG.08: a letter for the missing factor (n × 4 = 28), number-pad only; none: the box',
    },
    sentence: {
      type: 'string',
      values: ['shown', 'hidden'],
      default: { kind: 'const', value: 'shown' },
      doc: 'number-pad: write the number sentence, or not (a story told in the prompt, MUL.10)',
    },
    corner: {
      type: 'int',
      // Const by default so the templates that never pick keep their draws; pick templates draw it.
      default: { kind: 'const', value: 0 },
      doc: 'numeral-pick: where the key sits in its option set (× : the corner of the 2 × 2 grid of neighbour facts; ÷ : the place among four quotients in a row)',
    },
    mode: {
      type: 'string',
      values: ['read', 'split', 'build'],
      default: { kind: 'const', value: 'read' },
      doc: 'array-build: read the array, split it (break-apart, double), or build a rows to a total (a × ? = r)',
    },
    container: {
      type: 'string',
      values: [...CONTAINERS],
      default: { kind: 'choice', values: [...CONTAINERS] },
      doc: 'equal-groups: what holds each group',
    },
    sprite: {
      type: 'string',
      values: [...SHARE_SPRITES],
      default: { kind: 'choice', values: [...SHARE_SPRITES] },
      doc: 'what is grouped (a noun with clips)',
    },
  },
  derived: ['result'],
  features: {
    hardFactor: { weight: 0.3, doc: 'each factor is 6–9' },
    zeroOne: { weight: -0.5, doc: 'a factor is 0 or 1' },
    fivesTens: { weight: -0.4, doc: 'a factor is 5 or 10' },
    square: { weight: -0.2, doc: 'a square fact (a = b)' },
    div: { weight: 0.4, doc: 'the sentence divides' },
    'unknown.factor': { weight: 0.5, doc: 'a factor, the divisor or the dividend is asked' },
  },
  narration: [
    'gen.mul.facts.zero',
    'gen.mul.facts.one',
    'gen.mul.facts.turn',
    'gen.mul.facts.count-by',
    'gen.mul.facts.is',
    'gen.mul.facts.half',
    'gen.mul.facts.double',
    'gen.mul.facts.known',
    'gen.mul.facts.add-group',
    'gen.mul.facts.take-group',
    'gen.mul.facts.break',
    'gen.mul.facts.part',
    'gen.mul.facts.join',
    'gen.mul.facts.split',
    'gen.mul.facts.split-half',
    'gen.mul.facts.pair',
    'gen.mul.facts.think-times',
    'gen.mul.facts.so-divide',
    'gen.mul.facts.think-divisor',
    'gen.mul.facts.make-rows',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive(p) {
    const c = asNum(p.c);
    return { result: asNum(p.a) * asNum(p.b) * (c > 0 ? c : 1) };
  },
  accepts(p, t) {
    const a = asNum(p.a);
    const b = asNum(p.b);
    if (asStr(p.letter, 'none') !== 'none') {
      // ALG.08: a letter for a missing factor of a × fact, in the sentence on a number pad.
      if (eqLetter(p) === null || t.format !== 'number-pad') return false;
      if (asStr(p.op, '×') !== '×' || asStr(p.unknown, 'result') !== 'factor') return false;
      if (asStr(p.sentence, 'shown') !== 'shown' || asStr(p.strategy, 'none') !== 'none')
        return false;
      if (asStr(p.form, 'fact') !== 'fact' || asNum(p.c) !== 0) return false;
    }
    const family = asStr(p.family, 'any');
    const strategy = asStr(p.strategy, 'none');
    const turn = asStr(p.form, 'fact') === 'turn-around';
    if (a < 0 || b < 0 || a > FACTOR_MAX || b > FACTOR_MAX) return false;
    const c = asNum(p.c);
    if (c !== 0) {
      // Three factors: each 1–10, a product of at most 100, symbols or the groups the easy pair
      // makes (left groups of the pair's product).
      if (c < 0 || c > FACTOR_MAX || a < 1 || b < 1) return false;
      // Three factors multiply, with the sentence shown (PR #138 review).
      if (
        asStr(p.op, '×') !== '×' ||
        asStr(p.unknown, 'result') !== 'result' ||
        asStr(p.sentence, 'shown') !== 'shown'
      ) {
        return false;
      }
      if (a * b * c > THREE_PRODUCT_MAX || strategy !== 'none' || turn || family !== 'any') {
        return false;
      }
      const plan = factPlan(p);
      const part = (plan.pair as [number, number])[0] * (plan.pair as [number, number])[1];
      const groupsFit = plan.left <= GROUPS_MAX && part <= GROUP_CAPACITY;
      if (t.format === 'equal-groups') return groupsFit;
      if (t.format !== 'number-pad') return false;
      const rep = t.representation ?? 'symbols';
      return rep === 'symbols' || (rep === 'groups' && groupsFit);
    }
    if (!inFamily(a, b, family)) return false;
    const askOp = asStr(p.op, '×');
    const unknown = asStr(p.unknown, 'result');
    const corner = asNum(p.corner);
    if (corner < 0 || corner > 3) return false;
    const hidden = asStr(p.sentence, 'shown') === 'hidden';
    // No sentence: one asked number on a number pad (two factors, no strategy or turn-around).
    if (hidden && (t.format !== 'number-pad' || strategy !== 'none' || turn || asNum(p.c) > 0)) {
      return false;
    }
    if (askOp === '÷' || unknown !== 'result') {
      // Division and missing factors: factors 1–10 (no ÷ 0, no 0 quotient), no strategy or turn.
      if (strategy !== 'none' || turn || a < 1 || b < 1) return false;
      if (askOp === '×' && unknown === 'dividend') return false;
      const plan = factPlan(p);
      const rep = t.representation ?? 'symbols';
      switch (t.format) {
        case 'number-pad':
          if (rep === 'groups') return plan.rows <= GROUPS_MAX && plan.perRow <= GROUP_CAPACITY;
          if (rep === 'bar-model') {
            // Equal parts whose size is the unknown (a × ? = r, r ÷ d = ?); never the number of
            // parts, which counting the parts would give away.
            const sizeAsked =
              (askOp === '÷' && unknown === 'result') ||
              (askOp === '×' && unknown === 'factor' && asStr(p.at, 'second') === 'second');
            return sizeAsked && plan.rows <= BAR_PARTS_MAX;
          }
          return rep === 'symbols' || rep === 'array';
        case 'numeral-pick':
          return rep === 'symbols' && unknown === 'result' && askOp === '÷' && pickOk(p, plan);
        case 'array-build':
          // Build a rows to the told total: the board is always the full side, so its size says
          // nothing about the missing side.
          return (
            askOp === '×' &&
            unknown === 'factor' &&
            asStr(p.at, 'second') === 'second' &&
            asStr(p.mode, 'read') === 'build'
          );
        default:
          return false;
      }
    }
    if (t.format === 'numeral-pick') {
      return (
        (t.representation ?? 'symbols') === 'symbols' &&
        strategy === 'none' &&
        !turn &&
        family === 'any' &&
        pickOk(p, factPlan(p))
      );
    }
    if (asStr(p.mode, 'read') === 'build') return false;
    if (strategy !== 'none' && (turn || strategyFactor(a, b, strategy, family) === null)) {
      return false;
    }
    // A turn-around with equal factors asks nothing new.
    if (turn && a === b) return false;
    const pictured = t.format !== 'number-pad' || (t.representation ?? 'symbols') !== 'symbols';
    if (pictured && (a === 0 || b === 0)) return false;
    switch (t.format) {
      case 'equal-groups':
        return (
          !turn &&
          strategy !== 'break-apart' &&
          strategy !== 'double' &&
          a <= GROUPS_MAX &&
          b <= GROUP_CAPACITY
        );
      case 'array-build': {
        if (turn) return false;
        if (asStr(p.mode, 'read') === 'split') {
          return strategy === 'break-apart' || strategy === 'double';
        }
        return strategy === 'none';
      }
      case 'number-pad': {
        const rep = t.representation ?? 'symbols';
        if (rep === 'groups') return a <= GROUPS_MAX && b <= GROUP_CAPACITY;
        if (rep === 'number-line') return a * b <= MUL_LINE_MAX && !turn;
        if (rep === 'bar-model') return strategy === 'none' && !turn && a <= BAR_PARTS_MAX;
        return true;
      }
      default:
        return false;
    }
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const plan = factPlan(params);
    const { a, b, result, f, o } = plan;
    const sprite = asStr(params.sprite, 'shell');
    // Three factors are pictured as the easy pair's groups: `left` groups of x × y.
    const [x, y] = plan.pair ?? [0, 0];
    const groups = plan.rows;
    const perGroup = plan.perRow;
    const letter = eqLetter(params);
    const vars = pickVars(t, {
      letter: letter ?? '',
      a,
      b,
      c: plan.c,
      x,
      y,
      left: plan.left,
      f,
      o,
      k: plan.k,
      known: plan.k * o,
      half: f / 2,
      rest: plan.rest,
      r: result,
      d: plan.rows,
      q: plan.perRow,
      sprite,
    });
    const math: Record<string, number> = {
      hardFactor: a >= 6 && a <= 9 && b >= 6 && b <= 9 ? 1 : 0,
      zeroOne: a <= 1 || b <= 1 ? 1 : 0,
      fivesTens: [5, 10].includes(a) || [5, 10].includes(b) ? 1 : 0,
      square: a === b ? 1 : 0,
      div: plan.op === '÷' ? 1 : 0,
      'unknown.factor': plan.unknown === 'result' ? 0 : 1,
    };
    // A dividend can be 100, so its blank is always three digits wide: the width never singles
    // out one answer (PR #138 review).
    const digits = (v: number) => (v >= 100 || plan.unknown === 'dividend' ? 3 : 2);
    let p: PartialOutput;
    switch (t.format) {
      case 'equal-groups':
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'equal-groups',
            groups,
            perGroup,
            unknown: 'total',
            mode: 'read',
            container: asStr(params.container, 'basket') as (typeof CONTAINERS)[number],
            sprite,
            maxGroups: groups,
          },
          answer: { kind: 'number', value: result },
        };
        break;
      case 'array-build': {
        if (asStr(params.mode, 'read') === 'build') {
          // a × ? = r: make a rows with r tiles in all (the prompt tells a and r).
          p = {
            params,
            vars,
            math,
            widget: {
              format: 'array-build',
              maxRows: ARRAY_SIDE_MAX,
              maxCols: ARRAY_SIDE_MAX,
              mode: 'build-dims',
              rows: a,
              cols: b,
              orientationMatters: true,
              sprite,
              gridShown: t.representation === 'tiles',
            },
            answer: {
              kind: 'state',
              checker: 'array.dims',
              target: { rows: a, cols: b, orientationMatters: true },
            },
          };
          break;
        }
        const split = asStr(params.mode, 'read') === 'split';
        const rows = split ? o : a;
        const cols = split ? f : b;
        const side = Math.max(rows, cols) <= 5 ? 6 : ARRAY_SIDE_MAX;
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'array-build',
            maxRows: side,
            maxCols: side,
            mode: split ? 'split' : 'read',
            rows,
            cols,
            orientationMatters: true,
            sprite,
            gridShown: t.representation === 'tiles',
          },
          answer: split
            ? {
                kind: 'state',
                checker: 'array.dims',
                // Doubling asks for the halves: only the middle line is right (PR #131 review).
                // `value` is the total typed after the split (read by the misconception rules).
                target: {
                  rows,
                  cols,
                  orientationMatters: true,
                  requireSplit: true,
                  ...(plan.strategy === 'double' ? { splitAt: f / 2 } : {}),
                  value: result,
                },
              }
            : { kind: 'number', value: result },
        };
        break;
      }
      case 'number-pad': {
        const values = plan.values;
        const hidden = asStr(params.sentence, 'shown') === 'hidden';
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'number-pad',
            stimulus:
              (hidden && storyBar(t, vars)) ||
              picture(
                t.representation ?? 'symbols',
                plan,
                groups,
                perGroup,
                sprite,
                SKIP_FAMILIES.has(asStr(params.family, 'any')) ? { n: o, by: f } : { n: a, by: b },
              ),
            // A story pad (MUL.10) tells the story in its prompt and writes no sentence: choosing
            // × or ÷ is the child's work.
            ...(hidden
              ? {}
              : {
                  expression: {
                    // ALG.08: the letter stands in the sentence; the answer box is under it.
                    tokens: letter
                      ? plan.tokens.map((tk) =>
                          tk.t === 'blank' ? { t: 'var' as const, name: letter } : tk,
                        )
                      : plan.tokens,
                  },
                }),
            blanks: plan.tokens.flatMap((tk) =>
              tk.t === 'blank'
                ? [
                    {
                      id: tk.id,
                      // ALG.08's letter box takes any number to 999 (never the answer's length).
                      maxDigits: letter ? 3 : digits(values[blankIndex(plan.tokens, tk.id)] ?? 0),
                    },
                  ]
                : [],
            ),
            unit: null,
          },
          answer:
            values.length === 1
              ? { kind: 'number', value: values[0] as number }
              : { kind: 'numbers', values: [...values], ordered: true },
        };
        break;
      }
      case 'numeral-pick': {
        const value = plan.values[0] as number;
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'numeral-pick',
            stimulus: { kind: 'expression', expr: { tokens: plan.tokens } },
            options: pickSet(params, plan).map((n) => ({
              id: numberOptionId(n),
              label: String(n),
            })),
            layout: 'row',
          },
          answer: { kind: 'choice', id: numberOptionId(value) },
        };
        break;
      }
      default:
        throw new Error(`mul.facts cannot build ${t.format}`);
    }
    return finish(mulFacts, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    const a = out.answer;
    if (a.kind !== 'state') return correctFromAnswer(a);
    const t = a.target;
    // A built array (a × ? = r) answers its rows and columns only.
    if (!t.requireSplit) return { kind: 'state', value: { rows: t.rows, cols: t.cols } };
    return {
      kind: 'state',
      value: {
        rows: t.rows,
        cols: t.cols,
        split: splitAt(factPlan(out.params)),
        value: asNum(out.params.a) * asNum(out.params.b),
      },
    };
  },
  solution(out): LessonStep[] {
    const w = out.widget;
    const plan = factPlan(out.params);
    const { a, b, result, f, o } = plan;
    const ids = w.format === 'number-pad' ? w.blanks.map((bl) => bl.id) : [];
    const type = (i: number) =>
      w.format === 'number-pad'
        ? ({
            op: 'type',
            args: { blank: ids[i] as string, value: plan.values[i] as number },
          } as const)
        : ({ op: 'answer', args: { value: plan.values[i] as number } } as const);
    if (asStr(out.params.form, 'fact') === 'turn-around') {
      return [say('gen.mul.facts.turn', { a, b }, type(0))];
    }
    if (w.format === 'array-build' && w.mode === 'build-dims') {
      // a × ? = r: a rows, then the same number in each row until there are r.
      return [
        say(
          'gen.mul.facts.make-rows',
          { a, r: result },
          { op: 'drag-rect', args: { rows: a, cols: b } },
        ),
      ];
    }
    if (plan.op === '÷' || plan.unknown !== 'result' || w.format === 'numeral-pick') {
      const value = plan.values[0] as number;
      const last =
        w.format === 'numeral-pick'
          ? ({ op: 'tap', args: { id: numberOptionId(value) } } as const)
          : type(0);
      const d = plan.rows;
      const q = plan.perRow;
      if (plan.op === '÷' && plan.unknown === 'factor') {
        // r ÷ ? = q: q times what makes r?
        return [
          say('gen.mul.facts.think-divisor', { q, r: result }),
          say('gen.mul.facts.is', { a: q, b: d, result }, last),
        ];
      }
      if (plan.op === '÷' && plan.unknown === 'dividend') {
        return [say('gen.mul.facts.is', { a: q, b: d, result }, last)];
      }
      if (plan.op === '÷') {
        // r ÷ d = ?: d times what makes r? d times q is r, so r ÷ d is q.
        return [
          say('gen.mul.facts.think-times', { n: d, r: result }),
          say('gen.mul.facts.so-divide', { d, q, r: result }, last),
        ];
      }
      if (plan.unknown === 'factor') {
        const first = asStr(out.params.at, 'second') === 'first';
        return [
          say('gen.mul.facts.think-times', { n: first ? b : a, r: result }),
          say('gen.mul.facts.is', { a, b, result }, last),
        ];
      }
      // A product picked from its neighbours.
      return [say('gen.mul.facts.is', { a, b, result }, last)];
    }
    if (plan.pair) {
      // Three factors: the easy pair first (a product of ten when one is there), then the rest.
      const [x, y] = plan.pair;
      const part = x * y;
      return [
        say('gen.mul.facts.pair', { x, y, part }, type(0)),
        say('gen.mul.facts.is', { a: part, b: plan.left, result }, type(1)),
      ];
    }
    const lead: LessonStep[] =
      w.format === 'array-build' && w.mode === 'split'
        ? [
            say(
              plan.strategy === 'double' ? 'gen.mul.facts.split-half' : 'gen.mul.facts.split',
              {},
              {
                op: 'split-at',
                args: { col: splitAt(plan) },
              },
            ),
          ]
        : [];
    switch (plan.strategy) {
      case 'double': {
        const half = f / 2;
        const part = half * o;
        if (w.format !== 'number-pad') {
          // The split array: each half is half × o; the total is the double.
          return [
            ...lead,
            say('gen.mul.facts.half', { f, half }),
            say('gen.mul.facts.is', { a: half, b: o, result: part }),
            say(
              'gen.mul.facts.double',
              { part, result },
              { op: 'answer', args: { value: result } },
            ),
          ];
        }
        return [
          say('gen.mul.facts.half', { f, half }),
          say('gen.mul.facts.is', { a: half, b: o, result: part }, type(0)),
          say('gen.mul.facts.is', { a: half, b: o, result: part }, type(1)),
          say('gen.mul.facts.double', { part, result }, type(2)),
        ];
      }
      case 'add-group': {
        const known = plan.k * o;
        return [
          say('gen.mul.facts.known', { k: plan.k, o, known }, type(0)),
          plan.takeAway
            ? say('gen.mul.facts.take-group', { o, known, result }, type(1))
            : say('gen.mul.facts.add-group', { o, known, result }, type(1)),
        ];
      }
      case 'break-apart': {
        const p1 = 5 * o;
        const p2 = plan.rest * o;
        const parts = [
          say('gen.mul.facts.break', { f, rest: plan.rest }),
          say(
            'gen.mul.facts.part',
            { k: 5, o, part: p1 },
            w.format === 'number-pad' ? type(0) : undefined,
          ),
          say(
            'gen.mul.facts.part',
            { k: plan.rest, o, part: p2 },
            w.format === 'number-pad' ? type(1) : undefined,
          ),
          say(
            'gen.mul.facts.join',
            { p1, p2, result },
            w.format === 'number-pad' ? type(2) : { op: 'answer', args: { value: result } },
          ),
        ];
        return [...lead, ...parts];
      }
      default: {
        const last = type(plan.values.length - 1);
        if (a === 0 || b === 0) return [say('gen.mul.facts.zero', {}, last)];
        if (a === 1 || b === 1) return [say('gen.mul.facts.one', { n: a === 1 ? b : a }, last)];
        // A fact asked in a strategy skill (MUL.14.t4, MUL.15.t4) shows that strategy, one blank.
        const family = asStr(out.params.family, 'any');
        if ((family === 'x4' || family === 'x8') && (f === 4 || f === 8)) {
          const half = f / 2;
          const part = half * o;
          return [
            say('gen.mul.facts.half', { f, half }),
            say('gen.mul.facts.is', { a: half, b: o, result: part }),
            say('gen.mul.facts.double', { part, result }, last),
          ];
        }
        if ((family === 'x3' || family === 'x6' || family === 'x9') && [3, 6, 9].includes(f)) {
          const k = f === 3 ? 2 : f === 6 ? 5 : 10;
          const known = k * o;
          return [
            say('gen.mul.facts.known', { k, o, known }),
            f === 9
              ? say('gen.mul.facts.take-group', { o, known, result }, last)
              : say('gen.mul.facts.add-group', { o, known, result }, last),
          ];
        }
        // Count by the family factor when it is a skip-count family, else by b: once per the other.
        const skip = SKIP_FAMILIES.has(asStr(out.params.family, 'any'));
        const by = skip ? f : b;
        const n = skip ? o : a;
        return [
          say('gen.mul.facts.count-by', { by, counts: skipCounts(n, by) }),
          say('gen.mul.facts.is', { a, b, result }, last),
        ];
      }
    }
  },
};

/** The most equal parts a number-pad bar model draws (fit at 960 × 600, K02 slice 3c). */
export const BAR_PARTS_MAX = 6;
/** Numeral-pick × facts: the neighbour grid's base factors stay in this range (2–9 asked). */
export const PICK_FACTOR_MIN = 2;
export const PICK_FACTOR_MAX = 9;
/** Numeral-pick ÷ facts: four quotients in a row, q0 … q0 + 3, inside 1–10. */
const PICK_QUOTIENTS = 4;

/** The base of a pick item's option set: × the grid's low corner (x0, y0); ÷ the lowest quotient. */
function pickBase(p: ParamValues, plan: FactPlan): { x0: number; y0: number } {
  const corner = asNum(p.corner);
  if (plan.op === '÷') return { x0: plan.perRow - corner, y0: 0 };
  return { x0: plan.a - (corner & 1), y0: plan.b - ((corner >> 1) & 1) };
}

/**
 * Whether a pick item's option set is whole: × the four facts x0·y0, x0·(y0 + 1), (x0 + 1)·y0,
 * (x0 + 1)·(y0 + 1) with base factors 2–8 and x0 ≠ y0 (so the four products differ), the asked
 * fact one of them; ÷ four quotients in a row inside 1–10. Every option is then the key of some
 * draw, since `corner` is drawn uniformly (the option set never points at its key).
 */
function pickOk(p: ParamValues, plan: FactPlan): boolean {
  const { x0, y0 } = pickBase(p, plan);
  if (plan.op === '÷') return x0 >= 1 && x0 + PICK_QUOTIENTS - 1 <= FACTOR_MAX;
  const ok = (v: number) => v >= PICK_FACTOR_MIN && v + 1 <= PICK_FACTOR_MAX;
  return ok(x0) && ok(y0) && x0 !== y0;
}

/** The options of a pick item, smallest first. */
export function pickSet(p: ParamValues, plan: FactPlan): number[] {
  const { x0, y0 } = pickBase(p, plan);
  if (plan.op === '÷') return Array.from({ length: PICK_QUOTIENTS }, (_, k) => x0 + k);
  return [x0 * y0, x0 * (y0 + 1), (x0 + 1) * y0, (x0 + 1) * (y0 + 1)].sort((m, n) => m - n);
}

/** Where a split item's solution draws its line: after 5 columns, or down the middle. */
const splitAt = (plan: FactPlan): number => (plan.strategy === 'double' ? plan.f / 2 : 5);

function blankIndex(tokens: ExpressionToken[], id: string): number {
  return tokens.filter((t) => t.t === 'blank').findIndex((t) => t.t === 'blank' && t.id === id);
}

/**
 * A story pad's bar (#239, MUL.10.t4/t5): the numbers the bound prompt says, with no sign, so
 * choosing × or ÷ stays the child's work. "{r} put into baskets, {q} in each": a quotition tape,
 * the whole r and one part q, the number of parts never drawn or named. "{r} put in {d} equal
 * rows": d parts, each "?", the whole r. Null when the prompt says neither.
 */
function storyBar(t: ItemTemplate, vars: Record<string, string | number>): StimulusSpec | null {
  if (!promptSays(t, 'r')) return null;
  const r = Number(vars.r);
  if (promptSays(t, 'q')) {
    return { kind: 'bar-model', parts: [Number(vars.q)], whole: r, open: true };
  }
  if (promptSays(t, 'd')) {
    return {
      kind: 'bar-model',
      parts: Array.from({ length: Number(vars.d) }, () => '?' as const),
      whole: r,
    };
  }
  return null;
}

/** The picture a number-pad item shows; none for symbols. */
function picture(
  rep: string,
  plan: FactPlan,
  a: number,
  b: number,
  sprite: string,
  line: { n: number; by: number },
): StimulusSpec {
  const sp = sprite as (typeof SHARE_SPRITES)[number];
  switch (rep) {
    case 'array':
      return { kind: 'array', rows: a, cols: b, sprite: sp };
    case 'groups':
      return { kind: 'groups', groups: a, perGroup: b, sprite: sp };
    case 'bar-model':
      // a equal parts of b: the product asked (the whole is "?"), or the size of each part asked
      // ("?" in every part, the whole told). Never the number of parts.
      return plan.unknown === 'result' && plan.op === '×'
        ? { kind: 'bar-model', parts: Array.from({ length: a }, () => b), whole: '?' }
        : {
            kind: 'bar-model',
            parts: Array.from({ length: a }, () => '?' as const),
            whole: plan.result,
          };
    case 'number-line': {
      const { n, by } = line;
      return {
        kind: 'number-line',
        min: 0,
        max: Math.min(MUL_LINE_MAX + by, n * by + by),
        ticksEvery: by,
        labelsEvery: null,
        marks: [{ at: 0, label: '0' }],
        jumps: Array.from({ length: n }, (_, k) => ({ from: k * by, to: (k + 1) * by })),
      };
    }
    default:
      return { kind: 'none' };
  }
}
