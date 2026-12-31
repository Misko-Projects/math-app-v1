import type { StimulusSpec } from '@number-island/shared';
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useNarrationText } from '../../preferences/UiProvider';
import { layoutAreaModel, layoutSplitAreaModel } from './areaModel';
import { layoutBarModel } from './barModel';
import { ChartView, chartBox } from './ChartView';
import { pictureQuarterPx } from './CoinsView';
import { chartGeometry } from './chartLayout';
import { shapeFrame } from './fractionShapes';
import { GAUGE_SIZE } from './GaugeView';
import { gridSquarePx } from './GridPartsView';
import { dotsLayout, type ObjectLayout, objectSetLayout, type PlacedObject } from './layout';
import {
  marksHeadroom,
  NumberLineView,
  numeralsBelow,
  PICTURE_NUMERAL_PX,
  POINTER_HEADROOM,
  pictureLineNumeralPx,
} from './NumberLineView';
import { ObjectSetView } from './ObjectSetView';
import { placePartsSize } from './PlacePartsView';
import { describeNumberLine } from './pictureNames';
import { shapeBox, shapeSetUnit } from './ShapeView';
import { baseTenOnesWidth, StimulusView } from './StimulusView';
import './kit.css';
import { layoutPvChart } from './pvChart';
import { layoutRectangles } from './rectangles';
import { BALANCE_PICTURE } from './SaidPictures';

/**
 * A `StimulusSpec` drawn to fit a box the widget measured (06 §1: container-relative layout), for
 * pictures on cards and compare sides. Countable pictures (objects, dots, ten-frames, groups,
 * arrays) re-flow their cell size; fixed-pixel pictures (number lines, base-ten blocks,
 * expressions, fraction wholes, kinds a later issue draws) are drawn at their own size and scaled
 * down as a whole to fit, never stretched (a number line gets the width it can use first, so its
 * ticks stay even). A chart is laid out in the box itself, so its numerals keep their 32 px; it is
 * scaled down as a whole only in a box smaller than its layout's smallest size.
 */

/**
 * The natural box of a chart stimulus (StimulusView's default box): what a layout plans with.
 * A chart narrower or shorter than its content needs is laid out bigger and scaled down.
 */
const CHART_NATURAL = { w: 720, h: 300 };

/** The cell a countable picture is designed around, for its natural (unscaled) size. */
const NATURAL_CELL = 56;
/** Largest cell a picture grows to (the ObjectSetView clamp). */
const MAX_CELL = 112;
/**
 * NumberLineView's own geometry for a picture's line (its numerals `PICTURE_NUMERAL_PX`, #238):
 * the line's y and the band below it (numerals or none).
 */
const LINE_Y_JUMPS = 104;
const LINE_Y_BARE = 30;
const LINE_Y_POINTER = 46;
const LINE_BELOW_NUMERALS = numeralsBelow(PICTURE_NUMERAL_PX);
const LINE_BELOW_BARE = 30;
/** Widest a number line is drawn (NumberLineView default). */
export const LINE_MAX_W = 880;

/** A ten-frame stimulus as an object layout: frames side by side, or stacked (one above the other). */
export function tenFrameLayout(
  frames: 1 | 2,
  filled: readonly number[],
  colors: readonly ('a' | 'b')[][] | undefined,
  stacked: boolean,
): ObjectLayout {
  const objects: PlacedObject[] = [];
  const outlines = [];
  for (let f = 0; f < frames; f++) {
    const fx = stacked ? 0 : f * 5.5;
    const fy = stacked ? f * 2.5 : 0;
    outlines.push({ x: fx, y: fy, cols: 5, rows: 2 });
    const n = Math.max(0, Math.min(10, filled[f] ?? 0));
    for (let k = 0; k < n; k++) {
      const c = colors?.[f]?.[k] ?? 'a';
      objects.push({
        index: f * 10 + k,
        kind: 'object',
        sprite: 'counter',
        // A margin inside each cell, so counters never touch the frame lines (as TenFrameView).
        x: fx + (k % 5) + 0.09,
        y: fy + Math.floor(k / 5) + 0.09,
        scale: 0.82,
        group: c === 'b' ? 1 : 0,
        tone: c,
      });
    }
  }
  return {
    objects,
    frames: outlines,
    width: stacked || frames === 1 ? 5 : frames * 5.5 - 0.5,
    height: stacked ? frames * 2.5 - 0.5 : 2,
  };
}

/**
 * The cell layout of a countable picture, or null for a fixed-pixel one. `stackFrames` draws a
 * double ten-frame as two rows (narrow boxes: cards).
 */
export function countLayout(spec: StimulusSpec, stackFrames = false): ObjectLayout | null {
  switch (spec.kind) {
    case 'objects':
      return objectSetLayout(spec.set);
    case 'dots':
      return spec.arrangement === 'fingers' ? null : dotsLayout(spec);
    case 'ten-frame':
      return tenFrameLayout(spec.frames, spec.filled, spec.colors, stackFrames);
    case 'groups':
      return objectSetLayout({
        count: spec.groups * spec.perGroup,
        sprite: spec.sprite,
        layout: 'groups',
        groups: Array.from({ length: spec.groups }, () => spec.perGroup),
        layoutSeed: 1,
      });
    case 'array':
      return objectSetLayout({
        count: spec.rows * spec.cols,
        sprite: spec.sprite ?? 'counter',
        layout: 'array',
        rows: spec.rows,
        layoutSeed: 1,
      });
    default:
      return null;
  }
}

/**
 * Where the line sits in a fitted number line: NumberLineView's own choice, except that arrow
 * marks with no numeral over them need only the pointer's height (38 px) above the line, so a
 * fitted line wastes no headroom.
 */
function lineHeadroom(
  spec: Extract<StimulusSpec, { kind: 'number-line' }>,
  pointerMarks = false,
  numeralPx = PICTURE_NUMERAL_PX,
): number {
  const marks = spec.marks ?? [];
  if ((spec.jumps?.length ?? 0) > 0) return LINE_Y_JUMPS;
  if (marks.some((m) => m.label !== undefined)) return marksHeadroom(numeralPx);
  if (pointerMarks && marks.length > 0) return POINTER_HEADROOM;
  return marks.some((m) => m.arrow) ? LINE_Y_POINTER : LINE_Y_BARE;
}
/** Below a bare line with `pointerMarks`: the tallest tick's half (18) and cap, its stroke, air. */
const LINE_BELOW_POINTER = 22;

/** Room below a fitted number line. */
const lineBelow = (
  spec: Extract<StimulusSpec, { kind: 'number-line' }>,
  pointerMarks: boolean,
): number =>
  spec.labelsEvery !== null
    ? LINE_BELOW_NUMERALS
    : pointerMarks
      ? LINE_BELOW_POINTER
      : LINE_BELOW_BARE;

/** A number line prints numerals (tick labels or mark labels). */
const numerals = (spec: Extract<StimulusSpec, { kind: 'number-line' }>) =>
  spec.labelsEvery !== null || (spec.marks ?? []).some((m) => m.label !== undefined);
/** End room of a line with no numerals (its end caps' reach): more of a small line for ticks. */
export const LINE_BARE_PAD = 30;

/**
 * A fitted number line's drawn height in px, which its width does not change (`pointerMarks`:
 * drawn with NumberLineView's `pointerMarks`; `numeralPx`: its mark labels' size before scaling).
 */
export function numberLineHeight(
  spec: Extract<StimulusSpec, { kind: 'number-line' }>,
  pointerMarks = false,
  numeralPx = PICTURE_NUMERAL_PX,
): number {
  return lineHeadroom(spec, pointerMarks, numeralPx) + lineBelow(spec, pointerMarks);
}

/**
 * The px a fitted number line's numerals are drawn at in a box `h` px tall (the line scales by
 * its height alone, see `FitPicture`); null when the line prints no numerals. A layout uses it to
 * keep the numerals at the 32 px floor (05 §11).
 */
export function fittedLineNumeralPx(
  spec: Extract<StimulusSpec, { kind: 'number-line' }>,
  h: number,
  pointerMarks = false,
  numeralPx = PICTURE_NUMERAL_PX,
): number | null {
  if (!numerals(spec)) return null;
  return numeralPx * Math.min(1, Math.max(1, h) / numberLineHeight(spec, pointerMarks, numeralPx));
}

/**
 * The picture's natural size in px (its aspect is what a layout plans with). `flexWidth`: a number
 * line takes any width (its height is fixed).
 */
export function naturalPictureSize(
  spec: StimulusSpec,
  stackFrames = false,
): { w: number; h: number; flexWidth?: boolean } {
  const layout = countLayout(spec, stackFrames);
  if (layout) return { w: layout.width * NATURAL_CELL, h: layout.height * NATURAL_CELL };
  switch (spec.kind) {
    case 'number-line':
      return { w: 560, h: numberLineHeight(spec), flexWidth: true };
    case 'base-ten': {
      // BaseTenView: 14 px units, 10 px gaps; cubes, flats (140 × 140), rods (14 × 140), and a
      // ones column as wide as its cubes.
      const blocks = (spec.thousands ?? 0) + spec.hundreds + spec.tens;
      const parts = blocks + (spec.ones > 0 ? 1 : 0);
      const w =
        (spec.thousands ?? 0) * 158 +
        spec.hundreds * 140 +
        spec.tens * 14 +
        baseTenOnesWidth(spec.ones) +
        Math.max(0, parts - 1) * 10;
      const onesRows = Math.ceil(spec.ones / 2);
      const h =
        Math.max(blocks > 0 ? 140 : 0, onesRows * 18, 14) + ((spec.thousands ?? 0) ? 18 : 0);
      // Decimals (#239): the whole's key above the pieces, 12 px apart: a 140 px flat and "= 1"
      // (56 px, about 96 wide) on a card of 14 px padding and a 3 px edge (kit.css).
      if (spec.wholeIs === 'flat') {
        return { w: Math.max(w, 140 + 12 + 96 + 34), h: 140 + 26 + 12 + h };
      }
      return { w, h };
    }
    case 'expression': {
      // Roughly 0.6 em a digit at the 96 px side numeral, 26 px between tokens.
      const chars = spec.expr.tokens.reduce(
        (n, tok) => n + ('v' in tok ? String(tok.v).length : 1),
        0,
      );
      return { w: chars * 58 + (spec.expr.tokens.length - 1) * 26 + 24, h: 112 };
    }
    case 'fraction': {
      // The whole's own frame: wholes of one shape are one size whatever their parts.
      const f = shapeFrame(spec.shape);
      // Two strips (FRA.05) stack 10 px apart.
      return { w: f.width, h: spec.below ? 2 * f.height + 10 : f.height };
    }
    case 'chart': {
      const box = chartBox(spec.chart, CHART_NATURAL.w, CHART_NATURAL.h);
      // A keyed picture graph is drawn sized to its rows of five (StimulusView, #239).
      const g = chartGeometry(spec.chart, { ...box, hug: spec.chart.kind === 'picture' });
      return { w: g.width, h: g.height };
    }
    case 'shape': {
      // ShapeSetView's row at the scale StimulusView's default box gives it (one scale a set).
      if (spec.shapes.length === 0) return { w: 160, h: 160 };
      const unit = shapeSetUnit(spec.shapes, 720, 300);
      const boxes = spec.shapes.map(shapeBox);
      return {
        w: boxes.reduce((sum, b) => sum + b.width * unit, 0) + 16 * (boxes.length - 1),
        h: Math.max(...boxes.map((b) => b.height)) * unit,
      };
    }
    case 'area-model': {
      const l = spec.split ? layoutSplitAreaModel(spec, 520, 300) : layoutAreaModel(spec, 520, 300);
      return { w: l.w, h: l.h };
    }
    case 'pv-chart': {
      const l = layoutPvChart(spec, 520, 300);
      return { w: l.w, h: l.h };
    }
    // #234 (said-pictures.css): two 92 px cells and the 44 px arrow on a padded board, 68 px
    // rows; 100 × 132 px cards 32 px apart; the rule's tag on one row (72 px numeral).
    case 'in-out':
      return { w: 300, h: spec.rows.length * 78 + 30 };
    case 'digit-cards':
      return { w: spec.digits.length * 132 - 16, h: 156 };
    case 'skip-rule':
      return { w: 240, h: 92 };
    // #239: the rectangles' own layout (fixed px, not to scale); the two balances.
    case 'rectangles': {
      const l = layoutRectangles(spec);
      return { w: l.w, h: l.h };
    }
    case 'balance':
      return { ...BALANCE_PICTURE };
    // #238: the kinds that planned with the fallback, each from its own view's geometry.
    case 'place-parts':
      return placePartsSize(spec.parts);
    case 'number-bond': {
      // kit.css .ni-bond: 1.35 × the 64 px target a circle, 96 px between parts, 56 px between
      // the rows, 8 × 12 px padding, at least 320 px wide.
      const circle = 64 * 1.35;
      const n = Math.max(1, spec.parts.length);
      return {
        w: Math.max(320, n * circle + (n - 1) * 96 + 24),
        h: 2 * circle + 56 + 16,
      };
    }
    case 'bar-model': {
      const l = layoutBarModel(spec, 520);
      return { w: l.w, h: l.h };
    }
    case 'rekenrek':
      // RekenrekView: ten 44 px beads 4 px apart and 220 px of wire, 70 px a row.
      return { w: 10 * 48 + 220, h: spec.rows.length * 70 + 30 };
    case 'dots': {
      // Fingers (the other arrangements are countable): hands of five, 220 px tall in a 100 × 120
      // box, 28 px apart.
      const hands = spec.groups.reduce((n, g) => n + Math.max(1, Math.ceil(g / 5)), 0);
      const handW = (220 * 100) / 120;
      return { w: hands * handW + (hands - 1) * 28, h: 220 };
    }
    case 'scene': {
      // One line of each sprite, one under the other (StimulusView's scene).
      const rows = spec.sprites.map((s) =>
        objectSetLayout({ count: s.count, sprite: s.sprite, layout: 'line', layoutSeed: 1 }),
      );
      return {
        w: Math.max(1, ...rows.map((l) => l.width)) * NATURAL_CELL,
        h:
          Math.max(
            1,
            rows.reduce((sum, l) => sum + l.height, 0),
          ) * NATURAL_CELL,
      };
    }
    case 'grid-parts': {
      // GridPartsView in StimulusView's default box: its square (22–56 px) and 5 px edge.
      const sq = gridSquarePx(spec, CHART_NATURAL.w, CHART_NATURAL.h);
      return { w: spec.cols * sq + 5, h: spec.rows * sq + 5 };
    }
    case 'gauge':
      return { ...GAUGE_SIZE[spec.instrument] };
    case 'coins': {
      // CoinsView in its default box: rows of quarter-sized pieces (a bill counts two), 12 px apart.
      const n = spec.coins.length + (spec.bills?.length ?? 0) * 2;
      const q = pictureQuarterPx(n, CHART_NATURAL.w, CHART_NATURAL.h);
      const perRow = Math.max(1, Math.floor((CHART_NATURAL.w - 56 + 12) / (q + 8 + 12)));
      const cols = Math.min(Math.max(1, n), perRow);
      const rows = Math.max(1, Math.ceil(n / perRow));
      return { w: cols * (q + 8) + (cols - 1) * 12, h: rows * (q + 12) + (rows - 1) * 12 };
    }
    case 'none':
      return { w: 1, h: 1 };
    default:
      return NATURAL_FALLBACK;
  }
}

/**
 * The size a picture plans with when its kind has no natural size of its own (a test holds every
 * kind a shipped template draws to a real one, #238).
 */
export const NATURAL_FALLBACK: Readonly<{ w: number; h: number }> = Object.freeze({
  w: 160,
  h: 160,
});

/**
 * An equal-groups layout (plates side by side, kit `objectSetLayout`) with its plates in rows of
 * `perRow`, each row centred under the widest; objects move with their plate. Distractors (a loose
 * row under the plates) go under the last row. Reading order and ids are unchanged.
 */
export function wrapPlates(layout: ObjectLayout, perRow: number): ObjectLayout {
  const plates = [...layout.frames].sort((a, b) => a.x - b.x);
  if (perRow >= plates.length || plates.length === 0) return layout;
  const rows = Math.ceil(plates.length / perRow);
  const rowH = Math.max(...plates.map((p) => p.rows));
  const rowOf = (i: number) => plates.slice(i * perRow, (i + 1) * perRow);
  const span = (row: typeof plates) => {
    const first = row[0] as (typeof plates)[number];
    const last = row[row.length - 1] as (typeof plates)[number];
    return { x0: first.x, w: last.x + last.cols - first.x };
  };
  const width = Math.max(...Array.from({ length: rows }, (_, r) => span(rowOf(r)).w));
  const moveOf = plates.map((_, i) => {
    const r = Math.floor(i / perRow);
    const { x0, w } = span(rowOf(r));
    return { dx: (width - w) / 2 - x0, dy: r * (rowH + 0.6) };
  });
  const plateOf = (o: PlacedObject) =>
    plates.findIndex((p) => o.x + o.scale / 2 >= p.x && o.x + o.scale / 2 <= p.x + p.cols);
  const lastDy = (rows - 1) * (rowH + 0.6);
  // Distractors (a loose row under the plates): re-flowed in rows that fit the wrapped width,
  // centred, under the last row of plates, in their own order.
  const loose = layout.objects.filter((o) => o.kind !== 'object' || plateOf(o) < 0);
  const perLine = Math.max(1, Math.floor((width + 0.12) / 1.12));
  const looseTop = lastDy + rowH + 0.4;
  const looseAt = new Map(
    loose.map((o, k) => {
      const line = Math.floor(k / perLine);
      const inLine = Math.min(perLine, loose.length - line * perLine);
      const lineW = inLine * 1.12 - 0.12;
      const x0 = (width - lineW) / 2;
      const inset = (1 - o.scale) / 2;
      return [o, { x: x0 + (k % perLine) * 1.12 + inset, y: looseTop + line * 1.12 + inset }];
    }),
  );
  const objects = layout.objects.map((o) => {
    const at = looseAt.get(o);
    if (at) return { ...o, ...at };
    const m = moveOf[plateOf(o)] as { dx: number; dy: number };
    return { ...o, x: o.x + m.dx, y: o.y + m.dy };
  });
  const frames = plates.map((p, i) => {
    const m = moveOf[i] as { dx: number; dy: number };
    return { ...p, x: p.x + m.dx, y: p.y + m.dy };
  });
  const height = Math.max(lastDy + rowH, ...objects.map((o) => o.y + o.scale + (1 - o.scale) / 2));
  return { ...layout, objects, frames, width, height };
}

/**
 * A one-row line layout wrapped into rows of `perRow` in reading order (each row filled before
 * the next, continuing left to right under the one above; spacing inside a row kept): with rows
 * of five, 7 reads 5 + 2 and 10 reads 5 + 5, like a ten-frame. Object order is unchanged, so
 * object i is still obj-<i>.
 */
export function wrapLine(layout: ObjectLayout, perRow = 5): ObjectLayout {
  const slots = [...layout.objects].sort((a, b) => a.x - b.x);
  const rows = Math.ceil(slots.length / Math.max(1, perRow));
  const base = (o: PlacedObject) => o.x - (1 - o.scale) / 2;
  const chunks = Array.from({ length: rows }, (_, r) =>
    slots.slice(r * perRow, (r + 1) * perRow),
  ).filter((c) => c.length > 0);
  if (chunks.length < 2) return layout;
  const lo = (c: PlacedObject[]) => Math.min(...c.map(base));
  const hi = (c: PlacedObject[]) => Math.max(...c.map((o) => base(o) + 1));
  const moved = new Map<PlacedObject, PlacedObject>();
  chunks.forEach((c, r) => {
    const shift = -lo(c);
    for (const o of c) moved.set(o, { ...o, x: o.x + shift, y: o.y + r * 1.2 });
  });
  return {
    ...layout,
    objects: layout.objects.map((o) => moved.get(o) ?? o),
    width: Math.max(...chunks.map((c) => hi(c) - lo(c))),
    height: (chunks.length - 1) * 1.2 + layout.height,
  };
}

/** The largest cell `layout` gets in a w × h box (no floor: small cards may draw small dots). */
export function cellToFit(layout: ObjectLayout, w: number, h: number): number {
  return Math.max(4, Math.floor(Math.min(w / layout.width, h / layout.height, MAX_CELL)));
}

/**
 * Draws `children` at their own size, scaled (uniformly, about the top-left corner) to fit
 * `maxWidth` × `maxHeight`, at most `maxScale`. The box takes the scaled size, so it lays out like
 * an image of that size.
 */
export function Scaled({
  maxWidth,
  maxHeight,
  maxScale = 1,
  scale,
  onFit,
  children,
}: {
  maxWidth: number;
  maxHeight: number;
  maxScale?: number;
  /** Draw at this scale (never more than fits): pictures compared share one (`useSharedScale`). */
  scale?: number;
  /** Receives the scale that would fit this picture alone. */
  onFit?: (fit: number) => void;
  children: ReactNode;
}) {
  const inner = useRef<HTMLDivElement | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const measure = useCallback(() => {
    const el = inner.current;
    if (!el) return;
    // offsetWidth/Height ignore the transform: the natural size.
    setNatural((n) =>
      n && n.w === el.offsetWidth && n.h === el.offsetHeight
        ? n
        : { w: el.offsetWidth, h: el.offsetHeight },
    );
  }, []);
  // After every layout of ours, before it is painted: a picture drawn anew for another box would
  // keep the old one's size until the observer's next frame (#333).
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  const fit = natural
    ? Math.min(maxScale, maxWidth / Math.max(1, natural.w), maxHeight / Math.max(1, natural.h))
    : 1;
  const s = scale === undefined ? fit : Math.min(scale, fit);
  const report = useRef(onFit);
  report.current = onFit;
  useLayoutEffect(() => {
    if (natural) report.current?.(fit);
  }, [natural, fit]);
  return (
    <div
      className="ni-scaled"
      style={natural ? { width: natural.w * s, height: natural.h * s } : undefined}
    >
      <div ref={inner} className="ni-scaled__inner" style={{ transform: `scale(${s})` }}>
        {children}
      </div>
    </div>
  );
}

export interface FitPictureProps {
  spec: StimulusSpec;
  maxWidth: number;
  maxHeight: number;
  /** Cell size for a countable picture (two pictures compared share one); default: fit the box. */
  cell?: number;
  /** A number line marks every 5th and 10th tick longer (all ticks kept). */
  tickRhythm?: boolean;
  /** The step the tick rhythm counts in, for a line thinned to fewer ticks (NumberLineView). */
  rhythmUnit?: number;
  /** The ticks a number line too short for all of its own draws (NumberLineView). */
  ticksAt?: readonly number[];
  /** A number line's marks are pointers clear above its ticks (NumberLineView `pointerMarks`). */
  pointerMarks?: boolean;
  /** A labelled line's mark labels before scaling, in px (default: a picture's numerals, #333). */
  numeralPx?: number;
  /** A line's end room in px before scaling (NumberLineView `pad`). */
  linePad?: number;
  /**
   * A line's height in px before scaling (default: its own, `numberLineHeight`). Lines compared
   * side by side take the tallest one's: with one height and one `linePad` a set's lines are drawn
   * at one scale, equally long, whichever of them print a number (#333).
   */
  lineHeight?: number;
  /** The countable picture's layout, when the widget re-arranged it (`wrapLine`). */
  layout?: ObjectLayout;
  /** Draw a double ten-frame as two rows. */
  stackFrames?: boolean;
  /** How far a fixed-pixel picture (base-ten blocks) may grow, default 1. */
  maxScale?: number;
  /** Accessible name (defaults to the generic picture name). */
  label?: string;
  /** A drawn-to-size picture's scale, shared with the pictures it is compared with. */
  scale?: number;
  /** Receives the scale that would fit this picture alone (`useSharedScale().report`). */
  onFit?: (fit: number) => void;
}

/**
 * One scale for several drawn-to-size pictures (base-ten blocks, number lines, expressions) shown
 * side by side, so a picture's size is never a cue its number doesn't give: each reports the scale
 * that fits it alone, and all draw at the smallest.
 */
export function useSharedScale(): {
  scale: number | undefined;
  report: (id: string) => (fit: number) => void;
} {
  const [fits, setFits] = useState<Record<string, number>>({});
  const report = useCallback(
    (id: string) => (fit: number) => setFits((f) => (f[id] === fit ? f : { ...f, [id]: fit })),
    [],
  );
  const values = Object.values(fits);
  return { scale: values.length > 0 ? Math.min(...values) : undefined, report };
}

/** A stimulus picture fitted to a box (no frame of its own: the card or side frames it). */
export function FitPicture({
  spec,
  maxWidth,
  maxHeight,
  cell,
  layout: given,
  tickRhythm = false,
  rhythmUnit,
  ticksAt,
  pointerMarks = false,
  numeralPx,
  linePad,
  lineHeight,
  stackFrames = false,
  maxScale = 1,
  label,
  scale,
  onFit,
}: FitPictureProps) {
  const t = useNarrationText();
  const pictureName = t('ui.widget.picture');
  const w = Math.max(1, maxWidth);
  const h = Math.max(1, maxHeight);
  const layout = given ?? countLayout(spec, stackFrames);
  if (layout) {
    return (
      <div className="ni-fitpic" data-kind={spec.kind}>
        <ObjectSetView layout={layout} cell={cell ?? cellToFit(layout, w, h)} label={label} />
      </div>
    );
  }
  if (spec.kind === 'number-line') {
    // The line takes the box's width at the scale its fixed height allows, so it is scaled no
    // more than it must be and its numerals stay as big as the box lets them.
    const height = lineHeight ?? numberLineHeight(spec, pointerMarks, numeralPx);
    const s = Math.min(1, h / height);
    // Named by its numbers, a "?" as missing (#238); a caller's label comes first.
    // Only the numerals the line prints at this width are said.
    const said = (drawn: readonly number[]) => describeNumberLine(spec, t, drawn);
    return (
      <div className="ni-fitpic" data-kind={spec.kind}>
        <Scaled maxWidth={w} maxHeight={h} scale={scale} onFit={onFit}>
          <NumberLineView
            min={spec.min}
            max={spec.max}
            ticksEvery={spec.ticksEvery}
            ticksAt={ticksAt}
            labelsEvery={spec.labelsEvery}
            marks={spec.marks}
            jumps={spec.jumps}
            width={Math.min(LINE_MAX_W, Math.floor(w / s))}
            headroom={height - lineBelow(spec, pointerMarks)}
            pad={linePad ?? (numerals(spec) ? undefined : LINE_BARE_PAD)}
            tickRhythm={tickRhythm}
            rhythmUnit={rhythmUnit}
            pointerMarks={pointerMarks}
            numeralPx={
              numeralPx ??
              pictureLineNumeralPx(
                spec.min,
                spec.max,
                spec.marks ?? [],
                Math.min(LINE_MAX_W, Math.floor(w / s)),
              )
            }
            describe={(drawn) => (label ? `${label}: ${said(drawn)}` : said(drawn))}
          />
        </Scaled>
      </div>
    );
  }
  if (spec.kind === 'chart') {
    // Laid out in the box (numerals stay 32 px, bars end on their values); the layout never goes
    // below its smallest readable size, so a smaller box scales the whole chart down instead.
    return (
      <div className="ni-fitpic" data-kind={spec.kind}>
        <Scaled maxWidth={w} maxHeight={h} scale={scale} onFit={onFit}>
          <ChartView
            chart={spec.chart}
            maxWidth={w}
            maxHeight={h}
            label={label ?? pictureName}
            className="ni-fitpic__bare"
          />
        </Scaled>
      </div>
    );
  }
  return (
    <div className="ni-fitpic" data-kind={spec.kind}>
      <Scaled maxWidth={w} maxHeight={h} maxScale={maxScale} scale={scale} onFit={onFit}>
        <StimulusView spec={spec} label={label} className="ni-fitpic__bare" />
      </Scaled>
    </div>
  );
}
