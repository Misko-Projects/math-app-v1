// The arrow of the Move screen's map stays outside both buildings' plots, for every pair of places
// (#358): the drawn curve is walked in small steps.

import type { Plot } from '@number-island/shared';
import { plotBox } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { arrowPath } from './MoveMap';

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
