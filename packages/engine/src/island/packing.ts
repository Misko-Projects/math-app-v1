// Fitting the buildings still to come on the land there will be (02 §5.6 "A place for every
// building"; #357): an exact search for places for a set of rectangles that never move, each on
// the land of the rings it may use. Pure and deterministic, and bounded by a count of steps, never
// by time, so every device gets the same answer. It answers one of three things:
//
// - `feasible`: it found a place for every piece (`places`);
// - `impossible`: it went through every way there is, so there is none;
// - `unknown`: the step limit came first. Nothing is known then: it never means `impossible`.

export type SiteOutcome = 'feasible' | 'impossible' | 'unknown';

/** The land: a grid of cells, each with the ring that opens it, or `TAKEN`. */
export interface Land {
  width: number;
  height: number;
  /** Row by row: the index of the ring that opens the cell; `TAKEN` on the road or built on. */
  ring: Uint8Array;
}
export const TAKEN = 255;

/** One building still to come. */
export interface Piece {
  id: string;
  w: number;
  h: number;
  /** The last ring it may stand on: a building that opens ring n has to stand before n is open. */
  limit: number;
}

export interface PackResult {
  outcome: SiteOutcome;
  /** How many steps the search took (one per place tried and per position looked at). */
  steps: number;
  /** A top-left cell per piece id, when `feasible`. */
  places: ReadonlyMap<string, number> | null;
}

/** Pieces of one size and one limit: they are interchangeable, so only their number matters. */
interface Group {
  w: number;
  h: number;
  limit: number;
  ids: string[];
  /** The anchors it may take on the empty land, best first. */
  anchors: number[];
}

const cellsOf = (land: Land, anchor: number, w: number, h: number): number[] => {
  const out: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push(anchor + y * land.width + x);
  return out;
};

/** Whether a `w` × `h` piece fits with its top-left cell on `anchor`, on rings up to `limit`. */
export function fits(
  land: Land,
  anchor: number,
  w: number,
  h: number,
  limit: number,
  ring: Uint8Array = land.ring,
): boolean {
  const x0 = anchor % land.width;
  const y0 = (anchor - x0) / land.width;
  if (x0 + w > land.width || y0 + h > land.height) return false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // TAKEN is above every limit.
      if ((ring[anchor + y * land.width + x] as number) > limit) return false;
    }
  }
  return true;
}

/**
 * The most `w` × `h` pieces that could stand on rings up to `limit` at once, never too few. Along
 * one line (a height or a width of 1) it is exact: every run of free cells holds its length over
 * the piece's. For the others each piece covers one cell of every class (x mod w, y mod h), so
 * the smallest class among the cells some piece could cover is a bound.
 */
function atMost(land: Land, ring: Uint8Array, w: number, h: number, limit: number): number {
  const { width, height } = land;
  if (w === 1 || h === 1) {
    const long = Math.max(w, h);
    const [lines, along, line, step] =
      h === 1 ? [height, width, width, 1] : [width, height, 1, width];
    let total = 0;
    for (let l = 0; l < lines; l++) {
      let run = 0;
      for (let i = 0; i < along; i++) {
        if ((ring[l * line + i * step] as number) <= limit) {
          run += 1;
          if (run === long) {
            total += 1;
            run = 0;
          }
        } else run = 0;
      }
    }
    return total;
  }
  const covered = new Uint8Array(ring.length);
  for (let a = 0; a < ring.length; a++) {
    if (fits(land, a, w, h, limit, ring)) for (const c of cellsOf(land, a, w, h)) covered[c] = 1;
  }
  const classes = new Array<number>(w * h).fill(0);
  for (let c = 0; c < covered.length; c++) {
    if (covered[c] === 0) continue;
    const x = c % width;
    const k = (((c - x) / width) % h) * w + (x % w);
    classes[k] = (classes[k] as number) + 1;
  }
  return Math.min(...classes);
}

/** Steps between two pauses of `packing`. */
const PAUSE = 250;

/** Finds a place for every piece, or shows that there is none, in at most `maxSteps` steps. */
export function packPieces(land: Land, pieces: readonly Piece[], maxSteps: number): PackResult {
  const search = packing(land, pieces, maxSteps);
  for (;;) {
    const { value, done } = search.next();
    if (done) return value;
  }
}

/**
 * The search of `packPieces`, with a pause every `PAUSE` steps for a caller that shares its thread
 * with a finger. Where it pauses changes nothing: the same steps, the same answer.
 *
 * The order is fixed: the largest pieces first, among them the ones with the least land. A piece
 * tries the latest ring it may use first (the early land is what everything needs), then the
 * places with the fewest free neighbours (it leaves the open land whole). Pieces of one group are
 * placed in the order of their anchors, so no arrangement is tried twice.
 */
export function* packing(
  land: Land,
  pieces: readonly Piece[],
  maxSteps: number,
): Generator<void, PackResult, void> {
  const { width } = land;
  const ring = land.ring.slice();
  const groups: Group[] = [];
  for (const p of pieces) {
    const same = groups.find((g) => g.w === p.w && g.h === p.h && g.limit === p.limit);
    if (same) same.ids.push(p.id);
    else groups.push({ w: p.w, h: p.h, limit: p.limit, ids: [p.id], anchors: [] });
  }
  groups.sort((a, b) => b.w * b.h - a.w * a.h || b.w - a.w || a.limit - b.limit);
  const neighbours = (cells: readonly number[]): number => {
    let free = 0;
    for (const c of cells) {
      const x = c % width;
      for (const n of [x > 0 ? c - 1 : -1, x < width - 1 ? c + 1 : -1, c - width, c + width]) {
        if (n >= 0 && n < ring.length && ring[n] !== TAKEN && !cells.includes(n)) free += 1;
      }
    }
    return free;
  };
  for (const g of groups) {
    const scored: { a: number; late: number; near: number }[] = [];
    for (let a = 0; a < ring.length; a++) {
      if (!fits(land, a, g.w, g.h, g.limit)) continue;
      const cells = cellsOf(land, a, g.w, g.h);
      const late = Math.max(...cells.map((c) => ring[c] as number));
      scored.push({ a, late, near: neighbours(cells) });
    }
    scored.sort((p, q) => q.late - p.late || p.near - q.near || p.a - q.a);
    g.anchors = scored.map((s) => s.a);
  }

  let steps = 0;
  let ranOut = false;
  const at = groups.map(() => [] as number[]);
  /** Positions already shown to lead nowhere. */
  const dead = new Set<string>();

  /** False when what is left (`done` of group `g`, all of the later ones) cannot fit. */
  const mayFit = (g: number, done: number): boolean => {
    const left = groups.slice(g).map((group, i) => ({
      group,
      n: group.ids.length - (i === 0 ? done : 0),
    }));
    for (const { group } of left) {
      let need = 0;
      let area = 0;
      for (const other of left) {
        if (other.group.limit > group.limit) continue;
        area += other.n * other.group.w * other.group.h;
        if (other.group.w === group.w && other.group.h === group.h) need += other.n;
      }
      let free = 0;
      for (const r of ring) if (r <= group.limit) free += 1;
      if (area > free) return false;
      if (need > atMost(land, ring, group.w, group.h, group.limit)) return false;
    }
    return true;
  };

  function* place(g: number, done: number, from: number): Generator<void, boolean, void> {
    const group = groups[g];
    if (!group) return true;
    if (done === group.ids.length) return yield* place(g + 1, 0, 0);
    if (steps >= maxSteps) {
      ranOut = true;
      return false;
    }
    steps += 1;
    if (steps % PAUSE === 0) yield;
    if (!mayFit(g, done)) return false;
    const key = `${g},${done},${from}:${String.fromCharCode(...packBits(ring))}`;
    if (dead.has(key)) return false;
    for (let i = from; i < group.anchors.length; i++) {
      const a = group.anchors[i] as number;
      if (!fits(land, a, group.w, group.h, group.limit, ring)) continue;
      const cells = cellsOf(land, a, group.w, group.h);
      const was = cells.map((c) => ring[c] as number);
      for (const c of cells) ring[c] = TAKEN;
      (at[g] as number[])[done] = a;
      if (yield* place(g, done + 1, i + 1)) return true;
      cells.forEach((c, k) => {
        ring[c] = was[k] as number;
      });
      if (ranOut) return false;
    }
    dead.add(key);
    return false;
  }

  if (yield* place(0, 0, 0)) {
    const places = new Map<string, number>();
    groups.forEach((g, i) => {
      g.ids.forEach((id, k) => {
        places.set(id, (at[i] as number[])[k] as number);
      });
    });
    return { outcome: 'feasible', steps, places };
  }
  return { outcome: ranOut ? 'unknown' : 'impossible', steps, places: null };
}

/** Which cells are taken, 16 to a number (a short key for a position). */
function packBits(ring: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 16) {
    let bits = 0;
    for (let k = 0; k < 16; k++) if (ring[i + k] === TAKEN) bits |= 1 << k;
    out.push(bits);
  }
  return out;
}
