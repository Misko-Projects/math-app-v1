// The station's truth (#32 W11): every tray place shows the product the runner really pays for that
// unit (rope, flag, rope, …), and the quay's end shows, after an accepted answer, the product that
// answer paid and nothing else.

import type { Recipe } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { dealMaterials } from '@/runner/TaskRunner';
import { countProducts, payOrder, viewFor } from '../play/payOrder';
import { weighStation } from '.';
import { isStationProduct, STATION_PRODUCTS } from './StationScene';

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

/** 04 §6.3 (`materialsFor`): one unit per item, the two products alternating, rope first. */
const stationReward = (items: number): Recipe => ({
  rope: Math.ceil(items / 2),
  flag: Math.floor(items / 2),
});

const order = (reward: Recipe) => payOrder(reward, isStationProduct);

describe('the station tray in pay order (#32 W11)', () => {
  it('makes rope and flags, rope first, as the planner plans them', () => {
    expect(weighStation.produces).toEqual(['rope', 'flag']);
  });

  // The planner's request lengths: 5 to 10 items (task 0); shorter ones are checked too.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'place k shows what the runner pays for unit k, for a %i-item request',
    (items) => {
      const reward = stationReward(items);
      const places = order(reward);
      expect(places).toHaveLength(items);
      for (let k = 0; k < items; k += 1) expect(places[k], `unit ${k}`).toBe(paidBy(reward, k));
      expect(countProducts(places, STATION_PRODUCTS)).toEqual({
        rope: reward.rope,
        flag: reward.flag ?? 0,
      });
    },
  );

  it('alternates for the planned 5-item request: rope, flag, rope, flag, rope', () => {
    expect(order({ rope: 3, flag: 2 })).toEqual(['rope', 'flag', 'rope', 'flag', 'rope']);
  });

  it('follows the deal whatever order the reward lists them in', () => {
    const reward: Recipe = { flag: 2, rope: 3 };
    const places = order(reward);
    for (let k = 0; k < 5; k += 1) expect(places[k]).toBe(paidBy(reward, k));
  });

  it('draws no piece for a product the station does not make', () => {
    expect(order({ rope: 1, glass: 1 })).toEqual(['rope']);
  });
});

describe('viewFor at the quay (only what an accepted answer paid)', () => {
  const places = order({ rope: 3, flag: 2 });
  const given = { widget: {} as never, response: {} as never };
  const right = { kind: 'right', say: 'fb.correct.1' } as const;
  const again = { kind: 'again', say: 'fb.retry' } as const;

  it('shows nothing before an answer', () => {
    expect(viewFor({ key: 1, cue: null, given: null }, places, null, 0)).toBeNull();
  });

  it.each([0, 1, 2, 3, 4])('after a right answer that paid unit %i: that product, made', (unit) => {
    expect(viewFor({ key: 7, cue: right, given }, places, { key: 7, unit }, unit + 1)).toEqual({
      product: places[unit],
      made: true,
    });
  });

  it('a right answer that paid nothing (a lesson turn, or another task paid): nothing', () => {
    expect(viewFor({ key: 8, cue: right, given }, places, { key: 7, unit: 4 }, 5)).toBeNull();
    expect(viewFor({ key: 8, cue: right, given }, places, null, 0)).toBeNull();
  });

  it('a wrong first try or a missed turn: the next place’s product, waiting', () => {
    expect(viewFor({ key: 9, cue: again, given }, places, null, 1)).toEqual({
      product: 'flag',
      made: false,
    });
    expect(viewFor({ key: 9, cue: null, given, missed: true }, places, null, 2)).toEqual({
      product: 'rope',
      made: false,
    });
  });

  it('a wrong try with the tray full: nothing waits', () => {
    expect(viewFor({ key: 9, cue: again, given }, places, null, 5)).toBeNull();
  });
});
