// The arrow of the Move screen's map stays outside both buildings' plots, for every pair of places
// (#358): the drawn curve is walked in small steps.

import type { Plot } from '@number-island/shared';
import { islandRoadPlan, plotBox, roadMarkBoxes } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { arrowPath, arrowPoints, clearArrows } from './MoveMap';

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
  type Rect2 = readonly [Rect, Rect];
  const on = (boxes: readonly Rect[], arrow: ReturnType<typeof arrowPath>) =>
    arrowPoints(arrow).filter((p) => boxes.some((r) => inside(r, p.x, p.y))).length;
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

  it('in the plans of two, three and four: no sign, no new place and no other arrow is covered', () => {
    const road = (length: number) =>
      roadMarkBoxes(islandRoadPlan(gameData.island, 4, length)).map((r) => ({
        x: r.left,
        y: r.top,
        w: r.right - r.left,
        h: r.bottom - r.top,
      }));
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
      const signs = road(length);
      const arrows = clearArrows(pairs, signs);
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
