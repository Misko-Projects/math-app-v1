// story.muldiv (03 §5.6, #17 slice 6f): measurement and area stories with × and ÷ (MUL.23).
// Formats: number-pad (the template's prompt tells the story beside its picture) and
// story-problem (the story in `lines`, no picture: the abstract tier).
//
// Situations, with `a` and `b` the two factors (each 2–10, different, product at most 100):
// - `area/side`: a garden (feet) or a floor (meters) of area a × b, one side a long: how long is
//   the other side? (b). The picture is the rectangle drawn to its numbers' proportions, the
//   longer side across, each side labelled with its unit, the asked side "?" (`area-model`).
// - `measure/size`: a ribbon a × b centimeters long cut into a equal pieces: how long is each? (b).
//   The picture is a bar of a equal "?" parts under the whole (a ≤ 6).
// - `measure/product`: a ribbons, each b centimeters long: how long all together? (a × b). The
//   picture is a bar of a equal parts of b, the whole "?".
// The answer is never a told number, a part count or a part size the picture shows.

import type { LessonStep, ParamValues, SituationType, StimulusSpec } from '@number-island/shared';
import { asNum, asStr, correctFromAnswer, finish, pickVars, sampleAll } from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput, ParamDecl } from '../types';

export const MULDIV_SITUATIONS = ['area/side', 'measure/size', 'measure/product'] as const;
export type MulDivSituation = (typeof MULDIV_SITUATIONS)[number];
/** Each factor of a measurement or area story is 2 to this. */
export const MULDIV_FACTOR_MAX = 10;
/** The product a story tells or asks is at most this. */
export const MULDIV_PRODUCT_MAX = 100;
/** A measurement bar shows at most this many equal parts. */
export const MULDIV_PARTS_MAX = 6;

export interface MulDivStory {
  situation: MulDivSituation;
  a: number;
  b: number;
  product: number;
  /** The two numbers the story tells, in telling order. */
  told: [number, number];
  result: number;
  unit: 'ft' | 'm' | 'cm';
}

const asSituation = (v: unknown): MulDivSituation =>
  (MULDIV_SITUATIONS as readonly unknown[]).includes(v) ? (v as MulDivSituation) : 'area/side';

export function mulDivStory(p: ParamValues): MulDivStory {
  const situation = asSituation(p.situation);
  const a = asNum(p.a);
  const b = asNum(p.b);
  const product = a * b;
  const area = situation === 'area/side';
  const unit = area ? (asStr(p.unit, 'ft') === 'm' ? 'm' : 'ft') : 'cm';
  if (situation === 'measure/product') {
    return { situation, a, b, product, told: [a, b], result: product, unit };
  }
  return { situation, a, b, product, told: [product, a], result: b, unit };
}

function valid(p: ParamValues): boolean {
  if (!(MULDIV_SITUATIONS as readonly unknown[]).includes(p.situation)) return false;
  const s = mulDivStory(p);
  for (const v of [s.a, s.b]) {
    if (!Number.isInteger(v) || v < 2 || v > MULDIV_FACTOR_MAX) return false;
  }
  if (s.a === s.b || s.product > MULDIV_PRODUCT_MAX) return false;
  if (s.situation !== 'area/side' && s.a > MULDIV_PARTS_MAX) return false;
  const unit = asStr(p.unit, s.situation === 'area/side' ? 'ft' : 'cm');
  if (s.situation === 'area/side' ? unit !== 'ft' && unit !== 'm' : unit !== 'cm') return false;
  return !s.told.includes(s.result);
}

const PARAMS: Record<string, ParamDecl> = {
  situation: {
    type: 'string',
    values: [...MULDIV_SITUATIONS],
    default: { kind: 'const', value: 'area/side' },
    doc: 'area/side (a garden or floor), measure/size (a ribbon cut into equal pieces), measure/product (equal ribbons end to end)',
  },
  a: {
    type: 'int',
    default: { kind: 'int', min: 2, max: 6 },
    doc: 'the told side (area) or the number of pieces (measure)',
  },
  b: {
    type: 'int',
    default: { kind: 'int', min: 2, max: 10 },
    doc: 'the other side (area) or the length of each piece (measure)',
  },
  unit: {
    type: 'string',
    values: ['ft', 'm', 'cm'],
    default: { kind: 'const', value: 'ft' },
    doc: 'area/side: ft (a garden) or m (a floor); measure: cm',
  },
};

/** The picture beside a number-pad story, by the template's representation. */
export function mulDivPicture(s: MulDivStory, rep: string): StimulusSpec {
  if (rep === 'area-model' && s.situation === 'area/side') {
    // The longer side across; the told side a, the asked side b.
    const aAcross = s.a >= s.b;
    return {
      kind: 'area-model',
      w: aAcross ? s.a : s.b,
      h: aAcross ? s.b : s.a,
      unknown: aAcross ? 'h' : 'w',
      unit: s.unit === 'm' ? 'm' : 'ft',
    };
  }
  if (rep === 'bar-model' && s.situation !== 'area/side') {
    return s.situation === 'measure/size'
      ? {
          kind: 'bar-model',
          parts: Array.from({ length: s.a }, () => '?' as const),
          whole: s.product,
        }
      : { kind: 'bar-model', parts: Array.from({ length: s.a }, () => s.b), whole: '?' };
  }
  return { kind: 'none' };
}

type Line = { key: string; vars: Record<string, string | number> };

/** The story in lines: what is told, then the question. */
export function mulDivLines(s: MulDivStory): Line[] {
  const L = (key: string, vars: Record<string, string | number> = {}): Line => ({
    key,
    vars: { who: '@resident', ...vars },
  });
  switch (s.situation) {
    case 'area/side': {
      const place = s.unit === 'm' ? 'm' : 'ft';
      return [
        L(`p.story.area.${place}.has`, { r: s.product }),
        L(`p.story.area.${place}.side`, { a: s.a }),
        L(`p.story.area.${place}.q`),
      ];
    }
    case 'measure/size':
      return [
        L('p.story.ribbon.has', { r: s.product }),
        L('p.story.ribbon.cut', { a: s.a }),
        L('p.story.ribbon.q-each'),
      ];
    case 'measure/product':
      return [L('p.story.ribbon.pieces', { a: s.a, b: s.b }), L('p.story.ribbon.q-all')];
  }
}

const say = (key: string, vars: Record<string, string | number>, action?: LessonStep['action']) =>
  (action
    ? { actor: 'demo', say: key, vars, action }
    : { actor: 'demo', say: key, vars }) as LessonStep;

/** The answer box's digits, the same for every draw (never the answer's length). */
export const MULDIV_BOX_DIGITS = 3;

export const storyMuldiv: GeneratorDef = {
  id: 'story.muldiv',
  formats: ['story-problem', 'number-pad'],
  params: PARAMS,
  derived: ['result'],
  features: {
    product: { weight: 0.2, doc: 'the product, per 10' },
    'factor.over5': { weight: 0.3, doc: 'a factor is over 5' },
  },
  narration: [
    'p.story.area.ft.has',
    'p.story.area.ft.side',
    'p.story.area.ft.q',
    'p.story.area.m.has',
    'p.story.area.m.side',
    'p.story.area.m.q',
    'p.story.ribbon.has',
    'p.story.ribbon.cut',
    'p.story.ribbon.q-each',
    'p.story.ribbon.pieces',
    'p.story.ribbon.q-all',
    'gen.story.muldiv.divide',
    'gen.story.muldiv.times',
    'gen.story.twostep.answer',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive: (p) => ({ result: mulDivStory(p).result }),
  accepts: (p) => valid(p),
  exampleCorrect: (out) => correctFromAnswer(out.answer),
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    if (!valid(params)) throw new RangeError('story.muldiv: invalid story');
    const s = mulDivStory(params);
    const vars = pickVars(t, { who: '@resident', a: s.a, r: s.product, b: s.b });
    const math = { product: s.product / 10, 'factor.over5': Math.max(s.a, s.b) > 5 ? 1 : 0 };
    // Room for any whole number to 999, never the answer's own length: a copied told number (60
    // for a side of 6) is typed whole and marked wrong, not cut to the answer (review R1).
    const blanks = [{ id: 'x', maxDigits: MULDIV_BOX_DIGITS }];
    if (t.format === 'number-pad') {
      const picture = mulDivPicture(s, t.representation ?? 'symbols');
      return finish(storyMuldiv, ctx, {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          stimulus: t.tier === 'abstract' ? { kind: 'none' } : picture,
          blanks,
          unit: s.unit,
        },
        answer: { kind: 'number', value: s.result },
        ...(picture.kind !== 'none' ? { overlay: picture } : {}),
      });
    }
    const situation: SituationType = s.situation;
    return finish(storyMuldiv, ctx, {
      params,
      vars,
      math,
      widget: {
        format: 'story-problem',
        context: s.situation === 'area/side' ? 'garden-rows' : 'market-stall',
        scene: { kind: 'none' },
        lines: mulDivLines(s),
        situation,
        steps: 1,
        workspace: 'none',
        blanks,
        showText: true,
      },
      answer: { kind: 'number', value: s.result },
    });
  },
  solution(out): LessonStep[] {
    const s = mulDivStory(out.params);
    const action: LessonStep['action'] =
      out.widget.format === 'number-pad'
        ? { op: 'type', args: { blank: 'x', value: s.result } }
        : { op: 'answer', args: { value: s.result } };
    const step =
      s.situation === 'measure/product'
        ? say('gen.story.muldiv.times', { x: s.a, y: s.b, n: s.result })
        : say('gen.story.muldiv.divide', { x: s.product, y: s.a, n: s.result });
    return [step, say('gen.story.twostep.answer', { n: s.result }, action)];
  },
};
