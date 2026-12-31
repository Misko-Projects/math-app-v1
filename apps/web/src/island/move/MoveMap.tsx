// The map of the Move screen (05 §6 "Moving a building"; #358): the family's island as the home
// draws it, with the building in hand at both places. Where it stands it is faint on a dashed
// plot; where it would go it is whole on a ringed plot; an arrow leads from the one to the other
// beside them, never over the building (`arrowPath`). States differ by shape, not colour alone
// (06 §7). A picture only: the keys beside it do everything.
//
// A rearrangement (#359) shows every building of its plan like that, all at once, on the island as it
// will be after them all. Where one will stand on another one's old place, that one's faint picture
// and dashed edge lie on the pale plot and under the building. Each arrow takes the way that is
// clearest of the buildings, the road's numerals and the other arrows (`clearArrows`), and lies on
// the road where it crosses it, under the stones and numerals. Three or more come in one after another, each new
// place with its arrow, and then all stay (`TURNS_FROM`); with reduced motion they are all there at
// once.

import type { GameData, IslandState, Plot } from '@number-island/shared';
import {
  type Box,
  buildingArtFor,
  ISLAND_LAYOUT,
  IslandScene,
  islandRoadPlan,
  PlacedBuilding,
  plotBox,
  roadMarkBoxes,
  type TerrainKind,
  useReducedMotion,
} from '@number-island/ui';
import { useMemo } from 'react';
import DecorLayer from '../decorate/DecorLayer';
import type { DecorItem } from '../decorate/rules';
import {
  type Arrow,
  arrowPath,
  BOW,
  CLEAR,
  MoveArrow,
  PlotFill,
  PlotOutline,
  type Point,
  type Rect,
  straight,
  type Turn,
} from '../placing/marks';

type ArtId = Parameters<typeof PlacedBuilding>[0]['id'];

/** This many buildings at once are too many to tell which goes where: they come in one by one. */
const TURNS_FROM = 3;

/**
 * The other ways round two plot boxes: over them, under them, at their right and at their left; and
 * across the gap near their tops or their feet.
 */
function waysRound(a: Rect, z: Rect): Arrow[] {
  const midY = (r: Rect) => r.y + r.h / 2;
  const midX = (r: Rect) => r.x + r.w / 2;
  const beside = (x: number, s: number): Arrow => ({
    from: { x, y: midY(a) },
    bend: { x: x + s * BOW, y: (midY(a) + midY(z)) / 2 },
    to: { x, y: midY(z) },
  });
  const along = (y: number, s: number): Arrow => ({
    from: { x: midX(a), y },
    bend: { x: (midX(a) + midX(z)) / 2, y: y + s * BOW },
    to: { x: midX(z), y },
  });
  const level = Math.abs(midY(a) - midY(z)) < ISLAND_LAYOUT.cellH / 2;
  const column = Math.abs(midX(a) - midX(z)) < ISLAND_LAYOUT.cellW / 2;
  const ways: Arrow[] = [];
  if (!column)
    ways.push(
      along(Math.min(a.y, z.y) - CLEAR, -1),
      along(Math.max(a.y + a.h, z.y + z.h) + CLEAR, 1),
    );
  if (!level)
    ways.push(
      beside(Math.max(a.x + a.w, z.x + z.w) + CLEAR, 1),
      beside(Math.min(a.x, z.x) - CLEAR, -1),
    );
  return [...ways, ...[0.2, 0.8].flatMap((down) => straight(a, z, down) ?? [])];
}

/** Points along an arrow as it is drawn, its head's two ends included. */
export function arrowPoints({ from: a, bend: c, to: z }: Arrow): Point[] {
  const points = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * c.x + t * t * z.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * z.y,
    };
  });
  const angle = Math.atan2(z.y - c.y, z.x - c.x);
  for (const turn of [0.6, -0.6])
    points.push({ x: z.x - Math.cos(angle + turn) * 24, y: z.y - Math.sin(angle + turn) * 24 });
  return points;
}

/** Half the width an arrow is drawn with. */
const HALF = 9;

/** How many points of an arrow are not drawn whole inside the part of the scene that is seen. */
const outside = (arrow: Arrow, crop: Rect) =>
  arrowPoints(arrow).filter(
    (p) =>
      p.x < crop.x + HALF ||
      p.x > crop.x + crop.w - HALF ||
      p.y < crop.y + HALF ||
      p.y > crop.y + crop.h - HALF,
  ).length;

/** An arrow, and where it would leave the screen (little sea beside the shore) also with less bow. */
function bows(arrow: Arrow, crop: Rect | undefined): Arrow[] {
  if (!crop || outside(arrow, crop) === 0) return [arrow];
  const { from, bend, to } = arrow;
  const [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
  const flat = (by: number) => ({
    ...arrow,
    bend: { x: x + (bend.x - x) * by, y: y + (bend.y - y) * by },
  });
  return [arrow, flat(0.6), flat(0.3)];
}

/**
 * One arrow for each pair of places: of the ways there are, the one that covers least of `avoid`,
 * of the places and of the arrows before it, and leaves `crop`, what is seen of the scene, least; of
 * those that do as well, the one with least on `standing`, the buildings that stay, and on `road`,
 * where stones lie on it: that counts twice (then the first).
 */
export function clearArrows(
  pairs: readonly (readonly [Rect, Rect])[],
  avoid: readonly Rect[],
  standing: readonly Rect[] = [],
  road: readonly Rect[] = [],
  crop?: Rect,
) {
  const taken = [...avoid];
  return pairs.map(([a, z], i) => {
    const others = pairs.flatMap(([, to], k) => (k === i ? [] : [to]));
    const [best] = [arrowPath(a, z), ...waysRound(a, z)]
      .flatMap((arrow) => bows(arrow, crop))
      .map((arrow) => ({
        arrow,
        // Its own two places it may come as near to as it is drawn.
        first:
          covered(arrow, [a, z], 0) +
          covered(arrow, [...others, ...taken]) +
          (crop ? outside(arrow, crop) : 0),
        second: covered(arrow, standing) + 2 * covered(arrow, road, 0),
      }))
      .sort((v, w) => v.first - w.first || v.second - w.second);
    const { arrow } = best as { arrow: Arrow };
    taken.push(...arrowPoints(arrow).map((p) => ({ x: p.x, y: p.y, w: 0, h: 0 })));
    return arrow;
  });
}

/** The road's strip as small boxes along it, and the boxes of its numerals. */
export function roadBoxes(plan: ReturnType<typeof islandRoadPlan>) {
  const half = 17 * plan.scale;
  const strip = plan.trail.flatMap((a, i): Rect[] => {
    const z = plan.trail[i + 1] ?? a;
    const steps = Math.max(1, Math.ceil(Math.hypot(z.x - a.x, z.y - a.y) / half));
    return Array.from({ length: steps }, (_, k) => ({
      x: a.x + ((z.x - a.x) * k) / steps - half,
      y: a.y + ((z.y - a.y) * k) / steps - half,
      w: 2 * half,
      h: 2 * half,
    }));
  });
  const marks = roadMarkBoxes(plan).map(
    (r): Rect => ({ x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top }),
  );
  return { strip, marks };
}

/** How many points of an arrow lie on one of `boxes`, or within `near` of it. */
const covered = (arrow: Arrow, boxes: readonly Rect[], near = HALF) =>
  arrowPoints(arrow).filter((p) =>
    boxes.some(
      (r) =>
        p.x > r.x - near && p.x < r.x + r.w + near && p.y > r.y - near && p.y < r.y + r.h + near,
    ),
  ).length;

export interface Moving {
  instanceId: string;
  /** Where it stands; null once it has moved: it stands at `to` then. */
  plot: Plot | null;
  /** Where it would go; null while there is no such place. */
  to: Plot | null;
}

const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function MoveMap({
  gameData,
  island,
  decor,
  terrain,
  crop,
  horizon,
  roadTo,
  moving,
  shown,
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
  /** The building in hand, or every building of a rearrangement. */
  moving: readonly Moving[];
  /** Changes whenever the moves are to be shown one after another again. */
  shown?: string;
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
  const inHand = moving.flatMap(({ instanceId, plot: from, to }) => {
    const b = island.buildings[instanceId];
    const footprint = gameData.buildings.find((d) => d.id === b?.buildingId)?.footprint;
    if (!b || !footprint) return [];
    const place = (plot: Plot | null) => plot && { plot, box: plotBox(plot, footprint) };
    return [{ instanceId, b, from: place(from), to: place(to) }];
  });
  const reduced = useReducedMotion();
  const inTurn = !reduced && inHand.filter((m) => m.from && m.to).length >= TURNS_FROM;
  const turnOf = (instanceId: string): Turn =>
    inTurn
      ? {
          className: 'ni-move__turn',
          style: {
            ['--turn' as string]: inHand.findIndex((m) => m.instanceId === instanceId),
          },
        }
      : {};
  /** A new key starts them again. */
  const keyOf = (instanceId: string) => (inTurn ? `${instanceId} ${shown}` : instanceId);
  const drawn = Object.entries(island.buildings).map(([key, b]) => {
    const { from, to } = inHand.find((m) => m.instanceId === key) ?? {};
    const faint = !!from && !!to;
    // Before the first of the others that will stand there: under it.
    const rows = inHand.flatMap((m) =>
      faint && m.instanceId !== key && m.to && overlap(m.to.box, from.box)
        ? m.to.plot[1] - 0.5
        : [],
    );
    const art = { id: artOf(b.buildingId), plot: b.plot, level: b.level };
    return { key, ...art, row: Math.min(b.plot[1], ...rows), faint, turn: {} as Turn };
  });
  for (const { instanceId, b, from, to } of inHand)
    if (from && to)
      drawn.push({
        key: `${instanceId}:to`,
        id: artOf(b.buildingId),
        plot: to.plot,
        level: b.level,
        row: to.plot[1],
        faint: false,
        turn: turnOf(instanceId),
      });
  drawn.sort((a, b) => a.row - b.row || a.plot[0] - b.plot[0]);
  const ways = inHand.flatMap(({ instanceId, from, to }) =>
    from && to ? [{ instanceId, pair: [from.box, to.box] as const }] : [],
  );
  const several = ways.length > 1;
  const paths = () => {
    const pairs = ways.map((w) => w.pair);
    if (!several) return pairs.map(([a, z]) => arrowPath(a, z));
    const road = roadBoxes(islandRoadPlan(scene, island.ringsUnlocked, island.roadLength));
    const standing = Object.entries(island.buildings).flatMap(([id, b]) => {
      const def = gameData.buildings.find((d) => d.id === b.buildingId);
      const stays = def && !inHand.some((m) => m.instanceId === id);
      return stays ? [plotBox(b.plot, def.footprint)] : [];
    });
    return clearArrows(pairs, road.marks, standing, road.strip, crop);
  };
  const arrows = paths().map((arrow, i) => {
    const { instanceId } = ways[i] as (typeof ways)[number];
    return <MoveArrow key={keyOf(instanceId)} arrow={arrow} turn={turnOf(instanceId)} />;
  });
  const fills = inHand.map(({ instanceId, to }) =>
    to ? <PlotFill key={keyOf(instanceId)} box={to.box} turn={turnOf(instanceId)} /> : null,
  );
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
      onRoad={several ? arrows : undefined}
    >
      {several ? fills : null}
      {inHand.map(({ instanceId, from }) =>
        from ? <PlotOutline key={instanceId} {...from} to={false} /> : null,
      )}
      {several ? null : fills}
      {inHand.map(({ instanceId, to }) =>
        to ? <PlotOutline key={keyOf(instanceId)} {...to} to turn={turnOf(instanceId)} /> : null,
      )}
      <DecorLayer items={decor} terrain={terrain} />
      {drawn.map((b) =>
        b.id ? (
          <g
            key={b.turn.className ? keyOf(b.key) : b.key}
            opacity={b.faint ? 0.4 : undefined}
            data-move-building={b.key}
            {...b.turn}
          >
            <PlacedBuilding id={b.id} plot={b.plot} stage={b.level} />
          </g>
        ) : null,
      )}
      {several ? null : arrows}
    </IslandScene>
  );
}
