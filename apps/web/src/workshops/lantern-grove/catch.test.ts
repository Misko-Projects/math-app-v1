// What the standing lantern shows (#368): nothing before an answer gives the number away, a wrong
// answer looks the same whatever it was, and a right one shows exactly what was counted or made.

import type { ResponseValue, WidgetConfig } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import type { Cue } from '../play/PlayScreen';
import { catchView } from './catch';
import { catchLayout, LOOKS } from './GroveCatch';

const tap = (count: number, over: object = {}, sprite = 'shell') =>
  ({
    format: 'tap-count',
    set: { count, sprite, layout: 'line', layoutSeed: 1 },
    mode: 'how-many',
    input: 'auto',
    marks: true,
    countAloud: true,
    ...over,
  }) as unknown as WidgetConfig;
const make = (target: number, sprite = 'crab') =>
  ({
    format: 'make-set',
    target,
    mode: 'make',
    source: { sprite, supply: target + 3 },
    container: 'boat',
    capacity: 20,
    showRunningCount: false,
  }) as unknown as WidgetConfig;
const number = (value: number): ResponseValue => ({ kind: 'number', value });
const set = (count: number): ResponseValue => ({ kind: 'state', value: { count, removed: 0 } });
const cue = (kind: Cue['kind']): Cue => ({ kind, say: undefined });

const view = (
  widget: WidgetConfig,
  c: Cue | null = null,
  response: ResponseValue | null = null,
  templateId = 'CNT.05.t1',
) =>
  catchView({
    phase: c ? 'feedback' : 'answer',
    cue: c,
    given: response ? { widget, response } : null,
    question: { templateId, widget },
  });

describe('the standing lantern', () => {
  it('is closed before the answer, whatever the number', () => {
    for (const n of [0, 1, 7, 20]) {
      expect(view(tap(n))).toEqual({ kind: 'closed' });
      expect(view(make(n), null, null, 'CNT.04.t1')).toEqual({ kind: 'closed' });
    }
  });

  it('holds one light for each firefly counted or gathered', () => {
    expect(view(tap(7), cue('right'), number(7))).toEqual({ kind: 'lit', count: 7 });
    expect(view(tap(20), cue('right'), number(20))).toEqual({ kind: 'lit', count: 20 });
    expect(view(tap(0), cue('right'), number(0))).toEqual({ kind: 'lit', count: 0 });
    expect(view(make(9), cue('right'), set(9), 'CNT.04.t1')).toEqual({ kind: 'lit', count: 9 });
  });

  it('is open and empty after any wrong answer, the last one too', () => {
    for (const kind of ['again', 'onward'] as const)
      for (const n of [0, 6, 8, 19])
        expect(view(tap(7), cue(kind), number(n))).toEqual({ kind: 'empty' });
    expect(view(make(9), cue('again'), set(4), 'CNT.04.t1')).toEqual({ kind: 'empty' });
  });

  it('closes again when the child works on another try', () => {
    expect(view(tap(7), cue('again'))).toEqual({ kind: 'closed' });
  });

  it('stands only beside questions that count fireflies', () => {
    // CNT.03 keeps its shells (its lesson names them), and stones, tones and orders stay as they are.
    expect(view(tap(7), cue('right'), number(7), 'CNT.03.t1')).toBeNull();
    expect(view(tap(7, {}, 'stone'))).toBeNull();
    expect(view(tap(7, { mode: 'ordinal' }))).toBeNull();
    expect(view(tap(21))).toBeNull();
    // Fingers on two hands are drawn as hands.
    const hands = { ...make(5), container: 'hands' } as unknown as WidgetConfig;
    expect(view(hands, cue('right'), set(5), 'SUB.05.t1')).toBeNull();
    // A set split in two parts has no one number to gather.
    const split = { ...make(5), mode: 'take-away', start: 5 } as unknown as WidgetConfig;
    expect(view(split, cue('right'), set(2), 'CPS.01.t1')).toBeNull();
    expect(view({ format: 'dot-flash' } as unknown as WidgetConfig)).toBeNull();
    expect(catchView({ phase: 'answer', cue: null, given: null })).toBeNull();
  });
});

describe('the lights', () => {
  it.each(Object.entries(LOOKS))(
    '%s: apart, in fives, the tens apart, inside the glass',
    (_, look) => {
      for (let n = 1; n <= 20; n += 1) {
        const { w, top, bottom, lights } = catchLayout(look, n);
        expect(lights).toHaveLength(n);
        expect(look.light).toBeGreaterThanOrEqual(9);
        lights.forEach((a, i) => {
          expect(a.x).toBeGreaterThanOrEqual(5);
          expect(a.x + look.light).toBeLessThanOrEqual(w - 5);
          expect(a.y).toBeGreaterThanOrEqual(top);
          expect(a.y + look.light).toBeLessThanOrEqual(bottom);
          for (const b of lights.slice(i + 1)) {
            const apart = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) - look.light;
            expect(apart).toBeGreaterThanOrEqual(4);
          }
        });
        const [first, second] = [lights.slice(0, 10), lights.slice(10)];
        if (second.length > 0) {
          const axis = look.second === 'below' ? 'y' : 'x';
          const gap =
            Math.min(...second.map((l) => l[axis])) -
            Math.max(...first.map((l) => l[axis])) -
            look.light;
          expect(gap).toBeGreaterThanOrEqual(look.gap * 2);
        }
      }
    },
  );

  it('stand in the middle of the glass, as much room above them as below', () => {
    for (const look of Object.values(LOOKS)) {
      for (let n = 1; n <= 20; n += 1) {
        const { top, bottom, lights } = catchLayout(look, n);
        const above = Math.min(...lights.map((l) => l.y)) - top;
        const below = bottom - Math.max(...lights.map((l) => l.y)) - look.light;
        expect(above).toBeCloseTo(below, 5);
      }
    }
  });

  it('is one size for every number up to ten, and before every answer', () => {
    for (const look of Object.values(LOOKS)) {
      const closed = catchLayout(look, 0).w;
      for (let n = 1; n <= 10; n += 1) expect(catchLayout(look, n).w).toBe(closed);
    }
    expect(catchLayout(LOOKS.tall, 20).w).toBe(catchLayout(LOOKS.tall, 0).w);
  });
});
