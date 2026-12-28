// The map of the Move screen (05 §6 "Moving a building"; #358): the family's island as the home
// draws it, with the building in hand at both places. Where it stands it is faint on a dashed
// plot; where it would go it is whole on a ringed plot; an arrow leads from the one to the other
// beside them, never over the building (`arrowPath`). States differ by shape, not colour alone
// (06 §7). A picture only: the keys beside it do everything.

import type { GameData, IslandState, Plot } from '@number-island/shared';
import {
  type Box,
  buildingArtFor,
  ISLAND_LAYOUT,
  IslandScene,
  PlacedBuilding,
  paint,
  plotBox,
  type TerrainKind,
} from '@number-island/ui';
import { useMemo } from 'react';
import DecorLayer from '../decorate/DecorLayer';
import type { DecorItem } from '../decorate/rules';

type ArtId = Parameters<typeof PlacedBuilding>[0]['id'];
type Rect = Pick<Box, 'x' | 'y' | 'w' | 'h'>;
interface Point {
  x: number;
  y: number;
}

/** How far a plot's outline sits inside its plots, in scene units. */
const INSET = 6;
/** How far the arrow keeps from a plot's edge, and how far it bows out beside plots that touch. */
const CLEAR = 10;
const BOW = 60;

/**
 * The arrow from one plot box to another, outside both: across the gap between their facing sides
 * when they stand apart, else beside them (below two in one row, at the right of two in a column).
 */
export function arrowPath(a: Rect, z: Rect): { from: Point; bend: Point; to: Point } {
  const midY = (r: Rect) => r.y + r.h / 2;
  const midX = (r: Rect) => r.x + r.w / 2;
  const east = z.x - (a.x + a.w);
  const west = a.x - (z.x + z.w);
  if (Math.max(east, west) >= 4 * CLEAR) {
    const s = east > west ? 1 : -1;
    const from = { x: midX(a) + s * (a.w / 2 + CLEAR), y: midY(a) };
    const to = { x: midX(z) - s * (z.w / 2 + CLEAR), y: midY(z) };
    return { from, to, bend: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } };
  }
  if (Math.abs(midY(a) - midY(z)) < ISLAND_LAYOUT.cellH / 2) {
    const y = Math.max(a.y + a.h, z.y + z.h) + CLEAR;
    return {
      from: { x: midX(a), y },
      bend: { x: (midX(a) + midX(z)) / 2, y: y + BOW },
      to: { x: midX(z), y },
    };
  }
  const x = Math.max(a.x + a.w, z.x + z.w) + CLEAR;
  return {
    from: { x, y: midY(a) },
    bend: { x: x + BOW, y: (midY(a) + midY(z)) / 2 },
    to: { x, y: midY(z) },
  };
}

function MoveArrow({ from, to }: { from: Rect; to: Rect }) {
  const { from: a, bend: c, to: z } = arrowPath(from, to);
  const angle = Math.atan2(z.y - c.y, z.x - c.x);
  const head = (turn: number) =>
    `${z.x - Math.cos(angle + turn) * 24} ${z.y - Math.sin(angle + turn) * 24}`;
  const d = `M${a.x} ${a.y}Q${c.x} ${c.y} ${z.x} ${z.y}M${head(0.6)}L${z.x} ${z.y}L${head(-0.6)}`;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" data-move-arrow="">
      <path d={d} stroke={paint('cloud')} strokeWidth={17} />
      <path d={d} stroke={paint('sea-dark')} strokeWidth={9} />
    </g>
  );
}

function PlotOutline({ box, plot, to }: { box: Rect; plot: Plot; to: boolean }) {
  return (
    <rect
      x={box.x + INSET}
      y={box.y + INSET}
      width={box.w - 2 * INSET}
      height={box.h - 2 * INSET}
      rx={12}
      fill={paint('cloud')}
      fillOpacity={to ? 0.75 : 0.35}
      stroke={paint('sea-dark')}
      strokeWidth={to ? 6 : 4}
      strokeDasharray={to ? undefined : '11 8'}
      strokeLinecap="round"
      data-move-plot={to ? 'to' : 'from'}
      data-plot={`${plot[0]},${plot[1]}`}
    />
  );
}

export function MoveMap({
  gameData,
  island,
  decor,
  terrain,
  crop,
  horizon,
  roadTo,
  moving,
  title,
}: {
  gameData: Pick<GameData, 'island' | 'buildings'>;
  island: IslandState;
  /** The decorations as they would stand with the building at its new place. */
  decor: readonly DecorItem[];
  terrain: ReadonlyMap<string, TerrainKind>;
  crop: Box;
  horizon: number | undefined;
  /** The last stone drawn: the next one to lay, as on the home. */
  roadTo: number;
  /**
   * The building in hand: where it stands, and where it would go (null while there is no such
   * place). Once it has moved it stands at `to`, and `plot` is null.
   */
  moving: { instanceId: string; plot: Plot | null; to: Plot | null } | null;
  title: string;
}) {
  const scene = useMemo(
    () => ({
      rings: gameData.island.rings,
      road: gameData.island.road.filter((s) => s.n <= roadTo),
    }),
    [gameData.island, roadTo],
  );
  const artOf = (buildingId: string): ArtId | null => {
    const art = gameData.buildings.find((d) => d.id === buildingId)?.art;
    return art && buildingArtFor(art) ? (art.replace(/^building\//, '') as ArtId) : null;
  };
  const { plot: from = null, to = null } = moving ?? {};
  const inHand = moving ? island.buildings[moving.instanceId] : undefined;
  const footprint = gameData.buildings.find((d) => d.id === inHand?.buildingId)?.footprint;
  const drawn = Object.entries(island.buildings).map(([instanceId, b]) => ({
    key: instanceId,
    id: artOf(b.buildingId),
    plot: b.plot,
    level: b.level,
    faint: instanceId === moving?.instanceId && from !== null && to !== null,
  }));
  if (moving && inHand && from && to)
    drawn.push({
      key: `${moving.instanceId}:to`,
      id: artOf(inHand.buildingId),
      plot: to,
      level: inHand.level,
      faint: false,
    });
  drawn.sort((a, b) => a.plot[1] - b.plot[1] || a.plot[0] - b.plot[0]);
  const boxes = {
    from: from && footprint ? plotBox(from, footprint) : null,
    to: to && footprint ? plotBox(to, footprint) : null,
  };
  return (
    <IslandScene
      className="absolute inset-0 size-full"
      fit="fill"
      bareSky
      horizon={horizon}
      island={scene}
      ringsUnlocked={island.ringsUnlocked}
      roadLength={island.roadLength}
      crop={crop}
      title={title}
    >
      {from && boxes.from ? <PlotOutline box={boxes.from} plot={from} to={false} /> : null}
      {to && boxes.to ? <PlotOutline box={boxes.to} plot={to} to /> : null}
      <DecorLayer items={decor} terrain={terrain} selected={null} />
      {drawn.map((b) =>
        b.id ? (
          <g key={b.key} opacity={b.faint ? 0.4 : undefined} data-move-building={b.key}>
            <PlacedBuilding id={b.id} plot={b.plot} stage={b.level} />
          </g>
        ) : null,
      )}
      {boxes.from && boxes.to ? <MoveArrow from={boxes.from} to={boxes.to} /> : null}
    </IslandScene>
  );
}
