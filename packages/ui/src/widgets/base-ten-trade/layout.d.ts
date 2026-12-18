import { type Column, type Hto } from '@number-island/engine';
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
export declare const U_MAX = 20;
export declare const U_FLOOR = 18;
export declare const U_MIN = 8;
/**
 * Place-value disks (03 §5.5, K02; the engine's tradeShowsDisks): with hundreds in play every piece
 * is a disk of one size, labelled with its value, in rows of five, and the unit `u` is the disk's
 * diameter. Disks are drawn as large as the room allows, up to DISK_MAX; DISK_FLOOR is the
 * smallest a shipped item may need, and DISK_MIN only keeps a mat past any item on screen. The
 * functions below take `disks` where a piece's shape matters.
 */
export declare const DISK_MAX = 48;
export declare const DISK_FLOOR = 26;
export declare const DISK_MIN = 14;
/** The unit's range for a mat: `max` when it fits, `floor` the least an item should need. */
export declare const unitRange: (disks?: boolean) => {
    max: number;
    floor: number;
    min: number;
};
/** Fixed sizes (px) that the stylesheet mirrors through the inline custom properties. */
export declare const GAP = 12;
/**
 * The clear room between any piece and any frame, gutter, border or rim (a column's edges, a
 * waiting group's holder, the tray, the nest's rims). Every clearance below is built from it, and
 * the stories assert it.
 */
export declare const GUTTER = 12;
/** Inner padding of a card (the column algorithm). */
export declare const CARD_PAD = 16;
export declare const MAT_BORDER = 4;
export declare const COL_PAD = 12;
/** The tray's padding: a waiting group's holder is GUTTER clear of the tray's border. */
export declare const TRAY_PAD: number;
/** Room around a waiting group inside its holder: GUTTER clear of the holder's border. */
export declare const GROUP_PAD: number;
export declare const ROW_GAP = 12;
/** The gull's room at the nest's right end, px (the nest art spans the rest). */
export declare const GULL_W = 52;
/** The hollow's top rim: its 3 px border plus a 6 px twig band (.ni-btt__hollow). */
export declare const NEST_RIM = 9;
/** The front wall band at the nest's foot (.ni-btt__nest-wall), its top edge straight. */
export declare const NEST_WALL_H = 40;
/** The taken pieces keep GUTTER clear of the top rim and of the front wall. */
export declare const NEST_WALL: number;
/**
 * The hollow is a long stadium (straight rim, rounded ends of radius NEST_CURVE, see
 * .ni-btt__hollow): the pieces keep GUTTER clear of where its ends start to curve.
 */
export declare const NEST_CURVE = 80;
export declare const NEST_END: number;
/** The area the taken pieces sit in, inside a nest `w` × `h` px: always inside the hollow. */
export declare function nestInner(w: number, h: number): Box;
/** A nest tall enough for pieces `tall` px high. */
export declare const nestHeightFor: (tall: number) => number;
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
export declare function ageSizes(age: AgeMode): AgeSizes;
/**
 * The widget's tallest, padding included: the measured room's height up to this (06 §1), and what
 * a host that grows with its content gets.
 */
export declare const BUDGET = 660;
export declare const ROOT_PAD_Y = 6;
/** The space kit.css keeps under each number-pad key for its shadow (`.ni-pad__key` margin). */
export declare const PAD_KEY_SHADOW = 4;
/** The algorithm card's height (.ni-btt__work in the stylesheet; K is 16 px taller). */
export declare const WORK_H = 226;
/**
 * The algorithm card's outer size for `places` places (.ni-btt__work: a 24 px sign column and a
 * target per place, GAP apart, 16 px padding and a 3 px border a side).
 */
export declare const workCardSize: (places: number, age: AgeMode) => {
    w: number;
    h: number;
};
/** Around the disks of the answer step's read-only columns (UnderPlan): no hit pads there. */
export declare const READ_PAD = 4;
export declare const SIDE_GAP = 12;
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
/** The problem card with its `=` answer box, as the problem row over the mat draws it, px tall. */
export declare const answerCardH: (age: AgeMode) => number;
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
export declare function sideLayout(o: {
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
    inSide?: {
        w: number;
        h: number;
    };
    /** No side panel: "check" at the end of the problem row (a regroup of disks, no pad). */
    checkInRow?: boolean;
}): SideLayout;
/** The measured widths (px) of the side panel's parts; the panel is as wide as what it holds. */
export interface SideParts {
    pad: number;
    check: number;
    card: number;
    /** The problem card as it is drawn in the side panel (a hidden copy is measured): w × h. */
    problem?: {
        w: number;
        h: number;
    };
    /** "Check" without its caption, as it stands beside or under that card (measured likewise). */
    checkIcon?: number;
}
/** The 4 × 3 pad's width (base-ten-trade.css: target-sized keys, 12 px apart). */
export declare const widePadWidth: (age: AgeMode) => number;
/** The side panel's width for a layout, from its parts' widths. */
export declare function sideWidth(s: SideLayout, parts: SideParts, age?: AgeMode): number;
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
export declare function chooseSide(o: Parameters<typeof sideLayout>[0] & {
    contentW: number;
    parts: SideParts;
    base: MatCaps;
    path: readonly MatState[];
    arrange?: 'usual' | 'in-side';
}): {
    side: SideLayout;
    width: number;
};
/** The widget's padding on each side, px (.ni-btt `padding: 6px 4px`). */
export declare const ROOT_PAD_X = 4;
/** The number pad's outer size in `shape` with target-sized keys, each with its 4 px shadow. */
export declare function padSize(shape: '3x4' | '4x3' | 'rows' | 'row', age: AgeMode): {
    w: number;
    h: number;
};
/** "Check" on its own row: a target and its 6 px ledge. */
export declare const checkRowHeight: (age: AgeMode) => number;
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
}
/**
 * Plans the portrait column in a room `contentW` wide and `budget` tall (padding included), for an
 * answer card `card` (w × h: the algorithm's card, or the problem with its answer box).
 */
export declare function portraitLayout(o: {
    age: AgeMode;
    contentW: number;
    budget: number;
    card: {
        w: number;
        h: number;
    };
}): PortraitPlan;
/**
 * The strip between two columns: a pair of trade buttons exactly as wide as a target. The target
 * gap to the columns is kept inside them: their hit pads are inset by GAP (.ni-btt__pad).
 */
export declare const stripWidth: (age: AgeMode) => number;
/**
 * How far a column's hit pad (its drop target, tap pad or grab item) is inset from the column's
 * sides, px. Beside a trade strip always GAP: the strip's buttons fill it, so the two targets
 * stay 12 px apart. On the mat's outer side GAP too, unless the column (`colW` px wide) is too
 * narrow for a target-wide pad: then less, down to 0. Only the mat's frame is there; the next
 * target outside it is the grid gap plus the frame away.
 */
export declare function colInsets(index: number, count: number, colW?: number, age?: AgeMode): {
    left: number;
    right: number;
};
/** A waiting group's holder width: a target at least (it is dragged), and its pieces padded. */
export declare const holderWidth: (kind: Column, n: number, u: number, age: AgeMode, disks?: boolean) => number;
/**
 * The margins that keep a waiting group's holder (`holderW` px) TRAY_EDGE clear of the tray's
 * border in an outer cell `colW` px wide. Centred when there is room (no margin); otherwise it
 * moves toward the mat's middle just enough (a flex-centred item moves by half its margin).
 */
export declare function holderMargins(index: number, count: number, colW: number, holderW: number): {
    left: number;
    right: number;
};
/** The narrowest a column may be so its hit pad is at least a target wide inside its insets. */
export declare function colMinWidth(age: AgeMode, index: number, count: number): number;
export declare const pieceSize: (kind: Column, u: number, disks?: boolean) => {
    w: number;
    h: number;
};
/** Spacing between pieces at unit edge `u`, px. */
export declare function spacing(u: number, disks?: boolean): {
    /** Between ones (or disks) in a row of five. */
    unit: number;
    /** Extra space between blocks of ten ones or disks (two rows of five). */
    ten: number;
    /** Between rods. */
    rod: number;
    /** Extra space after every five rods. */
    five: number;
    /** Between rows of rods. */
    rodRow: number;
    /** Between flats (side by side and row to row). */
    flat: number;
};
/** Ones sit in rows of five; two rows make a ten (a ten-frame shape). */
export declare const ONES_PER_ROW = 5;
/**
 * Where `n` pieces of `kind` sit, from (0, 0): ones five a row (two rows a ten), rods and flats
 * `perRow` a row. Pieces never overlap. Reading order: piece `i` is the i-th box.
 */
export declare function naturalLayout(kind: Column, n: number, u: number, perRow?: number, 
/** Place-value disks: every kind sits as the ones do, five a row. */
disks?: boolean): Box[];
/** The bounding size of a layout (0 × 0 when empty). */
export declare function extent(boxes: readonly Box[]): {
    w: number;
    h: number;
};
/** How many pieces of `kind` fit across `width` px in one row. */
export declare function piecesAcross(kind: Column, width: number, u: number, disks?: boolean): number;
/**
 * The pieces of one column inside a `box` (its content area), from the top: ones and disks five a
 * row, rods and flats `perRow` a row (fewer if the column is narrower). The pieces there are
 * centred across the column, so two "1" disks stand on its middle, not at the left of a row
 * planned for twenty (#36). Only when even the smallest unit can't hold them all (never on a
 * planned layout) do the positions squeeze.
 */
export declare function placePieces(kind: Column, n: number, u: number, box: {
    w: number;
    h: number;
}, perRow?: number, disks?: boolean): Box[];
/**
 * Taken tens lie down in the nest (a rod tossed into a nest rests on its side), stacked: wide but
 * low, so the nest stays shallow. Each is a rod drawn 10 units long and 1 high.
 */
export declare function lyingRods(n: number, u: number): Box[];
/** Lying rods in stacks of `perStack`, side by side (a full stack wraps into the next one). */
export declare function rodStacks(n: number, u: number, perStack: number): Box[];
/** The taken pieces' arrangement in the nest: each kind's boxes from its origin, and its size. */
export interface NestArrangement {
    groups: Record<Column, Box[]>;
    /** Each taken kind's slot across the nest (its put-back control), from the arrangement's left. */
    slots: Partial<Record<Column, {
        x: number;
        w: number;
    }>>;
    w: number;
    h: number;
}
/**
 * How the taken pieces sit in a nest whose inner area is `innerW` px wide: hundreds, then tens
 * (lying down), then ones, side by side, resting on the floor. When one row is too wide, flats
 * wrap into rows and rods into more stacks: of the arrangements that fit across, the shallowest
 * wins (then the narrowest). Pieces never overlap and are never squeezed; null when even the
 * narrowest arrangement (one flat a row, rods in stacks of one) is wider than the nest.
 */
export declare function arrangeTaken(t: Hto, u: number, innerW: number, minSlot?: number, disks?: boolean): NestArrangement | null;
/**
 * Pieces taken away, in the nest (`box`, its inner area), at edge `ub`: arranged by arrangeTaken,
 * centred across, each kind resting on the floor (the box's bottom). A planned nest always holds
 * them (measurePlan sizes it for this arrangement); should nothing fit across, the narrowest
 * arrangement is used as is: never squeezed, never overlapping.
 */
export declare function placeTaken(taken: Hto, ub: number, box: {
    w: number;
    h: number;
}, minSlot?: number, disks?: boolean): Record<Column, Box[]>;
/**
 * The put-back controls of the nest: one per taken kind, as wide as the kind's slot (at least
 * `minSlot`, the tap target) and as tall as the nest's inner area, at least 12 px apart. Same
 * arrangement as placeTaken, so each control covers its own pieces.
 */
export declare function nestSlots(taken: Hto, ub: number, box: {
    w: number;
    h: number;
}, minSlot: number, disks?: boolean): Partial<Record<Column, Box>>;
/**
 * How many places the answer entry has (the algorithm's columns, the pad's length). It comes from
 * the operands, never from the result, so the entry's size can't give the answer (or a carry into
 * a new place) away: `+` one more than the longer addend, `−` as long as the start (the result is
 * never longer). At least 3 (hundreds, tens, ones, the mat's own columns).
 */
export declare function answerPlaces(config: Config): number;
/**
 * A number's digits in `places` columns, highest place first, blank (`''`) left of its first
 * digit: 1200 in 4 places is 1 | 2 | 0 | 0, and 27 is '' | '' | 2 | 7.
 */
export declare function placeDigits(v: number, places: number): string[];
/**
 * The number the result boxes form (highest place first), or null while it isn't one yet: the
 * ones box is filled and there is no empty box between filled ones (empty boxes on the left just
 * make a shorter number).
 */
export declare function digitsValue(d: readonly (number | null)[]): number | null;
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
export declare function planCaps(c: Config): MatCaps;
/**
 * The plan grown to hold what the child has actually made (trades off the expected path, more
 * taken than asked), so pieces never overlap.
 */
export declare function growCaps(caps: MatCaps, mat: Hto, taken: Hto): MatCaps;
/** Room for exactly what is on the mat, in the tray and in the nest now. */
export declare function stateCaps(base: MatCaps, mat: Hto, pending: Hto | null, taken: Hto | null): MatCaps;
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
}
interface OnePlanInput extends Omit<PlanInput, 'caps'> {
    caps: MatCaps;
}
/** One candidate layout at unit `u`, before it is stretched to fill the space. */
export declare function measurePlan(input: OnePlanInput, u: number, rodsPerRow: number, flatsPerRow?: number): MatPlan;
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
export declare function pathStates(c: Config): MatState[];
/**
 * The item's one scale: U_MAX when the whole item's plan fits (nothing moves as the child works),
 * or when every state on the expected path fits in its own arrangement (the layout re-wraps, the
 * pieces keep their size); otherwise the biggest unit below that does.
 */
export declare function itemUnit(input: Omit<PlanInput, 'caps'> & {
    base: MatCaps;
    path: readonly MatState[];
}): number;
/** itemUnit's unit, and whether the item fits at it at all (false: even U_MIN overflows). */
export declare function itemFit(input: Omit<PlanInput, 'caps'> & {
    base: MatCaps;
    path: readonly MatState[];
}): {
    unit: number;
    fits: boolean;
};
/** How uneven the columns are once stretched: the widest minus the narrowest, px. */
export declare function spread(plan: MatPlan): number;
/**
 * The layout at the item's scale `unit` (default U_MAX). Of every arrangement that fits (the whole
 * item's plan, so nothing moves as the child works, or the mat as it is now; rods and flats in
 * one row or wrapped), the one whose stretched columns are the most even wins; a tie keeps the
 * more stable one. Only a state off the expected path that can't fit steps the unit down. The
 * chosen layout is stretched so the mat fills the space.
 */
export declare function planMat(input: PlanInput & {
    unit?: number;
}): MatPlan;
/**
 * Makes the mat fill the space: the spare height goes to the columns' piece area (the board
 * grows; the pieces keep their size), and the spare width evens out the columns.
 */
export declare function stretch(plan: MatPlan, width: number, height?: number): MatPlan;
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
export declare const PAD_ROW_KEYS = 11;
export declare const padRowWidth: (age: AgeMode) => number;
/** A key and the 4 px kept under it for its shadow. */
export declare const padRowHeight: (age: AgeMode) => number;
/** A big button (Next, Back, "check") and its 6 px ledge. */
export declare const stepButtonHeight: (age: AgeMode) => number;
/** The mat's plan for the steps: no tray or nest under it, and no Hundreds out of reach. */
export declare function stepsCaps(base: MatCaps): MatCaps;
/** Kinds side by side, each in a slot a target wide at least, GAP apart. */
export interface StandingArrangement {
    groups: Record<Column, Box[]>;
    slots: Partial<Record<Column, {
        x: number;
        w: number;
    }>>;
    w: number;
    h: number;
}
/** Pieces standing as on the mat (rods upright, ones and disks five a row), kind by kind. */
export declare function standingGroups(t: Hto, u: number, minSlot: number, disks?: boolean): StandingArrangement;
/** The take-away box's inset from its outer edge to its pieces: its border and GUTTER. */
export declare const BOX_PAD: number;
/** The tray of the steps: its waiting groups side by side, each in its holder, GAP apart. */
export declare function stepsTraySize(pending: Hto, u: number, age: AgeMode, disks?: boolean): {
    w: number;
    h: number;
};
/** The take-away box for `taken`: its pieces standing, the box a target and 2 GAP tall at least. */
export declare function stepsTakeSize(taken: Hto, u: number, age: AgeMode, disks?: boolean): {
    w: number;
    h: number;
};
export interface StepsParts {
    /** The problem without its answer box (the pieces step), w × h. */
    bare: {
        w: number;
        h: number;
    };
    /** The problem with its answer box (the answer step), w × h. */
    card: {
        w: number;
        h: number;
    };
    /** One icon-only big button's width ("check", Next, Back). */
    button: number;
}
/** The first row of either step (the problem and Next, or the problem and "check"), px. */
export declare const stepRowHeight: (age: AgeMode, parts: StepsParts) => number;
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
    over: {
        w: number;
        h: number;
    };
    /** Three columns of disks: the tray or the take-away box under the mat (planUnder). */
    under?: UnderPlan;
    /** Portrait (planPortraitSteps): the rows under the mat. */
    portrait?: PortraitSteps;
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
}
/**
 * Plans portrait's two steps in `width` × `height` (the widget's content box) from the item's plan,
 * as planSteps does: the largest unit, down to the floor, at which the mat (no tray or nest under
 * it), the middle row of both steps and the buttons' row fit; else the least overflow.
 */
export declare function planPortraitSteps(o: {
    age: AgeMode;
    width: number;
    height: number;
    base: MatCaps;
    path: readonly MatState[];
    parts: StepsParts;
}): StepsPlan;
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
}
/**
 * Whether the steps' room holds `all` (every piece of the item, wherever it is now: on the mat, in
 * the take-away box, or waiting in the tray) at the plan's unit: on the mat as it would be with all
 * of them on it, and in the take-away box with all of them taken. A split that would make this
 * false is not offered (as a column of disks stops at DISK_COLUMN_MAX): the mat's room is fixed,
 * with the pad row under it, so pieces must never outgrow it. Grouping only makes fewer pieces.
 */
export declare function stepsHold(o: {
    age: AgeMode;
    plan: StepsPlan;
    base: MatCaps;
    all: Hto;
}): boolean;
/**
 * Plans the two steps in `width` × `height` (the widget's content box) from the item's plan
 * (`base`, `path`; never the mat as it is now): the largest unit, down to the floor, at which the
 * mat, the pad row under it and the side column of both steps fit. When none does, the least
 * overflow, so a report can say by how much.
 */
export declare function planSteps(o: {
    age: AgeMode;
    width: number;
    height: number;
    base: MatCaps;
    path: readonly MatState[];
    parts: StepsParts;
}): StepsPlan;
/**
 * A kind's disks in the take-away box under the mat: ten-frames (five a row, two rows) side by
 * side, so a kind of up to twenty stays two rows tall.
 */
export declare function underLayout(n: number, u: number): Box[];
/** The kinds side by side in their ten-frames, each in a slot a target wide at least. */
export declare function underGroups(t: Hto, u: number, minSlot: number): StandingArrangement;
/** The take-away box under the mat holding `taken`: a target and 2 GAP tall at least. */
export declare function underTakeSize(taken: Hto, u: number, age: AgeMode): {
    w: number;
    h: number;
};
export {};
//# sourceMappingURL=layout.d.ts.map