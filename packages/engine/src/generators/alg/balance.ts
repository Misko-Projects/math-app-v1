// alg.balance (03 §5.6): balance riddles with two kinds of things (PUZ.05, #17 slice 6h).
// A clue tells that 1 `heavy` (a crab) weighs the same as `k` `unit`s (shells); the question asks
// how many units weigh the same as `m` heavies and `n` loose units. A crab is some shells, never
// the reverse. The answer m·k + n is a whole number of shells, and only that number balances.
// - balance `fill-blank`: the clue balance stands level over the question; the question's left
//   pan holds m crabs + n shells, its right pan a box of shells (`of`). Riddle bounds (02 K20):
//   1 to 4 things on a clue pan, at most 3 on a question pan.
// - number-pad: the riddle in words (the template's prompt tells k, m and n); one answer box. The
//   picture (#239) is the same two balances as a `balance` stimulus: the clue, and the question
//   pan beside "?".
// Bounds: k 2–4, m 1–2, n 1–2, m + n ≤ 3, so the answer is 3–9. Because k ≥ 2 and n ≥ 1, the
// answer is never the count of things on the pan (m + n), never the clue's number (k) and never
// the swapped crabs alone (m·k): each of those is a misconception's answer (03 §7.2).

import type { LessonStep, ResponseValue } from '@number-island/shared';
import {
  asNum,
  correctFromAnswer,
  finish,
  type PartialOutput,
  pickVars,
  promptSays,
  sampleAll,
} from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';

/** The heavier thing and the unit it is weighed in (the clue: 1 heavy = k units). */
export const RIDDLE_HEAVY = 'crab';
export const RIDDLE_UNIT = 'shell';
export const RIDDLE_K = [2, 4] as const;
export const RIDDLE_M = [1, 2] as const;
export const RIDDLE_N = [1, 2] as const;
/** The most things on the question's left pan (02 K20 RIDDLE_PAN_OBJECTS_MAX). */
export const RIDDLE_THINGS_MAX = 3;

export interface Riddle {
  k: number;
  m: number;
  n: number;
}

/** The riddle the params draw, or null when they are out of bounds. */
export function riddleOf(p: Record<string, unknown>): Riddle | null {
  const k = asNum(p.k as number);
  const m = asNum(p.m as number);
  const n = asNum(p.n as number);
  const within = (v: number, [lo, hi]: readonly [number, number]) =>
    Number.isInteger(v) && v >= lo && v <= hi;
  if (!within(k, RIDDLE_K) || !within(m, RIDDLE_M) || !within(n, RIDDLE_N)) return null;
  if (m + n > RIDDLE_THINGS_MAX) return null;
  return { k, m, n };
}

/** How many units the question's pan weighs: the answer. */
export const riddleAnswer = (r: Riddle) => r.m * r.k + r.n;

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

export const algBalance: GeneratorDef = {
  id: 'alg.balance',
  formats: ['balance', 'number-pad'],
  params: {
    k: {
      type: 'int',
      default: { kind: 'int', min: 2, max: 4 },
      doc: 'the clue: 1 crab weighs the same as k shells (2–4)',
    },
    m: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 2 },
      doc: 'crabs on the question pan (1–2)',
    },
    n: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 2 },
      doc: 'loose shells on the question pan (1–2; m + n ≤ 3)',
    },
  },
  derived: ['answer'],
  features: {
    'k.over2': { weight: 0.3, doc: 'a crab weighs 3 or 4 shells (k > 2)' },
    'crabs.two': { weight: 0.4, doc: 'two crabs to swap (m = 2)' },
    'loose.two': { weight: 0.2, doc: 'two loose shells to add on (n = 2)' },
  },
  narration: ['gen.alg.balance.clue', 'gen.alg.balance.swap', 'gen.alg.balance.answer'],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive(p) {
    const r = riddleOf(p);
    return { answer: r ? riddleAnswer(r) : 0 };
  },
  accepts: (p) => riddleOf(p) !== null,
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const r = riddleOf(params);
    if (!r) throw new RangeError('alg.balance: k 2–4, m 1–2, n 1–2 and m + n ≤ 3');
    const { k, m, n } = r;
    const answer = riddleAnswer(r);
    const vars = pickVars(t, { k, m, n, heavy: RIDDLE_HEAVY, unit: RIDDLE_UNIT });
    const math: Record<string, number> = {
      'k.over2': k > 2 ? 1 : 0,
      'crabs.two': m === 2 ? 1 : 0,
      'loose.two': n === 2 ? 1 : 0,
    };
    let p: PartialOutput;
    if (t.format === 'number-pad') {
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          // The riddle as two balances (#239), drawn when the bound prompt says it: the clue,
          // level, and the question pan beside "?". Never the answer.
          stimulus:
            promptSays(t, 'k') && promptSays(t, 'm') && promptSays(t, 'n')
              ? {
                  kind: 'balance',
                  heavy: RIDDLE_HEAVY,
                  light: RIDDLE_UNIT,
                  per: k,
                  pan: { heavy: m, light: n },
                }
              : { kind: 'none' },
          // Two digits always (the answer reaches 10), so a box never gives away its length.
          blanks: [{ id: 'x', maxDigits: 2 }],
        },
        answer: { kind: 'number', value: answer },
      };
    } else {
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'balance',
          left: {
            terms: [
              { object: RIDDLE_HEAVY, count: m },
              { op: '+' },
              { object: RIDDLE_UNIT, count: n },
            ],
          },
          right: { terms: [{ blank: 'x', of: RIDDLE_UNIT }] },
          mode: 'fill-blank',
          objectWeights: { [RIDDLE_HEAVY]: k, [RIDDLE_UNIT]: 1 },
          showTilt: false,
          clue: {
            left: { terms: [{ object: RIDDLE_HEAVY, count: 1 }] },
            right: { terms: [{ object: RIDDLE_UNIT, count: k }] },
          },
        },
        answer: { kind: 'number', value: answer },
      };
    }
    return finish(algBalance, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    return correctFromAnswer(out.answer);
  },
  solution(out): LessonStep[] {
    const r = riddleOf(out.params);
    if (!r) return [];
    const { k, m, n } = r;
    const swapped = m * k;
    const answer = riddleAnswer(r);
    const words = { heavy: RIDDLE_HEAVY, unit: RIDDLE_UNIT };
    const pad = out.widget.format === 'number-pad';
    return [
      say('gen.alg.balance.clue', { ...words, k }),
      say(
        'gen.alg.balance.swap',
        { ...words, m, s: swapped },
        pad ? undefined : { op: 'highlight-side', args: { side: 'left' } },
      ),
      say(
        'gen.alg.balance.answer',
        { ...words, s: swapped, n, a: answer },
        pad
          ? { op: 'type', args: { blank: 'x', value: answer } }
          : { op: 'answer', args: { value: answer } },
      ),
    ];
  },
};
