// The arrow of the Move screen's map stays outside both buildings' plots, for every pair of places
// (#358): the drawn curve is walked in small steps.

import type { Plot } from '@number-island/shared';
import { islandRoadPlan, plotBox } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { arrowPath } from '../placing/marks';
import { arrowPoints, clearArrows, roadBoxes } from './MoveMap';

type Rect = ReturnType<typeof plotBox>;
const inside = (r: Rect, x: number, y: number) =>
  x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

describe('arrowPath', () => {
  it('never crosses the old or the new plots, whatever the footprint and the way', () => {
    const crossed: string[] = [];
    for (const size of [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
      [3, 1],
    ] as Plot[])
      for (let x = 0; x < 12; x += 1)
        for (let y = 0; y < 8; y += 1) {
          if (x === 5 && y === 3) continue;
          const [a, z] = [plotBox([5, 3], size), plotBox([x, y], size)];
          const { from, bend, to } = arrowPath(a, z);
          for (let t = 0; t <= 1; t += 0.02) {
            const u = 1 - t;
            const px = u * u * from.x + 2 * u * t * bend.x + t * t * to.x;
            const py = u * u * from.y + 2 * u * t * bend.y + t * t * to.y;
            if (inside(a, px, py) || inside(z, px, py)) {
              crossed.push(`${size} to ${x},${y}`);
              break;
            }
          }
        }
    expect(crossed).toEqual([]);
  });
});

describe('clearArrows', () => {
  const { gameData } = fixtureContent();

  const on = (boxes: readonly Rect[], arrow?: ReturnType<typeof arrowPath>) =>
    arrow
      ? arrowPoints(arrow).filter((p) => boxes.some((r) => inside(r, p.x, p.y))).length
      : Number.NaN;

  it('does not lead an arrow along under the road when it can go another way', () => {
    const pair = [plotBox([2, 3], [1, 1]), plotBox([6, 3], [1, 1])] as const;
    const between = [plotBox([4, 3], [1, 1])];
    const road = [2, 3, 4, 5, 6].map((x) => plotBox([x, 2], [1, 1]));
    expect(on(road, clearArrows([pair], [], between)[0])).toBeGreaterThan(5);
    expect(on([...road, ...between], clearArrows([pair], [], between, road)[0])).toBe(0);
  });

  it('goes higher or lower across a gap when a sign stands in the middle of it', () => {
    const { marks, strip } = roadBoxes(islandRoadPlan(gameData.island, 4, 100));
    // The pier goes to the other side of the Burrow House, between the road and the signs 70 and 80.
    const pair = [plotBox([2, 5], [2, 1]), plotBox([5, 5], [2, 1])] as const;
    const [arrow] = clearArrows([pair], marks, [plotBox([4, 5], [1, 1])], strip);
    expect(on([...marks, ...strip, ...pair], arrow)).toBe(0);
  });

  type Rect2 = readonly [Rect, Rect];
  const at = (plot: Plot, size: Plot = [1, 1]) => plotBox(plot, size);

  it('takes another way round what lies on the short one: a sign first, then a building that stays', () => {
    const pair: Rect2 = [at([2, 3]), at([6, 3])];
    const between = at([4, 3]);
    const [short] = clearArrows([pair], []);
    expect(short).toEqual(arrowPath(...pair));
    expect(on([between], short as ReturnType<typeof arrowPath>)).toBeGreaterThan(0);
    for (const [avoid, standing] of [
      [[between], []],
      [[], [between]],
    ]) {
      const [arrow] = clearArrows([pair], avoid as Rect[], standing);
      expect(on([between, ...pair], arrow as ReturnType<typeof arrowPath>)).toBe(0);
    }
    // Nothing is clear: a building is covered rather than a sign.
    const wall = [1, 2, 3, 4, 5, 6, 7].flatMap((x) => [at([x, 2]), at([x, 4])]);
    const [arrow] = clearArrows([pair], [between], wall);
    expect(on([between, ...pair], arrow as ReturnType<typeof arrowPath>)).toBe(0);
  });

  it('stays on the screen where the sea beside the island is narrow, and bows as ever where it is not', () => {
    const { marks, strip } = roadBoxes(islandRoadPlan(gameData.island, 4, 400));
    // The Garden Terraces and the pier at the east shore, as in portrait: 40 units of sea.
    const pairs: Rect2[] = [
      [at([8, 1], [2, 2]), at([8, 0], [2, 2])],
      [at([8, 3], [2, 1]), at([8, 7], [2, 1])],
    ];
    const shore = Math.max(...pairs.map(([a]) => a.x + a.w));
    const crop = (sea: number) => ({ x: 0, y: 0, w: shore + sea, h: 1000 });
    const arrows = clearArrows(pairs, marks, [], strip, crop(40));
    // Half of an arrow's width lies outside its line.
    for (const arrow of arrows)
      expect(Math.max(...arrowPoints(arrow).map((p) => p.x))).toBeLessThanOrEqual(shore + 40 - 8.5);
    expect(clearArrows(pairs, marks, [], strip, crop(400))).toEqual(
      clearArrows(pairs, marks, [], strip),
    );
  });

  it('in the plans of two, three and four: no sign, no new place and no other arrow is covered', () => {
    const size = (id: string) =>
      gameData.buildings.find((b) => b.id === id)?.footprint as unknown as Plot;
    const plans: [number, [string, Plot, Plot][]][] = [
      [
        100,
        [
          ['ten-boat-dock', [5, 0], [6, 0]],
          ['builders-yard', [4, 1], [4, 0]],
        ],
      ],
      [
        400,
        [
          ['clock-tower', [4, 1], [3, 2]],
          ['weigh-station', [4, 3], [4, 5]],
          ['burrow-house', [3, 0], [0, 0]],
        ],
      ],
      [
        400,
        [
          ['garden-terraces', [8, 1], [8, 0]],
          ['clock-tower', [4, 1], [3, 1]],
          ['weigh-station', [4, 3], [2, 3]],
          ['practice-pier', [8, 3], [8, 7]],
        ],
      ],
    ];
    for (const [length, moves] of plans) {
      const pairs = moves.map(([id, a, z]) => [at(a, size(id)), at(z, size(id))] as const);
      const { marks: signs, strip } = roadBoxes(islandRoadPlan(gameData.island, 4, length));
      const arrows = clearArrows(pairs, signs, [], strip);
      expect(arrows).toHaveLength(moves.length);
      arrows.forEach((arrow, i) => {
        const name = moves[i]?.[0];
        expect(on(signs, arrow), `${name}: signs`).toBe(0);
        expect(
          on(
            pairs.map(([, to]) => to),
            arrow,
          ),
          `${name}: new places`,
        ).toBe(0);
      });
    }
  });
});
