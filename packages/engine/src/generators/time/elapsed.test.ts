// K02 slice 6b: time.elapsed over its whole range (every start hour and five-minute start, every
// duration), time.clock's minute pick and lens, and money.coins `change` over every price; the
// two new misconception rules. Each item is checked by its own format model and checker, its
// worked solution replays to a correct answer, and no step before the last says a number.

import { type ItemFormat, type ItemTemplate, widgetConfigSchema } from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { formatModel } from '../../formats';
import { countUpStops } from '../../formats/make-change';
import { checkResponse } from '../../items/check';
import { generateItemFromParams } from '../../items/generate';
import { itemExampleCorrect, itemSolution, replaySteps } from '../../items/solution';
import { changeIsPrice, elapsedHundred } from '../../misconceptions/rules/elapsedChange';
import { registry } from '../index';
import { CHANGE_PAID, changeHops, changeOk } from '../money/change';
import { minuteTimes, timeOptionId } from './clock';
import {
  addMinutes,
  ELAPSED_MINUTES_MAX,
  elapsedHops,
  hundredDifference,
  spanFits,
  TIMELINE_ACROSS_MAX,
} from './elapsed';

let nextId = 0;
function tpl(generator: string, format: ItemFormat, params = {}): ItemTemplate {
  nextId += 1;
  return {
    id: `T.${generator}.${format}.${nextId}`,
    skillId: 'X.01',
    format,
    tier: format === 'clock-set' || format === 'make-change' ? 'concrete' : 'pictorial',
    generator,
    params,
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  };
}

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

/** The item is valid for its format, its example answer is right, and its solution replays. */
function expectSound(item: ReturnType<typeof generateItemFromParams>, t: ItemTemplate) {
  expect(widgetConfigSchema.safeParse(item.widget).success).toBe(true);
  const model = formatModel(item.widget.format);
  expect(model?.configSchema.safeParse(item.widget).success).toBe(true);
  expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
  const steps = itemSolution(item, t);
  // No step before the last names a number.
  for (const s of steps.slice(0, -1)) expect(Object.values(s.vars ?? {})).toEqual([]);
  const r = replaySteps(item, steps);
  expect(r && checkResponse(item, r).correct).toBe(true);
}

const STARTS = Array.from({ length: 12 }, (_, i) => i * 5);
const DURATIONS = Array.from({ length: ELAPSED_MINUTES_MAX / 5 }, (_, i) => (i + 1) * 5);

describe('time.elapsed', () => {
  it('adds minutes on a 12-hour face (12:55 + 20 is 1:15; back over 12 too)', () => {
    expect(addMinutes(12, 55, 20)).toEqual({ h: 1, m: 15 });
    expect(addMinutes(3, 40, 20)).toEqual({ h: 4, m: 0 });
    expect(addMinutes(1, 15, -20)).toEqual({ h: 12, m: 55 });
    expect(addMinutes(11, 50, 25)).toEqual({ h: 12, m: 15 });
  });

  it('within ends at most on the next o’clock; across passes it and ends before the second', () => {
    expect(spanFits('within', 0, 5)).toBe(true);
    expect(spanFits('within', 40, 20)).toBe(true);
    expect(spanFits('within', 40, 25)).toBe(false);
    expect(spanFits('across', 40, 20)).toBe(false);
    expect(spanFits('across', 55, 20)).toBe(true);
    expect(spanFits('across', 5, 115)).toBe(false);
    expect(spanFits('across', 0, 115)).toBe(true);
  });

  it('hops go to the o’clock first, and sum to the duration', () => {
    expect(elapsedHops(50, 20)).toEqual([10, 10]);
    expect(elapsedHops(10, 25)).toEqual([15, 10]);
    expect(elapsedHops(45, 30)).toEqual([15, 15]);
    for (const m of STARTS) {
      for (const d of DURATIONS) {
        if (m + d >= 120) continue;
        const hops = elapsedHops(m, d);
        expect(hops.reduce((a, b) => a + b, 0)).toBe(d);
        if (m + d > 60) {
          let at = m;
          const stops = hops.map((h) => {
            at += h;
            return at;
          });
          expect(stops).toContain(60);
        }
      }
    }
  });

  it('the hundred mistake: 3:50 to 4:10 is 60; 12:50 to 1:10 too', () => {
    expect(hundredDifference(3, 50, 20)).toBe(60);
    expect(hundredDifference(12, 50, 20)).toBe(60);
    expect(hundredDifference(3, 10, 20)).toBe(20);
  });

  const line = tpl('time.elapsed', 'number-line-jump');
  const pad = tpl('time.elapsed', 'number-pad');
  const set = tpl('time.elapsed', 'clock-set');

  it('a worked clock-set turns the long hand the whole time, on or back (review R1: 3:50 + 60)', () => {
    const model = formatModel('clock-set');
    for (const unknown of ['end', 'start']) {
      for (const m of STARTS) {
        for (const minutes of DURATIONS) {
          const span = m + minutes <= 60 ? 'within' : 'across';
          if (!spanFits(span, m, minutes)) continue;
          const item = generateItemFromParams(set, { h: 3, m, minutes, span, unknown });
          let s = model?.initialState(item.widget as never) as unknown as { t: number };
          const start = s.t;
          let travelled = 0;
          for (const step of itemSolution(item, set)) {
            if (step.action?.op !== 'drag-minute') continue;
            const next = model?.apply(s as never, step.action) as unknown as { t: number };
            const d = (next.t - s.t + 720) % 720;
            travelled += unknown === 'end' ? d : 720 - d;
            // Each step turns the long hand at most half round, in the asked direction.
            expect(unknown === 'end' ? d : 720 - d).toBeLessThanOrEqual(30);
            s = next;
          }
          expect(travelled, `${unknown} ${m}+${minutes}`).toBe(minutes);
          expect((s.t - start + 720) % 720).toBe(unknown === 'end' ? minutes : 720 - minutes);
        }
      }
    }
  });

  it('every start and duration builds a sound timeline, pad and clock-set item', () => {
    for (const span of ['within', 'across']) {
      for (let h = 1; h <= 12; h += 1) {
        for (const m of STARTS) {
          for (const minutes of DURATIONS) {
            if (!spanFits(span, m, minutes)) continue;
            const base = { h, m, minutes, span };
            if (span === 'across' && minutes > TIMELINE_ACROSS_MAX) {
              expect(() =>
                generateItemFromParams(line, { ...base, unknown: 'duration' }),
              ).toThrow();
            } else {
              const a = generateItemFromParams(line, { ...base, unknown: 'duration' });
              expectSound(a, line);
              const w = a.widget.format === 'number-line-jump' ? a.widget : null;
              // One hour of five-minute spaces, holding the start, the end and the o'clock.
              expect((w?.max ?? 0) - (w?.min ?? 0)).toBe(60);
              expect(w?.min).toBeLessThanOrEqual(m);
              expect(w?.max).toBeGreaterThanOrEqual(m + minutes);
              if (span === 'across') expect(w?.min).toBeLessThan(60);
              if (span === 'across') expect(w?.max).toBeGreaterThan(60);
              expect(w?.clockHour).toBe(h);
              expect(w?.start).toBe(m);
              expect(w?.target).toBe(m + minutes);
            }
            expectSound(generateItemFromParams(pad, { ...base, unknown: 'duration' }), pad);
            for (const unknown of ['end', 'start']) {
              const c = generateItemFromParams(set, { ...base, unknown });
              expectSound(c, set);
              const cw = c.widget.format === 'clock-set' ? c.widget : null;
              const end = addMinutes(h, m, minutes);
              expect(cw?.target).toEqual(unknown === 'end' ? end : { h, m });
              expect(cw?.start).toEqual(unknown === 'end' ? { h, m } : end);
              expect(cw?.showDigital).toBe(false);
              expect(cw?.elapsed?.before === true).toBe(unknown === 'start');
            }
          }
        }
      }
    }
  });

  it('refuses a duration off five, out of its span, or the wrong unknown for a format', () => {
    expect(() =>
      generateItemFromParams(line, { h: 3, m: 10, minutes: 7, span: 'within' }),
    ).toThrow();
    expect(() =>
      generateItemFromParams(line, {
        h: 3,
        m: 50,
        minutes: 20,
        span: 'within',
        unknown: 'duration',
      }),
    ).toThrow();
    expect(() =>
      generateItemFromParams(set, {
        h: 3,
        m: 10,
        minutes: 20,
        span: 'within',
        unknown: 'duration',
      }),
    ).toThrow();
    expect(() =>
      generateItemFromParams(pad, { h: 3, m: 10, minutes: 20, span: 'within', unknown: 'end' }),
    ).toThrow();
  });

  it('MC.elapsed-hundred: only across the hour, on the pad and the timeline total', () => {
    const p = generateItemFromParams(pad, {
      h: 3,
      m: 50,
      minutes: 20,
      span: 'across',
      unknown: 'duration',
    });
    expect(elapsedHundred.predict?.(p)).toEqual({ kind: 'number', value: 60 });
    expect(elapsedHundred.match(p, { kind: 'number', value: 60 })).toBe(true);
    expect(elapsedHundred.match(p, { kind: 'number', value: 20 })).toBe(false);
    const l = generateItemFromParams(line, {
      h: 12,
      m: 55,
      minutes: 20,
      span: 'across',
      unknown: 'duration',
    });
    const predicted = elapsedHundred.predict?.(l);
    expect(predicted).toEqual({ kind: 'state', value: { jumps: [5, 15], value: 60 } });
    expect(predicted && elapsedHundred.match(l, predicted)).toBe(true);
    expect(predicted && checkResponse(l, predicted).correct).toBe(false);
    const within = generateItemFromParams(pad, {
      h: 3,
      m: 10,
      minutes: 20,
      span: 'within',
      unknown: 'duration',
    });
    expect(elapsedHundred.predict?.(within)).toBeNull();
  });
});

describe('time.clock minute pick and lens (TIM.03)', () => {
  it('the minute pick set is a fixed partition: the hour pair times m and its mirror in its five', () => {
    expect(minuteTimes(3, 22)).toEqual([
      { h: 3, m: 22 },
      { h: 3, m: 23 },
      { h: 4, m: 22 },
      { h: 4, m: 23 },
    ]);
    for (let h = 1; h <= 12; h += 1) {
      for (let m = 0; m < 60; m += 1) {
        if (m % 5 === 0) continue;
        const set = minuteTimes(h, m);
        expect(set).toContainEqual({ h, m });
        for (const o of set) {
          expect(o.m % 5).not.toBe(0);
          expect(Math.floor(o.m / 5)).toBe(Math.floor(m / 5));
          expect(minuteTimes(o.h, o.m)).toEqual(set);
        }
      }
    }
  });

  const pick = tpl('time.clock', 'clock-read', { mode: 'minute', input: 'pick', ask: 'time' });
  const read = tpl('time.clock', 'clock-read');
  it('every hour and minute off a five builds a sound pick with the lens; the pad takes any minute', () => {
    for (let h = 1; h <= 12; h += 1) {
      for (let m = 0; m < 60; m += 1) {
        const r = generateItemFromParams(read, { mode: 'read', h, m, lens: true });
        expectSound(r, read);
        expect(r.widget.format === 'clock-read' && r.widget.lens).toBe(true);
        if (m % 5 === 0) {
          expect(() =>
            generateItemFromParams(pick, { mode: 'minute', input: 'pick', ask: 'time', h, m }),
          ).toThrow();
          continue;
        }
        const item = generateItemFromParams(pick, {
          mode: 'minute',
          input: 'pick',
          ask: 'time',
          h,
          m,
          lens: true,
        });
        expectSound(item, pick);
        expect(item.answer).toEqual({ kind: 'choice', id: timeOptionId(h, m) });
      }
    }
  });

  it('no lens unless asked: main’s clock-read items are unchanged', () => {
    const r = generateItemFromParams(read, { mode: 'read', h: 3, m: 20 });
    expect(r.widget.format === 'clock-read' && 'lens' in r.widget).toBe(false);
  });
});

describe('money.coins change (MON.07)', () => {
  it('the change params draw nothing by default, so shipped money items keep their seeds (review R1)', () => {
    const params = registry.get('money.coins')?.params ?? {};
    for (const k of ['price', 'paid', 'line']) expect(params[k]?.default.kind, k).toBe('const');
    // Review R2: the default price makes a true item with either amount paid.
    const price = params.price?.default;
    for (const paid of CHANGE_PAID) {
      expect(price?.kind === 'const' && changeOk(Number(price.value), paid), `paid ${paid}`).toBe(
        true,
      );
    }
  });

  const mc = tpl('money.coins', 'make-change', { mode: 'change' });
  const nl = tpl('money.coins', 'number-line-jump', { mode: 'change' });

  it('a price is drawable only when the count-up fits the tray and no stop or price is the change', () => {
    let n = 0;
    for (const paid of CHANGE_PAID) {
      for (let price = 1; price < paid; price += 1) {
        const ok = changeOk(price, paid);
        const hops = changeHops(price, paid);
        if (!ok) continue;
        n += 1;
        expect(hops?.length).toBeLessThanOrEqual(5);
        expect(price).not.toBe(paid - price);
        const stops = countUpStops(
          price,
          (hops ?? []).map(
            (c) => ({ 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' })[c] as string,
          ),
        );
        expect(stops.at(-1)).toBe(paid);
        expect(stops.slice(0, -1)).not.toContain(paid - price);
      }
    }
    expect(n).toBeGreaterThan(20);
    expect(changeOk(50, 100)).toBe(false); // the price is the change
    expect(changeOk(75, 100)).toBe(true); // one quarter
    expect(changeOk(65, 100)).toBe(true);
    expect(changeOk(100, 100)).toBe(false);
    expect(changeOk(30, 40)).toBe(false); // 40 is not paid
  });

  it('every drawable price builds a sound make-change item (both lines) and count-up line item', () => {
    for (const paid of CHANGE_PAID) {
      for (let price = 1; price < paid; price += 1) {
        if (!changeOk(price, paid)) {
          expect(() => generateItemFromParams(mc, { mode: 'change', price, paid })).toThrow();
          continue;
        }
        for (const line of [true, false]) {
          const item = generateItemFromParams(mc, { mode: 'change', price, paid, line });
          expectSound(item, mc);
          expect(item.widget.format === 'make-change' && item.widget.countUpLine).toBe(line);
        }
        const l = generateItemFromParams(nl, { mode: 'change', price, paid });
        expectSound(l, nl);
        // MC.change-is-price: the price as change, on both formats.
        const p1 = changeIsPrice.predict?.(l);
        expect(p1 && changeIsPrice.match(l, p1)).toBe(true);
        expect(p1 && checkResponse(l, p1).correct).toBe(false);
        const m1 = generateItemFromParams(mc, { mode: 'change', price, paid });
        const p2 = changeIsPrice.predict?.(m1);
        if (p2) {
          expect(changeIsPrice.match(m1, p2)).toBe(true);
          expect(checkResponse(m1, p2).correct).toBe(false);
        }
        expect(changeIsPrice.match(m1, itemExampleCorrect(m1, mc))).toBe(false);
      }
    }
  });
});
