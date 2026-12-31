// Pure geometry for the base-ten-trade mat (03 §5.5): which columns the mat shows, how many pieces
// each column plans room for, how big one unit is drawn so the whole widget fills (and fits) its
// area, and where each piece sits in its column. Pieces never overlap: every one stays separately
// countable, so when more must fit, the unit shrinks. DOM-free, so it is unit-tested.
import {
  type Column,
  DISK_COLUMN_MAX,
  type Hto,
  htoValue,
  tradeShowsDisks,
} from '@number-island/engine';
import type { WidgetConfigOf } from '@number-island/shared';

type Config = WidgetConfigOf<'base-ten-trade'>;
export type AgeMode = 'k' | 'g1-up';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The unit edge, px: one ones piece and one rod segment. Every config draws at the same scale,
 * U_MAX, so pieces look the same from screen to screen; the layout wraps (flats 2 × 2, rods in
 * rows, ones in fives) to make room. Only a config that cannot fit at U_MAX steps down, and
 * U_FLOOR is the smallest it should need (U_MIN is the last resort that keeps the widget on
 * screen).
 */
export const U_MAX = 20;
export const U_FLOOR = 18;
export const U_MIN = 8;

/**
 * Place-value disks (03 §5.5, K02; the engine's tradeShowsDisks): with hundreds in play every piece
 * is a disk of one size, labelled with its value, in rows of five, and the unit `u` is the disk's
 * diameter. Disks are drawn as large as the room allows, up to DISK_MAX; DISK_FLOOR is the
 * smallest a shipped item may need, and DISK_MIN only keeps a mat past any item on screen. The
 * functions below take `disks` where a piece's shape matters.
 */
export const DISK_MAX = 48;
export const DISK_FLOOR = 26;
export const DISK_MIN = 14;

/** The unit's range for a mat: `max` when it fits, `floor` the least an item should need. */
export const unitRange = (disks = false) =>
  disks
    ? { max: DISK_MAX, floor: DISK_FLOOR, min: DISK_MIN }
    : { max: U_MAX, floor: U_FLOOR, min: U_MIN };

/** Fixed sizes (px) that the stylesheet mirrors through the inline custom properties. */
export const GAP = 12; // --target-gap: between hit targets (06 §4)
/**
 * The clear room between any piece and any frame, gutter, border or rim (a column's edges, a
 * waiting group's holder, the tray, the nest's rims). Every clearance below is built from it, and
 * the stories assert it.
 */
export const GUTTER = 12;
/** Inner padding of a card (the column algorithm). */
export const CARD_PAD = 16;
/** Border widths of the holders drawn around pieces (stylesheet). */
const HOLDER_BORDER = 3;
const TRAY_BORDER = 3;
export const MAT_BORDER = 4;
export const COL_PAD = GUTTER;
/** The tray's padding: a waiting group's holder is GUTTER clear of the tray's border. */
export const TRAY_PAD = GUTTER + TRAY_BORDER;
/** Room around a waiting group inside its holder: GUTTER clear of the holder's border. */
export const GROUP_PAD = GUTTER + HOLDER_BORDER;
export const ROW_GAP = 12; // between the widget's rows (problem, mat, tray or nest)

/** The gull's room at the nest's right end, px (the nest art spans the rest). */
export const GULL_W = 52;
/** The hollow's top rim: its 3 px border plus a 6 px twig band (.ni-btt__hollow). */
export const NEST_RIM = 9;
/** The front wall band at the nest's foot (.ni-btt__nest-wall), its top edge straight. */
export const NEST_WALL_H = 40;
/** The taken pieces keep GUTTER clear of the top rim and of the front wall. */
export const NEST_WALL = NEST_WALL_H + GUTTER;
const NEST_TOP = NEST_RIM + GUTTER;
/**
 * The hollow is a long stadium (straight rim, rounded ends of radius NEST_CURVE, see
 * .ni-btt__hollow): the pieces keep GUTTER clear of where its ends start to curve.
 */
export const NEST_CURVE = 80;
export const NEST_END = NEST_CURVE + GUTTER;

/** The area the taken pieces sit in, inside a nest `w` × `h` px: always inside the hollow. */
export function nestInner(w: number, h: number): Box {
  const art = w - GULL_W;
  return {
    x: NEST_END,
    y: NEST_TOP,
    w: Math.max(0, art - 2 * NEST_END),
    h: h - NEST_TOP - NEST_WALL,
  };
}

/** A nest tall enough for pieces `tall` px high. */
export const nestHeightFor = (tall: number) => Math.ceil(tall + NEST_TOP + NEST_WALL);

export interface AgeSizes {
  /** --target-min. */
  target: number;
  /** Column header height. */
  header: number;
  /** One trade button: width = target, height below. */
  tradeH: number;
  /** Narrowest a column may be (its header must fit). */
  headerMin: Record<Column, number>;
}

/**
 * Kindergarten's column header in a short, wide room (#330, ShortAnswer 'low-header'): its picture
 * at grade 1's 30 px. It is no target.
 */
export const LOW_HEADER = 38;

export function ageSizes(age: AgeMode): AgeSizes {
  if (age === 'k') {
    // K: icon-only headers and trade buttons (06 §5).
    return {
      target: 80,
      header: 56,
      tradeH: 80,
      headerMin: { hundreds: 96, tens: 96, ones: 96 },
    };
  }
  return {
    target: 64,
    header: 44,
    // Icon plus a one-word caption.
    tradeH: 86,
    headerMin: { hundreds: 150, tens: 100, ones: 110 },
  };
}

// ---------- the widget's rows and side panel ----------

/**
 * The widget's tallest, padding included: the measured room's height up to this (06 §1), and what
 * a host that grows with its content gets.
 */
export const BUDGET = 660;
export const ROOT_PAD_Y = 6;
/** The space kit.css keeps under each number-pad key for its shadow (`.ni-pad__key` margin). */
export const PAD_KEY_SHADOW = 4;
/** The algorithm card's height (.ni-btt__work in the stylesheet; K is 16 px taller). */
export const WORK_H = 226;
/**
 * The algorithm card's outer size for `places` places (.ni-btt__work: a 24 px sign column and a
 * target per place, GAP apart, 16 px padding and a 3 px border a side).
 */
export const workCardSize = (places: number, age: AgeMode) => ({
  w: 24 + places * (ageSizes(age).target + GAP) + 2 * (CARD_PAD + 3),
  h: WORK_H + (age === 'k' ? 16 : 0),
});
/** Around the disks of the answer step's read-only columns (UnderPlan): no hit pads there. */
export const READ_PAD = 4;
export const SIDE_GAP = 12;

export interface SideLayout {
  /** Five places or more: the algorithm is the problem row on its own, above the mat. */
  wideWork: boolean;
  /** The algorithm sits in the side panel, above the pad. */
  workInSide: boolean;
  /** "Check" stands beside the pad's foot (K, with the algorithm and the pad in the side). */
  checkBeside: boolean;
  showProblemRow: boolean;
  problemH: number;
  /** The expression card's height (in the problem row). */
  cardH: number;
  /** The height left for the mat, the tray and the nest. */
  spaceH: number;
  /** The side panel's content height. */
  sideH: number;
  /**
   * A short room: the problem card (the expression, or the goal chips in a column) sits in the
   * side panel instead of over the mat, so the mat keeps the widget's whole height.
   */
  problemInSide?: true;
  /** With the problem in the side: the pad is 4 × 3 (three rows) and "check" beside the card. */
  padWide?: true;
  /**
   * A regroup of place-value disks: "check" stands at the end of the problem row and there is no
   * side panel, so the mat has the widget's whole width (three columns of five disks need it).
   */
  checkInRow?: true;
  /** Portrait (#263): the answer group and "check" in a column under the mat (portraitLayout). */
  portrait?: PortraitPlan;
}

/** The big target (the answer box over the mat, "check" with its caption), px (kit tokens). */
const bigTarget = (age: AgeMode) => (age === 'k' ? 96 : 76);
/** The problem card with its `=` answer box, as the problem row over the mat draws it, px tall. */
export const answerCardH = (age: AgeMode) => bigTarget(age) + 26;
/** "Check" at its big size with its 6 px ledge, px tall. */
export const bigCheckH = (age: AgeMode) => bigTarget(age) + 6;

/**
 * Where the algorithm, the pad and "check" go, and the height left for the mat. The side panel
 * holds the algorithm, the pad, then "check" right under the pad (06 §4). If that is too tall
 * (K, with its 80 px keys), there are two ways (`allowBeside` picks; the widget plans both and
 * takes the one whose mat fits, at the bigger unit):
 * - "check" beside the pad's foot: the algorithm stays in the side and the mat keeps the
 *   widget's whole height, but a narrower width (a nine-flat take-away needs the height);
 * - the algorithm up in the problem row: the mat is wider but shorter (many flats to add need
 *   the width).
 * An algorithm of five places or more (a 4-digit addend) is the problem row: beside the mat it
 * leaves the mat no room.
 */
export function sideLayout(o: {
  age: AgeMode;
  goal: Config['goal'];
  showWork: boolean;
  thenAsk: boolean;
  answerInWork: boolean;
  places: number;
  allowBeside?: boolean;
  /** The widget's height, padding included (default BUDGET). */
  budget?: number;
  /**
   * The short-room arrangement: the problem card in the side panel, `inSide` being that card's
   * box as measured. The pad stays 3 × 4 over "check" when that fits under the card; else it is
   * 4 × 3 and "check" stands beside the card.
   */
  inSide?: { w: number; h: number };
  /** No side panel: "check" at the end of the problem row (a regroup of disks, no pad). */
  checkInRow?: boolean;
}): SideLayout {
  const sz = ageSizes(o.age);
  const limit = (o.budget ?? BUDGET) - 2 * ROOT_PAD_Y;
  if (o.checkInRow) {
    // The goal chips' card, or "check" when it is taller (its big target and 6 px ledge: K's is
    // 102 px), so the row holds it and the columns' pads under the row keep GAP clear of it (#263).
    const cardH = Math.max(92, bigCheckH(o.age));
    return {
      wideWork: false,
      workInSide: false,
      checkBeside: false,
      showProblemRow: true,
      problemH: cardH,
      cardH,
      spaceH: limit - (cardH + ROW_GAP),
      sideH: 0,
      checkInRow: true,
    };
  }
  const workH = WORK_H + (o.age === 'k' ? 16 : 0);
  // The pad's keys and "check" are target-sized (base-ten-trade.css: .ni-btt__side); each pad
  // row is the target plus the key's 4 px shadow margin (kit.css .ni-pad__key).
  const padH = 4 * (sz.target + PAD_KEY_SHADOW) + 3 * 12;
  const checkH = sz.target + 6;
  if (o.inSide) {
    const card = o.inSide.h;
    const stacked = card + SIDE_GAP + (o.thenAsk ? padH + SIDE_GAP : 0) + checkH;
    const padWide = o.thenAsk && stacked > limit;
    const wideH = 3 * (sz.target + PAD_KEY_SHADOW) + 2 * 12;
    return {
      wideWork: false,
      workInSide: false,
      checkBeside: false,
      showProblemRow: false,
      problemH: 0,
      cardH: card,
      spaceH: limit,
      sideH: padWide ? Math.max(card, checkH) + SIDE_GAP + wideH : stacked,
      problemInSide: true,
      ...(padWide ? { padWide: true as const } : {}),
    };
  }
  const work = o.showWork ? workH + SIDE_GAP : 0;
  const fullSide = work + (o.thenAsk ? padH + SIDE_GAP : 0) + checkH;
  const besideSide = work + Math.max(padH, checkH);
  const wideWork = o.showWork && o.places > 4;
  const fits = fullSide <= limit;
  const checkBeside =
    (o.allowBeside ?? true) && o.showWork && !wideWork && o.thenAsk && !fits && besideSide <= limit;
  const workInSide = o.showWork && !wideWork && (fits || checkBeside);
  const cardH =
    o.thenAsk && !o.answerInWork ? answerCardH(o.age) : o.goal === 'regroup-to' ? 92 : 76;
  // With the algorithm, the problem is written there (in columns), so no separate expression row:
  // the mat gets that height.
  const showProblemRow = !o.showWork || !workInSide;
  const problemH = !showProblemRow ? 0 : o.showWork ? workH : cardH;
  const spaceH = limit - (showProblemRow ? problemH + ROW_GAP : 0);
  const sideH = checkBeside
    ? besideSide
    : workInSide
      ? fullSide
      : fullSide - (o.showWork ? workH + SIDE_GAP : 0);
  return {
    wideWork,
    workInSide,
    checkBeside,
    showProblemRow,
    problemH,
    cardH,
    spaceH,
    sideH,
  };
}

/** The measured widths (px) of the side panel's parts; the panel is as wide as what it holds. */
export interface SideParts {
  pad: number;
  check: number;
  card: number;
  /** The problem card as it is drawn in the side panel (a hidden copy is measured): w × h. */
  problem?: { w: number; h: number };
  /** "Check" without its caption, as it stands beside or under that card (measured likewise). */
  checkIcon?: number;
}

/** The 4 × 3 pad's width (base-ten-trade.css: target-sized keys, 12 px apart). */
export const widePadWidth = (age: AgeMode) => 4 * ageSizes(age).target + 3 * 12;

/** The side panel's width for a layout, from its parts' widths. */
export function sideWidth(s: SideLayout, parts: SideParts, age: AgeMode = 'g1-up'): number {
  if (s.checkInRow) return 0;
  if (s.problemInSide) {
    const problem = parts.problem?.w ?? 0;
    const check = parts.checkIcon ?? parts.check;
    return s.padWide
      ? Math.max(problem + SIDE_GAP + check, widePadWidth(age))
      : Math.max(problem, parts.pad, check);
  }
  const card = s.workInSide ? parts.card : 0;
  return s.checkBeside
    ? Math.max(card, parts.pad + SIDE_GAP + parts.check)
    : Math.max(card, parts.pad, parts.check);
}

/**
 * Chooses between sideLayout's two ways when the side can't hold the algorithm, the pad and
 * "check" stacked: the one at which every step of the item fits (itemFit), at the bigger unit; a
 * tie keeps the algorithm in the problem row. `contentW` is the widget's width for the mat and
 * the side panel together (the grid gap, GAP, between them included).
 *
 * Without an algorithm there is a third way, for short rooms (`parts.problem` measured): the
 * problem card in the side panel (sideLayout `inSide`), so the mat has the whole height. It is
 * taken when the usual layout does not fit the height (its side panel, or the item at any unit)
 * or draws the pieces smaller. `arrange` holds the answer once it is made (the widget keeps the
 * one made for the smallest room the item has had), so a room that grows re-sizes the layout.
 */
export function chooseSide(
  o: Parameters<typeof sideLayout>[0] & {
    contentW: number;
    parts: SideParts;
    base: MatCaps;
    path: readonly MatState[];
    arrange?: 'usual' | 'in-side';
  },
): { side: SideLayout; width: number } {
  const { contentW, parts, base, path, arrange, ...args } = o;
  if (args.checkInRow) {
    // No side panel and no gap beside the mat: the whole content width.
    return { side: sideLayout(args), width: contentW };
  }
  const widthFor = (s: SideLayout) => contentW - GAP - sideWidth(s, parts, args.age);
  const fit = (s: SideLayout) =>
    itemFit({ age: args.age, width: widthFor(s), height: s.spaceH, base, path });
  const usual = (): SideLayout => {
    const beside = sideLayout({ ...args, allowBeside: true });
    const row = sideLayout({ ...args, allowBeside: false });
    if (!beside.checkBeside) return beside;
    if (contentW <= 0) return row;
    const a = fit(beside);
    const b = fit(row);
    return (a.fits && !b.fits) || (a.fits === b.fits && a.unit > b.unit) ? beside : row;
  };
  const inSide = (): SideLayout | null =>
    parts.problem && !args.showWork ? sideLayout({ ...args, inSide: parts.problem }) : null;
  const pick = (): SideLayout => {
    const u = usual();
    const s = arrange === 'usual' ? null : inSide();
    if (!s || contentW <= 0) return u;
    if (arrange === 'in-side') return s;
    const limit = (args.budget ?? BUDGET) - 2 * ROOT_PAD_Y;
    const fu = fit(u);
    const fs = fit(s);
    const okU = fu.fits && u.sideH <= limit;
    const okS = fs.fits && s.sideH <= limit;
    return okS && (!okU || fs.unit > fu.unit) ? s : u;
  };
  const side = pick();
  return { side, width: widthFor(side) };
}

// ---------- portrait (06 §1: 800 × 1280, a room taller than it is wide; #263) ----------

/** The widget's padding on each side, px (.ni-btt `padding: 6px 4px`). */
export const ROOT_PAD_X = 4;

/** The number pad's outer size in `shape` with target-sized keys, each with its 4 px shadow. */
export function padSize(shape: '3x4' | '4x3' | 'rows' | 'row', age: AgeMode) {
  const t = ageSizes(age).target;
  const [cols, rows] =
    shape === '3x4' ? [3, 4] : shape === '4x3' ? [4, 3] : shape === 'rows' ? [6, 2] : [11, 1];
  return { w: cols * t + (cols - 1) * GAP, h: rows * (t + PAD_KEY_SHADOW) + (rows - 1) * GAP };
}

/** "Check" on its own row: a target and its 6 px ledge. */
export const checkRowHeight = (age: AgeMode) => ageSizes(age).target + 6;

/**
 * Portrait: one column. The mat with its tray or nest on top (`spaceH` tall, the whole width), the
 * answer group under it (the place the answer is written, the problem with its `=` box or the
 * algorithm with its result row, and the pad), and "check" on its own row, centred under the
 * answer group. The group is the card beside the 3 × 4 pad, or the card over the 6 × 2 pad
 * (`rows`): whichever fits the width and is shorter, so the mat keeps the most height.
 */
export interface PortraitPlan {
  group: 'beside' | 'stacked';
  pad: '3x4' | 'rows';
  /** The answer group's outer size, px. */
  groupW: number;
  groupH: number;
  /** "Check"'s row. */
  checkH: number;
  /** The height left for the mat and its tray or nest. */
  spaceH: number;
  /** The answer group and "check" fit the width (false: no portrait arrangement). */
  fits: boolean;
  /**
   * The trade buttons in a row over the columns (true), or in strips between them: the widget
   * plans the item both ways and takes the larger pieces, a tie the row (chooseTradeRow).
   */
  tradeRow?: boolean;
}

/**
 * Plans the portrait column in a room `contentW` wide and `budget` tall (padding included), for an
 * answer card `card` (w × h: the algorithm's card, or the problem with its answer box).
 */
export function portraitLayout(o: {
  age: AgeMode;
  contentW: number;
  budget: number;
  card: { w: number; h: number };
}): PortraitPlan {
  const { age, contentW, card } = o;
  const limit = o.budget - 2 * ROOT_PAD_Y;
  const checkH = checkRowHeight(age);
  const tall = padSize('3x4', age);
  const wide = padSize('rows', age);
  const options = [
    {
      group: 'beside' as const,
      pad: '3x4' as const,
      groupW: card.w + SIDE_GAP + tall.w,
      groupH: Math.max(card.h, tall.h),
    },
    {
      group: 'stacked' as const,
      pad: 'rows' as const,
      groupW: Math.max(card.w, wide.w),
      groupH: card.h + SIDE_GAP + wide.h,
    },
  ].filter((g) => g.groupW <= contentW);
  const best = options.sort((a, b) => a.groupH - b.groupH)[0];
  if (!best) {
    return {
      group: 'stacked',
      pad: 'rows',
      groupW: Math.max(card.w, wide.w),
      groupH: card.h + SIDE_GAP + wide.h,
      checkH,
      spaceH: 0,
      fits: false,
    };
  }
  const spaceH = limit - (ROW_GAP + best.groupH + SIDE_GAP + checkH);
  return { ...best, checkH, spaceH, fits: spaceH > 0 };
}

/**
 * The strip between two columns: a pair of trade buttons exactly as wide as a target. The target
 * gap to the columns is kept inside them: their hit pads are inset by GAP (.ni-btt__pad).
 */
export const stripWidth = (age: AgeMode) => ageSizes(age).target;

/**
 * Portrait's trade row (#263): the columns take the mat's whole width, a wooden seam SEAM px wide
 * between them, and the trade buttons stand in a row of their own over the headers, each pair
 * (split, then group) side by side and centred on the seam between the two columns it trades.
 * Five disks across a column are width-bound (03 §5.5), so the gutters' width goes to the pieces.
 */
export const SEAM = 8;
/** A pair of trade buttons side by side: two targets GAP apart. */
export const tradePairWidth = (age: AgeMode) => 2 * ageSizes(age).target + GAP;
/** Room over the buttons (as a strip's padding). */
export const TRADE_ROW_PAD = 8;
/** A trade button's ledge under it (a disabled one is drawn pressed, that much lower). */
export const TRADE_LEDGE = 6;
/** The trade row's height: the buttons and their ledge, with room above and GAP to the columns' pads. */
export const tradeRowHeight = (age: AgeMode) =>
  TRADE_ROW_PAD + ageSizes(age).tradeH + TRADE_LEDGE + GAP;

/**
 * Portrait's choice between the trade row and the strips, for one arrangement planned both ways
 * (`row`, `strips`: each fits at `unit`, or null): the larger pieces, a tie the row (its columns
 * are the mat's whole width); null when neither fits. A room too short for the row's height keeps
 * the strips (06 §1: a portrait tablet a little shorter than 800 × 1280).
 */
export function chooseTradeRow(
  row: { unit: number } | null,
  strips: { unit: number } | null,
): boolean | null {
  if (row && (!strips || row.unit >= strips.unit)) return true;
  return strips ? false : null;
}

/**
 * The least gain, px, for which kindergarten's landscape steps leave their layout as fd290104 drew
 * it (the strips, the answer step's mat beside the card) for the trade row or the stacked answer
 * step (chooseStepsLayout).
 */
export const STEPS_GAIN = 1;

/** Kindergarten's landscape steps: the strips or the row, the answer step beside or stacked. */
export interface StepsLayout {
  tradeRow: boolean;
  stack: boolean;
}

/**
 * Kindergarten's two steps in landscape (#263, evidence round 2, S11 and S12). Planned first as
 * before (`base`: the strips, the answer step's mat beside the card); a room that does not fit them
 * keeps its arrangement (K's 80 px parts fit no other there, so the widget takes grade 1's sizes,
 * 06 §4). Then with the trade row over the columns and, for three columns of disks, with the stacked
 * answer step (`others`, each fitting at `unit`, or null): the one with the largest pieces is taken
 * when it is at least STEPS_GAIN larger than `base`; else `base`. Among equals the first listed.
 */
export function chooseStepsLayout(
  base: { unit: number },
  others: readonly (StepsLayout & { plan: { unit: number } | null })[],
): StepsLayout {
  let best: StepsLayout = { tradeRow: false, stack: false };
  let unit = base.unit + STEPS_GAIN - 1;
  for (const o of others) {
    if (o.plan && o.plan.unit > unit) {
      best = { tradeRow: o.tradeRow, stack: o.stack };
      unit = o.plan.unit;
    }
  }
  return best;
}

/**
 * Where each pair of the trade row sits, its left edge from the mat's inner left edge: centred on
 * the seam after column `i` (i = 0 … count − 2).
 */
export function tradePairLefts(widths: readonly number[], age: AgeMode): number[] {
  const out: number[] = [];
  let x = 0;
  for (let i = 0; i < widths.length - 1; i++) {
    x += widths[i] as number;
    out.push(x + SEAM / 2 - tradePairWidth(age) / 2);
    x += SEAM;
  }
  return out;
}

/**
 * The narrowest a column may be in the trade row's mat so the pairs keep GAP apart and stay over
 * the mat: an outer column holds half a pair beside its seam, a middle one half a pair on each
 * side and GAP between them.
 */
export function rowColMinWidth(age: AgeMode, index: number, count: number): number {
  const pair = tradePairWidth(age);
  const inner = (index > 0 ? 1 : 0) + (index < count - 1 ? 1 : 0);
  return inner === 2 ? pair + GAP - SEAM : inner === 1 ? Math.ceil(pair / 2 - SEAM / 2) : 0;
}

/**
 * How far a column's hit pad (its drop target, tap pad or grab item) is inset from the column's
 * sides, px. Beside a trade strip always GAP: the strip's buttons fill it, so the two targets
 * stay 12 px apart. On the mat's outer side GAP too, unless the column (`colW` px wide) is too
 * narrow for a target-wide pad: then less, down to 0. Only the mat's frame is there; the next
 * target outside it is the grid gap plus the frame away.
 */
export function colInsets(
  index: number,
  count: number,
  colW = Number.POSITIVE_INFINITY,
  age: AgeMode = 'g1-up',
): { left: number; right: number } {
  const innerL = index > 0;
  const innerR = index < count - 1;
  const inner = (innerL ? GAP : 0) + (innerR ? GAP : 0);
  const outer = Math.max(0, Math.min(GAP, colW - ageSizes(age).target - inner));
  return { left: innerL ? GAP : outer, right: innerR ? GAP : outer };
}

/**
 * How far a waiting group's holder must sit from the outer side of an outer tray cell: GUTTER
 * clear of the tray's border (the cell starts MAT_BORDER inside the tray's outer edge).
 */
const TRAY_EDGE = GUTTER + TRAY_BORDER - MAT_BORDER;

/** A waiting group's holder width: a target at least (it is dragged), and its pieces padded. */
export const holderWidth = (kind: Column, n: number, u: number, age: AgeMode, disks = false) =>
  Math.max(ageSizes(age).target, contentW(kind, n, u, 10, disks) + 2 * GROUP_PAD);

/**
 * The margins that keep a waiting group's holder (`holderW` px) TRAY_EDGE clear of the tray's
 * border in an outer cell `colW` px wide. Centred when there is room (no margin); otherwise it
 * moves toward the mat's middle just enough (a flex-centred item moves by half its margin).
 */
export function holderMargins(
  index: number,
  count: number,
  colW: number,
  holderW: number,
): { left: number; right: number } {
  const shift = Math.max(0, TRAY_EDGE - (colW - holderW) / 2);
  return {
    left: index === 0 ? 2 * shift : 0,
    right: index === count - 1 && index !== 0 ? 2 * shift : 0,
  };
}

/** The narrowest a column may be so its hit pad is at least a target wide inside its insets. */
export function colMinWidth(age: AgeMode, index: number, count: number): number {
  return ageSizes(age).target + (index > 0 ? GAP : 0) + (index < count - 1 ? GAP : 0);
}

// ---------- pieces ----------

export const pieceSize = (kind: Column, u: number, disks = false): { w: number; h: number } =>
  disks
    ? { w: u, h: u }
    : kind === 'hundreds'
      ? { w: u * 10, h: u * 10 }
      : kind === 'tens'
        ? { w: u, h: u * 10 }
        : { w: u, h: u };

/** Spacing between pieces at unit edge `u`, px. */
export function spacing(u: number, disks = false) {
  return {
    /** Between ones (or disks) in a row of five. */
    unit: disks ? Math.max(3, Math.round(u * 0.1)) : Math.max(2, Math.round(u * 0.22)),
    /** Extra space between blocks of ten ones or disks (two rows of five). */
    ten: disks ? Math.max(6, Math.round(u * 0.25)) : Math.max(4, Math.round(u * 0.6)),
    /** Between rods. */
    rod: Math.max(2, Math.round(u * 0.35)),
    /** Extra space after every five rods. */
    five: Math.max(3, Math.round(u * 0.7)),
    /** Between rows of rods. */
    rodRow: Math.max(6, Math.round(u * 0.8)),
    /** Between flats (side by side and row to row). */
    flat: Math.max(6, Math.round(u * 0.6)),
  };
}

/** Ones sit in rows of five; two rows make a ten (a ten-frame shape). */
export const ONES_PER_ROW = 5;

/**
 * Where `n` pieces of `kind` sit, from (0, 0): ones five a row (two rows a ten), rods and flats
 * `perRow` a row. Pieces never overlap. Reading order: piece `i` is the i-th box.
 */
export function naturalLayout(
  kind: Column,
  n: number,
  u: number,
  perRow = 10,
  /** Place-value disks: every kind sits as the ones do, five a row. */
  disks = false,
): Box[] {
  const s = spacing(u, disks);
  const { w, h } = pieceSize(kind, u, disks);
  const per = Math.max(1, perRow);
  const out: Box[] = [];
  for (let i = 0; i < n; i++) {
    if (kind === 'ones' || disks) {
      const col = i % ONES_PER_ROW;
      const row = Math.floor(i / ONES_PER_ROW);
      out.push({
        x: col * (u + s.unit),
        y: row * (u + s.unit) + Math.floor(row / 2) * s.ten,
        w,
        h,
      });
    } else if (kind === 'tens') {
      const col = i % per;
      const row = Math.floor(i / per);
      out.push({
        x: col * (u + s.rod) + Math.floor(col / 5) * s.five,
        y: row * (h + s.rodRow),
        w,
        h,
      });
    } else {
      const col = i % per;
      const row = Math.floor(i / per);
      out.push({ x: col * (w + s.flat), y: row * (h + s.flat), w, h });
    }
  }
  return out;
}

/** The bounding size of a layout (0 × 0 when empty). */
export function extent(boxes: readonly Box[]): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const b of boxes) {
    w = Math.max(w, b.x + b.w);
    h = Math.max(h, b.y + b.h);
  }
  return { w, h };
}

/** How many pieces of `kind` fit across `width` px in one row. */
export function piecesAcross(kind: Column, width: number, u: number, disks = false): number {
  let n = 1;
  while (n < 40) {
    if (extent(naturalLayout(kind, n + 1, u, n + 1, disks)).w > width) break;
    n++;
  }
  return n;
}

/**
 * The pieces of one column inside a `box` (its content area), from the top: ones and disks five a
 * row, rods and flats `perRow` a row (fewer if the column is narrower). The pieces there are
 * centred across the column, so two "1" disks stand on its middle, not at the left of a row
 * planned for twenty (#36). Only when even the smallest unit can't hold them all (never on a
 * planned layout) do the positions squeeze.
 */
export function placePieces(
  kind: Column,
  n: number,
  u: number,
  box: { w: number; h: number },
  perRow = 10,
  disks = false,
): Box[] {
  if (n <= 0) return [];
  const per =
    kind === 'ones' || disks
      ? ONES_PER_ROW
      : Math.max(1, Math.min(perRow, piecesAcross(kind, box.w, u)));
  const boxes = naturalLayout(kind, n, u, per, disks);
  const { w: pw, h: ph } = pieceSize(kind, u, disks);
  const ext = extent(boxes);
  const fx = ext.w > box.w && ext.w > pw ? Math.max(0, (box.w - pw) / (ext.w - pw)) : 1;
  const fy = ext.h > box.h && ext.h > ph ? Math.max(0, (box.h - ph) / (ext.h - ph)) : 1;
  const blockW = Math.min(box.w, fx < 1 ? box.w : ext.w);
  const ox = Math.max(0, (box.w - blockW) / 2);
  return boxes.map((b) => ({
    x: Math.round((ox + b.x * fx) * 10) / 10,
    y: Math.round(b.y * fy * 10) / 10,
    w: b.w,
    h: b.h,
  }));
}

/**
 * Taken tens lie down in the nest (a rod tossed into a nest rests on its side), stacked: wide but
 * low, so the nest stays shallow. Each is a rod drawn 10 units long and 1 high.
 */
export function lyingRods(n: number, u: number): Box[] {
  const s = spacing(u);
  return Array.from({ length: n }, (_, i) => ({
    x: 0,
    y: i * (u + s.unit) + Math.floor(i / 5) * s.ten,
    w: u * 10,
    h: u,
  }));
}

/** Lying rods in stacks of `perStack`, side by side (a full stack wraps into the next one). */
export function rodStacks(n: number, u: number, perStack: number): Box[] {
  const per = Math.max(1, perStack);
  const one = lyingRods(Math.min(n, per), u);
  const gap = spacing(u).flat;
  return Array.from({ length: n }, (_, i) => ({
    ...(one[i % per] as Box),
    x: Math.floor(i / per) * (u * 10 + gap),
  }));
}

/** `n` pieces wrapped into 1, 2, 3 … rows (or stacks): how many go in each, most first. */
function wrapOptions(n: number): number[] {
  const opts = new Set<number>();
  for (let rows = 1; rows <= Math.max(1, n); rows++) opts.add(Math.max(1, Math.ceil(n / rows)));
  return [...opts];
}

const KINDS = ['hundreds', 'tens', 'ones'] as const;

/** The taken pieces' arrangement in the nest: each kind's boxes from its origin, and its size. */
export interface NestArrangement {
  groups: Record<Column, Box[]>;
  /** Each taken kind's slot across the nest (its put-back control), from the arrangement's left. */
  slots: Partial<Record<Column, { x: number; w: number }>>;
  w: number;
  h: number;
}

/**
 * Hundreds (`flatsPerRow` a row), tens (lying, `rodsPerStack` a stack), ones, side by side. With
 * `minSlot` (the age's tap target) each kind stands centred in a slot at least that wide, the
 * slots at least 12 px apart: a slot is the kind's put-back control (nestSlots).
 */
function nestGroups(
  t: Hto,
  u: number,
  flatsPerRow: number,
  rodsPerStack: number,
  minSlot = 0,
  disks = false,
) {
  const gap = disks ? Math.max(12, u) : minSlot > 0 ? Math.max(12, u * 2) : Math.max(10, u * 2);
  // Disks of every kind sit in their rows of five, as on the mat.
  const raw: Record<Column, Box[]> = disks
    ? {
        hundreds: naturalLayout('hundreds', t.hundreds, u, 10, true),
        tens: naturalLayout('tens', t.tens, u, 10, true),
        ones: naturalLayout('ones', t.ones, u, 10, true),
      }
    : {
        hundreds: naturalLayout('hundreds', t.hundreds, u, flatsPerRow),
        tens: rodStacks(t.tens, u, rodsPerStack),
        ones: naturalLayout('ones', t.ones, u),
      };
  const groups: Record<Column, Box[]> = { hundreds: [], tens: [], ones: [] };
  const slots: Partial<Record<Column, { x: number; w: number }>> = {};
  let x = 0;
  let h = 0;
  for (const c of KINDS) {
    const g = raw[c];
    if (g.length === 0) continue;
    const ext = extent(g);
    const slot = Math.max(ext.w, minSlot);
    const pad = Math.floor((slot - ext.w) / 2);
    groups[c] = g.map((b) => ({ ...b, x: b.x + x + pad }));
    slots[c] = { x, w: slot };
    x += slot + gap;
    h = Math.max(h, ext.h);
  }
  return { groups, slots, w: Math.max(0, x - gap), h };
}

/**
 * How the taken pieces sit in a nest whose inner area is `innerW` px wide: hundreds, then tens
 * (lying down), then ones, side by side, resting on the floor. When one row is too wide, flats
 * wrap into rows and rods into more stacks: of the arrangements that fit across, the shallowest
 * wins (then the narrowest). Pieces never overlap and are never squeezed; null when even the
 * narrowest arrangement (one flat a row, rods in stacks of one) is wider than the nest.
 */
export function arrangeTaken(
  t: Hto,
  u: number,
  innerW: number,
  minSlot = 0,
  disks = false,
): NestArrangement | null {
  let best: NestArrangement | null = null;
  for (const f of disks ? [1] : wrapOptions(t.hundreds)) {
    for (const r of disks ? [1] : wrapOptions(t.tens)) {
      const a = nestGroups(t, u, f, r, minSlot, disks);
      if (a.w > innerW) continue;
      if (!best || a.h < best.h || (a.h === best.h && a.w < best.w)) best = a;
    }
  }
  return best;
}

/**
 * Pieces taken away, in the nest (`box`, its inner area), at edge `ub`: arranged by arrangeTaken,
 * centred across, each kind resting on the floor (the box's bottom). A planned nest always holds
 * them (measurePlan sizes it for this arrangement); should nothing fit across, the narrowest
 * arrangement is used as is: never squeezed, never overlapping.
 */
export function placeTaken(
  taken: Hto,
  ub: number,
  box: { w: number; h: number },
  minSlot = 0,
  disks = false,
): Record<Column, Box[]> {
  const a =
    arrangeTaken(taken, ub, box.w, minSlot, disks) ?? nestGroups(taken, ub, 1, 1, minSlot, disks);
  const ox = Math.max(0, (box.w - a.w) / 2);
  const out: Record<Column, Box[]> = { hundreds: [], tens: [], ones: [] };
  for (const c of KINDS) {
    const g = a.groups[c];
    if (g.length === 0) continue;
    const floor = box.h - extent(g.map((b) => ({ ...b, x: 0 }))).h;
    out[c] = g.map((b) => ({ ...b, x: Math.round(ox + b.x), y: Math.round(floor + b.y) }));
  }
  return out;
}

/**
 * The put-back controls of the nest: one per taken kind, as wide as the kind's slot (at least
 * `minSlot`, the tap target) and as tall as the nest's inner area, at least 12 px apart. Same
 * arrangement as placeTaken, so each control covers its own pieces.
 */
export function nestSlots(
  taken: Hto,
  ub: number,
  box: { w: number; h: number },
  minSlot: number,
  disks = false,
): Partial<Record<Column, Box>> {
  const a =
    arrangeTaken(taken, ub, box.w, minSlot, disks) ?? nestGroups(taken, ub, 1, 1, minSlot, disks);
  const ox = Math.max(0, (box.w - a.w) / 2);
  const out: Partial<Record<Column, Box>> = {};
  for (const c of KINDS) {
    const slot = a.slots[c];
    if (slot) out[c] = { x: Math.round(ox + slot.x), y: 0, w: slot.w, h: box.h };
  }
  return out;
}

// ---------- the algorithm's result row ----------

const digitCount = (v: number) => String(Math.max(0, Math.trunc(v))).length;

/**
 * How many places the answer entry has (the algorithm's columns, the pad's length). It comes from
 * the operands, never from the result, so the entry's size can't give the answer (or a carry into
 * a new place) away: `+` one more than the longer addend, `−` as long as the start (the result is
 * never longer). At least 3 (hundreds, tens, ones, the mat's own columns).
 */
export function answerPlaces(config: Config): number {
  const op = config.operation;
  const start = digitCount(htoValue(config.start));
  if (!op) return Math.max(3, start);
  const bound = op.op === '+' ? Math.max(start, digitCount(htoValue(op.operand))) + 1 : start;
  return Math.max(3, bound);
}

/**
 * A number's digits in `places` columns, highest place first, blank (`''`) left of its first
 * digit: 1200 in 4 places is 1 | 2 | 0 | 0, and 27 is '' | '' | 2 | 7.
 */
export function placeDigits(v: number, places: number): string[] {
  const s = String(Math.max(0, Math.trunc(v)));
  return Array.from({ length: places }, (_, i) => s[s.length - places + i] ?? '');
}

/**
 * The number the result boxes form (highest place first), or null while it isn't one yet: the
 * ones box is filled and there is no empty box between filled ones (empty boxes on the left just
 * make a shorter number).
 */
export function digitsValue(d: readonly (number | null)[]): number | null {
  const first = d.findIndex((x) => x !== null);
  if (first < 0) return null;
  let v = 0;
  for (const x of d.slice(first)) {
    if (x === null) return null;
    v = v * 10 + x;
  }
  return v;
}

// ---------- what the mat plans room for ----------

export interface MatCaps {
  /** Columns shown, largest first (always hundreds, tens, ones). */
  columns: Column[];
  /** Whether a flat can ever be on the mat (the pieces are worth 100 or more). */
  flatReachable: boolean;
  /** The most pieces each column holds on the way to the answer. */
  mat: Hto;
  /** `+`: the operand's waiting pieces. */
  tray: Hto | null;
  /** `-`: the pieces the child takes away. */
  taken: Hto | null;
  /** Hundreds are in play: every piece is a place-value disk (the plan's unit is its diameter). */
  disks?: true;
  /**
   * Room for exactly these pieces (the mat as it is now), not a stable plan for the whole item:
   * a column with none of its pieces gets only its header's width.
   */
  exact?: boolean;
}

export function planCaps(c: Config): MatCaps {
  const s = c.start;
  const op = c.goal === 'compute' ? c.operation : undefined;
  // Every piece the child ever has: the start plus, for `+`, the operand. (Not the result, so the
  // layout never hints at it.)
  const total = htoValue(s) + (op?.op === '+' ? htoValue(op.operand) : 0);
  const columns: Column[] = ['hundreds', 'tens', 'ones'];
  let mat: Hto;
  if (c.goal === 'regroup-to') {
    const t = c.regroupTarget ?? s;
    mat = {
      hundreds: Math.max(s.hundreds, t.hundreds),
      tens: Math.max(s.tens, t.tens),
      ones: Math.max(s.ones, t.ones),
    };
  } else if (op?.op === '+') {
    const o = op.operand;
    const ones = s.ones + o.ones;
    const tens = s.tens + o.tens + (ones >= 10 ? 1 : 0);
    mat = { hundreds: s.hundreds + o.hundreds + (tens >= 10 ? 1 : 0), tens, ones };
  } else if (op) {
    const o = op.operand;
    const b1 = s.ones < o.ones;
    const b2 = s.tens - (b1 ? 1 : 0) < o.tens;
    mat = {
      hundreds: s.hundreds,
      tens: s.tens + (b2 ? 10 : 0),
      ones: s.ones + (b1 ? 10 : 0),
    };
  } else {
    mat = { ...s };
  }
  return {
    columns,
    flatReachable: total >= 100,
    mat,
    tray: op?.op === '+' ? { ...op.operand } : null,
    taken: op?.op === '-' ? { ...op.operand } : null,
    ...(tradeShowsDisks(c) ? { disks: true as const } : {}),
  };
}

const maxHto = (a: Hto, b: Hto): Hto => ({
  hundreds: Math.max(a.hundreds, b.hundreds),
  tens: Math.max(a.tens, b.tens),
  ones: Math.max(a.ones, b.ones),
});

/**
 * The plan grown to hold what the child has actually made (trades off the expected path, more
 * taken than asked), so pieces never overlap.
 */
export function growCaps(caps: MatCaps, mat: Hto, taken: Hto): MatCaps {
  const grown = maxHto(caps.mat, mat);
  const sameMat =
    grown.hundreds === caps.mat.hundreds &&
    grown.tens === caps.mat.tens &&
    grown.ones === caps.mat.ones;
  const grownTaken = caps.taken ? maxHto(caps.taken, taken) : null;
  const sameTaken =
    !caps.taken ||
    (grownTaken?.hundreds === caps.taken.hundreds &&
      grownTaken.tens === caps.taken.tens &&
      grownTaken.ones === caps.taken.ones);
  if (sameMat && sameTaken) return caps;
  return {
    ...caps,
    flatReachable: caps.flatReachable || mat.hundreds > 0,
    mat: grown,
    taken: grownTaken,
  };
}

/** Room for exactly what is on the mat, in the tray and in the nest now. */
export function stateCaps(
  base: MatCaps,
  mat: Hto,
  pending: Hto | null,
  taken: Hto | null,
): MatCaps {
  return { ...base, mat: { ...mat }, tray: pending, taken, exact: true };
}

// ---------- choosing the layout ----------

export interface MatPlan {
  u: number;
  /** Rods a row in the tens column. */
  rodsPerRow: number;
  /** Flats a row in the hundreds column. */
  flatsPerRow: number;
  colW: Record<Column, number>;
  /** Height the planned pieces take (the tallest column), before the board stretches. */
  piecesH: number;
  /** Height of the columns' piece area (below the headers), padding included. */
  bodyH: number;
  /** Height of the adding tray (0 without one). */
  trayH: number;
  /** Height of the take-away nest (0 without one). */
  nestH: number;
  matW: number;
  /** Mat, tray and nest, with the gaps between them. */
  totalH: number;
  /** The plan (the caps) this layout holds. */
  caps: MatCaps;
  /** False when even the smallest unit overflows; the layout then squeezes. */
  fits: boolean;
}

export interface PlanInput {
  /** What to make room for, most stable first (the whole item's plan, then the mat as it is). */
  caps: MatCaps | readonly MatCaps[];
  age: AgeMode;
  /** Width available to the mat, px. The mat fills it. */
  width: number;
  /** Height available to the mat, tray and nest together, px. */
  height: number;
  /** Portrait: the trade buttons in a row over the columns, not in strips between them. */
  tradeRow?: boolean;
  /** The columns' header, px: the age's own unless a short room lowers it (LOW_HEADER). */
  header?: number;
}

interface OnePlanInput extends Omit<PlanInput, 'caps'> {
  caps: MatCaps;
}

function contentH(kind: Column, n: number, u: number, perRow: number, disks = false): number {
  return extent(naturalLayout(kind, n, u, perRow, disks)).h;
}

function contentW(kind: Column, n: number, u: number, perRow: number, disks = false): number {
  return extent(naturalLayout(kind, n, u, perRow, disks)).w;
}

const perRowFor = (kind: Column, rodsPerRow: number, flatsPerRow: number) =>
  kind === 'tens' ? rodsPerRow : kind === 'hundreds' ? flatsPerRow : ONES_PER_ROW;

/** One candidate layout at unit `u`, before it is stretched to fill the space. */
export function measurePlan(
  input: OnePlanInput,
  u: number,
  rodsPerRow: number,
  flatsPerRow = 10,
): MatPlan {
  const { caps, age } = input;
  const row = input.tradeRow === true;
  const disks = caps.disks === true;
  const sz = ageSizes(age);
  const header = input.header ?? sz.header;
  const cols = caps.columns;
  const tray = caps.tray;
  const colW = { hundreds: 0, tens: 0, ones: 0 } as Record<Column, number>;
  const planned = (c: Column) =>
    caps.exact
      ? caps.mat[c]
      : // A column always has room for one piece of its kind (a flat only if one can exist).
        Math.max(c === 'hundreds' && !caps.flatReachable ? 0 : 1, caps.mat[c]);
  cols.forEach((c, i) => {
    const per = perRowFor(c, rodsPerRow, flatsPerRow);
    // The ones column always has room for a full row of five (nine ones), never squeezed.
    // (Every column of disks likewise: disks sit five a row.)
    const across =
      c === 'ones' || disks ? Math.max(ONES_PER_ROW, planned(c)) : Math.min(planned(c), per);
    const need = Math.max(
      contentW(c, across, u, per, disks),
      tray ? contentW(c, tray[c], u, 10, disks) + 2 * GROUP_PAD : 0,
    );
    // A waiting group's holder (target-wide at least) keeps TRAY_EDGE clear of the tray's border
    // in an outer cell (holderMargins).
    const outer = i === 0 || i === cols.length - 1;
    const holder =
      tray && tray[c] > 0 ? holderWidth(c, tray[c], u, age, disks) + (outer ? TRAY_EDGE : 0) : 0;
    // The column's own control (its drop target, tap pad or grab item) is at least a target
    // wide inside its insets (colInsets): GAP only beside a trade strip.
    colW[c] = Math.ceil(
      Math.max(
        sz.headerMin[c],
        colMinWidth(age, i, cols.length),
        row ? rowColMinWidth(age, i, cols.length) : 0,
        holder,
        need + 2 * COL_PAD,
      ),
    );
  });
  const strips = (cols.length - 1) * (row ? SEAM : stripWidth(age));
  const matW = 2 * MAT_BORDER + cols.reduce((a, c) => a + colW[c], 0) + strips;
  // The trade strip spans header and body: two buttons and a gap between them. The trade row
  // stands over the columns instead, so the body needs only its pieces' room.
  const stripNeed = row ? 0 : 2 * sz.tradeH + GAP + 2 * 8 - header;
  const piecesH = Math.max(
    0,
    ...cols.map((c) => contentH(c, planned(c), u, perRowFor(c, rodsPerRow, flatsPerRow), disks)),
  );
  const bodyH = Math.ceil(Math.max(stripNeed, piecesH + 2 * COL_PAD));
  const trayH = tray
    ? Math.ceil(
        Math.max(
          sz.target,
          ...cols.map((c) => contentH(c, tray[c], u, 10, disks) + 2 * GROUP_PAD),
        ) +
          2 * TRAY_PAD,
      )
    : 0;
  let nestH = 0;
  let nestFits = true;
  if (caps.taken) {
    // The nest is as wide as the mat, which stretches to the full width; its inner width doesn't
    // depend on its height. The pieces wrap into rows (placeTaken's arrangement) to fit across.
    const arranged = arrangeTaken(caps.taken, u, nestInner(input.width, 0).w, sz.target, disks);
    nestFits = arranged !== null;
    // At least a target tall (the nest is where pieces are dropped).
    nestH = Math.max(sz.target + 2 * GAP, nestHeightFor(arranged?.h ?? 0));
  }
  const matH = 2 * MAT_BORDER + (row ? tradeRowHeight(age) : 0) + header + bodyH;
  const totalH = matH + (trayH > 0 ? ROW_GAP + trayH : 0) + (nestH > 0 ? ROW_GAP + nestH : 0);
  return {
    u,
    rodsPerRow,
    flatsPerRow,
    colW,
    bodyH,
    piecesH,
    trayH,
    nestH,
    matW,
    totalH,
    caps,
    fits: matW <= input.width && totalH <= input.height && nestFits,
  };
}

/** Rows-of candidates for `n` pieces: one row, two rows, three rows (flats also 2 × 2). */
function rowOptions(n: number, preferred: readonly number[]): number[] {
  const opts = new Set<number>();
  for (const p of preferred) opts.add(Math.max(1, Math.min(p, Math.max(1, n))));
  for (const rows of [1, 2, 3, 4]) opts.add(Math.max(1, Math.ceil(n / rows)));
  return [...opts].sort((a, b) => b - a);
}

function firstFit(input: OnePlanInput, u: number): MatPlan | null {
  for (const r of rowOptions(input.caps.mat.tens, [20, 10, 5])) {
    for (const f of rowOptions(input.caps.mat.hundreds, [2])) {
      const p = measurePlan(input, u, r, f);
      if (p.fits) return p;
    }
  }
  return null;
}

/** The mat, tray and nest at one moment of an item. */
export interface MatState {
  mat: Hto;
  pending: Hto | null;
  taken: Hto | null;
}

/**
 * The states a child passes through on the expected path: every trade, add and take (takes one
 * piece at a time: a piece leaves the mat before the nest's next row is needed, but every step
 * in between must fit too). The item's scale is chosen so that all of them fit.
 */
export function pathStates(c: Config): MatState[] {
  const op = c.goal === 'compute' ? c.operation : undefined;
  const mat = { ...c.start };
  const pending = op?.op === '+' ? { ...op.operand } : null;
  const taken = op?.op === '-' ? { hundreds: 0, tens: 0, ones: 0 } : null;
  const out: MatState[] = [];
  const snap = () =>
    out.push({
      mat: { ...mat },
      pending:
        pending && (pending.hundreds || pending.tens || pending.ones) ? { ...pending } : null,
      taken: taken ? { ...taken } : null,
    });
  const brk = (from: Column, to: Column) => {
    mat[from] -= 1;
    mat[to] += 10;
    snap();
  };
  const bundle = (from: Column, to: Column) => {
    mat[from] -= 10;
    mat[to] += 1;
    snap();
  };
  snap();
  if (c.goal === 'regroup-to') {
    const t = c.regroupTarget ?? c.start;
    for (let i = 0; i < 20 && mat.hundreds > t.hundreds; i++) brk('hundreds', 'tens');
    for (let i = 0; i < 20 && mat.hundreds < t.hundreds && mat.tens >= 10; i++)
      bundle('tens', 'hundreds');
    for (let i = 0; i < 20 && mat.ones < t.ones && mat.tens > 0; i++) brk('tens', 'ones');
    for (let i = 0; i < 20 && mat.ones > t.ones && mat.ones >= 10; i++) bundle('ones', 'tens');
  } else if (op && pending) {
    for (const k of ['ones', 'tens', 'hundreds'] as const) {
      if (pending[k] === 0) continue;
      mat[k] += pending[k];
      pending[k] = 0;
      snap();
    }
    if (mat.ones >= 10) bundle('ones', 'tens');
    if (mat.tens >= 10) bundle('tens', 'hundreds');
  } else if (op && taken) {
    const o = op.operand;
    if (mat.ones < o.ones) {
      if (mat.tens === 0 && mat.hundreds > 0) brk('hundreds', 'tens');
      if (mat.tens > 0) brk('tens', 'ones');
    }
    if (mat.tens < o.tens && mat.hundreds > 0) brk('hundreds', 'tens');
    for (const k of ['ones', 'tens', 'hundreds'] as const) {
      const n = Math.min(o[k], mat[k]);
      for (let i = 0; i < n; i++) {
        mat[k] -= 1;
        taken[k] += 1;
        snap();
      }
    }
  }
  return out;
}

const COLUMN_ORDER = ['hundreds', 'tens', 'ones'] as const;
const htoKey = (h: Hto | null) => (h ? `${h.hundreds},${h.tens},${h.ones}` : '-');
const anyOf = (h: Hto) => h.hundreds > 0 || h.tens > 0 || h.ones > 0;

/**
 * Every state the item's own moves can reach, in any order and at any time (#263, review round
 * 10: a child who joins the tens before the ones must not see the pieces shrink). Portrait's plans
 * (the one column with the trade row or the strips, and portrait's two steps) are chosen over
 * these, so the row is taken only where its unit holds the floor in every one of them. Landscape's
 * plans keep the expected path (pathStates), as on main. The moves:
 * - the tray's groups joined in any order;
 * - ten of a kind grouped whenever a column holds ten;
 * - taking away: the operand's pieces taken in any order (never more of a kind than asked), put
 *   back, and a piece split whenever the column under it holds fewer than its takes still need
 *   (or, for a hundred, whenever the tens are empty and the ones are short);
 * - regroup-to: any trade that keeps every column within the start's and the target's counts.
 * A column of disks never passes DISK_COLUMN_MAX, as the widget refuses. Moves off the item
 * (taking more than asked, splitting a piece no take needs) are not planned for: such a mat
 * re-plans and may step the unit down (planMat).
 *
 * The item's start comes first (the steps read its tray), then every other state once, those with
 * the most pieces on the mat and in the nest first: they are the likeliest not to fit, so itemFit
 * finds a unit that is too large after a check or two. None can be dropped as covered by another:
 * with the same tray, the mat and the nest together always hold the same value, so no state has at
 * least as many of every kind as a different one (review round 11). The largest items list a few
 * thousand states (998 − 899: 3,330), so the widget builds them only when a portrait plan asks
 * for them.
 */
export function itemStates(c: Config): MatState[] {
  const op = c.goal === 'compute' ? c.operation : undefined;
  const disks = planCaps(c).disks === true;
  const room = (n: number) => !disks || n <= DISK_COLUMN_MAX;
  const cap =
    c.goal === 'regroup-to'
      ? maxHto(c.start, c.regroupTarget ?? c.start)
      : { hundreds: Infinity, tens: Infinity, ones: Infinity };
  const zero = (): Hto => ({ hundreds: 0, tens: 0, ones: 0 });
  type St = { mat: Hto; pending: Hto; taken: Hto };
  const start: St = {
    mat: { ...c.start },
    pending: op?.op === '+' ? { ...op.operand } : zero(),
    taken: zero(),
  };
  const key = (s: St) => `${htoKey(s.mat)}|${htoKey(s.pending)}|${htoKey(s.taken)}`;
  const seen = new Map<string, St>([[key(start), start]]);
  const queue: St[] = [start];
  const with_ = (h: Hto, k: Column, d: number): Hto => ({ ...h, [k]: h[k] + d });
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i] as St;
    const next: St[] = [];
    const short = (k: Column) => op?.op === '-' && s.mat[k] < op.operand[k] - s.taken[k];
    for (let j = 0; j < 2; j++) {
      const big = COLUMN_ORDER[j] as Column;
      const small = COLUMN_ORDER[j + 1] as Column;
      // Group ten.
      if (s.mat[small] >= 10 && s.mat[big] + 1 <= cap[big])
        next.push({ ...s, mat: with_(with_(s.mat, small, -10), big, 1) });
      // Split one.
      const needed =
        c.goal === 'regroup-to' ||
        short(small) ||
        (small === 'tens' && s.mat.tens === 0 && short('ones'));
      if (needed && s.mat[big] >= 1 && room(s.mat[small] + 10) && s.mat[small] + 10 <= cap[small])
        next.push({ ...s, mat: with_(with_(s.mat, big, -1), small, 10) });
    }
    for (const k of COLUMN_ORDER) {
      if (s.pending[k] > 0 && room(s.mat[k] + s.pending[k]))
        next.push({
          ...s,
          mat: with_(s.mat, k, s.pending[k]),
          pending: with_(s.pending, k, -s.pending[k]),
        });
      if (op?.op === '-') {
        if (s.mat[k] > 0 && s.taken[k] < op.operand[k])
          next.push({ ...s, mat: with_(s.mat, k, -1), taken: with_(s.taken, k, 1) });
        if (s.taken[k] > 0 && room(s.mat[k] + 1))
          next.push({ ...s, mat: with_(s.mat, k, 1), taken: with_(s.taken, k, -1) });
      }
    }
    for (const n of next) {
      const kk = key(n);
      if (!seen.has(kk)) {
        seen.set(kk, n);
        queue.push(n);
      }
    }
  }
  const pieces = (s: St) =>
    s.mat.hundreds + s.mat.tens + s.mat.ones + s.taken.hundreds + s.taken.tens + s.taken.ones;
  const rest = queue.slice(1).sort((a, b) => pieces(b) - pieces(a));
  return [start, ...rest].map((s) => ({
    mat: s.mat,
    pending: anyOf(s.pending) ? s.pending : null,
    taken: op?.op === '-' ? s.taken : null,
  }));
}

/**
 * The item's one scale: U_MAX when the whole item's plan fits (nothing moves as the child works),
 * or when every state of `path` fits in its own arrangement (the layout re-wraps, the pieces keep
 * their size); otherwise the biggest unit below that does. In portrait the widget passes
 * itemStates (every state the item's own moves reach, in any order); in landscape, pathStates.
 */
export function itemUnit(
  input: Omit<PlanInput, 'caps'> & { base: MatCaps; path: readonly MatState[] },
): number {
  return itemFit(input).unit;
}

/** itemUnit's unit, and whether the item fits at it at all (false: even U_MIN overflows). */
export function itemFit(
  input: Omit<PlanInput, 'caps'> & { base: MatCaps; path: readonly MatState[] },
): { unit: number; fits: boolean } {
  const { base, path, ...rest } = input;
  const range = unitRange(base.disks);
  // The state that failed last is tried first at the next unit: it usually fails again, so a
  // long list of states (itemStates) costs about one check a unit until the unit fits.
  const order = path.map((s) => stateCaps(base, s.mat, s.pending, s.taken));
  for (let u = range.max; u >= range.min; u--) {
    if (firstFit({ ...rest, caps: base }, u)) return { unit: u, fits: true };
    const miss = order.findIndex((caps) => !firstFit({ ...rest, caps }, u));
    if (miss < 0) return { unit: u, fits: true };
    if (miss > 0) order.unshift(...order.splice(miss, 1));
  }
  return { unit: range.min, fits: false };
}

/** How uneven the columns are once stretched: the widest minus the narrowest, px. */
export function spread(plan: MatPlan): number {
  const ws = (['hundreds', 'tens', 'ones'] as const).map((c) => plan.colW[c]).filter((w) => w > 0);
  return ws.length === 0 ? 0 : Math.max(...ws) - Math.min(...ws);
}

/**
 * The layout at the item's scale `unit` (default U_MAX). Of every arrangement that fits (the whole
 * item's plan, so nothing moves as the child works, or the mat as it is now; rods and flats in
 * one row or wrapped), the one whose stretched columns are the most even wins; a tie keeps the
 * more stable one. Only a state off the states the unit was chosen for (portrait: itemStates;
 * landscape: pathStates) that can't fit steps the unit down. The chosen layout is stretched so the
 * mat fills the space.
 */
export function planMat(input: PlanInput & { unit?: number }): MatPlan {
  const options = Array.isArray(input.caps) ? input.caps : [input.caps as MatCaps];
  const range = unitRange(options[0]?.disks);
  for (let u = input.unit ?? range.max; u >= range.min; u--) {
    let best: MatPlan | null = null;
    for (const caps of options) {
      for (const r of rowOptions(caps.mat.tens, [20, 10, 5])) {
        for (const f of rowOptions(caps.mat.hundreds, [2])) {
          const p = measurePlan({ ...input, caps }, u, r, f);
          if (!p.fits) continue;
          const s = stretch(p, input.width, input.height);
          if (!best || spread(s) < spread(best)) best = s;
        }
      }
    }
    if (best) return best;
  }
  const last = options[options.length - 1] as MatCaps;
  return stretch(measurePlan({ ...input, caps: last }, range.min, 5, 1), input.width, input.height);
}

/**
 * Makes the mat fill the space: the spare height goes to the columns' piece area (the board
 * grows; the pieces keep their size), and the spare width evens out the columns.
 */
export function stretch(plan: MatPlan, width: number, height = plan.totalH): MatPlan {
  const tallH = Math.floor(height - plan.totalH);
  const tall =
    tallH > 0 ? { ...plan, bodyH: plan.bodyH + tallH, totalH: plan.totalH + tallH } : plan;
  return stretchWidth(tall, width);
}

/**
 * Shares the spare width so the columns come out as even as possible: the narrowest grow first
 * (water filling), so a column with few pieces is never left squeezed beside a wide one.
 */
function stretchWidth(plan: MatPlan, width: number): MatPlan {
  const cols = (['hundreds', 'tens', 'ones'] as const).filter((c) => plan.colW[c] > 0);
  const spare = Math.floor(width - plan.matW);
  if (spare <= 0 || cols.length === 0) return plan;
  const colW = { ...plan.colW };
  const total = cols.reduce((a, c) => a + colW[c], 0) + spare;
  // The level L where Σ max(w, L) = total.
  const sorted = cols.map((c) => colW[c]).sort((a, b) => a - b);
  let level = total / cols.length;
  for (let k = sorted.length; k > 0; k--) {
    const fixed = sorted.slice(k).reduce((a, w) => a + w, 0);
    const l = (total - fixed) / k;
    if (l >= (sorted[k - 1] ?? 0)) {
      level = l;
      break;
    }
  }
  let used = 0;
  for (const c of cols) {
    const w = Math.max(colW[c], Math.floor(level));
    used += w - colW[c];
    colW[c] = w;
  }
  // Rounding leftovers go to the tens.
  colW.tens += spare - used;
  return { ...plan, colW, matW: plan.matW + spare };
}

// ---------- a short room: the pieces, then the answer (06 §1) ----------

/**
 * A compute item with a typed answer whose usual layout does not fit the room with pieces a child
 * can count (U_FLOOR; at 960 × 600 the mat, the tray and the side panel need 660 px of a 346 px
 * room) is played in two steps, its parts never smaller:
 *
 * 1. **pieces**: the mat, and beside it the problem (without its answer box), Next where "check"
 *    will be, and under them the adding tray or the take-away box (pieces standing, as on the mat);
 * 2. **answer**: the same mat (still traded on), the problem with its answer box, "check" and
 *    Back beside it, and the number pad as one row of keys under the mat.
 *
 * Next and Back are always offered (no trade is forced) and record nothing. The mat is planned
 * once for the item (from its config, never from what is on it now), so it is the same in both
 * steps; without a hundred in reach (03 §5.5) it has no Hundreds column.
 */

/** The pad in one row: 1–9, 0, back (kit NumberPadKeys `row`). */
export const PAD_ROW_KEYS = 11;
export const padRowWidth = (age: AgeMode) =>
  PAD_ROW_KEYS * ageSizes(age).target + (PAD_ROW_KEYS - 1) * GAP;
/** A key and the 4 px kept under it for its shadow. */
export const padRowHeight = (age: AgeMode) => ageSizes(age).target + PAD_KEY_SHADOW;
/** A big button (Next, Back, "check") and its 6 px ledge. */
export const stepButtonHeight = (age: AgeMode) => ageSizes(age).target + 6;

/** The mat's plan for the steps: no tray or nest under it, and no Hundreds out of reach. */
export function stepsCaps(base: MatCaps): MatCaps {
  const columns: Column[] =
    base.flatReachable || base.disks ? base.columns : base.columns.filter((c) => c !== 'hundreds');
  return { ...base, columns, tray: null, taken: null };
}

/** Kinds side by side, each in a slot a target wide at least, GAP apart. */
export interface StandingArrangement {
  groups: Record<Column, Box[]>;
  slots: Partial<Record<Column, { x: number; w: number }>>;
  w: number;
  h: number;
}

/** Pieces standing as on the mat (rods upright, ones and disks five a row), kind by kind. */
export function standingGroups(
  t: Hto,
  u: number,
  minSlot: number,
  disks = false,
): StandingArrangement {
  const groups: Record<Column, Box[]> = { hundreds: [], tens: [], ones: [] };
  const slots: Partial<Record<Column, { x: number; w: number }>> = {};
  let x = 0;
  let h = 0;
  for (const c of KINDS) {
    if (t[c] <= 0) continue;
    const g = naturalLayout(c, t[c], u, 10, disks);
    const ext = extent(g);
    const slot = Math.max(ext.w, minSlot);
    const pad = Math.floor((slot - ext.w) / 2);
    groups[c] = g.map((b) => ({ ...b, x: b.x + x + pad }));
    slots[c] = { x, w: slot };
    x += slot + GAP;
    h = Math.max(h, ext.h);
  }
  return { groups, slots, w: Math.max(0, x - GAP), h };
}

/** The take-away box's inset from its outer edge to its pieces: its border and GUTTER. */
export const BOX_PAD = GUTTER + TRAY_BORDER;

/** The tray of the steps: its waiting groups side by side, each in its holder, GAP apart. */
export function stepsTraySize(pending: Hto, u: number, age: AgeMode, disks = false) {
  const kinds = KINDS.filter((c) => pending[c] > 0);
  const sz = ageSizes(age);
  const w =
    kinds.reduce((a, c) => a + holderWidth(c, pending[c], u, age, disks), 0) +
    Math.max(0, kinds.length - 1) * GAP;
  const h = Math.max(
    sz.target,
    ...kinds.map((c) => extent(naturalLayout(c, pending[c], u, 10, disks)).h + 2 * GROUP_PAD),
  );
  return { w: w + 2 * TRAY_PAD, h: h + 2 * TRAY_PAD };
}

/** The take-away box for `taken`: its pieces standing, the box a target and 2 GAP tall at least. */
export function stepsTakeSize(taken: Hto, u: number, age: AgeMode, disks = false) {
  const a = standingGroups(taken, u, ageSizes(age).target, disks);
  return {
    w: a.w + 2 * BOX_PAD,
    h: Math.max(ageSizes(age).target + 2 * GAP, a.h + 2 * BOX_PAD),
  };
}

export interface StepsParts {
  /** The problem without its answer box (the pieces step), w × h. */
  bare: { w: number; h: number };
  /** The problem with its answer box (the answer step), w × h. */
  card: { w: number; h: number };
  /** One icon-only big button's width ("check", Next, Back). */
  button: number;
}

/** The first row of either step (the problem and Next, or the problem and "check"), px. */
export const stepRowHeight = (age: AgeMode, parts: StepsParts) =>
  Math.max(parts.bare.h, parts.card.h, stepButtonHeight(age));

export interface StepsPlan {
  fits: boolean;
  /** The pieces' unit (the floor at least, when it fits). */
  unit: number;
  /** The mat's room (it is the same in both steps). */
  matW: number;
  matH: number;
  /** The column beside the mat. */
  sideW: number;
  /** The room under the bare problem's row for the tray or the take-away box. */
  boxH: number;
  /** Both steps' first row (stepRowHeight). */
  rowH: number;
  /** How far the tightest step overflows, px (0 × 0 when it fits): for reports and tests. */
  over: { w: number; h: number };
  /** Three columns of disks: the tray or the take-away box under the mat (planUnder). */
  under?: UnderPlan;
  /** The answer step's pad when it is not one row (planSteps); absent: one row. */
  pad?: Exclude<StepsPad, 'row'>;
  /**
   * That pad centred in the widget with Back on its left and "check" on its right, level with its
   * bottom row (padFlanked); absent: the pad from the left, "check" and Back over it.
   */
  flank?: true;
  /** Portrait (planPortraitSteps): the rows under the mat. */
  portrait?: PortraitSteps;
  /**
   * Landscape: the mat's trade buttons in a row over its columns (chooseStepsRow), in both steps;
   * absent: in strips between them.
   */
  tradeRow?: true;
  /** Kindergarten's answer in a short or narrow room (ShortAnswer, #330); absent: as before. */
  short?: ShortAnswer;
}

/**
 * Kindergarten's two steps in the short or narrow landscape rooms where its 80 px parts fit no
 * arrangement above (#330). The number pad is what does not fit: one row of keys is 1000 px wide,
 * and two or three rows under the mat leave the mat too little height. Two ways out:
 * - `pad-beside`: the 4 × 3 pad beside the mat, Back and "check" over it, and the problem or the
 *   algorithm under the mat. The mat gives up the card's height, not the pad's. Blocks keep one
 *   live mat in both steps, the bare problem under it on the pieces step; disks have their
 *   read-only columns on the answer step, as ever (UnderPlan). It needs 374 px of height: the pad's
 *   276, SIDE_GAP and a button's 86.
 * - `low-header`: blocks over the one-row pad, their column headers LOW_HEADER tall. It needs the
 *   row's 1000 px of width.
 * Both keep 8 px to spare in the lowest rooms the checks play (394 and 354 px of height): the play
 * screen's header is 6 px taller once an answer is right, and the item must keep its layout there.
 * At 960 × 600 the room is 850 × 354 px, too low for the first and too narrow for the second: it
 * keeps grade 1's sizes (06 §4's exception).
 */
export type ShortAnswer = 'pad-beside' | 'low-header';

/**
 * `pad-beside` with disks: between the read-only mat and the problem or the algorithm under it. Neither
 * is a target, so ROW_GAP's 12 px between targets is not needed.
 */
export const READ_CARD_GAP = 8;

/** `pad-beside`'s column: Back and "check" over the 4 × 3 pad, w × h. */
export function padBesideSize(button: number, age: AgeMode) {
  const pad = padSize('4x3', age);
  return {
    w: Math.max(pad.w, 2 * button + SIDE_GAP),
    h: stepButtonHeight(age) + SIDE_GAP + pad.h,
  };
}

/**
 * A landscape answer step's pad of two or three rows (#263, evidence round 1, S12): centred in
 * the widget, Back SIDE_GAP to its left and "check" SIDE_GAP to its right, when the three fit the
 * width. The pad and the two buttons are then centred on the widget together.
 */
export function padFlanked(pad: StepsPad, age: AgeMode, width: number, button: number): boolean {
  return pad !== 'row' && padSize(pad, age).w + 2 * (SIDE_GAP + button) <= width;
}

/**
 * Portrait's two steps (#263), one column, the same mat (with its trade strips) on top in both:
 * - pieces: under the mat the bare problem over the tray or the take-away box, and Next on the
 *   buttons' row, centred, exactly where "check" will be;
 * - answer: under the mat the answer group (portraitLayout's: the problem with its answer box or
 *   the algorithm, beside the 3 × 4 pad or over the 6 × 2 one), and "check" centred under it with
 *   Back beside it.
 * Both steps' middle rows are one height (`middleH`), so the mat and the buttons never move.
 */
export interface PortraitSteps {
  group: 'beside' | 'stacked';
  pad: '3x4' | 'rows';
  groupW: number;
  groupH: number;
  /** The middle row's height in both steps. */
  middleH: number;
  /** The buttons' row. */
  btnH: number;
  /** The mat's trade buttons in a row over its columns (PortraitPlan.tradeRow). */
  tradeRow: boolean;
}

/**
 * Plans portrait's two steps in `width` × `height` (the widget's content box) from the item's plan,
 * as planSteps does: the largest unit, down to the floor, at which the mat (no tray or nest under
 * it), the middle row of both steps and the buttons' row fit; else the least overflow.
 */
export function planPortraitSteps(o: {
  age: AgeMode;
  width: number;
  height: number;
  base: MatCaps;
  path: readonly MatState[];
  parts: StepsParts;
  /** The trade buttons in a row over the columns (default), or in strips between them. */
  tradeRow?: boolean;
}): StepsPlan {
  const { age, width, height, parts } = o;
  const tradeRow = o.tradeRow ?? true;
  const caps = stepsCaps(o.base);
  const disks = caps.disks === true;
  const range = unitRange(disks);
  const btnH = stepButtonHeight(age);
  const g = portraitLayout({
    age,
    contentW: width,
    budget: height + 2 * ROOT_PAD_Y,
    card: parts.card,
  });
  const pending = o.path[0]?.pending ?? null;
  // The take-away box holds whatever a child can take from the planned mat (planSteps).
  const taken = o.base.taken ? o.base.mat : null;
  const statePath = o.path.map((s) => stateCaps(caps, s.mat, null, null));
  // Back beside "check", which is centred: the row is twice Back's width and the gap wider than it.
  const buttonsW = 3 * parts.button + 2 * GAP;
  let best: StepsPlan | null = null;
  for (let u = range.max; u >= range.floor; u--) {
    const box = pending
      ? stepsTraySize(pending, u, age, disks)
      : taken
        ? stepsTakeSize(taken, u, age, disks)
        : { w: 0, h: 0 };
    const piecesH = parts.bare.h + (box.h > 0 ? SIDE_GAP + box.h : 0);
    const middleH = Math.max(g.groupH, piecesH);
    const matH = height - (ROW_GAP + middleH + ROW_GAP + btnH);
    const one = (c: MatCaps) => firstFit({ age, width, height: matH, caps: c, tradeRow }, u);
    const fitsMat = matH > 0 && (one(caps) !== null || statePath.every((c) => one(c) !== null));
    const loose = measurePlan({ age, width, height: matH, caps, tradeRow }, u, 20, 2);
    const overW = Math.max(
      0,
      fitsMat ? 0 : loose.matW - width,
      g.groupW - width,
      box.w - width,
      parts.bare.w - width,
      buttonsW - width,
    );
    const overH = Math.max(0, fitsMat ? 0 : loose.totalH - matH);
    const p: StepsPlan = {
      fits: fitsMat && overW === 0 && overH === 0,
      unit: u,
      matW: width,
      matH,
      // The take-away box spans the column; its height is the middle row's less the bare problem.
      sideW: width,
      boxH: middleH - parts.bare.h - SIDE_GAP,
      rowH: parts.bare.h,
      over: { w: Math.ceil(overW), h: Math.ceil(overH) },
      portrait: {
        group: g.group,
        pad: g.pad,
        groupW: g.groupW,
        groupH: g.groupH,
        middleH,
        btnH,
        tradeRow,
      },
    };
    if (p.fits) return p;
    if (!best || p.over.w + p.over.h < best.over.w + best.over.h) best = p;
  }
  return best as StepsPlan;
}

/**
 * Three columns of place-value disks in a short room (#35). They are too wide for anything but a
 * narrow column to stand beside them, so:
 * - the pieces step: the mat (planned for a column of DISK_COLUMN_MAX disks in every place, so it
 *   never changes size), the bare problem over Next beside it, and under both, across the whole
 *   width, the tray's waiting groups or the take-away box (`boxH` tall, `boxW` wide);
 * - the answer step: the same columns read-only, without the trade strips or headers (the disks
 *   say their values), "check" and Back under them, the problem with its answer box (or the
 *   algorithm with its result row) beside them, and the pad row under everything.
 */
export interface UnderPlan {
  boxW: number;
  /** The answer step's read-only mat: its columns, its outer size and the side beside it. */
  colW: Record<Column, number>;
  matW: number;
  matH: number;
  bodyH: number;
  sideW: number;
  /** The answer step's first rows (the read-only mat, its buttons and the side), over the pad. */
  roomH: number;
  /**
   * Kindergarten's stacked answer step (#263, evidence round 2, S12; chooseStepsLayout): the
   * read-only mat across the top, centred, and under it one centred group of the problem or the
   * algorithm (Back under it), the 4 × 3 pad and "check" (stackGroup). Absent: the mat beside the
   * problem, the pad under both.
   */
  stack?: { groupW: number; groupH: number };
}

/**
 * The stacked answer step's group under the read-only mat: the card with Back under it, the 4 × 3
 * pad beside it and "check" on the pad's right, SIDE_GAP apart, all three ending level with the
 * pad's bottom row.
 */
export function stackGroup(card: { w: number; h: number }, button: number, age: AgeMode) {
  const pad = padSize('4x3', age);
  return {
    w: Math.ceil(card.w + SIDE_GAP + pad.w + SIDE_GAP + button),
    h: Math.ceil(Math.max(card.h + SIDE_GAP + stepButtonHeight(age), pad.h)),
  };
}

/** The steps' column headers, px: lower than the age's own only for `low-header`. */
export const stepsHeader = (plan: StepsPlan): number | undefined =>
  plan.short === 'low-header' ? LOW_HEADER : undefined;

/**
 * Whether the steps' room holds `all` (every piece of the item, wherever it is now: on the mat, in
 * the take-away box, or waiting in the tray) at the plan's unit: on the mat as it would be with all
 * of them on it, and in the take-away box with all of them taken. A split that would make this
 * false is not offered (as a column of disks stops at DISK_COLUMN_MAX): the mat's room is fixed,
 * with the pad row under it, so pieces must never outgrow it. Grouping only makes fewer pieces.
 */
export function stepsHold(o: { age: AgeMode; plan: StepsPlan; base: MatCaps; all: Hto }): boolean {
  const { age, plan, base, all } = o;
  if (plan.under) {
    // The mat holds a full column of disks in every place (no split past it is offered); the
    // take-away box must hold every piece taken.
    if (!base.taken) return true;
    const box = underTakeSize(all, plan.unit, age);
    return box.w <= plan.under.boxW && box.h <= plan.boxH;
  }
  const caps = stateCaps(stepsCaps(base), all, null, null);
  const tradeRow = plan.portrait?.tradeRow === true || plan.tradeRow === true;
  const header = stepsHeader(plan);
  if (!firstFit({ age, width: plan.matW, height: plan.matH, caps, tradeRow, header }, plan.unit)) {
    return false;
  }
  if (!base.taken) return true;
  const box = stepsTakeSize(all, plan.unit, age, base.disks === true);
  return box.w <= plan.sideW && box.h <= plan.boxH;
}

/**
 * Plans the two steps in `width` × `height` (the widget's content box) from the item's plan
 * (`base`, `path`; never the mat as it is now): the largest unit, down to the floor, at which the
 * mat, the pad row under it and the side column of both steps fit. When none does, the least
 * overflow, so a report can say by how much.
 */
export function planSteps(o: {
  age: AgeMode;
  width: number;
  height: number;
  base: MatCaps;
  path: readonly MatState[];
  parts: StepsParts;
  /** The trade buttons in a row over the columns (chooseStepsRow); else in strips between them. */
  tradeRow?: boolean;
  /** Three columns of disks: the stacked answer step (UnderPlan.stack); else the mat beside the card. */
  stack?: boolean;
  /** Kindergarten's answer in a short or narrow room (ShortAnswer); else the pad under the mat. */
  short?: ShortAnswer;
}): StepsPlan {
  // A short answer has one pad: the 4 × 3 beside the mat, or the one row under lower headers.
  if (o.short) return planStepsPad({ ...o, pad: o.short === 'pad-beside' ? '4x3' : 'row' });
  // The stacked answer step has one pad, the 4 × 3 beside the card.
  if (o.stack && o.base.disks) return planStepsPad({ ...o, pad: '4x3' });
  // The pad on the answer step: one row of keys under the mat; where that row is wider than the
  // room (kindergarten's 80 px keys: 11 × 80 + 10 × 12 = 1000 px), two rows of six, then three of
  // four (#263), before the widget has to take grade 1's sizes. The first that fits wins.
  const row = planStepsPad({ ...o, pad: 'row' });
  if (row.fits) return row;
  for (const pad of ['rows', '4x3'] as const) {
    const p = planStepsPad({ ...o, pad });
    if (p.fits) return p;
  }
  return row;
}

/** The answer step's pad: one row under the mat (`row`), two rows of six, or three of four. */
export type StepsPad = 'row' | 'rows' | '4x3';

/** The pads planSteps tries on the answer step, in order. */
export const STEPS_PADS: readonly StepsPad[] = ['row', 'rows', '4x3'];

/** planSteps with the answer step's pad in one shape: the plan, or its least overflow. */
export function planStepsPad(o: Parameters<typeof planSteps>[0] & { pad: StepsPad }): StepsPlan {
  return o.base.disks ? planUnder(o) : planStepsWith(o);
}

function planStepsWith(o: {
  age: AgeMode;
  width: number;
  height: number;
  base: MatCaps;
  path: readonly MatState[];
  parts: StepsParts;
  pad: StepsPad;
  tradeRow?: boolean;
  short?: ShortAnswer;
}): StepsPlan {
  const { age, width, height, parts, pad, short } = o;
  const tradeRow = o.tradeRow === true;
  const beside = short === 'pad-beside';
  const header = short === 'low-header' ? LOW_HEADER : undefined;
  const caps = stepsCaps(o.base);
  const disks = caps.disks === true;
  const range = unitRange(disks);
  const btnH = stepButtonHeight(age);
  const padBox = padSize(pad, age);
  const column = padBesideSize(parts.button, age);
  // Under the mat: the pad, or (`pad-beside`) the problem, bare and then with its answer box.
  const matH = height - ROW_GAP - (beside ? Math.max(parts.bare.h, parts.card.h) : padBox.h);
  // The answer step's side: the problem and "check" in a row, Back under them, above the pad row;
  // or (`pad-beside`) Back and "check" over the pad.
  const answerW = beside ? column.w : parts.card.w + SIDE_GAP + parts.button;
  const answerH = Math.max(parts.card.h, btnH) + SIDE_GAP + btnH;
  // The pieces step's side: the bare problem and Next in a row, then the tray or the take-away
  // (`pad-beside`: Next alone over them, where "check" will be).
  const bareW = beside ? parts.button : parts.bare.w + SIDE_GAP + parts.button;
  // Both steps' first rows are one height (stepRowHeight), so Next stands exactly where "check" will.
  const bareH = beside ? btnH : stepRowHeight(age, parts);
  const boxH = height - bareH - SIDE_GAP;
  const pending = o.path[0]?.pending ?? null;
  // The take-away box holds whatever a child can take from the planned mat, not only the answer's
  // pieces (taking more is how a child finds out).
  const taken = o.base.taken ? o.base.mat : null;
  const statePath = o.path.map((s) => stateCaps(caps, s.mat, null, null));
  let best: StepsPlan | null = null;
  for (let u = range.max; u >= range.floor; u--) {
    const box = pending
      ? stepsTraySize(pending, u, age, disks)
      : taken
        ? stepsTakeSize(taken, u, age, disks)
        : { w: 0, h: 0 };
    const sideW = Math.ceil(Math.max(answerW, bareW, box.w));
    const matRoom = width - GAP - sideW;
    const one = (c: MatCaps) =>
      firstFit({ age, width: matRoom, height: matH, caps: c, tradeRow, header }, u);
    const fitsMat = one(caps) !== null || statePath.every((c) => one(c) !== null);
    const loose = measurePlan(
      { age, width: matRoom, height: matH, caps, tradeRow, header },
      u,
      20,
      2,
    );
    const overW = Math.max(
      0,
      fitsMat ? 0 : loose.matW - matRoom,
      beside ? parts.card.w - matRoom : padBox.w - width,
    );
    const overH = Math.max(
      0,
      fitsMat ? 0 : loose.totalH - matH,
      beside ? column.h - height : answerH - matH,
      box.h - boxH,
    );
    const p: StepsPlan = {
      fits: fitsMat && overW === 0 && overH === 0,
      unit: u,
      matW: matRoom,
      matH,
      sideW,
      boxH,
      rowH: bareH,
      over: { w: Math.ceil(overW), h: Math.ceil(overH) },
      ...(pad === 'row' ? {} : { pad }),
      ...(!beside && padFlanked(pad, age, width, parts.button) ? { flank: true as const } : {}),
      ...(tradeRow ? { tradeRow: true as const } : {}),
      ...(short ? { short } : {}),
    };
    if (p.fits) return p;
    if (!best || p.over.w + p.over.h < best.over.w + best.over.h) best = p;
  }
  return best as StepsPlan;
}

/**
 * A kind's disks in the take-away box under the mat: ten-frames (five a row, two rows) side by
 * side, so a kind of up to twenty stays two rows tall.
 */
export function underLayout(n: number, u: number): Box[] {
  const s = spacing(u, true);
  const frameW = extent(naturalLayout('ones', 10, u, 10, true)).w + s.ten;
  const out: Box[] = [];
  for (let k = 0; k * 10 < n; k++) {
    const frame = naturalLayout('ones', Math.min(10, n - k * 10), u, 10, true);
    for (const b of frame) out.push({ ...b, x: b.x + k * frameW });
  }
  return out;
}

/** The kinds side by side in their ten-frames, each in a slot a target wide at least. */
export function underGroups(t: Hto, u: number, minSlot: number): StandingArrangement {
  const groups: Record<Column, Box[]> = { hundreds: [], tens: [], ones: [] };
  const slots: Partial<Record<Column, { x: number; w: number }>> = {};
  let x = 0;
  let h = 0;
  for (const c of KINDS) {
    if (t[c] <= 0) continue;
    const g = underLayout(t[c], u);
    const ext = extent(g);
    const slot = Math.max(ext.w, minSlot);
    const pad = Math.floor((slot - ext.w) / 2);
    groups[c] = g.map((b) => ({ ...b, x: b.x + x + pad }));
    slots[c] = { x, w: slot };
    x += slot + GAP;
    h = Math.max(h, ext.h);
  }
  return { groups, slots, w: Math.max(0, x - GAP), h };
}

/** The take-away box under the mat holding `taken`: a target and 2 GAP tall at least. */
export function underTakeSize(taken: Hto, u: number, age: AgeMode) {
  const a = underGroups(taken, u, ageSizes(age).target);
  return {
    w: a.w + 2 * BOX_PAD,
    h: Math.max(ageSizes(age).target + 2 * GAP, a.h + 2 * BOX_PAD),
  };
}

/** planSteps for three columns of disks (UnderPlan): the largest unit, down to the floor, that fits. */
function planUnder(o: {
  age: AgeMode;
  width: number;
  height: number;
  base: MatCaps;
  path: readonly MatState[];
  parts: StepsParts;
  pad: StepsPad;
  tradeRow?: boolean;
  stack?: boolean;
  short?: ShortAnswer;
}): StepsPlan {
  const { age, width, height, parts, pad } = o;
  const tradeRow = o.tradeRow === true;
  const beside = o.short === 'pad-beside';
  const column = padBesideSize(parts.button, age);
  const stack = o.stack === true && o.base.disks === true;
  const group = stackGroup(parts.card, parts.button, age);
  const caps = stepsCaps(o.base);
  const range = unitRange(true);
  const btnH = stepButtonHeight(age);
  const padBox = padSize(pad, age);
  const roomH = height - ROW_GAP - padBox.h;
  const full: MatCaps = {
    ...caps,
    mat: { hundreds: DISK_COLUMN_MAX, tens: DISK_COLUMN_MAX, ones: DISK_COLUMN_MAX },
  };
  // The pieces step's side: the bare problem over Next.
  const sideW = Math.ceil(Math.max(parts.bare.w, parts.button));
  const sideH = parts.bare.h + SIDE_GAP + btnH;
  const pending = o.path[0]?.pending ?? null;
  const taken = o.base.taken ? o.base.mat : null;
  let best: StepsPlan | null = null;
  for (let u = range.max; u >= range.floor; u--) {
    const m = measurePlan({ age, width, height, caps: full, tradeRow }, u, 10, 2);
    const matW = width - GAP - sideW;
    const matH = Math.max(m.totalH, sideH);
    const boxH = height - ROW_GAP - matH;
    const box = pending
      ? stepsTraySize(pending, u, age, true)
      : taken
        ? underTakeSize(taken, u, age)
        : { w: 0, h: 0 };
    // The answer step: the columns without their strips and headers.
    // No hit pads there, so READ_PAD around the disks instead of COL_PAD.
    const colA =
      Math.ceil(extent(naturalLayout('ones', ONES_PER_ROW, u, 10, true)).w) + 2 * READ_PAD;
    const colW = { hundreds: colA, tens: colA, ones: colA };
    const bodyH = Math.ceil(m.piecesH + 2 * READ_PAD);
    const ansW = 2 * MAT_BORDER + caps.columns.length * colA;
    const ansH = 2 * MAT_BORDER + bodyH;
    const ansSide = beside ? column.w : width - GAP - ansW;
    // The answer step: the read-only mat beside the card, the pad under both; or (stack) the mat
    // over the group; or (`pad-beside`) the mat over the card, the pad's column beside both.
    const overW = Math.max(
      0,
      m.matW - matW,
      box.w - width,
      ...(stack
        ? [ansW - width, group.w - width]
        : beside
          ? [Math.max(ansW, parts.card.w) + GAP + column.w - width]
          : [parts.card.w - ansSide, padBox.w - width, 2 * parts.button + SIDE_GAP - ansW]),
    );
    const overH = Math.max(
      0,
      box.h - boxH,
      ...(stack
        ? [ansH + ROW_GAP + group.h - height]
        : beside
          ? [ansH + READ_CARD_GAP + parts.card.h - height, column.h - height]
          : [parts.card.h - roomH, ansH + SIDE_GAP + btnH - roomH]),
    );
    const p: StepsPlan = {
      fits: overW === 0 && overH === 0,
      unit: u,
      matW,
      matH,
      sideW,
      boxH,
      rowH: parts.bare.h,
      over: { w: Math.ceil(overW), h: Math.ceil(overH) },
      under: {
        boxW: width,
        colW,
        matW: ansW,
        matH: ansH,
        bodyH,
        sideW: ansSide,
        roomH,
        ...(stack ? { stack: { groupW: group.w, groupH: group.h } } : {}),
      },
      ...(pad === 'row' ? {} : { pad }),
      ...(!stack && !beside && padFlanked(pad, age, width, parts.button)
        ? { flank: true as const }
        : {}),
      ...(tradeRow ? { tradeRow: true as const } : {}),
      ...(beside ? { short: 'pad-beside' as const } : {}),
    };
    if (p.fits) return p;
    if (!best || p.over.w + p.over.h < best.over.w + best.over.h) best = p;
  }
  return best as StepsPlan;
}
