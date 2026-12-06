// Seeded island layouts for the festival dress tests: from bare to every plot filled.

import type { GameData, IslandState, Plot } from '@number-island/shared';
import { freeAnchors } from '@/island/building/rules';

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

/** An island with `rings` rings open and up to `count` buildings placed at seeded free plots. */
export function layout(
  gameData: GameData,
  seed: number,
  rings: number,
  count: number,
): IslandState['buildings'] {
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

/** Every layout case: 24 seeds × each ring count × 0, 2, 5, 9 buildings and every plot filled. */
export function layoutCases(gameData: GameData) {
  const rings = gameData.island.rings.length;
  const cases: { seed: number; rings: number; count: number }[] = [];
  for (let seed = 1; seed <= 24; seed++)
    for (let r = 1; r <= rings; r++)
      for (const count of [0, 2, 5, 9, 1000]) cases.push({ seed, rings: r, count });
  return cases;
}
