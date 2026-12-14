// The place-value chart picture (#17 slice 7a): its layout holds every shipped draw at its
// legibility minimums in the pier's picture box, and its accessible name reads place by place,
// never a whole numeral the child is asked for.

import { describe, expect, it } from 'vitest';
import { formatNumeral, groupDigitText, numberPhrases, numeralValue } from '../numerals';
import {
  answerDigitAt,
  describePvChart,
  digitAt,
  layoutPvChart,
  PV_CHART_COL_MIN,
  PV_CHART_DIGIT_MAX,
  PV_CHART_DIGIT_MIN,
  PV_CHART_HEAD_PX,
  PV_CHART_HEAD_PX_MAX,
  type PvChartSpec,
  pvChartHeadPx,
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
    '{a} plus {b}, written in columns on a place-value chart, with an answer row under them.',
  'ui.widget.pvc.take':
    '{a} minus {b}, written in columns on a place-value chart, with an answer row under them.',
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
    expect(l.col).toBe(104);
    expect(l.digit).toBe(PV_CHART_DIGIT_MAX);
    expect(l.opW).toBe(0);
    expect(l.periods).toBe(false);
    expect(l.w).toBeLessThanOrEqual(520);
  });

  it('five and six places head their columns by period; four places by place name', () => {
    expect(layoutPvChart({ places: 5, rows: [55423] }, 520, 300).periods).toBe(true);
    expect(layoutPvChart({ places: 6, rows: [920758] }, 520, 300).periods).toBe(true);
    expect(layoutPvChart({ places: 4, rows: [2635] }, 520, 300).periods).toBe(false);
  });
});

describe('pvChartHeadPx', () => {
  it('never under 14 px; larger names only where the column clears them', () => {
    expect(pvChartHeadPx(PV_CHART_COL_MIN, true)).toBe(PV_CHART_HEAD_PX);
    expect(pvChartHeadPx(PV_CHART_COL_MIN, false)).toBe(PV_CHART_HEAD_PX);
    expect(pvChartHeadPx(93, true)).toBe(PV_CHART_HEAD_PX_MAX);
    expect(pvChartHeadPx(200, false)).toBe(PV_CHART_HEAD_PX_MAX);
  });
});

describe('answerDigitAt', () => {
  it('right-aligns the typed digits by place', () => {
    expect([5, 4, 3, 2, 1, 0].map((p) => answerDigitAt('8423', p))).toEqual([
      '',
      '',
      '8',
      '4',
      '2',
      '3',
    ]);
    expect(answerDigitAt('', 0)).toBe('');
  });

  it('digits past the columns share the highest column, so the whole entry shows', () => {
    const row = (typed: string, places: number) =>
      Array.from({ length: places }, (_, k) => answerDigitAt(typed, places - 1 - k, places));
    expect(row('1000000', 6)).toEqual(['10', '0', '0', '0', '0', '0']);
    expect(row('1234567', 4)).toEqual(['1234', '5', '6', '7']);
    expect(row('842344', 6)).toEqual(['8', '4', '2', '3', '4', '4']);
    expect(row('42', 6)).toEqual(['', '', '', '', '4', '2']);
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
      '482,596 plus 359,748, written in columns on a place-value chart, with an answer row under them.',
    );
    expect(add).not.toContain('842,344');
    const take = name({ kind: 'pv-chart', places: 4, rows: [9732, 9480], op: '-' });
    expect(take).toBe(
      '9,732 minus 9,480, written in columns on a place-value chart, with an answer row under them.',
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
    expect(numberPhrases(-1234567)).toEqual([-1, 2, 3, 4, 5, 6, 7].map((number) => ({ number })));
  });
});
