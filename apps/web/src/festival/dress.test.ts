// @vitest-environment node
// The event dress keeps clear of everything built (#25 slice 3): over seeded layouts of the
// compiled island, from bare to every plot filled, no piece stands on, beside or just in front of a
// building, nor touching a road stone and its number; a full island gets fewer pieces, never worse.

import type { IslandState, Plot } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { footprintPlots, freeAnchors } from '@/island/building/rules';
import { clearOfBuilt, festivalDress } from './dress';

const { gameData } = fixtureContent();
const NO_COLLECTION = { decorOwned: {} };

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

/** An island with `rings` rings open and up to `count` buildings placed at seeded free plots. */
function layout(seed: number, rings: number, count: number): IslandState['buildings'] {
  const next = rng(seed);
  const buildings: IslandState['buildings'] = {};
  for (let k = 0; k < count; k++) {
    const def = gameData.buildings[Math.floor(next() * gameData.buildings.length)];
    if (!def) break;
    const free = freeAnchors(gameData, { ringsUnlocked: rings, buildings }, def.footprint);
    if (free.length === 0) {
      // Try the smallest building before calling the island full.
      const small = gameData.buildings.find((d) => d.footprint[0] * d.footprint[1] === 1);
      const left = small
        ? freeAnchors(gameData, { ringsUnlocked: rings, buildings }, small.footprint)
        : [];
      const at = left[Math.floor(next() * left.length)];
      if (!small || !at) break;
      buildings[`b${k}`] = { buildingId: small.id, plot: at, level: 1, placedBy: null, ts: k };
      continue;
    }
    const at = free[Math.floor(next() * free.length)] as Plot;
    buildings[`b${k}`] = { buildingId: def.id, plot: at, level: 1, placedBy: null, ts: k };
  }
  return buildings;
}

describe('festivalDress keeps clear of the built island', () => {
  const rings = gameData.island.rings.length;
  const cases: { seed: number; rings: number; count: number }[] = [];
  for (let seed = 1; seed <= 24; seed++)
    for (let r = 1; r <= rings; r++)
      for (const count of [0, 2, 5, 9, 1000]) cases.push({ seed, rings: r, count });

  it('places no piece on, beside or in front of a building, nor touching the road', () => {
    let full = 0;
    for (const c of cases) {
      const island = {
        ringsUnlocked: c.rings,
        buildings: layout(c.seed, c.rings, c.count),
        decor: {},
      };
      if (c.count === 1000 && c.rings === rings) full++;
      for (const festival of gameData.festivals) {
        const { event } = festivalDress(gameData, island, NO_COLLECTION, festival.rewardDecor);
        expect(event.length).toBeLessThanOrEqual(4);
        for (const piece of event) {
          const plots = footprintPlots(piece.pos as Plot, piece.def.footprint);
          expect(clearOfBuilt(gameData, island, plots), JSON.stringify({ c, piece })).toBe(true);
        }
        const keys = event.flatMap((p) =>
          footprintPlots(p.pos as Plot, p.def.footprint).map(([x, y]) => `${x},${y}`),
        );
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
    expect(full).toBe(24);
  });

  // The start ring is three plots on the road, so it gets none; the second ring (the first
  // resident's, before any festival's days of play) has open rows away from the road.
  it('an island with its second ring open and nothing built still shows the pieces', () => {
    const island = { ringsUnlocked: 2, buildings: {}, decor: {} };
    for (const festival of gameData.festivals) {
      if (festival.rewardDecor.length === 0) continue;
      expect(
        festivalDress(gameData, island, NO_COLLECTION, festival.rewardDecor).event.length,
      ).toBeGreaterThan(0);
    }
  });

  it('the rule itself: a plot just in front of a building, or by a road stone, is refused', () => {
    const def = gameData.buildings[0];
    const stone = gameData.island.road[0];
    if (!def || !stone) throw new Error('fixture has buildings and a road');
    const island = {
      buildings: {
        b: { buildingId: def.id, plot: [4, 4] as Plot, level: 1 as const, placedBy: null, ts: 0 },
      },
    };
    expect(clearOfBuilt(gameData, island, [[4, 4 + def.footprint[1]]])).toBe(false);
    expect(clearOfBuilt(gameData, { buildings: {} }, [[stone.plot[0] + 1, stone.plot[1]]])).toBe(
      false,
    );
  });
});
