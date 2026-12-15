// mea.area (03 §5.6; K02 slice 6a, #17): the area of a rectangle or an L in unit squares
// (MEA.05, MEA.12, MEA.13, MEA.20). Derived: `result` (the area), `perimeter` (the same shape's
// distance around, for MC.area-perimeter-swap) and `ask` = 'area'.
// - The shape: `w` columns by `h` rows. An L (`shape: L`) is that box with an `nw` × `nh` notch
//   cut from its bottom right corner (the perimeter-walk L's corner), so it is the w × (h − nh)
//   top band and the (w − nw) × nh bottom-left block.
// - area-tiles, by `mode`: `tile` (cover it with squares, then type the area; tiles.cover),
//   `count` (the unit squares are drawn; type how many), `multiply` (a rectangle; `grid` true
//   draws its squares and its side lengths, false only its side lengths), `decompose` (an L on
//   its grid: draw one full-length line into two rectangles, then type the total; tiles.cover
//   decompose). The unit is `unit` (sq-units, sq-ft, sq-m), printed beside the answer box and
//   never typed.
// - number-pad: a rectangle (or an L, as its two rectangles `lw` × `lh` and `rw` × `rh`) named in
//   the prompt; type the area (the pad prints "square units" for sq-units; for sq-ft and sq-m the
//   prompt names the unit and the pad none). The picture (#239), only when the bound prompt says
//   the sides: a rectangle is the plain area model (no grid, its sides labelled, the area "?"; no
//   unit for square units, so both sides at least 2, else no picture), an L its two rectangles
//   side by side, every side labelled and nothing to count.
// Bounds come from the format: a region to work on (tile, decompose) is at most AREA_WORK_W_MAX
// × AREA_WORK_H_MAX, one to read (count, multiply) at most AREA_SIDE_MAX each way; the pad's
// rectangle has sides to AREA_SIDE_MAX too.

import type {
  ItemTemplate,
  LessonStep,
  ParamValues,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import {
  AREA_SIDE_MAX,
  AREA_WORK_H_MAX,
  AREA_WORK_W_MAX,
  areaWorked,
} from '../../formats/area-tiles';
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

const MODES = ['tile', 'count', 'multiply', 'decompose'] as const;
type Mode = (typeof MODES)[number];
const UNITS = ['sq-units', 'sq-ft', 'sq-m'] as const;
type Unit = (typeof UNITS)[number];

export interface AreaShape {
  w: number;
  h: number;
  /** The notch cut from the bottom right corner; 0 × 0 for a rectangle. */
  nw: number;
  nh: number;
}

/** The shape a param set draws: a rectangle, or the L with its notch. */
export function areaShape(p: ParamValues): AreaShape {
  const L = asStr(p.shape, 'rect') === 'L';
  return {
    w: asNum(p.w),
    h: asNum(p.h),
    nw: L ? asNum(p.nw) : 0,
    nh: L ? asNum(p.nh) : 0,
  };
}

/** Row-major '1'/'0' cells of the shape in its w × h box. */
export function areaMask(s: AreaShape): string {
  let out = '';
  for (let r = 0; r < s.h; r += 1) {
    for (let c = 0; c < s.w; c += 1) {
      out += r >= s.h - s.nh && c >= s.w - s.nw ? '0' : '1';
    }
  }
  return out;
}

/** The shape's area in unit squares. */
export const shapeArea = (s: AreaShape): number => s.w * s.h - s.nw * s.nh;

/** The shape's distance around: an L's notch moves two sides in, so it is its box's. */
export const shapePerimeter = (s: AreaShape): number => 2 * (s.w + s.h);

/** Squares in each row, top to bottom. */
export const shapeRowCounts = (s: AreaShape): number[] =>
  Array.from({ length: s.h }, (_, r) => (r >= s.h - s.nh ? s.w - s.nw : s.w));

/** The two rectangles one line down the notch's edge makes: left (w − nw) × h, right nw × (h − nh). */
export const splitParts = (s: AreaShape): { lw: number; lh: number; rw: number; rh: number } => ({
  lw: s.w - s.nw,
  lh: s.h,
  rw: s.nw,
  rh: s.h - s.nh,
});

/**
 * The number pad's picture (#239): what the bound prompt says, never the area. An L is its two
 * rectangles (`lw` × `lh`, `rw` × `rh`). A rectangle in metres or feet is the area model; a
 * unitless one is a `rectangles` picture with "squares inside: ?", not drawn to scale (a to-scale
 * 2 by 10 is a strip too tall for the pad at 960 × 600), and only with both sides at least 2 (the
 * guard the unitless area model has), else no picture.
 */
function padPicture(t: ItemTemplate, s: AreaShape, unit: Unit): StimulusSpec {
  if (s.nw > 0) {
    if (!promptSays(t, 'lw')) return { kind: 'none' };
    const p = splitParts(s);
    return {
      kind: 'rectangles',
      rects: [
        { w: p.lw, h: p.lh },
        { w: p.rw, h: p.rh },
      ],
    };
  }
  if (!promptSays(t, 'w') || !promptSays(t, 'h')) return { kind: 'none' };
  const u = unit === 'sq-m' ? 'm' : unit === 'sq-ft' ? 'ft' : 'none';
  if (u !== 'none') return { kind: 'area-model', w: s.w, h: s.h, unknown: 'area', unit: u };
  if (s.w < 2 || s.h < 2) return { kind: 'none' };
  return { kind: 'rectangles', rects: [{ w: s.w, h: s.h }], area: '?' };
}

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

export const meaArea: GeneratorDef = {
  id: 'mea.area',
  formats: ['area-tiles', 'number-pad'],
  params: {
    w: { type: 'int', default: { kind: 'int', min: 2, max: 6 }, doc: 'columns of squares (1–10)' },
    h: { type: 'int', default: { kind: 'int', min: 2, max: 5 }, doc: 'rows of squares (1–10)' },
    shape: {
      type: 'string',
      values: ['rect', 'L'],
      default: { kind: 'const', value: 'rect' },
      doc: 'rect, or L (the box with a notch cut from its bottom right corner)',
    },
    nw: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 2 },
      doc: 'L only: the notch width (1 to w − 1)',
    },
    nh: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 2 },
      doc: 'L only: the notch height (1 to h − 1)',
    },
    mode: {
      type: 'string',
      values: [...MODES],
      default: { kind: 'const', value: 'count' },
      doc: 'area-tiles: tile, count, multiply (rectangles) or decompose (L shapes)',
    },
    grid: {
      type: 'bool',
      default: { kind: 'const', value: true },
      doc: 'multiply: draw the unit squares as well as the side lengths',
    },
    unit: {
      type: 'string',
      values: [...UNITS],
      default: { kind: 'const', value: 'sq-units' },
      doc: 'the square unit: area-tiles prints it beside the answer; number-pad prints square units only (the prompt names feet or meters)',
    },
  },
  derived: ['result', 'perimeter', 'ask'],
  features: { bigArea: { weight: 0.3, doc: '1 when the area is over 30' } },
  narration: [
    'gen.mea.area.fill-row',
    'gen.mea.area.count-rows',
    'gen.mea.area.rows-times',
    'gen.mea.area.split',
    'gen.mea.area.add-parts',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive(p) {
    const s = areaShape(p);
    return { result: shapeArea(s), perimeter: shapePerimeter(s), ask: 'area' };
  },
  accepts(p, t) {
    const s = areaShape(p);
    const L = asStr(p.shape, 'rect') === 'L';
    const mode = asStr(p.mode, 'count') as Mode;
    const unit = asStr(p.unit, 'sq-units') as Unit;
    if (!Number.isInteger(s.w) || !Number.isInteger(s.h) || s.w < 1 || s.h < 1) return false;
    if (!UNITS.includes(unit)) return false;
    if (L && (s.nw < 1 || s.nw > s.w - 1 || s.nh < 1 || s.nh > s.h - 1)) return false;
    switch (t.format) {
      case 'area-tiles': {
        if (!MODES.includes(mode)) return false;
        // multiply needs a rectangle (side lengths label rectangles only); decompose an L, so a
        // split line always makes two rectangles.
        if (mode === 'multiply' && L) return false;
        if (mode === 'decompose' && !L) return false;
        const worked = areaWorked(mode);
        const wMax = worked ? AREA_WORK_W_MAX : AREA_SIDE_MAX;
        const hMax = worked ? AREA_WORK_H_MAX : AREA_SIDE_MAX;
        return s.w <= wMax && s.h <= hMax;
      }
      case 'number-pad':
        return s.w <= AREA_SIDE_MAX && s.h <= AREA_SIDE_MAX;
      default:
        return false;
    }
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const s = areaShape(params);
    const result = shapeArea(s);
    const mode = asStr(params.mode, 'count') as Mode;
    const unit = asStr(params.unit, 'sq-units') as Unit;
    // An L is named as its two rectangles: the left block and the right one (03 §5.6, MEA.13).
    const vars = pickVars(t, { w: s.w, h: s.h, ...splitParts(s) });
    const math = { bigArea: result > 30 ? 1 : 0 };
    const mask = areaMask(s);
    let p: PartialOutput;
    if (t.format === 'area-tiles') {
      const multiply = mode === 'multiply';
      const gridShown = multiply ? params.grid !== false : true;
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'area-tiles',
          region: { w: s.w, h: s.h, mask },
          mode,
          gridShown,
          sideLabels: multiply,
          unit,
          decimalGrid: false,
        },
        answer:
          mode === 'tile'
            ? { kind: 'state', checker: 'tiles.cover', target: { mask, value: result } }
            : mode === 'decompose'
              ? {
                  kind: 'state',
                  checker: 'tiles.cover',
                  target: { mask, value: result, decompose: true, w: s.w, h: s.h },
                }
              : { kind: 'number', value: result },
      };
    } else if (t.format === 'number-pad') {
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          stimulus: padPicture(t, s, unit),
          blanks: [{ id: 'x', maxDigits: 3 }],
          // The pad prints square units; square feet or meters are named by the prompt.
          unit: unit === 'sq-units' ? 'sq-units' : null,
        },
        answer: { kind: 'number', value: result },
      };
    } else {
      throw new Error(`mea.area cannot build ${t.format}`);
    }
    return finish(meaArea, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    const a = out.answer;
    if (a.kind !== 'state') return correctFromAnswer(a);
    const s = areaShape(out.params);
    const value = shapeArea(s);
    if (a.target.decompose === true) {
      return { kind: 'state', value: { splits: [{ dir: 'v', at: s.w - s.nw }], value } };
    }
    return { kind: 'state', value: { tiles: areaMask(s), value } };
  },
  solution(out): LessonStep[] {
    const w = out.widget;
    const s = areaShape(out.params);
    const result = shapeArea(s);
    const rows = shapeRowCounts(s);
    if (w.format === 'area-tiles' && w.mode === 'tile') {
      return [
        ...rows.map((n, r) => say('gen.mea.area.fill-row', { n }, { op: 'fill-row', args: { r } })),
        say(
          'gen.mea.area.count-rows',
          { counts: rows.join(' + '), result },
          { op: 'answer', args: { value: result } },
        ),
      ];
    }
    const L = s.nw > 0;
    if ((w.format === 'area-tiles' && w.mode === 'decompose') || (w.format === 'number-pad' && L)) {
      // One line down the notch's edge: the left block (w − nw) × h and the right one nw × (h − nh).
      const parts = splitParts(s);
      const left = parts.lw * parts.lh;
      const right = parts.rw * parts.rh;
      const pad = w.format === 'number-pad';
      return [
        pad
          ? say('gen.mea.area.split', parts)
          : say('gen.mea.area.split', parts, {
              op: 'draw-split',
              args: { at: parts.lw, dir: 'v' },
            }),
        say(
          'gen.mea.area.add-parts',
          { left, right, result },
          pad
            ? { op: 'type', args: { blank: 'x', value: result } }
            : { op: 'answer', args: { value: result } },
        ),
      ];
    }
    if (w.format === 'area-tiles' && w.mode === 'count') {
      return [
        say(
          'gen.mea.area.count-rows',
          { counts: rows.join(' + '), result },
          { op: 'answer', args: { value: result } },
        ),
      ];
    }
    const action: LessonStep['action'] =
      w.format === 'number-pad'
        ? { op: 'type', args: { blank: 'x', value: result } }
        : { op: 'answer', args: { value: result } };
    return [say('gen.mea.area.rows-times', { w: s.w, h: s.h, result }, action)];
  },
};
