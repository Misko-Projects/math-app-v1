// story.twostep (03 §5.6): two-step stories within 100: addition and subtraction (MDA.19), and
// with × or ÷ (MDA.20, #17 slice 6f). Formats: story-problem (one answer box, `steps: 2`) and
// number-pad (the template prompt tells the story beside the bar model).
//
// The story tells a start `a`, then two changes in turn: `b` by the first operation of `ops`, `c`
// by the second ("+-": finds b more, gives away c). The answer is (a op1 b) op2 c; the first step's
// result `r1` is never told and is what MC.first-step-only answers. Contexts: the beach's shells,
// the sawmill's planks in a length unit and the market's money in cents (story.addsub's lines).
//
// The bar model (pictorial tier; the abstract tier shows it only in the hint ladder) is two bars,
// the second under the first, sharing the first step's result (`null`, a blank piece): the order
// of the steps is the order of the bars.
//
// MDA.20 (beach-shells only): "×+" and "×-" start with `a` bags of `b` shells (the first bar is a
// equal parts of b, its whole the shared result), then find or give away `c`; "+÷" and "-÷" find
// or give away `b`, then share every shell into `c` bags (the second bar is c equal "?" parts).
// Every number is 2 or more, no step goes below 1, every share is whole, and exactly one pair of
// operations on the told numbers gives the answer (`keyRoutes`), so the wrong operation never
// gives the right answer. The answer is never a part count or a part size the bar shows.
// An abstract number pad draws no picture unless its bound prompt says a, b and c (#239): then
// it draws the same two-step bar, so a child who listens does not hold three numbers.

import type { LessonStep, ParamValues, StimulusSpec } from '@number-island/shared';
import { asNum, asStr, correctFromAnswer, finish, promptSays, sampleAll } from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput, ParamDecl } from '../types';
import { MEASURE_UNITS, STORY_CONTEXTS } from './contexts';

export const TWOSTEP_OPS = ['++', '+-', '--', '-+', '×+', '×-', '+÷', '-÷'] as const;
/** The MDA.20 operations: a × or ÷ step. */
export const MULDIV_OPS: readonly string[] = ['×+', '×-', '+÷', '-÷'];
/** The most equal parts a bar of an MDA.20 story shows (groups or bags). */
export const TWOSTEP_PARTS_MAX = 6;
export type TwoStepOps = (typeof TWOSTEP_OPS)[number];
export const TWOSTEP_CONTEXTS = ['beach-shells', 'sawmill-planks', 'market-stall'] as const;
/** The largest number a two-step story tells or reaches (MDA.19: within 100). */
export const TWOSTEP_MAX_N = 100;

export interface TwoStep {
  ops: TwoStepOps;
  a: number;
  b: number;
  c: number;
  /** The first step's result (never told). */
  r1: number;
  result: number;
}

const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const apply = (x: number, op: string, y: number) =>
  op === '+' ? x + y : op === '-' ? x - y : op === '×' ? x * y : x / y;

const OPS4 = ['+', '-', '×', '÷'] as const;
/**
 * Every pair of operations that turns the told numbers, in any order, into `value`, as "o1o2"
 * ((x o1 y) o2 z, each step a whole number from 0). A fair two-step story has exactly one.
 */
export function keyRoutes(nums: readonly [number, number, number], value: number): Set<string> {
  const [p, q, r] = nums;
  const orders: [number, number, number][] = [
    [p, q, r],
    [p, r, q],
    [q, p, r],
    [q, r, p],
    [r, p, q],
    [r, q, p],
  ];
  const routes = new Set<string>();
  const step = (x: number, o: string, y: number): number | null => {
    if (o === '÷' && (y === 0 || x % y !== 0)) return null;
    const v = apply(x, o, y);
    return v >= 0 ? v : null;
  };
  for (const [x, y, z] of orders)
    for (const o1 of OPS4) {
      const v1 = step(x, o1, y);
      if (v1 === null) continue;
      for (const o2 of OPS4) if (step(v1, o2, z) === value) routes.add(`${o1}${o2}`);
    }
  return routes;
}

export function twoStep(p: ParamValues): TwoStep {
  const ops = (TWOSTEP_OPS as readonly unknown[]).includes(p.ops) ? (p.ops as TwoStepOps) : '+-';
  const a = num(p.a);
  const b = num(p.b);
  const c = num(p.c);
  const r1 = apply(a, ops[0] as string, b);
  return { ops, a, b, c, r1, result: apply(r1, ops[1] as string, c) };
}

const PARAMS: Record<string, ParamDecl> = {
  ops: {
    type: 'string',
    values: [...TWOSTEP_OPS],
    default: { kind: 'choice', values: ['++', '+-', '--', '-+'] },
    doc: 'the two operations in telling order: ++, +-, --, -+; MDA.20 adds ×+, ×-, +÷, -÷',
  },
  a: { type: 'int', default: { kind: 'int', min: 20, max: 60 }, doc: 'the start' },
  b: { type: 'int', default: { kind: 'int', min: 5, max: 30 }, doc: 'the first change' },
  c: { type: 'int', default: { kind: 'int', min: 5, max: 30 }, doc: 'the second change' },
  context: {
    type: 'string',
    values: [...TWOSTEP_CONTEXTS],
    default: { kind: 'const', value: 'beach-shells' },
    doc: 'beach-shells (shells), sawmill-planks (a plank in `unit`) or market-stall (cents)',
  },
  unit: {
    type: 'string',
    values: ['in', 'cm', 'cent'],
    default: { kind: 'const', value: 'in' },
    doc: 'sawmill-planks: in or cm; market-stall: cent',
  },
  maxN: { type: 'int', default: { kind: 'const', value: 100 }, doc: 'largest number, 100 at most' },
  askReasonable: {
    type: 'int',
    default: { kind: 'const', value: 0 },
    doc: '03 §5.6: is the answer reasonable (MDA.20); 0 here',
  },
};

function valid(p: ParamValues): boolean {
  const s = twoStep(p);
  const maxN = asNum(p.maxN, 100);
  if (maxN > TWOSTEP_MAX_N || asNum(p.askReasonable, 0) !== 0) return false;
  if (Math.min(s.a, s.b, s.c) < 1) return false;
  if (MULDIV_OPS.includes(s.ops)) {
    if (asStr(p.context, 'beach-shells') !== 'beach-shells') return false;
    if (Math.min(s.a, s.b, s.c) < 2) return false;
    // The bar's equal parts: a groups (× first) or c bags (÷ second), each 2 to 6.
    if ((s.ops[0] === '×' ? s.a : s.c) > TWOSTEP_PARTS_MAX) return false;
    if (s.ops[0] === '×' && s.b > 10) return false;
    // Finding many next to what the bags hold makes the second bar outgrow the first (the bars
    // share the first step's width): what is found is under a third of it, so every bar is
    // within the widest MDA.19 bar (ui barModel.mda20.test).
    if (s.ops === '×+' && 3 * s.c >= s.r1) return false;
    if (s.result < 2 || (s.ops[1] === '÷' && s.r1 % s.c !== 0)) return false;
    const routes = keyRoutes([s.a, s.b, s.c], s.result);
    if (routes.size !== 1 || !routes.has(s.ops)) return false;
  }
  if (s.r1 < 1 || s.result < 1 || Math.max(s.a, s.b, s.c, s.r1, s.result) > maxN) return false;
  // The answer is never a told number, so the story cannot give it away.
  if ([s.a, s.b, s.c].includes(s.result)) return false;
  // Nor the first step's result, so answering it (MC.first-step-only) is never copying a number.
  if ([s.a, s.b, s.c].includes(s.r1)) return false;
  const context = asStr(p.context, 'beach-shells');
  if (!(TWOSTEP_CONTEXTS as readonly string[]).includes(context)) return false;
  const measure = STORY_CONTEXTS[context]?.measure;
  const unit = asStr(p.unit, 'in');
  if (measure === 'money') return unit === 'cent';
  if (measure === 'length') return MEASURE_UNITS.length.includes(unit) && unit !== 'cent';
  return true;
}

type Line = { key: string; vars: Record<string, string | number> };

/** The story: the start, the two changes in turn, and the question. */
export function twoStepLines(s: TwoStep, context: string, unit: string): Line[] {
  const measure = STORY_CONTEXTS[context]?.measure;
  const last = s.ops[1];
  if (!measure) {
    const base = { who: '@resident', item: 'shell', many: 2 };
    const L = (key: string, vars: Record<string, string | number> = {}): Line => ({
      key,
      vars: { ...base, ...vars },
    });
    const change = (op: string, n: number) =>
      L(`p.story.beach-shells.${op === '+' ? 'add' : 'take'}`, { b: n });
    if (s.ops[0] === '×')
      return [
        L('p.story.bags', { a: s.a, b: s.b }),
        change(last as string, s.c),
        L(last === '+' ? 'p.story.q.now' : 'p.story.q.left'),
      ];
    if (last === '÷')
      return [
        L('p.story.has', { a: s.a }),
        change(s.ops[0] as string, s.b),
        L('p.story.share-bags', { c: s.c }),
        L('p.story.q.each-bag'),
      ];
    return [
      L('p.story.has', { a: s.a }),
      change(s.ops[0] as string, s.b),
      change(last as string, s.c),
      L(last === '+' ? 'p.story.q.now' : 'p.story.q.left'),
    ];
  }
  const p = measure === 'length' ? 'p.story.len' : 'p.story.money';
  const L = (k: string, vars: Record<string, string | number> = {}): Line => ({
    key: `${p}.${k}`,
    vars: { who: '@resident', unit, many: 2, ...vars },
  });
  // Money spends on an apple, then on a kite.
  const take2 = measure === 'money' && s.ops === '--' ? 'take2' : 'take';
  return [
    L('has', { n: s.a }),
    L(s.ops[0] === '+' ? 'add' : 'take', { n: s.b }),
    L(last === '+' ? 'add' : take2, { n: s.c }),
    L(measure === 'money' && last === '-' ? 'q.left' : 'q.now'),
  ];
}

/** The two bars: the first step over the second, sharing the first step's result (null). */
export function twoStepBar(s: TwoStep): StimulusSpec {
  const top =
    s.ops[0] === '×'
      ? { parts: Array.from({ length: s.a }, () => s.b), whole: null }
      : s.ops[0] === '+'
        ? { parts: [s.a, s.b], whole: null }
        : { parts: [s.b, null], whole: s.a };
  const lower =
    s.ops[1] === '÷'
      ? { parts: Array.from({ length: s.c }, () => '?' as const), whole: null }
      : s.ops[1] === '+'
        ? { parts: [null, s.c], whole: '?' as const }
        : { parts: [s.c, '?' as const], whole: null };
  return { kind: 'bar-model', ...top, lower };
}

const say = (key: string, vars: Record<string, string | number>, action?: LessonStep['action']) =>
  (action
    ? { actor: 'demo', say: key, vars, action }
    : { actor: 'demo', say: key, vars }) as LessonStep;

const STEP_KEY: Record<string, string> = {
  '+': 'gen.story.twostep.join',
  '-': 'gen.story.twostep.take',
  '×': 'gen.story.twostep.times',
  '÷': 'gen.story.twostep.share',
};

/** A step's line: "34 and 18 make 52.", "52 take away 25 leaves 27.", "4 groups of 6 make 24." */
const stepLine = (x: number, op: string, y: number, n: number, parts: number[]) =>
  say(
    STEP_KEY[op] as string,
    { x, y, n },
    {
      op: 'draw-bar',
      args: { parts },
    },
  );

export const storyTwostep: GeneratorDef = {
  id: 'story.twostep',
  formats: ['story-problem', 'number-pad'],
  params: PARAMS,
  derived: ['result'],
  features: {
    'ops.mixed': { weight: 0.4, doc: 'one step adds and the other takes away' },
    mulDiv: { weight: 0.5, doc: 'a step multiplies or divides (MDA.20; 0 here)' },
    reasonable: { weight: 0.3, doc: 'asks whether the answer is reasonable (MDA.20; 0 here)' },
    size: { weight: 0.3, doc: 'the largest number of the story, per 20' },
  },
  narration: [
    'p.story.has',
    'p.story.q.now',
    'p.story.q.left',
    'p.story.beach-shells.add',
    'p.story.beach-shells.take',
    'p.story.len.has',
    'p.story.len.add',
    'p.story.len.take',
    'p.story.len.q.now',
    'p.story.money.has',
    'p.story.money.add',
    'p.story.money.take',
    'p.story.money.take2',
    'p.story.money.q.now',
    'p.story.money.q.left',
    'gen.story.twostep.listen',
    'gen.story.twostep.join',
    'gen.story.twostep.take',
    'gen.story.twostep.answer',
    'p.story.bags',
    'p.story.share-bags',
    'p.story.q.each-bag',
    'gen.story.twostep.times',
    'gen.story.twostep.share',
    'gen.story.twostep.check-more',
    'gen.story.twostep.check-less',
    'gen.story.twostep.check-share',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive: (p) => ({ result: twoStep(p).result }),
  accepts: (p) => valid(p),
  exampleCorrect: (out) => correctFromAnswer(out.answer),
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    if (!valid(params)) throw new RangeError('story.twostep: invalid story');
    const s = twoStep(params);
    const context = asStr(params.context, 'beach-shells');
    const unit = asStr(params.unit, 'in');
    const bar = twoStepBar(s);
    const picture = t.tier === 'abstract' ? ({ kind: 'none' } as const) : bar;
    const digits = asNum(params.maxN, 100) >= 100 ? 3 : 2;
    return finish(storyTwostep, ctx, {
      params,
      vars: { who: '@resident', item: 'shell', unit, many: 2, a: s.a, b: s.b, c: s.c },
      math: {
        'ops.mixed': s.ops[0] === s.ops[1] ? 0 : 1,
        mulDiv: MULDIV_OPS.includes(s.ops) ? 1 : 0,
        reasonable: 0,
        size: Math.max(s.a, s.b, s.c, s.r1, s.result) / 20,
      },
      // number-pad: the template's prompt tells the story (it fixes ops and context).
      widget:
        t.format === 'number-pad'
          ? {
              format: 'number-pad',
              // An abstract story pad that says its three numbers draws them (#239, MDA.20.t4):
              // the two-step bar, its two "?" never filled.
              stimulus:
                t.tier === 'abstract' &&
                promptSays(t, 'a') &&
                promptSays(t, 'b') &&
                promptSays(t, 'c')
                  ? bar
                  : picture,
              blanks: [{ id: 'x', maxDigits: digits }],
              unit: null,
            }
          : {
              format: 'story-problem',
              context,
              scene: picture,
              lines: twoStepLines(s, context, unit),
              situation: 'two-step',
              steps: 2,
              workspace: 'none',
              blanks: [{ id: 'x', maxDigits: digits }],
              showText: true,
            },
      answer: { kind: 'number', value: s.result },
      overlay: bar,
    });
  },
  solution(out): LessonStep[] {
    const s = twoStep(out.params);
    const w = out.widget;
    const [op1, op2] = [s.ops[0] as string, s.ops[1] as string];
    const barParts = (x: number, op: string, y: number, n: number): number[] =>
      op === '+'
        ? [x, y]
        : op === '-'
          ? [y, n]
          : op === '×'
            ? Array.from({ length: x }, () => y)
            : Array.from({ length: y }, () => n);
    const steps = [
      stepLine(s.a, op1, s.b, s.r1, barParts(s.a, op1, s.b, s.r1)),
      stepLine(s.r1, op2, s.c, s.result, barParts(s.r1, op2, s.c, s.result)),
    ];
    // MDA.20: is the answer reasonable? Hold it against the first step's result.
    if (MULDIV_OPS.includes(s.ops)) {
      steps.push(
        op2 === '÷'
          ? say('gen.story.twostep.check-share', { n: s.result, y: s.c, m: s.r1 })
          : say(op2 === '+' ? 'gen.story.twostep.check-more' : 'gen.story.twostep.check-less', {
              n: s.result,
              m: s.r1,
            }),
      );
    }
    if (w.format === 'number-pad') {
      // The pad has no bar to draw on: the lines alone, then the answer typed.
      return [
        ...steps.map((st) => ({ actor: st.actor, say: st.say, vars: st.vars }) as LessonStep),
        say(
          'gen.story.twostep.answer',
          { n: s.result },
          { op: 'type', args: { blank: 'x', value: s.result } },
        ),
      ];
    }
    const lines = w.format === 'story-problem' ? w.lines.length : 1;
    return [
      say('gen.story.twostep.listen', {}, { op: 'highlight-line', args: { index: lines - 1 } }),
      ...steps,
      say('gen.story.twostep.answer', { n: s.result }, { op: 'answer', args: { value: s.result } }),
    ];
  },
};
