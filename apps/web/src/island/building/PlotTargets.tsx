// Where a new building may go (05 §6 "tap a highlighted plot"; #22 part 2): one real button over
// each highlighted plot of the island scene. The scene draws the highlight (the kit's plot
// marker); the button is the target, at least 64 px each way, 80 in kindergarten (06 §4), however
// small the map is drawn. Where the map is so small that two targets would touch, only plots whose
// targets keep a 12 px gap are offered, back rows first. A plot whose middle lies under another
// control of the screen (a corner button, the way back) is not offered: its target could not take
// the tap. As long as there is a legal plot, at least one is offered.

import type { Plot } from '@number-island/shared';
import { MIN_TARGET_PX, plotBox, useNarrationText } from '@number-island/ui';
import type { SceneMap } from './sceneMap';

const GAP = 12;
/** What a target leaves of its plots: a hair more than the gap, so that rounding never makes the
 *  targets of two plots side by side seem too near. */
const EDGE = GAP + 1 / 16;

export interface PlotTarget {
  plot: Plot;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Every anchor's plot as the map draws it, in the container's px: where a dragged piece may land
 * (#270). Unlike `offeredPlots` (tap targets, at least 64 px and spaced apart, so some plots get no
 * button on a small map) none is left out, so a piece let go on a legal plot lands on that plot.
 */
export function plotRects(
  anchors: readonly Plot[],
  footprint: readonly [number, number],
  map: SceneMap | null,
): PlotTarget[] {
  if (!map) return [];
  return anchors.map((plot) => {
    const b = plotBox(plot, footprint);
    const at = map.point(b.x, b.y);
    return { plot, left: at.left, top: at.top, width: b.w * map.scale, height: b.h * map.scale };
  });
}

/** The plots offered: every anchor whose target keeps its gap from the ones already offered. */
export function offeredPlots(
  anchors: readonly Plot[],
  footprint: readonly [number, number],
  map: SceneMap | null,
  /** The least a target may be, each way. */
  size: number = MIN_TARGET_PX['g1-up'],
  /** True when another control lies over this point of the container: no target is offered there. */
  taken?: (left: number, top: number) => boolean,
): PlotTarget[] {
  const out: PlotTarget[] = [];
  for (const plot of anchors) {
    const b = plotBox(plot, footprint);
    if (!map) {
      out.push({ plot, left: 0, top: 0, width: size, height: size });
      continue;
    }
    const c = map.point(b.x + b.w / 2, b.y + b.h / 2);
    const width = Math.max(size, b.w * map.scale - EDGE);
    const height = Math.max(size, b.h * map.scale - EDGE);
    const t = { plot, left: c.left - width / 2, top: c.top - height / 2, width, height };
    const clear = out.every(
      (o) =>
        t.left >= o.left + o.width + GAP ||
        o.left >= t.left + t.width + GAP ||
        t.top >= o.top + o.height + GAP ||
        o.top >= t.top + t.height + GAP,
    );
    if (clear && !taken?.(c.left, c.top)) out.push(t);
  }
  // All of them under a control: they are offered all the same, for the keyboard and the edges.
  return out.length === 0 && taken ? offeredPlots(anchors, footprint, map, size) : out;
}

export function PlotTargets({
  targets,
  onPick,
  onFocus,
}: {
  targets: readonly PlotTarget[];
  onPick: (plot: Plot) => void;
  /** The keyboard came to this plot. */
  onFocus?: (plot: Plot) => void;
}) {
  const text = useNarrationText();
  return (
    <ul className="pointer-events-none absolute inset-0 z-20" data-testid="plot-targets">
      {targets.map((t, i) => (
        <li key={`${t.plot[0]},${t.plot[1]}`}>
          <button
            type="button"
            className="pointer-events-auto absolute cursor-pointer rounded-[16px] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
            style={{ left: t.left, top: t.top, width: t.width, height: t.height }}
            aria-label={text('ui.build.spot', { n: i + 1 })}
            data-plot={`${t.plot[0]},${t.plot[1]}`}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) onFocus?.(t.plot);
            }}
            onClick={() => onPick(t.plot)}
          />
        </li>
      ))}
    </ul>
  );
}
