// Kindergarten trading in short or narrow landscape rooms (#330, layout.ts ShortAnswer): where the
// two steps of layout.steps.test.ts fit no pad under the mat at 80 px, the 4 × 3 pad stands beside
// the mat (`pad-beside`), or blocks take lower column headers over the one-row pad (`low-header`).
// Each room is the viewport less 110 px across and 246 px down, as the pier gives it. The parts are
// those measured in the pier in kindergarten mode (layout.k960.test.ts).
import type { WidgetConfigOf } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  ageSizes,
  DISK_FLOOR,
  itemStates,
  LOW_HEADER,
  padBesideSize,
  padSize,
  pathStates,
  planCaps,
  planMat,
  planSteps,
  READ_CARD_GAP,
  type ShortAnswer,
  type StepsParts,
  stateCaps,
  stepsCaps,
  stepsHeader,
  stepsHold,
  U_FLOOR,
  workCardSize,
} from './layout';

type Config = WidgetConfigOf<'base-ten-trade'>;

const hto = (v: number) => ({
  hundreds: Math.floor(v / 100),
  tens: Math.floor(v / 10) % 10,
  ones: v % 10,
});
const compute = (a: number, op: '+' | '-', b: number, showAlgorithm = false): Config => ({
  format: 'base-ten-trade',
  start: hto(a),
  operation: { op, operand: hto(b) },
  goal: 'compute',
  showAlgorithm,
  thenAsk: true,
});
const RODS: StepsParts = { bare: { w: 132, h: 86 }, card: { w: 298, h: 86 }, button: 80 };
const DISKS: StepsParts = { bare: { w: 149, h: 74 }, card: { w: 337, h: 74 }, button: 80 };
const algorithm = (places: number): StepsParts => ({
  bare: { w: 176, h: 86 },
  card: workCardSize(places, 'k'),
  button: 80,
});

const room = (viewport: string): [number, number] => {
  const [w, h] = viewport.split('x').map(Number) as [number, number];
  return [w - 110, h - 246];
};
const plan = (
  c: Config,
  parts: StepsParts,
  [width, height]: readonly [number, number],
  short?: ShortAnswer,
  tradeRow = false,
) =>
  planSteps({
    age: 'k',
    width,
    height,
    base: planCaps(c),
    path: tradeRow && !planCaps(c).disks ? itemStates(c) : pathStates(c),
    parts,
    tradeRow,
    short,
  });

/** Two-digit blocks (MDA.03, .08, .10, .12) and hundreds as disks, some carrying into a thousand. */
const BLOCKS: readonly [string, Config, StepsParts][] = [
  ['MDA.03: 49 + 49', compute(49, '+', 49), RODS],
  ['MDA.08: 59 + 17', compute(59, '+', 17), RODS],
  ['MDA.12: 98 − 19', compute(98, '-', 19), RODS],
];
const DISK_ITEMS: readonly [string, Config, StepsParts][] = [
  ['MDA.05: 717 + 55', compute(717, '+', 55), DISKS],
  ['a carry into a thousand: 986 + 47', compute(986, '+', 47), DISKS],
  ['MDA.07: 176 + 86, the algorithm', compute(176, '+', 86, true), algorithm(4)],
  ['a carry into a thousand, the algorithm: 578 + 494', compute(578, '+', 494, true), algorithm(4)],
  ['MDA.21: 900 − 111, the algorithm', compute(900, '-', 111, true), algorithm(3)],
];

/** What the play screen's header grows by once an answer is right (a K room 6 px shorter). */
const RIGHT_ANSWER = 6;

describe('the pad beside the mat', () => {
  it('its column: Back and "check" over the 4 × 3 pad, 356 × 374 px', () => {
    expect(padSize('4x3', 'k')).toEqual({ w: 356, h: 276 });
    expect(padBesideSize(80, 'k')).toEqual({ w: 356, h: 374 });
  });

  it.each(['1024x640', '1024x700', '960x768'])('at %s: every item fits at 80 px', (viewport) => {
    const at = room(viewport);
    for (const [name, c, parts] of [...BLOCKS, ...DISK_ITEMS]) {
      const plans = [false, true]
        .map((tradeRow) => plan(c, parts, at, 'pad-beside', tradeRow))
        .filter((p) => p.fits);
      expect(plans.length, name).toBeGreaterThan(0);
      const p = plans.reduce((a, b) => (b.unit > a.unit ? b : a));
      const disks = planCaps(c).disks === true;
      expect(p.unit, name).toBeGreaterThanOrEqual(disks ? DISK_FLOOR : U_FLOOR);
      expect(p.short, name).toBe('pad-beside');
      // The pad is beside the mat, never under it with Back and "check" on its sides.
      expect(p.flank, name).toBeUndefined();
      // The answer step's two columns, and the mat over the card, inside the room.
      const mat = p.under ? { w: p.under.matW, h: p.under.matH } : { w: p.matW, h: p.matH };
      const side = p.under ? p.under.sideW : p.sideW;
      expect(Math.max(mat.w, parts.card.w) + 12 + side, name).toBeLessThanOrEqual(at[0]);
      expect(mat.h + (p.under ? READ_CARD_GAP : 12) + parts.card.h, name).toBeLessThanOrEqual(
        at[1],
      );
      // The room a right answer leaves holds it too, in the same way.
      const after = plan(
        c,
        parts,
        [at[0], at[1] - RIGHT_ANSWER],
        'pad-beside',
        p.tradeRow === true,
      );
      expect(after.fits, `${name}, answered`).toBe(true);
    }
  });

  it('needs its column’s 374 px of height, and not one pixel less', () => {
    const [name, c, parts] = BLOCKS[1] as (typeof BLOCKS)[number];
    const low = plan(c, parts, [914, 373], 'pad-beside');
    expect(low.fits, name).toBe(false);
    expect(low.over.h, name).toBeGreaterThanOrEqual(1);
  });
});

describe('lower headers over the one-row pad', () => {
  it.each(['1110x600', '1280x600'])('at %s: blocks fit at their floor', (viewport) => {
    const at = room(viewport);
    for (const [name, c, parts] of BLOCKS) {
      expect(plan(c, parts, at).fits, `${name}, the usual headers`).toBe(false);
      const p = plan(c, parts, at, 'low-header');
      expect(p.fits, name).toBe(true);
      expect(p.unit, name).toBeGreaterThanOrEqual(U_FLOOR);
      expect(stepsHeader(p), name).toBe(LOW_HEADER);
      const after = plan(c, parts, [at[0], at[1] - RIGHT_ANSWER], 'low-header');
      expect(after.fits, `${name}, answered`).toBe(true);
    }
  });

  it('the plan, the mat drawn from it and its room for splits count the lower header', () => {
    const c = compute(98, '-', 19);
    const p = plan(c, RODS, room('1110x600'), 'low-header');
    const base = planCaps(c);
    const [first] = pathStates(c);
    if (!first) throw new Error('no states');
    const caps = stepsCaps(stateCaps(base, first.mat, null, null));
    const drawn = planMat({
      age: 'k',
      width: p.matW,
      height: p.matH,
      caps: [caps],
      unit: p.unit,
      header: stepsHeader(p),
    });
    expect(drawn.u).toBe(p.unit);
    expect(drawn.totalH).toBeLessThanOrEqual(p.matH);
    expect(ageSizes('k').header - LOW_HEADER).toBe(18);
    expect(stepsHold({ age: 'k', plan: p, base, all: { hundreds: 0, tens: 9, ones: 8 } })).toBe(
      true,
    );
  });
});

describe('at 960 × 600 neither fits: 06 §4’s exception stays', () => {
  it.each([...BLOCKS, ...DISK_ITEMS])('%s', (_name, c, parts) => {
    for (const tradeRow of [false, true]) {
      const p = plan(c, parts, room('960x600'), 'pad-beside', tradeRow);
      expect(p.fits).toBe(false);
      // The pad's column alone is 20 px too tall.
      expect(p.over.h).toBeGreaterThanOrEqual(20);
    }
    if (planCaps(c).disks) return;
    const low = plan(c, parts, room('960x600'), 'low-header');
    expect(low.fits).toBe(false);
    // The one-row pad is 150 px too wide.
    expect(low.over.w).toBeGreaterThanOrEqual(150);
  });
});
