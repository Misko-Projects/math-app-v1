import type { DecorDef, Plot } from '@number-island/shared';
import { DECOR_IDS } from '@number-island/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { offeredPlots, type PlotTarget, plotRects } from '../building/PlotTargets';
import type { SceneMap } from '../building/sceneMap';
import DecorTray, { dropPlot, TRAY_ICON } from './DecorTray';
import type { DecorItem } from './rules';

// The decor tray: every piece's picture sits inside its 80 px button, in a 60 × 60 box with an
// even margin, with its proportions kept (a tall windmill, lamp, palm or kite is fitted by its
// height). Read from the drawn markup: the picture's width and its viewBox.
const item = (id: string): DecorItem => ({
  instanceId: `${id}-1`,
  def: { id, art: `decor/${id}`, footprint: [1, 1] } as unknown as DecorDef,
  pos: null,
});

describe('the decor tray', () => {
  it('fits every piece in the icon box, proportions kept', () => {
    const html = renderToStaticMarkup(
      <DecorTray
        items={DECOR_IDS.map(item)}
        selected={null}
        width={DECOR_IDS.length * 92}
        onSelect={() => {}}
        canUndo={false}
        onPutAway={() => {}}
        onUndo={() => {}}
        onDone={() => {}}
      />,
    );
    const pictures = [
      ...html.matchAll(
        /data-decor-item="([^"]+)-1"[^>]*>\s*<svg[^>]*?viewBox="([^"]+)"[^>]*?width="([^"]+)"/g,
      ),
    ];
    expect(pictures.map((m) => m[1])).toEqual([...DECOR_IDS]);
    const tooBig: string[] = [];
    for (const [, id, viewBox, width] of pictures) {
      const [, , w, h] = (viewBox ?? '').split(' ').map(Number) as [number, number, number, number];
      const drawnW = Number(width);
      const drawnH = (drawnW * h) / w;
      if (drawnW > TRAY_ICON + 0.01 || drawnH > TRAY_ICON + 0.01)
        tooBig.push(`${id} ${drawnW.toFixed(1)} × ${drawnH.toFixed(1)}`);
      // Each piece fills the box one way: no piece is drawn smaller than it has to be.
      expect(Math.max(drawnW, drawnH)).toBeCloseTo(TRAY_ICON, 1);
    }
    expect(tooBig).toEqual([]);
  });
});

// Decorate's drop (06 §2 "drag decor with snap", 06 §7): the same rule as the shared primitive,
// the distance from the finger to a legal plot's drawn box against the child's snap distance.
describe('where a dragged piece lands (dropPlot)', () => {
  const a = { plot: [2, 3] as [number, number], left: 100, top: 100, width: 80, height: 80 };
  const b = { plot: [5, 3] as [number, number], left: 300, top: 100, width: 80, height: 80 };

  it('on a button, or within the snap distance of its box; not beyond it', () => {
    expect(dropPlot([a, b], { left: 140, top: 140 }, 48)).toEqual([2, 3]);
    expect(dropPlot([a, b], { left: 100 - 48, top: 140 }, 48)).toEqual([2, 3]);
    expect(dropPlot([a, b], { left: 100 - 49, top: 140 }, 48)).toBeNull();
    // A farther setting reaches farther; a nearer one, less far.
    expect(dropPlot([a, b], { left: 100 - 96, top: 140 }, 96)).toEqual([2, 3]);
    expect(dropPlot([a, b], { left: 100 - 30, top: 140 }, 24)).toBeNull();
  });

  it('the nearest button wins; with none offered nothing lands', () => {
    expect(dropPlot([a, b], { left: 250, top: 140 }, 120)).toEqual([5, 3]);
    expect(dropPlot([a, b], { left: 230, top: 140 }, 120)).toEqual([2, 3]);
    expect(dropPlot([], { left: 140, top: 140 }, 120)).toBeNull();
  });

  it('a piece let go on a legal plot lands on that plot, even one with no tap button', () => {
    // A compact map at half scale: two neighbouring one-cell plots. Their tap buttons would touch,
    // so only one is offered; the drop still sees both plots as drawn.
    const map: SceneMap = { scale: 0.5, point: (x, y) => ({ left: x * 0.5, top: y * 0.5 }) };
    const left: Plot = [3, 3];
    const right: Plot = [4, 3];
    expect(offeredPlots([left, right], [1, 1], map).map((t) => t.plot)).toEqual([left]);
    const rects = plotRects([left, right], [1, 1], map);
    const r = rects[1] as PlotTarget;
    const middle = { left: r.left + r.width / 2, top: r.top + r.height / 2 };
    expect(dropPlot(rects, middle, 48)).toEqual(right);
    // Against the tap buttons alone the same drop would move it to the neighbour.
    expect(dropPlot(offeredPlots([left, right], [1, 1], map), middle, 48)).toEqual(left);
    // Within the distance of a plot but on none, the nearest plot.
    const l = rects[0] as PlotTarget;
    expect(dropPlot(rects, { left: l.left - 20, top: l.top + 4 }, 48)).toEqual(left);
    expect(dropPlot(rects, { left: l.left - 49, top: l.top + 4 }, 48)).toBeNull();
  });

  it('a wide piece lands on the plot whose middle is nearest, where footprints overlap', () => {
    // A two-cell blanket with three legal anchors in a row: each footprint covers its neighbour's
    // first cell, so a finger is on two at once. The first and third are offered as buttons.
    const map: SceneMap = { scale: 0.5, point: (x, y) => ({ left: x * 0.5, top: y * 0.5 }) };
    const anchors: Plot[] = [
      [2, 2],
      [3, 2],
      [4, 2],
    ];
    expect(offeredPlots(anchors, [2, 1], map).map((t) => t.plot)).toEqual([
      [2, 2],
      [4, 2],
    ]);
    const rects = plotRects(anchors, [2, 1], map);
    const third = rects[2] as PlotTarget;
    const nearThird = { left: third.left + third.width / 2 - 5, top: third.top + third.height / 2 };
    expect(dropPlot(rects, nearThird, 48)).toEqual([4, 2]);
    const middle = rects[1] as PlotTarget;
    const nearMiddle = { left: middle.left + middle.width / 2 + 5, top: middle.top + 4 };
    expect(dropPlot(rects, nearMiddle, 48)).toEqual([3, 2]);
  });
});
