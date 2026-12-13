// pv.round (03 §5.6): round `n` to the nearest `place` (10 or 100; PV.08, PV.18), or say which of
// the two benchmarks around it is closer (CMP.12: the same question, asked as "closer to which?").
// Derived: `result`. A number exactly halfway rounds up (45 → 50, 350 → 400); a multiple of
// `place` is never drawn (it would round to itself), nor, with `allowHalfway: false` (CMP.12), the
// number exactly between the benchmarks.
//
// Formats:
//   numeral-pick  `n` as a numeral; three options: the two benchmarks around n (b0 below, b1 above)
//                 and one more `place` away on the far side (47: 40, 50, 30). Rounding down by
//                 habit (MC.round-down-always) picks b0; for a hundred, the third option is n
//                 rounded to the ten instead when that is another number (347: 300, 400, 350;
//                 MC.round-wrong-place)
//   number-pad    `n` as a numeral, or (number-line representation) marked on the stretch of line
//                 from b0 to b1 with ticks a tenth of `place` apart, or (pv-chart, PV.22) in a
//                 place-value chart with the rounding place marked; the rounded number is typed
// #17 slice 7a (PV.22): places 10,000 and 100,000 too; a number that rounds to 1,000,000 or more
// is never drawn (a six-column chart cannot hold it, and no picture of this generator needs it).
//   number-line-place  `place` mode: the child puts the rounded number on a line from b0 − place/2
//                 to b1 + place/2, never past 1,000,000 (ticks a tenth of `place`, labels every half
//                 place), snapping to ticks: a placement within half a tick of `result` (#28: Treasure Beach's dig).
//                 n is named in the prompt, not drawn (the widget has one target).
// The number line with n between the two benchmarks is numberline.place `closer` (03 §5.5).
// Feature values depend on the params only (the learner rebuilds them from params and seed).

import type { LessonStep, ResponseValue } from '@number-island/shared';
import { LINE_MAX_MAGNITUDE } from '../../formats/number-line-place';
import { numberOptionId, optionNumber } from '../../formats/numeral-pick';
import { digitCount } from '../../formats/types';
import { correctFromAnswer, finish, type PartialOutput, pickVars, sampleAll } from '../common';
import { linePicture, numberLineAnswer } from '../numberline/line';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';
import { roundParts, roundTo } from './round-model';

const PLACES = new Set([10, 100, 1000, 10_000, 100_000]);
/** No rounded result reaches a million (#17 slice 7a, PV.22). */
export const ROUND_RESULT_MAX = 999_999;

const say = (
  key: string,
  vars: Record<string, number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

/** The three numeral-pick values: the result, the other benchmark and a third (see the header). */
export function roundOptions(p: Record<string, unknown>): number[] {
  const { n, place, b0, b1, result } = roundParts(p);
  const other = result === b1 ? b0 : b1;
  const toTen = place >= 100 ? roundTo(n, place / 10) : null;
  const far = result === b1 ? (b0 - place >= 0 ? b0 - place : b1 + place) : b1 + place;
  const third = toTen !== null && toTen !== b0 && toTen !== b1 ? toTen : far;
  return [result, other, third];
}

export const pvRound: GeneratorDef = {
  id: 'pv.round',
  formats: ['numeral-pick', 'number-pad', 'number-line-place'],
  params: {
    n: { type: 'int', default: { kind: 'int', min: 11, max: 99 }, doc: 'the number to round' },
    place: {
      type: 'int',
      default: { kind: 'const', value: 10 },
      doc: 'round to the nearest 10, 100, 1000, 10,000 or 100,000',
    },
    allowHalfway: {
      type: 'bool',
      default: { kind: 'const', value: true },
      doc: 'false: never draw n exactly between the benchmarks (CMP.12 asks "closer to which?", which has no answer there)',
    },
  },
  derived: ['result'],
  features: {
    'place.hundred': { weight: 0.4, doc: 'rounding to the nearest hundred' },
    'place.big': { weight: 0.6, doc: 'rounding to the nearest thousand or more' },
    halfway: { weight: 0.6, doc: 'n is exactly halfway between the benchmarks (it rounds up)' },
    crossesUp: { weight: 0.6, doc: 'n rounds up to the next ten (hundred)' },
  },
  narration: [
    'gen.pv.round.between',
    'gen.pv.round.middle',
    'gen.pv.round.closer',
    'gen.pv.round.half-up',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive: (p) => ({ result: roundParts(p).result }),
  accepts(p, t) {
    const { n, place, mid, result } = roundParts(p);
    if (!PLACES.has(place) || !Number.isInteger(n)) return false;
    if (p.allowHalfway === false && n === mid) return false;
    if (result > ROUND_RESULT_MAX) return false;
    // A big-number item rounds at a place n has (45,000 to the nearest hundred thousand is 0, and
    // its chart would have no column to mark).
    if (t.groupThousands === true && n < place) return false;
    // The placement snaps to ticks a tenth of the place apart and accepts half a tick: n within
    // that of the answer (301 → 300) would land on it, so placing n itself would score.
    if (t.format === 'number-line-place' && Math.abs(n - result) <= place / 20) return false;
    // A multiple of the place rounds to itself; there is nothing to decide.
    return n > 0 && n % place !== 0;
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t, rng } = ctx;
    const parts = roundParts(params);
    const { n, place, b0, b1, mid, result } = parts;
    const math = {
      'place.hundred': place === 100 ? 1 : 0,
      'place.big': place >= 1000 ? 1 : 0,
      halfway: n === mid ? 1 : 0,
      crossesUp: result === b1 ? 1 : 0,
    };
    const vars = pickVars(t, { n, place, b0, b1 });
    const numeral = {
      kind: 'expression' as const,
      expr: { tokens: [{ t: 'num' as const, v: n }] },
    };
    let p: PartialOutput;
    switch (t.format) {
      case 'numeral-pick': {
        const values = rng.fork('layout').shuffle(roundOptions(params));
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'numeral-pick',
            stimulus: numeral,
            options: values.map((v) => ({ id: numberOptionId(v), label: String(v) })),
            layout: 'row',
          },
          answer: { kind: 'choice', id: numberOptionId(result) },
        };
        break;
      }
      case 'number-pad':
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'number-pad',
            // The number-line representation draws the stretch from b0 to b1 (both labelled),
            // with ticks a tenth of the place apart and n marked.
            stimulus:
              t.representation === 'number-line'
                ? linePicture({ min: b0, max: b1, ticksEvery: place / 10, labelsEvery: place }, [
                    { at: n, label: true },
                  ])
                : t.representation === 'pv-chart'
                  ? {
                      kind: 'pv-chart',
                      places: digitCount(n),
                      rows: [n],
                      mark: Math.round(Math.log10(place)),
                    }
                  : numeral,
            // One digit to spare, so the box size never hints the answer.
            blanks: [{ id: 'r', maxDigits: digitCount(b1) + 1 }],
            unit: null,
          },
          answer: { kind: 'number', value: result },
        };
        break;
      case 'number-line-place': {
        // Both benchmarks with half a place beyond them: 20 ticks (47: 35 … 55, labels 35, 40, 45,
        // 50, 55). Snapping to ticks, the tolerance is half a tick, so n itself is never accepted.
        // A line never runs past LINE_MAX_MAGNITUDE: when b1 is 1,000,000 (PV.22, 900,001–949,999
        // to the nearest 100,000) it ends there, at the benchmark, and starts a fifth of a place
        // below b0 (880,000 … 1,000,000, 12 ticks), with numerals at the two benchmarks only. The
        // wide "1,000,000" at the end narrows the line: numerals every half place, or a longer
        // stretch below b0, would be thinned to 1,000,000 alone, leaving 900,000 unlabelled.
        const end = b1 + place / 2;
        const clipped = end > LINE_MAX_MAGNITUDE;
        const widget = {
          format: 'number-line-place' as const,
          min: b0 - (clipped ? place / 5 : place / 2),
          max: clipped ? b1 : end,
          ticksEvery: place / 10,
          labelsEvery: clipped ? place : place / 2,
          target: result,
          mode: 'place' as const,
          snap: 'tick' as const,
          vertical: false,
          valueScale: 1 as const,
          // The target is the answer: the flag must not carry it (#28 R1).
          hideTarget: true as const,
        };
        p = { params, vars, math, widget, answer: numberLineAnswer(widget) };
        break;
      }
      default:
        throw new Error(`pv.round cannot build ${t.format}`);
    }
    return finish(pvRound, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    return correctFromAnswer(out.answer);
  },
  solution(out): LessonStep[] {
    const { n, b0, b1, mid, result } = roundParts(out.params);
    const w = out.widget;
    const action: LessonStep['action'] =
      w.format === 'numeral-pick'
        ? { op: 'tap', args: { id: numberOptionId(result) } }
        : w.format === 'number-line-place'
          ? { op: 'drop', args: { at: result } }
          : { op: 'type', args: { blank: 'r', value: result } };
    const id = out.answer.kind === 'choice' ? out.answer.id : null;
    const v = id !== null ? (optionNumber(id) ?? result) : result;
    return [
      say('gen.pv.round.between', { n, b0, b1 }),
      say('gen.pv.round.middle', { mid }),
      n === mid
        ? say('gen.pv.round.half-up', { n, v }, action)
        : say('gen.pv.round.closer', { n, v }, action),
    ];
  },
};
