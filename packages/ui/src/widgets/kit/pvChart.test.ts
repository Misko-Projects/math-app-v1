// The place-value chart picture (#17 slice 7a): its layout holds every shipped draw at its
// legibility minimums in the pier's picture box, and its accessible name reads place by place,
// never a whole numeral the child is asked for.

import { describe, expect, it } from 'vitest';
import { formatNumeral, groupDigitText, numberPhrases, numeralValue } from '../numerals';
import {
  describePvChart,
  digitAt,
  layoutPvChart,
  PV_CHART_COL_MIN,
  PV_CHART_DIGIT_MIN,
  type PvChartSpec,
} from './pvChart';

/** The narration lines the name uses (ui.yaml), with their slots filled. */
const LINES: Record<string, string> = {
  'ui.widget.pvc.place.ones': 'ones',
  'ui.widget.pvc.place.tens': 'tens',
  'ui.widget.pvc.place.hundreds': 'hundreds',
  'ui.widget.pvc.place.thousands': 'thousands',
  'ui.widget.pvc.place.ten-thousands': 'ten thousands',
  'ui.widget.pvc.place.hundred-thousands': 'hundred thousands',
  'ui.widget.pvc.name': 'Place-value chart.',
  'ui.widget.pvc.cell': '{place}: {d}.',
  'ui.widget.pvc.add':
    'Place-value chart: {a} plus {b}, written in columns, with an empty answer row.',
  'ui.widget.pvc.take':
    'Place-value chart: {a} minus {b}, written in columns, with an empty answer row.',
  'ui.widget.pvc.marked': 'The {place} column is marked.',
};
const t = (key: string, vars: Record<string, string | number> = {}) =>
  (LINES[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k]));
const num = (n: number) => formatNumeral(n, true);
const name = (spec: PvChartSpec) => describePvChart(spec, t, num);

describe('layoutPvChart', () => {
  // FitPicture lays the chart out in 520 × 300 (the pier's picture box at 960 × 600).
  it('holds the widest shipped chart, six places with two rows and an answer row, at its minimums', () => {
    const l = layoutPvChart({ places: 6, rows: [482596, 359748], op: '+' }, 520, 300);
    expect(l.col).toBeGreaterThanOrEqual(PV_CHART_COL_MIN);
    expect(l.digit).toBeGreaterThanOrEqual(PV_CHART_DIGIT_MIN);
    expect(l.rows).toBe(3);
    expect(l.h).toBeLessThanOrEqual(300);
  });

  it('one row of four places: the widest columns and the largest digits', () => {
    const l = layoutPvChart({ places: 4, rows: [4006] }, 520, 300);
    expect(l.col).toBe(92);
    expect(l.digit).toBe(44);
    expect(l.opW).toBe(0);
    expect(l.w).toBeLessThanOrEqual(520);
  });
});

describe('digitAt', () => {
  it('reads a place, and nothing left of the leading digit', () => {
    expect([3, 2, 1, 0].map((p) => digitAt(4006, p))).toEqual([4, 0, 0, 6]);
    expect(digitAt(4006, 4)).toBeNull();
  });
});

describe('describePvChart', () => {
  it('one number: each place with its digit, highest first, never the numeral whole', () => {
    const s = name({ kind: 'pv-chart', places: 4, rows: [4006] });
    expect(s).toBe('Place-value chart. thousands: 4. hundreds: 0. tens: 0. ones: 6.');
    expect(s).not.toMatch(/4,?006/);
  });

  it('six places, with the marked column named last', () => {
    const s = name({ kind: 'pv-chart', places: 6, rows: [946206], mark: 4 });
    expect(s).toBe(
      'Place-value chart. hundred thousands: 9. ten thousands: 4. thousands: 6. hundreds: 2. tens: 0. ones: 6. The ten thousands column is marked.',
    );
  });

  it('the column algorithm names both numbers, grouped, and never the answer', () => {
    const add = name({ kind: 'pv-chart', places: 6, rows: [482596, 359748], op: '+' });
    expect(add).toBe(
      'Place-value chart: 482,596 plus 359,748, written in columns, with an empty answer row.',
    );
    expect(add).not.toContain('842,344');
    const take = name({ kind: 'pv-chart', places: 4, rows: [9732, 9480], op: '-' });
    expect(take).toBe(
      'Place-value chart: 9,732 minus 9,480, written in columns, with an empty answer row.',
    );
  });
});

describe('grouped numerals', () => {
  it('a number of 1,000 or more takes commas only when the item groups thousands', () => {
    expect(formatNumeral(4006, true)).toBe('4,006');
    expect(formatNumeral(999_999, true)).toBe('999,999');
    expect(formatNumeral(999, true)).toBe('999');
    expect(formatNumeral(4006, false)).toBe('4006');
  });

  it('typed digits are grouped as they are drawn, and stay digits underneath', () => {
    expect(groupDigitText('4006', true)).toBe('4,006');
    expect(groupDigitText('482596', true)).toBe('482,596');
    expect(groupDigitText('400', true)).toBe('400');
    expect(groupDigitText('4006', false)).toBe('4006');
    expect(groupDigitText('', true)).toBe('');
  });
});

describe('numeral labels and their speech', () => {
  it('reads plain and grouped numerals, and nothing else', () => {
    expect(numeralValue('3852')).toBe(3852);
    expect(numeralValue('3,852')).toBe(3852);
    expect(numeralValue('218,181,818')).toBe(218181818);
    expect(numeralValue('-12')).toBe(-12);
    for (const s of ['38,52', '3,8520', ',852', '$1.25', 'seven', '1/2', '', undefined]) {
      expect(numeralValue(s), String(s)).toBeNull();
    }
  });
  it('speaks a whole number to a million, and the digits past it', () => {
    expect(numberPhrases(999999)).toEqual([{ number: 999999 }]);
    expect(numberPhrases(1000000)).toEqual([{ number: 1000000 }]);
    expect(numberPhrases(4117515)).toEqual([4, 1, 1, 7, 5, 1, 5].map((number) => ({ number })));
  });
});
