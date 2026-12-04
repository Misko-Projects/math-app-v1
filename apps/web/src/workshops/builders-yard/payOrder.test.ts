// The yard's truth (#32 W10): every tray place shows the product the runner really pays for that
// unit, and the yard's end shows, after an accepted answer, the product that answer paid and
// nothing else.

import type { Recipe } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { dealMaterials } from '@/runner/TaskRunner';
import { countProducts, payOrder } from './payOrder';
import { viewFor } from './YardScene';

/** What unit k (0-based) pays, by the runner's own deal. */
function paidBy(reward: Recipe, k: number): string {
  const before = dealMaterials(reward, k);
  const after = dealMaterials(reward, k + 1);
  const id = Object.keys(after).find(
    (m) => (after[m as keyof Recipe] ?? 0) > (before[m as keyof Recipe] ?? 0),
  );
  if (!id) throw new Error(`unit ${k} pays nothing`);
  return id;
}

/** 04 §6.3: one unit per item, the two products alternating (glass first, as the yard lists them). */
const yardReward = (items: number): Recipe => ({
  glass: Math.ceil(items / 2),
  beam: Math.floor(items / 2),
});

describe('payOrder (the tray in pay order)', () => {
  // Every yard request the planner made in the task 0 sweep had 5 items; other lengths are checked
  // too, so a longer or shorter request still shows the truth.
  it.each([1, 2, 3, 4, 5, 6, 7, 10])(
    'place k shows what the runner pays for unit k, for a %i-item request',
    (items) => {
      const reward = yardReward(items);
      const order = payOrder(reward);
      expect(order).toHaveLength(items);
      for (let k = 0; k < items; k += 1) expect(order[k], `unit ${k}`).toBe(paidBy(reward, k));
      expect(countProducts(order)).toEqual({ glass: reward.glass, beam: reward.beam ?? 0 });
    },
  );

  it('alternates glass and beams for the planned 5-item request: G B G B G', () => {
    expect(payOrder({ glass: 3, beam: 2 })).toEqual(['glass', 'beam', 'glass', 'beam', 'glass']);
  });

  it('follows the deal whatever order the reward lists them in', () => {
    const reward: Recipe = { beam: 2, glass: 3 };
    const order = payOrder(reward);
    for (let k = 0; k < 5; k += 1) expect(order[k]).toBe(paidBy(reward, k));
  });
});

describe('viewFor (the yard end shows only what an accepted answer paid)', () => {
  const order = payOrder({ glass: 3, beam: 2 });
  const given = { widget: {} as never, response: {} as never };
  const right = { kind: 'right', say: 'fb.correct.1' } as const;
  const again = { kind: 'again', say: 'fb.retry' } as const;

  it('shows nothing before an answer', () => {
    expect(viewFor({ key: 1, cue: null, given: null }, order, null, 0)).toBeNull();
  });

  it.each([0, 1, 2, 3, 4])(
    'after a right answer that paid unit %i: that unit’s product, made',
    (unit) => {
      expect(viewFor({ key: 7, cue: right, given }, order, { key: 7, unit }, unit + 1)).toEqual({
        product: order[unit],
        made: true,
      });
    },
  );

  it('a right answer that paid nothing (another task paid the last unit): nothing', () => {
    expect(viewFor({ key: 8, cue: right, given }, order, { key: 7, unit: 4 }, 5)).toBeNull();
  });

  it('a wrong first try or a missed turn: the next place’s product, waiting', () => {
    expect(viewFor({ key: 9, cue: again, given }, order, null, 1)).toEqual({
      product: 'beam',
      made: false,
    });
    expect(viewFor({ key: 9, cue: null, given, missed: true }, order, null, 2)).toEqual({
      product: 'glass',
      made: false,
    });
  });

  it('a wrong try or a missed turn with the tray full (a right warm-up paid a unit): nothing waits', () => {
    expect(viewFor({ key: 9, cue: again, given }, order, null, 5)).toBeNull();
    expect(viewFor({ key: 9, cue: null, given, missed: true }, order, null, 5)).toBeNull();
  });

  it('a request that pays nothing shows nothing', () => {
    expect(viewFor({ key: 1, cue: right, given }, [], null, 0)).toBeNull();
  });
});
