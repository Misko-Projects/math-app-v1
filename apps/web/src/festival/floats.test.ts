// @vitest-environment node
// A festival's floats (#25 slice 3): over every seeded layout of the compiled island, from the
// first ring bare to every plot built, with no road, part of it and all of it laid, and at every
// size the scene draws them (960 × 600, 1280 × 800 and 800 × 1280, K and G1+), at least
// MIN_FLOATS floats ride round the island, and none covers a building's art, the road's trail, its
// numbers or the next stone's tap target, sits on land, or lies outside the frame the scene keeps
// in its room (so none is under the Home button, the row or the play button).

import { landPlots, plotBox } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import {
  FLOAT_PX,
  FLOATS,
  type FloatSize,
  festivalFloats,
  floatIsClear,
  floatObstacles,
  floatRect,
  floatSizeFor,
  litSlots,
  MIN_FLOATS,
  sceneFrame,
  sceneRoom,
} from './floats';
import { layout, layoutCases } from './layouts.test-support';

const { gameData } = fixtureContent();
const lastStone = Math.max(...gameData.island.road.map((s) => s.n));
const VIEWPORTS = [
  { w: 960, h: 600 },
  { w: 1280, h: 800 },
  { w: 800, h: 1280 },
];

/** Every float size the scene draws for an island with `rings` rings open. */
function sizesFor(rings: number) {
  return VIEWPORTS.flatMap((vp) =>
    [true, false].map((k) => {
      const frame = sceneFrame(gameData.island, rings, vp, k, true);
      return { vp, k, frame, size: frame.floatSize as FloatSize };
    }),
  );
}

describe('festivalFloats', () => {
  it(`shows at least ${MIN_FLOATS} floats on every island at every size, none over anything built`, () => {
    let full = 0;
    let fewest = FLOATS;
    const wrong: string[] = [];
    const sizes = new Map(
      Array.from({ length: gameData.island.rings.length }, (_, i) => [i + 1, sizesFor(i + 1)]),
    );
    const landOf = new Map(
      Array.from({ length: gameData.island.rings.length }, (_, i) => [
        i + 1,
        landPlots(gameData.island, i + 1).map((p) => plotBox(p)),
      ]),
    );
    for (const c of layoutCases(gameData)) {
      const buildings = layout(gameData, c.seed, c.rings, c.count);
      if (c.count === 1000 && c.rings === gameData.island.rings.length) full++;
      for (const roadLength of [0, Math.round(lastStone / 2), lastStone]) {
        const island = { ringsUnlocked: c.rings, roadLength, buildings };
        const obstacles = floatObstacles(gameData, island);
        for (const { vp, k, frame, size } of sizes.get(c.rings) ?? []) {
          const floats = festivalFloats(gameData, island, size, obstacles);
          const where = () => JSON.stringify({ c, roadLength, vp, k, floats: floats.length });
          fewest = Math.min(fewest, floats.length);
          if (floats.length < MIN_FLOATS || floats.length > FLOATS) wrong.push(`count ${where()}`);
          // The room the scene keeps for the island, in scene units (the crop maps the screen).
          const scale = vp.w / frame.crop.w;
          const { room } = sceneRoom(vp, k);
          const view = {
            left: frame.crop.x + room.left / scale,
            right: frame.crop.x + room.right / scale,
            top: frame.crop.y + room.top / scale,
            bottom: frame.crop.y + room.bottom / scale,
          };
          for (const f of floats) {
            if (!floatIsClear(f, obstacles, size, frame.horizon)) wrong.push(`covers ${where()}`);
            const r = floatRect(f, size);
            const inRoom =
              r.left >= view.left - 0.5 &&
              r.right <= view.right + 0.5 &&
              r.top >= view.top - 0.5 &&
              r.bottom <= view.bottom + 0.5;
            if (!inRoom) wrong.push(`out of the room ${where()}`);
            const onLand = (landOf.get(c.rings) ?? []).some(
              (b) => f.x > b.x && f.x < b.x + b.w && f.y > b.y && f.y < b.y + b.h,
            );
            if (onLand) wrong.push(`on land ${where()}`);
          }
          for (const a of floats)
            for (const b of floats) {
              if (a === b) continue;
              const ra = floatRect(a, size);
              const rb = floatRect(b, size);
              const apart =
                ra.right <= rb.left ||
                rb.right <= ra.left ||
                ra.bottom <= rb.top ||
                rb.bottom <= ra.top;
              if (!apart) wrong.push(`overlap ${where()}`);
            }
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(full).toBe(24);
    expect(fewest).toBeGreaterThanOrEqual(MIN_FLOATS);
  }, 60_000);

  it('a float reads on screen at every size: at least 44 px across', () => {
    for (let rings = 1; rings <= gameData.island.rings.length; rings++)
      for (const { vp, k, frame, size } of sizesFor(rings)) {
        const px = size.w * 2 * (vp.w / frame.crop.w);
        expect(px, JSON.stringify({ rings, vp, k })).toBeGreaterThanOrEqual(44);
        expect(px).toBeLessThanOrEqual(FLOAT_PX.w * 1.6);
      }
  });

  it('the rule itself: a spot under a building, or on the road, is refused', () => {
    const def = gameData.buildings.find((d) => d.art === 'building/lighthouse');
    if (!def) throw new Error('fixture has the lighthouse');
    const island = {
      ringsUnlocked: gameData.island.rings.length,
      roadLength: lastStone,
      buildings: {
        b: {
          buildingId: def.id,
          plot: [4, 2] as [number, number],
          level: 1 as const,
          placedBy: null,
          ts: 0,
        },
      },
    };
    const size = floatSizeFor(0.5);
    const obstacles = floatObstacles(gameData, island);
    // Just behind the lighthouse's plot: its tower rises over this water.
    const behind = plotBox([4, 2]);
    expect(floatIsClear({ x: behind.x + 60, y: behind.y - 80 }, obstacles, size)).toBe(false);
    const stone = obstacles.trail[0];
    if (!stone) throw new Error('fixture has a road');
    expect(floatIsClear(stone, obstacles, size)).toBe(false);
  });

  it('lights none at the start, a pair more each quarter of the row, all at the end', () => {
    const eight = Array.from({ length: FLOATS }, (_, slot) => ({ slot }));
    expect(litSlots(eight, 0, 10).size).toBe(0);
    expect(litSlots(eight, 2, 10).size).toBe(0);
    expect(litSlots(eight, 3, 10).size).toBe(2);
    expect(litSlots(eight, 5, 10).size).toBe(4);
    expect(litSlots(eight, 8, 10).size).toBe(6);
    expect(litSlots(eight, 9, 10).size).toBe(6);
    expect(litSlots(eight, 10, 10).size).toBe(FLOATS);
    // Each pair is opposite: the lit ones are spread round the island.
    expect([...litSlots(eight, 3, 10)].sort()).toEqual([0, 4]);
    // With a float left out, pairs are of the floats shown: half lit at half the row.
    const seven = eight.filter((f) => f.slot !== 4);
    expect(litSlots(seven, 5, 10).size).toBe(4);
    expect([...litSlots(seven, 3, 10)].sort()).toEqual([0, 2]);
    expect(litSlots(seven, 10, 10).size).toBe(7);
  });
});
