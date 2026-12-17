// Decorate mode's controls (06 §2 "Build / Decorate"; #22 part 4), loaded when the mode is first
// opened. They stand in the request row's place while the requests step aside.
//
// - The tray: every piece the family owns, as a picture button (80 px, 12 px apart). One that is
//   on the island wears a ring. It pages and never scrolls. A tap takes the piece in hand; the
//   island then offers the plots where it fits.
// - A piece in hand that is on the island can be put away. "Okay" leaves the mode.
// - `DecorDrag`: a piece on the map can also be pressed and dragged; it snaps to the nearest
//   offered plot within the child's snap distance when it is let go (06 §2 "drag decor with
//   snap", 06 §7). In tap-only mode a press only takes the piece in hand.

import type { Plot } from '@number-island/shared';
import {
  DECOR_DESIGN,
  decorArtFor,
  distanceToRect,
  IconButton,
  ISLAND_LAYOUT,
  icons,
  plotBox,
  useNarrationText,
  useUiPreferences,
} from '@number-island/ui';
import { type PointerEvent as ReactPointerEvent, useEffect, useState } from 'react';
import type { PlotTarget, SceneMap } from '../building/PlotTargets';
import type { DecorItem } from './rules';

/** A tray button, each way: the kindergarten tap target (06 §4). */
const ITEM = 80;
const GAP = 12;
/** The box a piece's picture fits in, centred in its button: an even 10 px margin all round. */
export const TRAY_ICON = 60;

/**
 * The width a piece's picture is drawn at in the tray: as large as fits the icon box with its
 * proportions kept (a tall windmill or kite is fitted by its height, not its width).
 */
export function trayIconWidth(art: string): number {
  const id = art.startsWith('decor/') ? art.slice('decor/'.length) : art;
  const v = (DECOR_DESIGN as Readonly<Record<string, { viewBox: { w: number; h: number } }>>)[id]
    ?.viewBox;
  return v ? Math.min(TRAY_ICON, (TRAY_ICON * v.w) / v.h) : TRAY_ICON;
}

/** How many pieces a tray `width` px wide shows on a page. */
export const trayPageSize = (width: number) =>
  Math.max(1, Math.floor((width + GAP) / (ITEM + GAP)));

export default function DecorTray({
  items,
  selected,
  width,
  onSelect,
  onPutAway,
  onDone,
}: {
  items: readonly DecorItem[];
  selected: DecorItem | null;
  /** The room the tray has, in px. */
  width: number;
  onSelect: (instanceId: string | null) => void;
  onPutAway: () => void;
  onDone: () => void;
}) {
  const text = useNarrationText();
  const size = trayPageSize(width);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const [page, setPage] = useState(0);
  const at = Math.min(page, pages - 1);
  // The piece in hand is on the page shown: picked on the map, the tray turns to it.
  const selectedAt = selected ? items.findIndex((i) => i.instanceId === selected.instanceId) : -1;
  useEffect(() => {
    if (selectedAt >= 0) setPage(Math.floor(selectedAt / size));
  }, [selectedAt, size]);
  const shown = items.slice(at * size, (at + 1) * size);
  return (
    <div
      className="flex h-full flex-col items-center justify-end gap-3"
      data-testid="decor-tray"
      data-pieces={items.length}
      data-spare={items.filter((i) => i.pos === null).length}
      data-page={at}
      data-pages={pages}
    >
      <ul className="flex justify-center" style={{ gap: GAP }} aria-label={text('ui.decor.open')}>
        {shown.map((item) => {
          const Icon = decorArtFor(item.def.art);
          const inHand = selected?.instanceId === item.instanceId;
          const n = items.indexOf(item) + 1;
          return (
            <li key={item.instanceId}>
              <button
                type="button"
                className={`flex cursor-pointer items-center justify-center rounded-[18px] bg-paper/95 shadow-soft ring-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  inHand ? 'ring-sunshine' : item.pos ? 'ring-leaf' : 'ring-sand-deep'
                }`}
                style={{ width: ITEM, height: ITEM }}
                aria-label={text('ui.decor.item', { n })}
                aria-pressed={inHand}
                data-decor-item={item.instanceId}
                data-state={item.pos ? 'placed' : 'spare'}
                onClick={() => onSelect(inHand ? null : item.instanceId)}
              >
                {Icon ? <Icon size={trayIconWidth(item.def.art)} /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-start justify-center gap-4">
        {pages > 1 ? (
          <>
            <IconButton
              label="ui.build.prev"
              icon={<icons.BackIcon />}
              tone="cloud"
              disabled={at === 0}
              onPress={() => setPage(at - 1)}
              data={{ 'data-testid': 'decor-prev' }}
            />
            <IconButton
              label="ui.btn.next"
              icon={<icons.ArrowIcon />}
              tone="cloud"
              disabled={at === pages - 1}
              onPress={() => setPage(at + 1)}
              data={{ 'data-testid': 'decor-next' }}
            />
          </>
        ) : null}
        <IconButton
          label="ui.decor.away"
          icon={<icons.CloseIcon />}
          tone="cloud"
          disabled={!selected?.pos}
          onPress={onPutAway}
          data={{ 'data-testid': 'decor-away' }}
        />
        <IconButton
          label="ui.btn.okay"
          icon={<icons.CheckIcon tone="light" />}
          tone="leaf"
          onPress={onDone}
          data={{ 'data-testid': 'decor-done' }}
        />
      </div>
    </div>
  );
}

/** Scene units → the plot whose footprint box holds the point, or null. */
function itemAt(items: readonly DecorItem[], x: number, y: number): DecorItem | null {
  for (const item of items) {
    if (!item.pos) continue;
    const b = plotBox(item.pos, item.def.footprint);
    // A piece rises above its plots: a press on its picture counts.
    if (x >= b.x && x <= b.x + b.w && y >= b.y - ISLAND_LAYOUT.cellH && y <= b.y + b.h) return item;
  }
  return null;
}

/**
 * The plot a piece let go at `point` lands on: the nearest legal plot (as drawn, in the layer's px;
 * `plotRects`) within `snapRadiusPx` of the finger, a plot the finger is on always first. The same
 * rule as the shared drag primitive (`findSnapTarget`, 06 §4). A piece wider than one cell has
 * footprints that overlap their neighbours', so the finger can be on several at once: of those
 * equally near, the one whose middle is nearest the finger. Null when none is in reach.
 */
export function dropPlot(
  targets: readonly PlotTarget[],
  point: { left: number; top: number },
  snapRadiusPx: number,
): Plot | null {
  const p = { x: point.left, y: point.top };
  const reach = Math.max(0, snapRadiusPx);
  let best: PlotTarget | null = null;
  let bestEdge = Number.POSITIVE_INFINITY;
  let bestMiddle = Number.POSITIVE_INFINITY;
  for (const t of targets) {
    const edge = distanceToRect(p, t);
    if (edge > reach) continue;
    const middle = Math.hypot(p.x - (t.left + t.width / 2), p.y - (t.top + t.height / 2));
    if (edge < bestEdge || (edge === bestEdge && middle < bestMiddle)) {
      best = t;
      bestEdge = edge;
      bestMiddle = middle;
    }
  }
  return best?.plot ?? null;
}

/**
 * Lies over the map in decorate mode, under the plot buttons: pressing a piece takes it in hand,
 * and dragging it shows it under the finger until it is let go on (or near) an offered plot. The
 * child's motor settings (06 §7) apply: in tap-only mode no drag begins (the press takes the piece
 * in hand, and a tap on a plot button puts it there), and the snap distance is theirs.
 */
export function DecorDrag({
  map,
  items,
  selected,
  targets,
  onSelect,
  onDrop,
}: {
  map: SceneMap | null;
  items: readonly DecorItem[];
  selected: DecorItem | null;
  /** Every legal plot for the piece in hand, as drawn, in this layer's px (`plotRects`). */
  targets: readonly PlotTarget[];
  onSelect: (instanceId: string) => void;
  onDrop: (plot: Plot) => void;
}) {
  const { tapOnly, snapRadiusPx } = useUiPreferences();
  const [drag, setDrag] = useState<{
    id: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  if (!map) return null;
  const origin = map.point(0, 0);
  const local = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { left: e.clientX - box.left, top: e.clientY - box.top };
  };
  const scene = (p: { left: number; top: number }) => ({
    x: (p.left - origin.left) / map.scale,
    y: (p.top - origin.top) / map.scale,
  });
  const Icon = selected ? decorArtFor(selected.def.art) : undefined;
  return (
    <div
      className="absolute inset-0 z-10 touch-none"
      data-testid="decor-drag"
      onPointerDown={(e) => {
        const at = local(e);
        const s = scene(at);
        const item = itemAt(items, s.x, s.y);
        if (!item) return;
        if (item.instanceId !== selected?.instanceId) onSelect(item.instanceId);
        if (tapOnly) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // A pointer the browser no longer tracks (or a synthetic one): the layer's own move and
          // up handlers still see it while it stays over the map (as `useDragToTarget` does).
        }
        setDrag({ id: e.pointerId, ...at, moved: false });
      }}
      onPointerMove={(e) => {
        if (drag?.id !== e.pointerId) return;
        // Tap-only turned on while the piece was pressed (a synced setting): the drag ends here.
        if (tapOnly) {
          setDrag(null);
          return;
        }
        const at = local(e);
        const moved = drag.moved || Math.hypot(at.left - drag.left, at.top - drag.top) > 8;
        if (moved) setDrag({ id: drag.id, ...at, moved });
      }}
      onPointerUp={(e) => {
        if (drag?.id !== e.pointerId) return;
        setDrag(null);
        // Let go out of reach, or after tap-only turned on mid-press: nothing moves, and the piece
        // stays where it stood.
        if (!drag.moved || !selected || tapOnly) return;
        const plot = dropPlot(targets, local(e), snapRadiusPx);
        if (plot) onDrop(plot);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      {drag?.moved && !tapOnly && Icon ? (
        <span
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 opacity-80"
          style={{ left: drag.left, top: drag.top }}
          data-testid="decor-ghost"
        >
          <Icon size={72} />
        </span>
      ) : null}
    </div>
  );
}
