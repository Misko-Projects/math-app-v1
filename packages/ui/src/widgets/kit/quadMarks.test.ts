// Grade 3 quadrilateral cards (geo.identify quads3, GEO.13 and GEO.14): the marks ARE the maths.
// Every form in every turn draws exactly the marks its attributes say (a box per square corner,
// one or two ticks per side of a length another side shares), at one screen size, in plain ink at
// 3:1 or better on its felt, and no two marks touch at the smallest card the sort draws at
// 960 × 600. Cards without a form (every K–2 card) draw none of these marks.

import { QUAD_COLORS, QUAD_SCALES, QUAD_TURNS } from '@number-island/engine';
import {
  QUAD_FORMS,
  QUAD_GEOMETRY,
  QUAD_R,
  type QuadForm,
  quadAttributes,
  quadMarks,
  quadSides,
  SHAPE_KINDS,
  type ShapeCard,
} from '@number-island/shared';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AREA } from '../../test-support/areaStory';
import { contrastRatio, MIN_TARGET_PX, PALETTE, type PaletteColor } from '../../tokens/tokens';
import { pickLayout, sortSizes } from '../shape-sort/ShapeSortWidget';
import {
  QUAD_BOX_PX,
  QUAD_MARK_FULL_UNIT,
  QUAD_MARK_STROKE_PX,
  QUAD_TICK_GAP_PX,
  QUAD_TICK_PX,
  quadMarkScale,
  ShapeView,
  shapeColor,
  shapeExtent,
  shapeSetFelt,
} from './ShapeView';

const card = (form: QuadForm, rotationDeg = 0, scale = 1, color = 'yellow'): ShapeCard => {
  const a = quadAttributes(form);
  return {
    id: 'c0',
    shape: a.kind,
    form,
    rotationDeg,
    scale,
    color,
    props: {
      sides: 4,
      corners: 4,
      rightAngles: a.rightAngles,
      equalSides: a.equalSides,
      parallelPairs: a.parallelPairs,
      curved: false,
      closed: true,
      solid: false,
    },
  };
};

const count = (svg: string, cls: string) => svg.split(`class="${cls}"`).length - 1;

describe('every form, every turn: the marks drawn are its attributes', () => {
  for (const form of QUAD_FORMS) {
    it(form, () => {
      const a = quadAttributes(form);
      const m = quadMarks(QUAD_GEOMETRY[form].points);
      for (const turn of [0, ...QUAD_TURNS]) {
        const svg = renderToStaticMarkup(
          createElement(ShapeView, { card: card(form, turn), size: 96 }),
        );
        expect(count(svg, 'ni-shape__box'), `${form}@${turn}`).toBe(a.rightAngles);
        expect(count(svg, 'ni-shape__tick')).toBe(m.ticks.reduce((s, t) => s + t, 0));
        expect(svg).toContain(`data-ticks="${m.ticks.join('')}"`);
        // The marks sit inside the turned group: they turn with the shape.
        if (turn) expect(svg).toMatch(new RegExp(`rotate\\(${turn}\\)">.*ni-shape__form-marks`));
        // Four boxes means four square corners, every side ticked alike means all the same length.
        expect(a.rightAngles === 4).toBe(m.squareCorners.length === 4);
        expect(a.equalSides).toBe(m.ticks.every((t) => t === 1));
      }
    });
  }

  it('K–2 cards (no form) draw no form marks, and keep their stitch', () => {
    for (const kind of SHAPE_KINDS) {
      const svg = renderToStaticMarkup(
        createElement(ShapeView, {
          card: { shape: kind, rotationDeg: 0, scale: 1, color: 'yellow' },
          size: 96,
        }),
      );
      expect(svg).not.toContain('ni-shape__form-marks');
    }
    expect(shapeSetFelt([{ shape: 'square', scale: 1 }], 1.5).stitch).toBe(true);
    expect(shapeSetFelt([{ shape: 'square', scale: 1, form: 'square' }], 1.5).stitch).toBe(false);
  });
});

describe('marks are plain ink at 3:1 or better on every felt a form is drawn in', () => {
  it.each(QUAD_COLORS)('%s', (name) => {
    const fill = /^var\(--color-([a-z-]+)\)$/.exec(shapeColor(name).fill)?.[1] as PaletteColor;
    expect(contrastRatio(PALETTE.ink, PALETTE[fill])).toBeGreaterThanOrEqual(4.3);
  });
});

/**
 * The smallest a sort card's face is drawn at 960 × 600 (the pick layout's picture is larger):
 * every way five cards can lie in the tray and two or three bins, in the short area.
 */
function smallestSortFace(): number {
  let face = Number.POSITIVE_INFINITY;
  const area = { ...AREA.landscapeMin, compact: true, kMode: false, minT: MIN_TARGET_PX['g1-up'] };
  for (const nBins of [2, 3]) {
    const splits: number[][] = [];
    const rec = (left: number, acc: number[]) => {
      if (acc.length === nBins) splits.push(acc);
      else for (let k = 0; k <= left; k += 1) rec(left - k, [...acc, k]);
    };
    rec(5, []);
    for (const bins of splits) {
      const tray = 5 - bins.reduce((s, b) => s + b, 0);
      // The longest words of the bins' names (binWordWidth: "rectangle", "rhombus", "both";
      // "corners", "square"), names on two lines.
      const binMins = nBins === 3 ? [196, 156, 112] : [156, 156];
      const s = sortSizes({ ...area, tray, bins, binMins, headLines: 2 });
      // Cards in a bin never pile up or leave it: the row fits the bin it is in.
      bins.forEach((n, i) => {
        const w = s.binWidths[i] as number;
        // Cards, gaps, 16 px padding and the 4 px border each side.
        const card = n > 0 && s.bin < s.full ? s.bin : s.full;
        const gap = s.bin < s.full ? 6 : 12;
        if (n > 0)
          expect(n * card + (n - 1) * gap + 32 + 8, `${bins} bin ${i}`).toBeLessThanOrEqual(w);
      });
      const faceOf = (outer: number) => (outer < s.full ? outer - 12 : outer - 16);
      face = Math.min(face, faceOf(s.full), faceOf(s.tray), faceOf(s.bin));
    }
  }
  return face;
}

describe('no two marks touch, at the smallest card drawn at 960 × 600', () => {
  const gap = 1.5; // px of clear felt kept between any two marks
  const cases = [
    { name: 'sort', face: smallestSortFace(), scales: [1] },
    {
      name: 'find-all',
      face: pickLayout({ ...AREA.landscapeMin, cards: 6, kMode: false, minT: 64 }).size,
      scales: [...QUAD_SCALES],
    },
  ];
  for (const c of cases) {
    it(`${c.name} (smallest face ${c.face} px)`, () => {
      const big = Math.max(...c.scales);
      for (const scale of c.scales) {
        // A set is drawn on one scale: the biggest card's extent fits the face.
        const unit = c.face / (2 * shapeExtent({ shape: 'square', form: 'square', scale: big }));
        // Below QUAD_MARK_FULL_UNIT the picture is a scaled copy: checking it there checks it at
        // every smaller size.
        const k = quadMarkScale(unit);
        const at = Math.max(unit, QUAD_MARK_FULL_UNIT);
        for (const form of QUAD_FORMS) {
          const pts = QUAD_GEOMETRY[form].points;
          const m = quadMarks(pts);
          const lens = quadSides(pts).map((l) => (l * scale * at * k) / k);
          lens.forEach((len, i) => {
            const boxes = [i, (i + 1) % 4].filter((v) => m.squareCorners.includes(v)).length;
            const ticks = m.ticks[i] ?? 0;
            // Along the side: each box's arm with half its stroke, the ticks' block, two gaps.
            const boxRoom = QUAD_BOX_PX + QUAD_MARK_STROKE_PX / 2;
            const tickBlock =
              ticks === 0 ? 0 : (ticks - 1) * QUAD_TICK_GAP_PX + QUAD_MARK_STROKE_PX;
            const need =
              ticks === 0 ? 2 * boxRoom + (boxes === 2 ? gap : 0) : len / 2 - tickBlock / 2;
            if (ticks > 0 && boxes > 0)
              expect(need - boxRoom, `${form} side ${i} at ${scale}`).toBeGreaterThanOrEqual(gap);
            if (ticks === 0 && boxes === 2) expect(len).toBeGreaterThanOrEqual(need);
            // Ticks never reach a corner.
            if (ticks > 0) expect(len / 2 - tickBlock / 2).toBeGreaterThanOrEqual(QUAD_TICK_PX / 2);
          });
          // A tick never leaves the card's drawing box (it crosses its side by half its length):
          // its far end stays inside the circle the box is drawn round, with its stroke.
          const extentPx = shapeExtent({ shape: 'square', form: 'square', scale: big }) * at;
          pts.forEach((a, i) => {
            const ticks = m.ticks[i] ?? 0;
            if (ticks === 0) return;
            const b = pts[(i + 1) % 4] as readonly [number, number];
            const mid = Math.hypot(a[0] + b[0], a[1] + b[1]) / 2;
            const off = ((ticks - 1) * QUAD_TICK_GAP_PX) / 2;
            const reach = Math.hypot(mid * scale * at + QUAD_TICK_PX / 2, off);
            expect(reach + QUAD_MARK_STROKE_PX / 2, `${form} side ${i}`).toBeLessThanOrEqual(
              extentPx,
            );
          });
          expect(QUAD_R * scale * at).toBeLessThan(extentPx);
        }
      }
    });
  }
});

it('the marks keep their full size on a sort card at 960 × 600, and shrink only below it', () => {
  // A five-card sort with nothing in its bins, in the 960 × 600 widget area (906 × 373).
  const s = sortSizes({
    ...AREA.landscapeMin,
    compact: true,
    kMode: false,
    minT: 64,
    tray: 5,
    bins: [0, 0, 0],
    binMins: [196, 156, 112],
    headLines: 2,
  });
  const unit = (s.full - 16) / (2 * shapeExtent({ shape: 'square', form: 'square', scale: 1 }));
  expect(quadMarkScale(unit)).toBe(1);
  expect(quadMarkScale(QUAD_MARK_FULL_UNIT / 2)).toBe(0.5);
});
