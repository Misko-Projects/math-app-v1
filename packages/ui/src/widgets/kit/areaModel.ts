import type { StimulusSpec } from '@number-island/shared';

/**
 * The area model (03 §5.1 `area-model`, MUL.23, #17 slice 6f): a felt rectangle drawn to its
 * sides' proportions (one px scale for both sides, so a 9 by 2 rectangle is long and thin), the
 * top side's length above it, the left side's beside it, the area inside, each with its unit; the
 * unknown is "?". No grid and no tick: the picture shows the story's structure, never something to
 * count or measure off.
 */
export type AreaModelSpec = Extract<StimulusSpec, { kind: 'area-model' }>;

/** The side labels' and area numerals' size (06 §2: numerals at least 32 px). */
export const AREA_MODEL_NUMERAL_PX = 32;
/** The row above the rectangle for the top side's label. */
export const AREA_MODEL_TOP = 48;
/** The column left of the rectangle for the left side's label ("10 ft" at 32 px). */
export const AREA_MODEL_LEFT = 112;
/** The most px a unit of length is drawn (small rectangles do not grow past it). */
export const AREA_MODEL_UNIT_MAX = 56;
/** The area label inside: a numeral line and a unit line. */
export const AREA_MODEL_INSIDE_H = 76;
/** "square meters" across at 24 px, with room inside the felt edge. */
export const AREA_MODEL_INSIDE_W = 184;

export interface AreaModelLayout {
  /** px per unit of length, the same across and down. */
  k: number;
  rect: { x: number; y: number; w: number; h: number };
  w: number;
  h: number;
}

/**
 * The layout in a `maxWidth` × `maxHeight` box: the largest scale up to AREA_MODEL_UNIT_MAX that
 * fits, never below what the area label inside needs (the caller scales a picture that cannot
 * fit; the generator bounds sides to 2–10 with the longer one across, so every shipped draw fits
 * at 960 × 600).
 */
export function layoutAreaModel(
  spec: Pick<AreaModelSpec, 'w' | 'h'>,
  maxWidth: number,
  maxHeight: number,
): AreaModelLayout {
  const fit = Math.min(
    (maxWidth - AREA_MODEL_LEFT) / spec.w,
    (maxHeight - AREA_MODEL_TOP) / spec.h,
    AREA_MODEL_UNIT_MAX,
  );
  const need = Math.max(AREA_MODEL_INSIDE_W / spec.w, AREA_MODEL_INSIDE_H / spec.h);
  const k = Math.max(fit, need);
  const rect = { x: AREA_MODEL_LEFT, y: AREA_MODEL_TOP, w: spec.w * k, h: spec.h * k };
  return { k, rect, w: AREA_MODEL_LEFT + rect.w, h: AREA_MODEL_TOP + rect.h };
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** The picture's accessible name: both sides and the area with their units, "?" for the unknown. */
export function describeAreaModel(spec: AreaModelSpec, t: T): string {
  const v = (side: 'w' | 'h' | 'area', n: number) => (spec.unknown === side ? '?' : String(n));
  return t(`ui.widget.am.label.${spec.unit}`, {
    w: v('w', spec.w),
    h: v('h', spec.h),
    area: v('area', spec.w * spec.h),
  });
}
