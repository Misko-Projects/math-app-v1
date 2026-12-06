// A festival's floats (#25 slice 3, after the evidence review): paper lanterns (shells, drums)
// floating in the water round the island, on the shallows' dashed line, so a festival reads as on
// however much the family has built. That water is open on every island; a float still keeps clear
// of what reaches into it: a building's art (a back-row tower rises over the water behind it, a
// coast building's inlet runs out into it), the road, its numbers and the next stone's tap target.
// A spot that is not clear moves along the line, never nearer a neighbour than half the even
// spacing, so the floats stay evenly spread; a float with no clear spot is left out. Floats are
// sized on screen (FLOAT_PX), so they read the same on a first-ring island and a full one.

import type { GameData, IslandDef, IslandState, Plot } from '@number-island/shared';
import {
  type Box,
  BUILDING_DESIGN,
  buildingAnchor,
  DECOR,
  type DecorId,
  decorBox,
  HORIZON_Y,
  islandRoadPlan,
  landLoops,
  landPlots,
  NEXT_HIT_RADIUS,
  plotBox,
  roadMarkBoxes,
  type ScenePoint,
} from '@number-island/ui';
import { FOOT_ROOM, HEAD_ROOM, landBox, roomCrop, SIDE_ROOM } from '@/island/layout';

/** How many floats a festival sets round the island. */
export const FLOATS = 8;
/** At least this many show on every island, from the first ring to every plot built (tested). */
export const MIN_FLOATS = 6;
/** A float's width and height on screen, its glow included (CSS px). */
export const FLOAT_PX = { w: 56, h: 52 } as const;
/** A float's half width and half height in scene units (its glow included). */
export interface FloatSize {
  w: number;
  h: number;
}
/** The smallest float in scene units (where the map is drawn large). */
const MIN_SIZE: FloatSize = { w: 24, h: 22 };
/** The land's drawn edge reaches this far past its plots (its outline, rim and wobble). */
const LAND_EDGE = 20;
/** Clear water kept between a float and anything it must not cover (scene units). */
const MARGIN = 6;
/** Clear water kept round the road's trail (its drawn half width and a margin). */
const TRAIL_CLEAR = 30;
/** The next stone's tap target: the widest the scene draws it on a small screen. */
const NEXT_CLEAR = 2 * NEXT_HIT_RADIUS;
/** Sea kept clear under the horizon (the cloud bank's scallops hang this far into it). */
const HORIZON_CLEAR = 24;
/** How finely the band is walked (scene units). */
const STEP = 4;

export type FloatKind = 'lantern' | 'shell' | 'drum';

/** The float each festival sets on the water: lanterns, shells or drum lanterns. */
export function floatKindOf(festivalId: string): FloatKind {
  return festivalId === 'shell-parade' ? 'shell' : festivalId === 'drum-dance' ? 'drum' : 'lantern';
}

export interface Float {
  /** Its place round the band (0 to FLOATS − 1), which also orders its lighting. */
  slot: number;
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A float's size in scene units where one scene unit is `pxPerUnit` CSS px. */
export function floatSizeFor(pxPerUnit: number): FloatSize {
  if (!(pxPerUnit > 0)) return MIN_SIZE;
  return {
    w: Math.max(MIN_SIZE.w, FLOAT_PX.w / 2 / pxPerUnit),
    h: Math.max(MIN_SIZE.h, FLOAT_PX.h / 2 / pxPerUnit),
  };
}

/** How far out from the land's plots a float's centre rides: wholly off the land. */
export const floatOffset = (size: FloatSize) => LAND_EDGE + Math.max(size.w, size.h);

export function floatRect(f: Pick<Float, 'x' | 'y'>, size: FloatSize): Rect {
  return { left: f.x - size.w, right: f.x + size.w, top: f.y - size.h, bottom: f.y + size.h };
}

const overlaps = (a: Rect, b: Rect, m = 0) =>
  a.left < b.right + m && b.left < a.right + m && a.top < b.bottom + m && b.top < a.bottom + m;

/** What a float must keep clear of on this island: building art, road marks, trail, tap target. */
export function floatObstacles(
  gameData: Pick<GameData, 'island' | 'buildings'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'roadLength' | 'buildings'>,
  /** The decor on the island (the family's and the festival's pieces): kept clear of too. */
  decor: readonly { art: string; pos: Plot }[] = [],
): { boxes: Rect[]; trail: ScenePoint[]; next: ScenePoint | null } {
  const boxes: Rect[] = [];
  for (const d of decor) {
    const id = d.art.replace(/^decor\//, '');
    if (!Object.hasOwn(DECOR, id)) continue;
    const b = decorBox(id as DecorId, d.pos);
    boxes.push({ left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h });
  }
  for (const b of Object.values(island.buildings)) {
    const def = gameData.buildings.find((d) => d.id === b.buildingId);
    const art = def?.art.replace(/^building\//, '') ?? '';
    const design = (
      BUILDING_DESIGN as Record<string, (typeof BUILDING_DESIGN)[keyof typeof BUILDING_DESIGN]>
    )[art];
    const footprint = def?.footprint ?? [1, 1];
    const a = buildingAnchor(b.plot, footprint);
    // Unknown art: the tallest building's reach, so nothing is ever covered.
    const v = design?.viewBox ?? {
      x: -footprint[0] * 50 - 10,
      y: -310,
      w: footprint[0] * 100 + 20,
      h: 350,
    };
    boxes.push({
      left: a.x + v.x,
      right: a.x + v.x + v.w,
      top: a.y + v.y,
      bottom: a.y + v.y + v.h,
    });
  }
  // The road as the festival scene draws it: its laid stones only.
  const plan = islandRoadPlan(
    {
      rings: gameData.island.rings,
      road: gameData.island.road.filter((s) => s.n <= island.roadLength),
    },
    Math.max(1, island.ringsUnlocked),
    island.roadLength,
  );
  boxes.push(...roadMarkBoxes(plan));
  return { boxes, trail: plan.trail, next: plan.next };
}

/**
 * Where the scene's sea meets its sky for a festival: the usual horizon, raised just enough that
 * floats behind the island's back row still ride in the sea (a small screen draws them large).
 */
export function floatHorizon(
  island: Pick<IslandDef, 'rings'>,
  rings: number,
  size: FloatSize,
): number {
  const back = Math.min(...landPlots(island, Math.max(1, rings)).map((p) => plotBox(p).y));
  return Math.min(HORIZON_Y, back - floatOffset(size) - size.h - HORIZON_CLEAR - MARGIN);
}

export function floatIsClear(
  f: Pick<Float, 'x' | 'y'>,
  obstacles: ReturnType<typeof floatObstacles>,
  size: FloatSize,
  horizon: number = HORIZON_Y,
): boolean {
  const r = floatRect(f, size);
  // In the sea: below the horizon and the cloud bank's scallops along it.
  if (r.top < horizon + HORIZON_CLEAR) return false;
  if (obstacles.boxes.some((b) => overlaps(r, b, MARGIN))) return false;
  const reach = Math.hypot(size.w, size.h);
  if (obstacles.trail.some((p) => Math.hypot(p.x - f.x, p.y - f.y) < reach + TRAIL_CLEAR)) {
    return false;
  }
  const n = obstacles.next;
  return !n || Math.hypot(n.x - f.x, n.y - f.y) >= reach + NEXT_CLEAR;
}

/** The line the floats ride: the outer loop round the land, `offset` out, walked every STEP. */
function bandLine(gameData: Pick<GameData, 'island'>, rings: number, offset: number): ScenePoint[] {
  const loops = landLoops(landPlots(gameData.island, Math.max(1, rings)), offset);
  const len = (loop: ScenePoint[]) =>
    loop.reduce((s, p, i) => {
      const q = loop[(i + 1) % loop.length] as ScenePoint;
      return s + Math.hypot(q.x - p.x, q.y - p.y);
    }, 0);
  const outer = loops.reduce<ScenePoint[]>((best, l) => (len(l) > len(best) ? l : best), []);
  const out: ScenePoint[] = [];
  outer.forEach((p, i) => {
    const q = outer[(i + 1) % outer.length] as ScenePoint;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const n = Math.max(1, Math.round(d / STEP));
    for (let k = 0; k < n; k++) {
      out.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n });
    }
  });
  return out;
}

/** How many turns of the whole ring are tried when a float has no clear water at its spot. */
const PHASES = 12;

/**
 * Where a festival's floats ride on this island: FLOATS spots evenly round the line, starting at
 * the front, each moved along it (never nearer a neighbour than half the spacing) to clear water.
 * When one is left out, the whole ring turns a little at a time, still evenly spread, and the turn
 * that fits the most floats is kept (the first, of equals).
 */
export function festivalFloats(
  gameData: Pick<GameData, 'island' | 'buildings'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'roadLength' | 'buildings'>,
  size: FloatSize,
  /** The island's obstacles, when the caller has them already (floatObstacles). */
  given?: ReturnType<typeof floatObstacles>,
): Float[] {
  const line = bandLine(gameData, island.ringsUnlocked, floatOffset(size));
  if (line.length === 0) return [];
  const obstacles = given ?? floatObstacles(gameData, island);
  const horizon = floatHorizon(gameData.island, island.ringsUnlocked, size);
  // Start from the front-most point of the line, so the floats sit the same way round every time.
  const front = line.reduce((best, p, i) => {
    const b = line[best] as ScenePoint;
    return p.y > b.y + 0.5 ||
      (Math.abs(p.y - b.y) <= 0.5 && Math.abs(p.x - 700) < Math.abs(b.x - 700))
      ? i
      : best;
  }, 0);
  const spacing = line.length / FLOATS;
  // A float may slide most of the way to its neighbour's spot, never nearer to a placed float
  // than half the even spacing (along the line), so the ring stays evenly spread.
  const reach = Math.floor(spacing * 0.7);
  const wrap = (i: number) => ((i % line.length) + line.length) % line.length;
  const along = (a: number, b: number) => {
    const d = Math.abs(wrap(a) - wrap(b));
    return Math.min(d, line.length - d);
  };
  // Whether each spot on the line is clear of the island, worked out once for every turn tried.
  const clear: (boolean | undefined)[] = [];
  const clearAt = (i: number) => {
    const k = wrap(i);
    clear[k] ??= floatIsClear(line[k] as ScenePoint, obstacles, size, horizon);
    return clear[k];
  };
  const ring = (start: number): Float[] => {
    const floats: Float[] = [];
    const placed: number[] = [];
    for (let slot = 0; slot < FLOATS; slot++) {
      const home = start + Math.round(slot * spacing);
      for (let d = 0; d <= reach; d++) {
        const at = (d === 0 ? [home] : [home + d, home - d]).find((i) => {
          const p = line[wrap(i)] as ScenePoint;
          return (
            placed.every((j) => along(i, j) >= spacing / 2) &&
            clearAt(i) &&
            floats.every((f) => !overlaps(floatRect(f, size), floatRect(p, size), MARGIN))
          );
        });
        if (at !== undefined) {
          const p = line[wrap(at)] as ScenePoint;
          floats.push({ slot, x: p.x, y: p.y });
          placed.push(at);
          break;
        }
      }
    }
    return floats;
  };
  let best = ring(front);
  for (let k = 1; k < PHASES && best.length < FLOATS; k++) {
    const next = ring(front + Math.round((k * spacing) / PHASES));
    if (next.length > best.length) best = next;
  }
  return best;
}

/** The order the floats light in: opposite pairs round the island, so each group is spread. */
const LIGHT_ORDER = [0, 4, 2, 6, 1, 5, 3, 7];

/**
 * Which of `floats` are lit (their slots) when `done` of `total` items are done: none at the
 * start, a pair more each time the row fills by a quarter, all at the end.
 */
export function litSlots(
  floats: readonly Pick<Float, 'slot'>[],
  done: number,
  total: number,
): Set<number> {
  const order = LIGHT_ORDER.filter((slot) => floats.some((f) => f.slot === slot));
  if (done >= total) return new Set(order);
  const pairs = Math.floor((Math.ceil(order.length / 2) * done) / total);
  return new Set(order.slice(0, 2 * pairs));
}

/** The festival scene's room for the island: under the Home button, over the row and button. */
export function sceneRoom(size: { w: number; h: number }, k: boolean) {
  const ring = size.h >= 700 ? (k ? 72 : 64) : k ? 64 : 56;
  const gap = 12;
  const panelH = 2 * ring + gap + 32;
  return {
    ring,
    gap,
    room: { left: 16, top: 112, right: size.w - 16, bottom: size.h - panelH - 32 },
    minViewW: size.h > size.w ? 520 : 800,
  };
}

/**
 * What the scene shows of the island: the land framed in its room, and for a festival the floats
 * too, sized on screen from the land's own scale (the wider frame then draws them a little
 * smaller, still over 44 px across).
 */
export function sceneFrame(
  island: Pick<IslandDef, 'rings'>,
  rings: number,
  size: { w: number; h: number },
  k: boolean,
  festival: boolean,
): { crop: Box; floatSize: FloatSize | null; horizon: number } {
  const { room, minViewW } = sceneRoom(size, k);
  const land = landBox(island, rings);
  const bare = roomCrop(land, room, size, minViewW);
  if (!festival) return { crop: bare, floatSize: null, horizon: HORIZON_Y };
  const floatSize = floatSizeFor(size.w / bare.w);
  return {
    crop: roomCrop(withFloats(land, floatSize), room, size, minViewW),
    floatSize,
    horizon: floatHorizon(island, rings, floatSize),
  };
}

/** The land box widened to hold the floats, so the scene frames them inside its room. */
export function withFloats(land: Box, size: FloatSize): Box {
  const pad = floatOffset(size) + size.w + MARGIN;
  const padY = floatOffset(size) + size.h + MARGIN;
  // The land box already reaches past the plots on every side; widen it only where floats ride.
  const left = Math.min(land.x, land.x + SIDE_ROOM - pad);
  const right = Math.max(land.x + land.w, land.x + land.w - SIDE_ROOM + pad);
  const top = Math.min(land.y, land.y + HEAD_ROOM - padY);
  const bottom = Math.max(land.y + land.h, land.y + land.h - FOOT_ROOM + padY);
  return { x: left, y: top, w: right - left, h: bottom - top };
}
