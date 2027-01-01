// @vitest-environment node
// Where the preview of a piece in hand stands, and which plots are offered (#285).

import type { Plot } from '@number-island/shared';
import { MIN_TARGET_PX, plotBox } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { offeredPlots } from '../building/PlotTargets';
import type { SceneMap } from '../building/sceneMap';
import { landBox } from '../layout';
import { leadArrow, type Rect } from './marks';
import { previewPlot, samePlot, stepPlot } from './preview';

const { gameData } = fixtureContent();
const ONE = [1, 1] as const;
const LAND = landBox(gameData.island, gameData.island.rings.length);
const at = (scale: number): SceneMap => ({
  scale,
  point: (x, y) => ({ left: x * scale, top: y * scale }),
});

describe('where the preview stands', () => {
  const offered: Plot[] = [
    [1, 1],
    [5, 3],
    [9, 6],
  ];
  const look = (
    was: Plot | null,
    plots: readonly Plot[] = offered,
    stands: Plot | null = null,
    refused: Plot | null = null,
  ) => previewPlot(was, plots, ONE, stands, LAND, refused);

  it('nearest to where the piece stands; a piece from the tray, to the middle of the land', () => {
    expect(look(null, offered, [2, 1])).toEqual([1, 1]);
    expect(look(null, offered, [9, 5])).toEqual([9, 6]);
    expect(look(null)).toEqual([5, 3]);
    expect(look(null, [...offered].reverse())).toEqual([5, 3]);
    expect(look(null, [])).toBeNull();
  });

  it('stays while its plot is offered, whatever else comes or goes, and wherever the piece went', () => {
    expect(look([9, 6])).toEqual([9, 6]);
    expect(look([9, 6], [[2, 2], ...offered], [1, 2])).toEqual([9, 6]);
    // Its plot was taken: nearest to where the piece stands again.
    expect(look([9, 6], offered.slice(0, 2), [1, 2])).toEqual([1, 1]);
  });

  it('a refused plot sends it to the next nearest', () => {
    expect(look([5, 3], offered, null, [5, 3])).not.toEqual([5, 3]);
    expect(look([1, 1], offered, [2, 1], [1, 1])).toEqual([5, 3]);
    // The only one: it is still offered, so it is still shown.
    expect(look([5, 3], [[5, 3]], null, [5, 3])).toEqual([5, 3]);
  });
});

describe('the arrow keys', () => {
  it('go to the nearest plot on that side, straight ahead before aside, and stay at the end', () => {
    const offered: Plot[] = [
      [2, 2],
      [4, 2],
      [3, 3],
      [2, 5],
    ];
    expect(stepPlot('ArrowRight', [2, 2], offered, ONE)).toEqual([4, 2]);
    expect(stepPlot('ArrowLeft', [4, 2], offered, ONE)).toEqual([2, 2]);
    expect(stepPlot('ArrowDown', [2, 2], offered, ONE)).toEqual([2, 5]);
    expect(stepPlot('ArrowDown', [4, 2], offered, ONE)).toEqual([3, 3]);
    expect(stepPlot('ArrowUp', [2, 5], offered, ONE)).toEqual([2, 2]);
    expect(stepPlot('ArrowUp', [2, 2], offered, ONE)).toEqual([2, 2]);
    expect(stepPlot('Enter', [2, 2], offered, ONE)).toBeNull();
  });
});

describe('the arrow to the preview', () => {
  /** How far a point is from a box; negative inside it. */
  const off = (p: { x: number; y: number }, b: Rect) =>
    Math.max(b.x - p.x, p.x - b.x - b.w, b.y - p.y, p.y - b.y - b.h);

  it('starts beside the piece and ends beside the preview, in neither, wherever they stand', () => {
    const wrong: string[] = [];
    for (const shape of [ONE, [2, 1], [1, 2], [2, 2]] as const)
      for (let x = 0; x < 9; x++)
        for (let y = 0; y < 9; y++) {
          if (x === 4 && y === 4) continue;
          const [a, z] = [plotBox([4, 4], shape), plotBox([x, y], shape)];
          const { from, to } = leadArrow(a, z);
          // Two that overlap both ways: it may end on the far side of the piece.
          const both = Math.abs(x - 4) < shape[0] && Math.abs(y - 4) < shape[1];
          if (Math.abs(off(from, a)) > 10 || off(from, z) < 0)
            wrong.push(`from ${shape} ${x},${y}`);
          if ((!both && Math.abs(off(to, z)) > 10) || off(to, a) < 0)
            wrong.push(`to ${shape} ${x},${y}`);
        }
    expect(wrong).toEqual([]);
  });
});

describe('the plots offered', () => {
  const plots = gameData.island.rings.flatMap((r) => r.plots) as Plot[];
  const shapes = [ONE, [2, 1], [2, 2]] as const;
  const scales = [0.3, 0.436, 0.5, 0.6, 0.735, 1];

  it('there is always one while there is a legal plot, also where all lie under other controls', () => {
    const missing: string[] = [];
    for (const size of Object.values(MIN_TARGET_PX))
      for (const scale of scales)
        for (const shape of shapes) {
          for (const plot of plots)
            for (const taken of [undefined, () => true])
              if (offeredPlots([plot], shape, at(scale), size, taken).length !== 1)
                missing.push(`${plot} ${shape} at ${scale}, ${size} px`);
          if (offeredPlots(plots, shape, at(scale), size, () => true).length === 0)
            missing.push(`all plots at ${scale}, ${size} px`);
        }
    expect(missing).toEqual([]);
    expect(offeredPlots([], ONE, at(1), 80, () => true)).toEqual([]);
  });

  it('kindergarten’s larger targets cost no place: they stand a little apart, each still on its plot', () => {
    // The land of a young family, as large as the home draws it at 960 × 600 and in portrait.
    const open = gameData.island.rings.slice(0, 3).flatMap((r) => r.plots) as Plot[];
    const legal = open.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const scale of [0.56, 0.612, 0.735, 0.747]) {
      const [small, large] = [64, 80].map((size) => offeredPlots(legal, ONE, at(scale), size));
      expect(large?.length, `at ${scale}`).toBe(small?.length);
      for (const t of large ?? []) {
        const b = plotBox(t.plot, ONE);
        expect(Math.abs(t.left + t.width / 2 - (b.x + b.w / 2) * scale)).toBeLessThan(50 * scale);
        expect(Math.abs(t.top + t.height / 2 - (b.y + b.h / 2) * scale)).toBeLessThan(35 * scale);
      }
    }
  });

  it('kindergarten’s are at least 80 px and 12 px apart; those under a control are left out', () => {
    for (const scale of scales)
      for (const shape of shapes) {
        const out = offeredPlots(plots, shape, at(scale), MIN_TARGET_PX.k);
        for (const [i, a] of out.entries()) {
          expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(80);
          for (const b of out.slice(i + 1)) {
            const dx = Math.max(a.left - b.left - b.width, b.left - a.left - a.width);
            const dy = Math.max(a.top - b.top - b.height, b.top - a.top - a.height);
            expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(12 - 1e-6);
          }
        }
      }
    // Wide pieces end to end keep exactly the gap: at every scale each of them is offered.
    const row: Plot[] = [0, 2, 4, 6, 8].map((x) => [x, 7]);
    for (let scale = 0.5; scale < 1; scale += 0.0137)
      expect(offeredPlots(row, [2, 1], at(scale), 80)).toHaveLength(row.length);
    const all = offeredPlots(plots, ONE, at(0.5), 64);
    const [first] = all;
    const some = offeredPlots(
      plots,
      ONE,
      at(0.5),
      64,
      (left) => left < (first?.left ?? 0) + (first?.width ?? 0),
    );
    expect(some.length).toBeGreaterThan(0);
    expect(some.some((t) => samePlot(t.plot, first?.plot ?? null))).toBe(false);
  });
});
