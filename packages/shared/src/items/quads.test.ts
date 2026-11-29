import { describe, expect, it } from 'vitest';
import { QUAD_FORMS } from './core';
import { QUAD_GEOMETRY, QUAD_R, quadAngles, quadAttributes, quadMarks, quadSides } from './quads';

describe('grade 3 quadrilateral forms', () => {
  it.each(QUAD_FORMS)('%s fits the shared circle, centred', (f) => {
    const r = QUAD_GEOMETRY[f].points.map(([x, y]) => Math.hypot(x, y));
    expect(Math.max(...r)).toBeCloseTo(QUAD_R, 6);
  });

  it.each(QUAD_FORMS)('%s: a corner that is not square is at least 20° from square', (f) => {
    for (const a of quadAngles(QUAD_GEOMETRY[f].points)) {
      const off = Math.abs(a - 90);
      expect(off < 1e-6 || off >= 20 - 1e-6, `${f} ${a}`).toBe(true);
    }
  });

  it.each(QUAD_FORMS)('%s: sides of different lengths differ by at least a quarter', (f) => {
    const s = quadSides(QUAD_GEOMETRY[f].points);
    for (const a of s)
      for (const b of s) {
        const rel = Math.abs(a - b) / Math.max(a, b);
        expect(rel < 1e-6 || rel >= 0.25, `${f} ${a} ${b}`).toBe(true);
      }
  });

  it('marks and attributes of each form', () => {
    const got = Object.fromEntries(
      QUAD_FORMS.map((f) => {
        const m = quadMarks(QUAD_GEOMETRY[f].points);
        const a = quadAttributes(f);
        return [f, [a.kind, m.squareCorners.length, m.ticks.join(''), m.pattern, a.parallelPairs]];
      }),
    );
    expect(got).toEqual({
      square: ['square', 4, '1111', 'all', 2],
      'rect-3-2': ['rectangle', 4, '2121', 'opposite-pairs', 2],
      'rhombus-60': ['rhombus', 0, '1111', 'all', 2],
      'rhombus-70': ['rhombus', 0, '1111', 'all', 2],
      'trapezoid-iso': ['trapezoid', 0, '0101', 'one-pair', 1],
      kite: ['kite', 0, '1221', 'adjacent-pairs', 0],
      quad: ['quadrilateral', 0, '0000', 'none', 0],
    });
  });
});
