// mul.multidigit (03 §5.6; #17 slice 7b: MUL.19, MUL.20): b × a with a 11–9,999 and b 2–9, worked
// by place: a is split into its non-zero place parts (2,036 → 2,000, 30, 6), each part is
// multiplied by b (the partial products) and the partials are added. Derived: `result` = a × b.
// Formats:
// - number-pad: type the product. The `area-model` representation draws the split rectangle
//   (02 K22): b down, the parts across; a two-digit a is drawn to scale (stitched unit ticks),
//   which needs every part to be at least a sixth of a (TO_SCALE: its thinnest part stays at
//   least 64 px at 960 × 600), and 3–4 digits are drawn schematic (not to scale, said so). The
//   `base-ten` representation shows ONE group of a as rods and ones ("4 groups like this"), never
//   the product. `steps: true` (symbols) writes the split and asks each partial, then the total:
//   b × a = b × T + b × O = [p0] + [p1] = [x] (two parts only).
// - expanded-form `fill` (`method: partial`): b × a = p0 + p1 + … with one partial product a blank
//   (`blank`, its index among the parts); a has at least two non-zero places.
// Hint pictures (level 3) are the split rectangle with at most one product written in, never an
// asked one: none when every partial is asked (steps), the last part for a product, and a part
// other than the blank's for a fill.
// No area-tiles or array-build template (03 As built, #17 slice 7b): a worked area-tiles region is
// at most 10 squares across (12 at grade 1 up) at 960 × 600, and an array board 10 × 10, so a
// two-digit factor does not fit either.

import type {
  ExpressionToken,
  LessonStep,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import { hasInternalZero } from '../../formats/place-value';
import { asNum, correctFromAnswer, finish, pickVars, sampleAll } from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';

export const MULTI_A_MIN = 11;
export const MULTI_A_MAX = 9999;
export const MULTI_B_MIN = 2;
export const MULTI_B_MAX = 9;
/** Typed boxes: three digits for a two-digit a (≤ 891), five for four digits (≤ 89,991). */
const boxDigits = (a: number): number => (a < 100 ? 3 : 5);

/** The non-zero place parts of a, largest first (2,036 → 2,000, 30, 6). */
export function placeParts(a: number): number[] {
  const out: number[] = [];
  const s = String(a);
  for (const [i, ch] of [...s].entries()) {
    const d = Number(ch);
    if (d > 0) out.push(d * 10 ** (s.length - 1 - i));
  }
  return out;
}

/**
 * Whether a two-digit a is drawn to scale: every part at least a sixth of a (the ones digit at
 * least a sixth of a: 12–19, 24–29, 36–39, 48, 49), so the thinnest part is at least 64 px in
 * the number pad's 440 px picture box at 960 × 600.
 */
export function toScale(a: number): boolean {
  return a >= 11 && a <= 99 && placeParts(a).every((p) => p * 6 >= a);
}

/**
 * The split rectangle of b × a, with the parts at `written` showing their products and the part
 * at `asked` (the one a hint is about) marked "?".
 */
export function splitPicture(
  a: number,
  b: number,
  written: number[] = [],
  asked?: number,
): StimulusSpec {
  return {
    kind: 'area-model',
    w: a,
    h: b,
    unknown: 'area',
    unit: 'none',
    split: {
      parts: placeParts(a),
      scale: a < 100 ? 'true' : 'schematic',
      ...(written.length > 0 ? { written } : {}),
      ...(asked !== undefined ? { asked } : {}),
    },
  };
}

const num = (v: number): ExpressionToken => ({ t: 'num', v });
const times: ExpressionToken = { t: 'op', v: '×' };
const plus: ExpressionToken = { t: 'op', v: '+' };
const eq: ExpressionToken = { t: 'rel', v: '=' };
const blank = (id: string): ExpressionToken => ({ t: 'blank', id });

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

/** "30 + 7", "2,000 + 30 + 6": the parts as one narration value (spoken like a sum). */
const partsText = (parts: number[]): string =>
  parts.map((p) => p.toLocaleString('en-US')).join(' + ');

export const mulMultidigit: GeneratorDef = {
  id: 'mul.multidigit',
  formats: ['number-pad', 'expanded-form'],
  params: {
    a: {
      type: 'int',
      default: { kind: 'int', min: MULTI_A_MIN, max: 99 },
      doc: 'the many-digit factor, 11–9,999 (never a multiple of ten under 100: that is MUL.11)',
    },
    b: {
      type: 'int',
      default: { kind: 'int', min: MULTI_B_MIN, max: MULTI_B_MAX },
      doc: 'the one-digit factor, 2–9',
    },
    method: {
      type: 'string',
      values: ['area', 'partial'],
      default: { kind: 'const', value: 'area' },
      doc: 'area: the product (number-pad, with the split rectangle as its picture); partial: one partial product (expanded-form fill)',
    },
    steps: {
      type: 'bool',
      default: { kind: 'const', value: false },
      doc: 'number-pad, two parts: write the split and ask each partial product, then the total',
    },
    blank: {
      type: 'int',
      default: { kind: 'int', min: 0, max: 3 },
      doc: 'expanded-form fill: the index of the partial product left blank (among the parts)',
    },
  },
  derived: ['result'],
  features: {
    digits: { weight: 0.7, doc: 'digits of a − 2' },
    regroups: { weight: 0.4, doc: 'some part times b is 10 or more of its place' },
    'zero.internal': { weight: 0.4, doc: 'a has a zero inside (2,036)' },
  },
  narration: [
    'gen.mul.multidigit.split',
    'gen.mul.multidigit.part',
    'gen.mul.multidigit.add',
    'gen.mul.multidigit.missing',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive(p) {
    return { result: asNum(p.a) * asNum(p.b) };
  },
  accepts(p, t) {
    const a = asNum(p.a);
    const b = asNum(p.b);
    if (a < MULTI_A_MIN || a > MULTI_A_MAX || b < MULTI_B_MIN || b > MULTI_B_MAX) return false;
    const parts = placeParts(a);
    // One part is a multiple of ten or a fact (MUL.11, MUL.13): nothing to split.
    if (parts.length < 2) return false;
    // `method` names what the format asks (area: the product, partial: one partial product).
    if (t.format === 'expanded-form') return asNum(p.blank) < parts.length;
    if (t.format !== 'number-pad') return false;
    if (p.steps === true && (parts.length !== 2 || a > 99)) return false;
    const rep = t.representation ?? 'symbols';
    if (rep === 'area-model') return a > 99 || toScale(a);
    if (rep === 'base-ten') return a <= 99;
    return true;
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template } = ctx;
    const a = asNum(params.a);
    const b = asNum(params.b);
    const parts = placeParts(a);
    const partials = parts.map((x) => x * b);
    const result = a * b;
    const rep = template.representation ?? 'symbols';
    const s = String(a);
    const vars = pickVars(template, { a, b });
    const math = {
      digits: s.length - 2,
      regroups: [...s].some((d) => Number(d) * b >= 10) ? 1 : 0,
      'zero.internal': hasInternalZero(a) ? 1 : 0,
    };
    // The hint picture: drawn only where the question's own picture kind fits (to scale for a
    // two-digit a within TO_SCALE, schematic for 3–4 digits).
    const pictureOk = a > 99 || toScale(a);
    if (template.format === 'expanded-form') {
      const k = asNum(params.blank);
      const tokens: ExpressionToken[] = [num(b), times, num(a), eq];
      partials.forEach((x, i) => {
        if (i > 0) tokens.push(plus);
        tokens.push(i === k ? blank('x') : num(x));
      });
      return finish(mulMultidigit, ctx, {
        params,
        vars,
        math,
        widget: {
          format: 'expanded-form',
          target: result,
          mode: 'fill',
          expression: { tokens },
          unusualOrder: false,
        },
        answer: { kind: 'number', value: partials[k] as number },
        // The asked part is marked "?": the card says "find the missing part" (evidence R1).
        ...(pictureOk ? { overlay: splitPicture(a, b, [k === 0 ? 1 : 0], k) } : {}),
      });
    }
    const steps = params.steps === true;
    let tokens: ExpressionToken[];
    let blanks: { id: string; maxDigits: number }[];
    if (steps) {
      const [T, O] = parts as [number, number];
      tokens = [
        num(b),
        times,
        num(a),
        eq,
        num(b),
        times,
        num(T),
        plus,
        num(b),
        times,
        num(O),
        eq,
        blank('p0'),
        plus,
        blank('p1'),
        eq,
        blank('x'),
      ];
      blanks = ['p0', 'p1', 'x'].map((id) => ({ id, maxDigits: 3 }));
    } else {
      tokens = [num(b), times, num(a), eq, blank('x')];
      blanks = [{ id: 'x', maxDigits: boxDigits(a) }];
    }
    const stimulus: StimulusSpec =
      rep === 'area-model'
        ? splitPicture(a, b)
        : rep === 'base-ten'
          ? { kind: 'base-ten', hundreds: 0, tens: Math.floor(a / 10), ones: a % 10 }
          : { kind: 'none' };
    // Every partial is asked in steps: the hint picture writes none of them.
    const overlay = pictureOk ? splitPicture(a, b, steps ? [] : [parts.length - 1]) : undefined;
    return finish(mulMultidigit, ctx, {
      params,
      vars,
      math,
      widget: { format: 'number-pad', stimulus, expression: { tokens }, blanks, unit: null },
      answer: steps
        ? { kind: 'numbers', values: [...partials, result], ordered: true }
        : { kind: 'number', value: result },
      ...(overlay ? { overlay } : {}),
    });
  },
  exampleCorrect(out): ResponseValue {
    return correctFromAnswer(out.answer);
  },
  solution(out): LessonStep[] {
    const w = out.widget;
    const a = asNum(out.params.a);
    const b = asNum(out.params.b);
    const parts = placeParts(a);
    const partials = parts.map((x) => x * b);
    const result = a * b;
    const split = say('gen.mul.multidigit.split', { a, parts: partsText(parts) });
    const partStep = (i: number, action?: LessonStep['action']) =>
      say(
        'gen.mul.multidigit.part',
        { b, part: parts[i] as number, product: partials[i] as number },
        action,
      );
    const sum = partials.map((x) => x.toLocaleString('en-US')).join(' + ');
    if (w.format === 'expanded-form') {
      // The asked part last, so the worked-step hint (the first steps) never types it.
      const k = asNum(out.params.blank);
      const others = parts.flatMap((_, i) => (i === k ? [] : [partStep(i)]));
      return [
        split,
        ...others,
        say('gen.mul.multidigit.missing', { b, part: parts[k] as number }),
        partStep(k, { op: 'answer', args: { value: partials[k] as number } }),
      ];
    }
    const ids = w.format === 'number-pad' ? w.blanks.map((bl) => bl.id) : [];
    if (ids.length === 3) {
      return [
        split,
        partStep(0, { op: 'type', args: { blank: 'p0', value: partials[0] as number } }),
        partStep(1, { op: 'type', args: { blank: 'p1', value: partials[1] as number } }),
        say(
          'gen.mul.multidigit.add',
          { sum, result },
          { op: 'type', args: { blank: 'x', value: result } },
        ),
      ];
    }
    return [
      split,
      ...parts.map((_, i) => partStep(i)),
      say(
        'gen.mul.multidigit.add',
        { sum, result },
        { op: 'type', args: { blank: 'x', value: result } },
      ),
    ];
  },
};
