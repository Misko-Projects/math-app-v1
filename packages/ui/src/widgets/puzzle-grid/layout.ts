// puzzle-grid layout (U04, #13): pure arithmetic, no DOM. One cell size for the grid's boxes and
// the tray's cards, the largest (up to MAX_CELL) at which the puzzle, the tray and Check fit the
// room side by side, or the puzzle above the tray; never under 64 px (06 §4). Boxes and cards
// stand 12 px apart, numerals are at least 32 px, a cage's label at least 24 px.
//
// What the engine schema bounds (packages/engine/src/formats/puzzle-grid.ts) is what fits the
// smallest play area, 852 × 319 inside (layout.test.ts holds every variant's largest puzzle to it).

import { type PuzzleLine, puzzleLine } from '@number-island/engine';
import { type AgeMode, TARGET_GAP_PX } from '../../tokens/tokens';
import type { ConfigFor } from '../types';

type Config = ConfigFor<'puzzle-grid'>;
export interface Size {
  w: number;
  h: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}

/** Between two boxes, and two cards (06 §4). */
export const GAP = TARGET_GAP_PX;
/** The smallest box and card, in any age mode. */
export const MIN_CELL = 64;
/** A kindergarten box (06 §4), tried at every column count before a smaller one. */
const K_CELL = 80;
/** The largest: a small puzzle grows to here, no further. */
export const MAX_CELL = 104;
/** Between the puzzle, the tray and Check. */
export const PART_GAP = 24;
/** A card's ledge under it. */
export const CARD_LEDGE = 4;
/** Numerals: half the box, never under 32 px (05 §11). */
export const numeralPx = (cell: number) => Math.max(32, Math.round(cell * 0.5));
/** A cage's label: its sum and sign in the cage's first box, never under 24 px. */
export const cageLabelPx = (cell: number) => Math.max(24, Math.round(cell * 0.36));
/** The sign between the two parts of a way (all-ways): its width, with 8 px either side. */
export const SIGN_W = 24;
const SIGN_PAD = 8;
/** A way's card reaches this far round its two boxes, and two cards stand this far apart. */
export const WAY_PAD = 6;
const WAY_GAP = 8;
/** A shape puzzle's outline and a KenKen's cages are drawn this far round their boxes. */
export const OUTLINE_PAD = 9;
/**
 * A shape puzzle's outline drawn closer (2 px of paper and the 3 px ink edge round each box): in
 * kindergarten mode, tried at 80 px boxes before the boxes go under 80 px (06 §4). Four rows of
 * 80 px boxes 12 px apart are 356 px; with this outline 366 px, which 960 × 600's area holds
 * (PUZ.03.t2), where the usual outline's 374 px does not.
 */
export const OUTLINE_PAD_TIGHT = 5;
export const CAGE_PAD = 5;
/** The sum printed at the end of a line (magic square, number grid): a tag this large. */
export const tagPx = (cell: number) => Math.max(48, Math.round(cell * 0.75));

export interface SumTag extends Box {
  /** The index of its `line-sum` in `config.constraints`. */
  constraint: number;
  line: PuzzleLine;
  sum: number;
}

export interface PuzzleGeometry extends Size {
  /** Each puzzle cell's box, by `r,c`. */
  cells: Record<string, Box>;
  /** all-ways: the card behind each way, and the sign between its parts. */
  ways: Box[];
  signs: Box[];
  /** magic-square: the sum at the end of each line. */
  tags: SumTag[];
  /** missing-digit: the line under the second number, and the place names over the columns. */
  rule: Box | null;
  places: Box[];
}

export const cellKey = (r: number, c: number) => `${r},${c}`;

/** The smallest box holding both. */
export const spanOf = (a: Box, b: Box): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x),
  h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y),
});

/**
 * A shape puzzle's outline as boxes whose union is the shape, each grown by `grow` (the paper
 * round the boxes): every box, the strip between it and its neighbour to the right and below, and,
 * where the grown boxes do not meet across the gap (the close outline's 2 px; the usual 6 px
 * meet), every square of four boxes, so the ink edge never shows through where four boxes meet.
 */
export function shapeOutline(cells: Record<string, Box>, grow: number): Box[] {
  const out: Box[] = [];
  for (const [key, b] of Object.entries(cells)) {
    const [r, c] = key.split(',').map(Number) as [number, number];
    const right = cells[cellKey(r, c + 1)];
    const down = cells[cellKey(r + 1, c)];
    const across = cells[cellKey(r + 1, c + 1)];
    out.push(b);
    if (right) out.push(spanOf(b, right));
    if (down) out.push(spanOf(b, down));
    // Only where the grown boxes leave a hole: elsewhere the outline is drawn exactly as before.
    if (right && down && across) {
      const hole = Math.max(across.x - (b.x + b.w), across.y - (b.y + b.h));
      if (hole > 2 * grow) out.push(spanOf(b, across));
    }
  }
  return out.map((b) => ({ x: b.x - grow, y: b.y - grow, w: b.w + 2 * grow, h: b.h + 2 * grow }));
}

/** How many columns of ways `rows` ways may stand in. */
export const wayColumnChoices = (rows: number): number[] =>
  Array.from({ length: rows }, (_, i) => i + 1);

/**
 * Where everything of the puzzle stands at a cell size, from (0, 0): the boxes on their grid
 * (a sum triangle's columns are half a step apart, so its middles sit between its corners), the
 * ways to make a number in `wayCols` columns of cards, and the line sums beside their lines.
 */
export function puzzleGeometry(
  c: Config,
  cell: number,
  wayCols = 1,
  outlinePad = OUTLINE_PAD,
): PuzzleGeometry {
  const step = cell + GAP;
  const cells: Record<string, Box> = {};
  const box = (x: number, y: number): Box => ({ x, y, w: cell, h: cell });
  if (c.variant === 'missing-digit') return columnGeometry(c, cell);
  if (c.variant === 'all-ways' || c.variant === 'rect-ways') {
    const per = Math.ceil(c.rows / wayCols);
    const between = 2 * SIGN_PAD + SIGN_W;
    const wayW = 2 * cell + between + 2 * WAY_PAD;
    const wayH = cell + 2 * WAY_PAD;
    const ways: Box[] = [];
    const signs: Box[] = [];
    for (let r = 0; r < c.rows; r += 1) {
      const x = Math.floor(r / per) * (wayW + PART_GAP);
      const y = (r % per) * (wayH + WAY_GAP);
      ways.push({ x, y, w: wayW, h: wayH });
      cells[cellKey(r, 0)] = box(x + WAY_PAD, y + WAY_PAD);
      cells[cellKey(r, 1)] = box(x + WAY_PAD + cell + between, y + WAY_PAD);
      signs.push({ x: x + WAY_PAD + cell + SIGN_PAD, y: y + WAY_PAD, w: SIGN_W, h: cell });
    }
    const used = Math.ceil(c.rows / per);
    return {
      w: used * wayW + (used - 1) * PART_GAP,
      h: per * wayH + (per - 1) * WAY_GAP,
      cells,
      ways,
      signs,
      tags: [],
      rule: null,
      places: [],
    };
  }
  const colStep = c.variant === 'sum-triangle' ? step / 2 : step;
  const lines = c.constraints.flatMap((k, constraint) => {
    if (k.kind !== 'line-sum') return [];
    if (c.variant !== 'magic-square') return [];
    const line = puzzleLine(c, k.cells);
    return line ? [{ constraint, line, sum: k.sum }] : [];
  });
  const t = tagPx(cell);
  const has = (kind: PuzzleLine['kind']) => lines.some((l) => l.line.kind === kind);
  // The anti-diagonal ends at the bottom left: its sum stands there, left of the grid.
  const pad = c.variant === 'shape-fill' ? outlinePad : c.variant === 'cage-sum' ? CAGE_PAD : 0;
  const left = pad + (has('anti-diagonal') ? t + GAP : 0);
  const right = has('row') || has('diagonal') ? GAP + t : 0;
  const bottom = has('col') || has('diagonal') || has('anti-diagonal') ? GAP + t : 0;
  for (const x of c.cells) cells[cellKey(x.r, x.c)] = box(left + x.c * colStep, pad + x.r * step);
  const gridW = (c.cols - 1) * colStep + cell;
  const gridH = (c.rows - 1) * step + cell;
  const mid = (cell - t) / 2;
  const tags = lines.map(({ constraint, line, sum }): SumTag => {
    const at =
      line.kind === 'row'
        ? { x: left + gridW + GAP, y: line.index * step + mid }
        : line.kind === 'col'
          ? { x: left + line.index * colStep + mid, y: gridH + GAP }
          : line.kind === 'diagonal'
            ? { x: left + gridW + GAP, y: gridH + GAP }
            : { x: 0, y: gridH + GAP };
    return { ...at, w: t, h: t, constraint, line, sum };
  });
  return {
    w: left + gridW + right + pad,
    h: gridH + bottom + 2 * pad,
    cells,
    ways: [],
    signs: [],
    tags,
    rule: null,
    places: [],
  };
}

/** A column sum's sign: as wide as a numeral, and the line under the second number. */
export const RULE_H = 6;
/** The room round the line: it stands this far from the boxes over and under it. */
export const RULE_GAP = 8;
/** A place name over a column (hundreds, tens, ones). */
export const placePx = (cell: number) => Math.max(18, Math.round(cell * 0.22));
export const PLACE_GAP = 6;

/**
 * missing-digit (PUZ.10): a column sum or difference written as on paper. The sign stands left
 * of the second number, a line runs under it across the sign and the digits, and the result
 * stands under the line. With `places`, each column carries its place name over it.
 */
function columnGeometry(c: Config, cell: number): PuzzleGeometry {
  const step = cell + GAP;
  const signW = numeralPx(cell);
  const left = signW + GAP;
  const head = c.places ? Math.ceil(placePx(cell) * 1.25) + PLACE_GAP : 0;
  const ruleY = head + 2 * cell + GAP + RULE_GAP;
  const rowY = (r: number) => (r < 2 ? head + r * step : ruleY + RULE_H + RULE_GAP);
  const cells: Record<string, Box> = {};
  for (const x of c.cells) {
    cells[cellKey(x.r, x.c)] = { x: left + x.c * step, y: rowY(x.r), w: cell, h: cell };
  }
  const gridW = (c.cols - 1) * step + cell;
  const places = c.places
    ? Array.from({ length: c.cols }, (_, col) => ({
        x: left + col * step,
        y: 0,
        w: cell,
        h: head - PLACE_GAP,
      }))
    : [];
  return {
    w: left + gridW,
    h: rowY(2) + cell,
    cells,
    ways: [],
    signs: [{ x: 0, y: rowY(1), w: signW, h: cell }],
    tags: [],
    rule: { x: 0, y: ruleY, w: left + gridW, h: RULE_H },
    places,
  };
}

/** The tray's box: `n` cards in `cols` columns, each with its ledge. */
export function traySize(n: number, cols: number, cell: number): Size & { rows: number } {
  const rows = Math.ceil(n / cols);
  return {
    w: cols * cell + (cols - 1) * GAP,
    h: rows * cell + (rows - 1) * GAP + CARD_LEDGE,
    rows,
  };
}

export type PuzzleArrangement = 'row' | 'stack';

export interface PuzzlePlan {
  /** False when even the smallest boxes do not fit the room (the area then scrolls). */
  fits: boolean;
  arrangement: PuzzleArrangement;
  cell: number;
  wayCols: number;
  trayCols: number;
  geometry: PuzzleGeometry;
  tray: Size & { rows: number };
  /** The whole widget's box. */
  size: Size;
  /** How far a shape puzzle's outline is drawn round its boxes: OUTLINE_PAD or OUTLINE_PAD_TIGHT. */
  outlinePad: number;
}

export interface PuzzlePlanInput {
  config: Config;
  room: Size;
  /** The Check button as measured (kit `useActionSize`). */
  button: Size;
  ageMode: AgeMode;
}

/** The tray's cards: the palette and the card that empties a box. */
export const trayCards = (c: Config) => c.palette.length + 1;

function arranged(
  c: Config,
  cell: number,
  wayCols: number,
  trayCols: number,
  arrangement: PuzzleArrangement,
  button: Size,
  outlinePad = OUTLINE_PAD,
): PuzzlePlan {
  const geometry = puzzleGeometry(c, cell, wayCols, outlinePad);
  const tray = traySize(trayCards(c), trayCols, cell);
  const size =
    arrangement === 'row'
      ? {
          w: geometry.w + PART_GAP + tray.w + PART_GAP + button.w,
          h: Math.max(geometry.h, tray.h, button.h),
        }
      : {
          w: Math.max(geometry.w, tray.w + PART_GAP + button.w),
          h: geometry.h + PART_GAP + Math.max(tray.h, button.h),
        };
  return { fits: true, arrangement, cell, wayCols, trayCols, geometry, tray, size, outlinePad };
}

/**
 * The plan for a room: the largest boxes at which the puzzle, the tray and Check fit, side by
 * side if they can be, else the puzzle above the tray. In a row the tray takes the fewest columns
 * that fit the height; under the puzzle, the most that fit the width. A kindergarten room starts
 * from its own 80 px like any other and goes under it only when 80 px does not fit; no room gets
 * boxes under 64 px: one too small for those gets them anyway, `fits: false`, and scrolls.
 */
export function planPuzzle({ config: c, room, button, ageMode }: PuzzlePlanInput): PuzzlePlan {
  const n = trayCards(c);
  const wayChoices =
    c.variant === 'all-ways' || c.variant === 'rect-ways' ? wayColumnChoices(c.rows) : [1];
  const trayChoices = Array.from({ length: n }, (_, i) => i + 1);
  const inRoom = (p: PuzzlePlan) => p.size.w <= room.w && p.size.h <= room.h;
  // The ways to make a number stand one under the other ("a new way in each row") wherever
  // boxes of 64 px let them; only then do they take a second column, and so on. In kindergarten
  // mode every column count is tried at 80 px boxes first (06 §4), so the ways take a second
  // column before the boxes go under 80 px. A shape puzzle's outline comes in closer
  // (OUTLINE_PAD_TIGHT) before its boxes go under 80 px; at 64 px it keeps its usual outline.
  const tries: { floor: number; outlinePad: number }[] =
    ageMode === 'k'
      ? [
          { floor: K_CELL, outlinePad: OUTLINE_PAD },
          ...(c.variant === 'shape-fill' ? [{ floor: K_CELL, outlinePad: OUTLINE_PAD_TIGHT }] : []),
          { floor: MIN_CELL, outlinePad: OUTLINE_PAD },
        ]
      : [{ floor: MIN_CELL, outlinePad: OUTLINE_PAD }];
  for (const { floor, outlinePad } of tries) {
    for (const wayCols of wayChoices) {
      for (let cell = MAX_CELL; cell >= floor; cell -= 2) {
        for (const arrangement of ['row', 'stack'] as const) {
          const cols = arrangement === 'row' ? trayChoices : [...trayChoices].reverse();
          for (const trayCols of cols) {
            const p = arranged(c, cell, wayCols, trayCols, arrangement, button, outlinePad);
            if (inRoom(p)) return p;
          }
        }
      }
    }
  }
  // Nothing fits: the smallest boxes in a row, the tray as near square as it gets.
  const wayCols = wayChoices[Math.min(1, wayChoices.length - 1)] ?? 1;
  return {
    ...arranged(c, MIN_CELL, wayCols, Math.ceil(Math.sqrt(n)), 'row', button),
    fits: false,
  };
}
