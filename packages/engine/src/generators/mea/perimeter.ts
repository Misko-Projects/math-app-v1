// mea.perimeter (03 §5.6; K02 slice 6a, #17): the distance around a shape (MEA.06, MEA.11,
// MEA.14). Derived: `result` (the asked value), `ask` ('perimeter', 'side' or 'area'), `area` and
// `perimeter` of the shape the item asks about (0 when it has no area in squares, a `poly`), for
// MC.area-perimeter-swap, and `h2` (compare: the second rectangle's other side).
// - The shape: `rect` (`w` × `h`), `L` (the w × h box with an `nw` × `nh` notch cut from its
//   bottom right corner: sides [w, h − nh, nw, nh, w − nw, h], perimeter-walk's order), or `poly`
//   (`n` sides `s1`…`sn`, a convex shape drawn on a circle).
// - perimeter-walk, by `mode`: `total` (every side labelled; type the distance around; `grid`
//   draws the unit grid under a rect or L), `missing-side` (a `poly`, side `missing` shown as "?",
//   the perimeter told; only the perimeter gives it, unlike a rectangle's or an L's side), and
//   `design` (MEA.14: build a rectangle on the grid that is not the `w` × `h` one but keeps its
//   `keep`: 'area' (squares inside) or 'perimeter' (distance around); a turned rectangle is the
//   same one, rect.perimeterArea).
// - number-pad (the rectangle named in the prompt): `total` (w × h: how far around),
//   `missing-side` (the perimeter and the side `w` told: how long is the side next to it, `h`),
//   `compare` (MEA.14: the `w` × `h` and the `w2` × `h2` rectangles keep the same area or
//   perimeter; ask the other measure of the w2 × h2 one). The picture (#239), only when the bound
//   prompt says the sides: the asked rectangle (`rectangles`, not to scale, no grid) with its
//   sides labelled and "?" where the question is: around it (total, compare by area), inside it
//   (compare by perimeter), or on the side next to the told one, with the told distance around.
// Every config is checked against the perimeter-walk model (its domain and the drawn figure's
// size), so a sampled shape the widget cannot draw is never accepted.

import type {
  ItemTemplate,
  LessonStep,
  ParamValues,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import {
  designRectangles,
  PW_DESIGN_SHORT_SIDE_MAX,
  PW_DESIGN_SIDE_MAX,
  PW_SIDE_MAX,
  perimeterWalk,
} from '../../formats/perimeter-walk';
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
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';

const SHAPES = ['rect', 'L', 'poly'] as const;
type Shape = (typeof SHAPES)[number];
const MODES = ['total', 'missing-side', 'design', 'compare'] as const;
type Mode = (typeof MODES)[number];

/** The side lengths a param set draws, clockwise from the top left. */
export function perimeterSides(p: ParamValues): number[] {
  const shape = asStr(p.shape, 'rect') as Shape;
  const w = asNum(p.w);
  const h = asNum(p.h);
  if (shape === 'L') {
    const nw = asNum(p.nw);
    const nh = asNum(p.nh);
    return [w, h - nh, nw, nh, w - nw, h];
  }
  if (shape === 'poly') {
    const n = asNum(p.n, 3);
    return Array.from({ length: n }, (_, i) => asNum(p[`s${i + 1}`]));
  }
  return [w, h, w, h];
}

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** compare: the second rectangle's other side, from what the two keep alike (0: none). */
function secondSide(p: ParamValues): number {
  const w = asNum(p.w);
  const h = asNum(p.h);
  const w2 = asNum(p.w2);
  if (w2 < 1) return 0;
  if (asStr(p.keep, 'area') === 'area') return (w * h) % w2 === 0 ? (w * h) / w2 : 0;
  return w + h - w2;
}

type Derived = { result: number; ask: string; area: number; perimeter: number; h2: number };

/**
 * The number pad's picture (#239): the rectangle the question is about, as the bound prompt says
 * it, never the answer. `total`: w × h, "?" around. `missing-side`: w across, "?" down, the told
 * distance around. `compare`: both rectangles as said, the measure they keep alike on both (the
 * squares inside or the distance around) and "?" for the other on the w2 × h2 one.
 */
function padPicture(t: ItemTemplate, mode: string, p: ParamValues, d: Derived): StimulusSpec {
  const w = asNum(p.w);
  const h = asNum(p.h);
  if (mode === 'total' && promptSays(t, 'w') && promptSays(t, 'h')) {
    return { kind: 'rectangles', rects: [{ w, h }], around: '?' };
  }
  if (mode === 'missing-side' && promptSays(t, 'w') && promptSays(t, 'perimeter')) {
    return { kind: 'rectangles', rects: [{ w, h: '?' }], around: d.perimeter };
  }
  const kept = d.ask === 'area' ? 'perimeter' : 'area';
  if (mode === 'compare' && ['w', 'h', 'w2', 'h2', kept].every((slot) => promptSays(t, slot))) {
    const rects = [
      { w, h },
      { w: asNum(p.w2), h: d.h2 },
    ];
    return d.ask === 'area'
      ? { kind: 'rectangles', rects, around: d.perimeter, area: '?' }
      : { kind: 'rectangles', rects, around: '?', area: d.area };
  }
  return { kind: 'none' };
}

function derived(p: ParamValues): Derived {
  const shape = asStr(p.shape, 'rect') as Shape;
  const mode = asStr(p.mode, 'total') as Mode;
  const w = asNum(p.w);
  const h = asNum(p.h);
  const sides = perimeterSides(p);
  const perimeter = sum(sides);
  const area = shape === 'rect' ? w * h : shape === 'L' ? w * h - asNum(p.nw) * asNum(p.nh) : 0;
  if (mode === 'missing-side') {
    const side = shape === 'poly' ? (sides[asNum(p.missing)] ?? 0) : h;
    return { result: side, ask: 'side', area, perimeter, h2: 0 };
  }
  if (mode === 'design') return { result: 0, ask: 'design', area, perimeter, h2: 0 };
  if (mode === 'compare') {
    const w2 = asNum(p.w2);
    const h2 = secondSide(p);
    const a2 = w2 * h2;
    const p2 = 2 * (w2 + h2);
    const keepArea = asStr(p.keep, 'area') === 'area';
    return keepArea
      ? { result: p2, ask: 'perimeter', area: a2, perimeter: p2, h2 }
      : { result: a2, ask: 'area', area: a2, perimeter: p2, h2 };
  }
  return { result: perimeter, ask: 'perimeter', area, perimeter, h2: 0 };
}

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

/** The perimeter-walk config a param set builds (also used to check it in `accepts`). */
function walkConfig(p: ParamValues) {
  const shape = asStr(p.shape, 'rect') as Shape;
  const mode = asStr(p.mode, 'total') as Mode;
  const sides = perimeterSides(p);
  const w = asNum(p.w);
  const h = asNum(p.h);
  if (mode === 'design') {
    const keepArea = asStr(p.keep, 'area') === 'area';
    return {
      format: 'perimeter-walk' as const,
      polygon: { sides: [w, h, w, h], grid: true, shape: 'rect' as const },
      mode: 'design' as const,
      ...(keepArea ? { area: w * h } : { perimeter: 2 * (w + h) }),
    };
  }
  if (mode === 'missing-side') {
    const gap = asNum(p.missing);
    return {
      format: 'perimeter-walk' as const,
      polygon: {
        sides: sides.map((x, i) => (i === gap ? null : x)),
        grid: false,
        shape,
      },
      mode: 'missing-side' as const,
      perimeter: sum(sides),
    };
  }
  return {
    format: 'perimeter-walk' as const,
    polygon: { sides, grid: shape !== 'poly' && p.grid !== false, shape },
    mode: 'total' as const,
  };
}

export const meaPerimeter: GeneratorDef = {
  id: 'mea.perimeter',
  formats: ['perimeter-walk', 'number-pad'],
  params: {
    shape: {
      type: 'string',
      values: [...SHAPES],
      default: { kind: 'const', value: 'rect' },
      doc: 'rect, L (a notch cut from the bottom right corner) or poly (n sides s1…sn)',
    },
    w: { type: 'int', default: { kind: 'int', min: 2, max: 8 }, doc: 'rect and L: the width' },
    h: { type: 'int', default: { kind: 'int', min: 2, max: 6 }, doc: 'rect and L: the height' },
    nw: { type: 'int', default: { kind: 'int', min: 1, max: 3 }, doc: 'L: the notch width' },
    nh: { type: 'int', default: { kind: 'int', min: 1, max: 3 }, doc: 'L: the notch height' },
    n: { type: 'int', default: { kind: 'int', min: 3, max: 5 }, doc: 'poly: how many sides' },
    s1: { type: 'int', default: { kind: 'int', min: 3, max: 9 }, doc: 'poly: side 1' },
    s2: { type: 'int', default: { kind: 'int', min: 3, max: 9 }, doc: 'poly: side 2' },
    s3: { type: 'int', default: { kind: 'int', min: 3, max: 9 }, doc: 'poly: side 3' },
    s4: { type: 'int', default: { kind: 'int', min: 3, max: 9 }, doc: 'poly: side 4' },
    s5: { type: 'int', default: { kind: 'int', min: 3, max: 9 }, doc: 'poly: side 5' },
    missing: {
      type: 'int',
      default: { kind: 'int', min: 0, max: 4 },
      doc: 'missing-side on perimeter-walk: the index of the side shown as "?"',
    },
    grid: {
      type: 'bool',
      default: { kind: 'const', value: true },
      doc: 'total: the unit grid under a rect or L',
    },
    mode: {
      type: 'string',
      values: [...MODES],
      default: { kind: 'const', value: 'total' },
      doc: 'total, missing-side, design (perimeter-walk) or compare (number-pad)',
    },
    keep: {
      type: 'string',
      values: ['area', 'perimeter'],
      default: { kind: 'const', value: 'area' },
      doc: 'design and compare: what the other rectangle keeps the same',
    },
    w2: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 12 },
      doc: 'compare: the second rectangle’s width',
    },
  },
  derived: ['result', 'ask', 'area', 'perimeter', 'h2'],
  features: { 'around.over20': { weight: 0.2, doc: '1 when the distance around is over 20' } },
  narration: [
    'gen.mea.perimeter.walk',
    'gen.mea.perimeter.add-sides',
    'gen.mea.perimeter.known',
    'gen.mea.perimeter.take-away',
    'gen.mea.perimeter.half',
    'gen.mea.perimeter.design-area',
    'gen.mea.perimeter.design-around',
    'gen.mea.perimeter.inside',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive: (p) => derived(p),
  accepts(p, t) {
    const shape = asStr(p.shape, 'rect') as Shape;
    const mode = asStr(p.mode, 'total') as Mode;
    if (!SHAPES.includes(shape) || !MODES.includes(mode)) return false;
    const sides = perimeterSides(p);
    if (sides.some((x) => !Number.isInteger(x) || x < 1)) return false;
    if (shape === 'L' && (asNum(p.nw) >= asNum(p.w) || asNum(p.nh) >= asNum(p.h))) return false;
    if (t.format === 'perimeter-walk') {
      if (mode === 'compare') return false;
      // A rectangle's or an L's missing side follows from the sides drawn, not the perimeter.
      if (mode === 'missing-side' && shape !== 'poly') return false;
      if (mode === 'missing-side' && !(asNum(p.missing) >= 0 && asNum(p.missing) < sides.length))
        return false;
      // The missing side differs from every side shown: drawn to scale, an equal side (a square,
      // an equal-sided triangle) would give its length away without the perimeter (PR #155).
      if (
        mode === 'missing-side' &&
        sides.some((x, i) => i !== asNum(p.missing) && x === sides[asNum(p.missing)])
      )
        return false;
      if (mode === 'design' && shape !== 'rect') return false;
      // design: the reference fits the build grid too, so it is drawn at the grid's square size.
      if (
        mode === 'design' &&
        (Math.max(asNum(p.w), asNum(p.h)) > PW_DESIGN_SIDE_MAX ||
          Math.min(asNum(p.w), asNum(p.h)) > PW_DESIGN_SHORT_SIDE_MAX)
      )
        return false;
      const c = walkConfig(p);
      if (!perimeterWalk.configSchema.safeParse(c).success) return false;
      // design: at least one other rectangle meets the constraint (12 squares: 1 × 12, 2 × 6).
      if (mode === 'design' && designRectangles(c as never).length === 0) return false;
      return true;
    }
    if (t.format === 'number-pad') {
      if (shape !== 'rect' || mode === 'design') return false;
      const w = asNum(p.w);
      const h = asNum(p.h);
      if (w > PW_SIDE_MAX || h > PW_SIDE_MAX) return false;
      if (mode === 'compare') {
        const w2 = asNum(p.w2);
        const h2 = secondSide(p);
        if (h2 < 1 || h2 > PW_SIDE_MAX) return false;
        // The second rectangle is a different one: not the same, and not the same one turned.
        if ((w2 === w && h2 === h) || (w2 === h && h2 === w)) return false;
      }
      return true;
    }
    return false;
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const mode = asStr(params.mode, 'total') as Mode;
    const d = derived(params);
    const w = asNum(params.w);
    const h = asNum(params.h);
    const vars = pickVars(t, {
      w,
      h,
      w2: asNum(params.w2),
      h2: d.h2,
      perimeter: mode === 'compare' ? 2 * (w + h) : d.perimeter,
      area: w * h,
    });
    const math = { 'around.over20': d.perimeter > 20 ? 1 : 0 };
    let p: PartialOutput;
    if (t.format === 'perimeter-walk') {
      const widget = walkConfig(params);
      const keepArea = asStr(params.keep, 'area') === 'area';
      p = {
        params,
        vars,
        math,
        widget,
        answer:
          mode === 'design'
            ? {
                kind: 'state',
                checker: 'rect.perimeterArea',
                target: {
                  ...(keepArea ? { area: w * h } : { perimeter: 2 * (w + h) }),
                  differentFrom: { w, h },
                },
              }
            : { kind: 'number', value: d.result },
      };
    } else if (t.format === 'number-pad') {
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          stimulus: padPicture(t, mode, params, d),
          blanks: [{ id: 'x', maxDigits: 3 }],
          unit: d.ask === 'area' ? 'sq-units' : null,
        },
        answer: { kind: 'number', value: d.result },
      };
    } else {
      throw new Error(`mea.perimeter cannot build ${t.format}`);
    }
    return finish(meaPerimeter, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    const a = out.answer;
    if (a.kind !== 'state') return correctFromAnswer(a);
    // Built lying down (the design grid is wide): the first other rectangle with w ≥ h.
    const r = designRectangles(out.widget as never).find((x) => x.w >= x.h);
    return { kind: 'state', value: { w: r?.w ?? 0, h: r?.h ?? 0 } };
  },
  solution(out): LessonStep[] {
    const w = out.widget;
    const p = out.params;
    const mode = asStr(p.mode, 'total') as Mode;
    const d = derived(p);
    const answer = (value: number): LessonStep['action'] =>
      w.format === 'number-pad'
        ? { op: 'type', args: { blank: 'x', value } }
        : { op: 'answer', args: { value } };
    if (w.format === 'perimeter-walk' && w.mode === 'design') {
      const r = designRectangles(w).find((x) => x.w >= x.h) ?? { w: 0, h: 0 };
      const keepArea = w.area !== undefined;
      return [
        say(
          keepArea ? 'gen.mea.perimeter.design-area' : 'gen.mea.perimeter.design-around',
          keepArea
            ? { w: r.w, h: r.h, area: r.w * r.h }
            : { w: r.w, h: r.h, perimeter: 2 * (r.w + r.h) },
          { op: 'answer', args: { values: [r.w, r.h] } },
        ),
      ];
    }
    if (mode === 'missing-side' && w.format === 'perimeter-walk') {
      const known = (w.polygon.sides as (number | null)[]).filter((x): x is number => x !== null);
      return [
        say('gen.mea.perimeter.known', { sum: known.join(' + '), result: sum(known) }),
        say(
          'gen.mea.perimeter.take-away',
          { perimeter: d.perimeter, known: sum(known), result: d.result },
          answer(d.result),
        ),
      ];
    }
    if (mode === 'missing-side') {
      // number-pad: the two given sides come off the perimeter; the other two sides share the rest.
      const width = asNum(p.w);
      return [
        say(
          'gen.mea.perimeter.half',
          { perimeter: d.perimeter, w: width, rest: d.perimeter - 2 * width, result: d.result },
          answer(d.result),
        ),
      ];
    }
    if (mode === 'compare' && d.ask === 'area') {
      return [
        say(
          'gen.mea.perimeter.inside',
          { w2: asNum(p.w2), h2: d.h2, result: d.result },
          answer(d.result),
        ),
      ];
    }
    const sides = mode === 'compare' ? [asNum(p.w2), d.h2, asNum(p.w2), d.h2] : perimeterSides(p);
    const add = say(
      'gen.mea.perimeter.add-sides',
      { sum: sides.join(' + '), result: d.result },
      answer(d.result),
    );
    // On the fence, walk it first: every side once, all the way around.
    return w.format === 'perimeter-walk'
      ? [say('gen.mea.perimeter.walk', {}, { op: 'trace' }), add]
      : [add];
  },
};
