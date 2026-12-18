// The kindergarten-mode fit check's allowances (`pierFit.browser.test.tsx`, "in kindergarten
// mode"). Age mode follows the child, not the content (02; `ChildHomePage`: a kindergartner plays
// in kindergarten mode), and nothing caps the grade a kindergartner meets: working above grade
// shifts the priors (04 §5), placement probes any grade and the frontier follows the graph. So
// every grade 1 to 3 template is checked at 80 px targets (06 §4) at the supported viewports: the
// two landscape sizes here, and the portrait baseline in the portrait sweep, whose tracking list is
// `pierPortraitFitTracking.ts` (#260). This list only shrinks: an entry that holds again fails the
// check.
import type { ItemFormat, TemplateId } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';

/** The supported viewports (06 §1): both landscape sizes and the portrait baseline. */
export const K_FIT_VIEWPORTS = ['960x600', '1280x800', '800x1280'] as const;
export type KFitViewport = (typeof K_FIT_VIEWPORTS)[number];

/**
 * The viewports this list's sweep plays: the landscape sizes. Kindergarten mode at 800 × 1280 is
 * the portrait sweep's (`pierPortraitFit.browser.test.tsx`), measured per seed and condition.
 */
export const K_SWEEP_VIEWPORTS = ['960x600', '1280x800'] as const satisfies readonly KFitViewport[];
export type KSweepViewport = (typeof K_SWEEP_VIEWPORTS)[number];

/**
 * What a screen breaks that an allowance may let through, in order of harm:
 * - `outside`: a control the child must touch is outside the room, or the widget is taller or
 *   wider than it (the child cannot answer without scrolling, and nothing says to scroll);
 * - `floor`: counted pieces drawn under their floor (22 px, base-ten rods by their own bars).
 * A control, answer box or numeral under the kindergarten bars (80 px, 06 §4) is not a kind an
 * allowance lets through (#268): it is excused only by a written exception
 * (TOUCH_TARGET_EXCEPTIONS), or recorded as a known defect (KNOWN_TOUCH_DEFECTS).
 */
export type KFitKind = 'outside' | 'floor';

export interface KFitAllowance {
  template: TemplateId;
  at: KSweepViewport;
  /** The kinds it breaks on the listed seeds; any other kind fails. */
  kinds: readonly KFitKind[];
  /** The seeds that break (every run plays the seeds it is given; a listed seed that holds fails). */
  seeds: readonly number[];
  /** As measured when listed. */
  measured: string;
}

// ---------- the touch-target exceptions (06 §4), exactly as the spec writes them (#268) ----------

/** 06 §4's touch-target floors: 80 CSS px in kindergarten mode, 64 from grade 1. */
export const TOUCH_TARGET_PX: Readonly<Record<AgeMode, number>> = { k: 80, 'g1-up': 64 };

/**
 * Sub-pixel slack on a measured size, the same as the legibility bars' (`legibilityMisses` notes a
 * miss under its bar less 0.5 px): a 77.6 px key holds a 78 px floor, a 77.4 px key does not.
 */
export const TOUCH_SLACK_PX = 0.5;

/** A viewport, CSS px wide by tall. */
export type Viewport = `${number}x${number}`;

/**
 * One control drawn under its age mode's floor on purpose. Every field is exact: the viewport (or
 * the band of viewports from `viewport` to `upTo`), the age mode, the format, the templates (or
 * every template of the format that draws the control), the control's class, the screen state it
 * is on and the least it may be. 06 §4 writes the same rows in its exceptions table
 * (`pierKFitAllowlist.test.ts` holds the two to each other), and nothing else is excused: not the
 * same control at another viewport (adjacent landscape sizes, portrait), not another format or
 * control at this viewport, not the other age mode, not the same control on the other screen
 * state, not a size under the floor. An exception excuses a control's size only, never a gap,
 * overflow, scrolling, clipping or a counted piece under its floor.
 */
export interface TouchTargetException {
  /** The one viewport, CSS px; with `upTo`, the band's smaller corner. */
  viewport: '960x600';
  /**
   * The band's larger corner, CSS px: the row covers every viewport at least `viewport` and at
   * most this, in width and in height (both included). Absent: `viewport` alone.
   */
  upTo?: Viewport;
  mode: AgeMode;
  format: ItemFormat;
  /** These templates exactly; `every`: each template of the format that draws the control. */
  templates: readonly TemplateId[] | 'every';
  /** The control's first class, as the fit checks name it (`targetSizes`). */
  control: string;
  floorPx: number;
  /** Why the floor cannot be met there, and who decides it (06 §4 says the same). */
  reason: string;
  /**
   * The screen state the control is measured in: the item's first screen, or the answer step of a
   * two-step widget (reached by its Next). The exception check plays each listed template there.
   */
  state: 'first' | 'answer-step';
}

/** The screen a measured control is on. */
export interface TouchScreen {
  viewport: string;
  mode: AgeMode;
  format: ItemFormat;
  template: TemplateId;
  /** The item's first screen unless said: an answer-step row excuses nothing on the first screen. */
  state?: TouchTargetException['state'];
}

/**
 * The grade 1 to 3 trading templates whose kindergarten screen takes grade 1's sizes at 960 × 600
 * (every seed of 1 to 9, measured on main at c3ce7248): their buttons are 64 px. The other trading
 * templates keep 80 px there.
 */
const BASE_TEN_TRADE_K_G1_ROOM: readonly TemplateId[] = [
  'MDA.03.t1',
  'MDA.05.t1',
  'MDA.07.t1',
  'MDA.08.t1',
  'MDA.10.t1',
  'MDA.12.t1',
  'MDA.17.t1',
  'MDA.18.t1',
  'MDA.18.t2',
  'MDA.21.t1',
];
/** Of those, the ones whose tray pieces (drag and tap) are drawn under 80 px there. */
const BASE_TEN_TRADE_K_DRAGGABLE: readonly TemplateId[] = [
  'MDA.03.t1',
  'MDA.05.t1',
  'MDA.07.t1',
  'MDA.08.t1',
];
/** Of those, the ones whose answer step's pad keys are drawn under 80 px there. */
const BASE_TEN_TRADE_K_PAD: readonly TemplateId[] = BASE_TEN_TRADE_K_G1_ROOM;
/** Of those, the ones whose answer step has answer boxes to tap (drawn at 64 px there). */
const BASE_TEN_TRADE_K_BOX: readonly TemplateId[] = ['MDA.07.t1', 'MDA.18.t2', 'MDA.21.t1'];

/** The typed-time templates (clock-read on the number pad) drawn with the 284 px face. */
const CLOCK_PAD: readonly TemplateId[] = [
  'TIM.01.t3',
  'TIM.02.t3',
  'TIM.04.t3',
  'TIM.09.t2',
  'TIM.10.t4',
  'TIM.11.t3',
];
/** The typed-time template beside the minute lens, its face 268 px. */
const CLOCK_PAD_LENS: readonly TemplateId[] = ['TIM.03.t2'];

export const TOUCH_TARGET_EXCEPTIONS: readonly TouchTargetException[] = [
  // Typed time: 78 px keys only where neither pad fits at 80 px, even with 12 px gaps
  // (ClockReadWidget kClockPadFit). The rule is geometric, so each row is the band it holds on,
  // measured: the area is under the 3 × 4 pad's 372 px below 606 px tall, and the 4 × 3 pad's
  // row is wider than the widget's content (the viewport less 126 px) below the band's width.
  {
    viewport: '960x600',
    upTo: '1038x605',
    mode: 'k',
    format: 'clock-read',
    templates: CLOCK_PAD,
    control: 'ni-pad__key',
    floorPx: 78,
    state: 'first',
    reason:
      "Typed time in kindergarten mode on landscape screens from 960 × 600 to 1038 × 605: the area beside the clock is under 372 px tall (366 px at 600), too short for the 3 × 4 pad at 80 px (4 × 84 + 3 × 12 = 372 px), and the 4 × 3 pad's row (the 284 px face, the answer, a 356 px pad) needs 912.2 px with 12 px gaps, more than the 834 to 912 px there; its keys are 78 px (the owner's exception). From 1039 × 600 the 4 × 3 pad holds 80 px, and from 960 × 606 the 3 × 4 pad. The boxes and Check stay 80 px.",
  },
  {
    viewport: '960x600',
    upTo: '1022x605',
    mode: 'k',
    format: 'clock-read',
    templates: CLOCK_PAD_LENS,
    control: 'ni-pad__key',
    floorPx: 78,
    state: 'first',
    reason:
      "Typed time beside the minute lens in kindergarten mode on landscape screens from 960 × 600 to 1022 × 605: the same area under 372 px tall, and with the 268 px face the 4 × 3 pad's row needs 896.2 px with 12 px gaps, more than the 834 to 896 px there; its keys are 78 px. From 1023 × 600 the 4 × 3 pad holds 80 px, and from 960 × 606 the 3 × 4 pad. The boxes and Check stay 80 px.",
  },
  // Provisional: these rows record what ships (main at c3ce7248), not a decision that 80 px cannot
  // fit; no arithmetic shows that yet. The base-ten trading layout issue (#263) decides them again,
  // and they are no precedent for any other control, format or viewport.
  ...(
    [
      ['ni-btn', BASE_TEN_TRADE_K_G1_ROOM, 'first'],
      ['ni-btn', BASE_TEN_TRADE_K_G1_ROOM, 'answer-step'],
      ['ni-draggable', BASE_TEN_TRADE_K_DRAGGABLE, 'first'],
      ['ni-pad__key', BASE_TEN_TRADE_K_PAD, 'answer-step'],
      ['ni-btt__box', BASE_TEN_TRADE_K_BOX, 'answer-step'],
    ] as const
  ).map(
    ([control, templates, state]): TouchTargetException => ({
      viewport: '960x600',
      mode: 'k',
      format: 'base-ten-trade',
      templates,
      control,
      floorPx: 64,
      state,
      reason:
        "Kindergarten trading at 960 × 600: where K's 80 px parts fit the area in no arrangement, the widget takes grade 1's sizes and its two-step layout (BaseTenTradeWidget g1Room, the owner's exception from #36). Provisional: recorded as it ships, not shown to be needed; the base-ten trading layout issue (#263) decides it again, and it is no precedent. Nothing at another viewport is excused.",
    }),
  ),
];

/** A viewport's width and height, CSS px (NaN for a malformed one, which matches no band). */
function sizeOf(viewport: string): [number, number] {
  const m = /^(\d+)x(\d+)$/.exec(viewport);
  return m ? [Number(m[1]), Number(m[2])] : [Number.NaN, Number.NaN];
}

/** Whether a row covers this viewport: its own, or one inside its band (both corners included). */
export function coversViewport(
  e: Pick<TouchTargetException, 'viewport' | 'upTo'>,
  viewport: string,
): boolean {
  if (e.upTo === undefined) return e.viewport === viewport;
  const [w, h] = sizeOf(viewport);
  const [loW, loH] = sizeOf(e.viewport);
  const [hiW, hiH] = sizeOf(e.upTo);
  return w >= loW && w <= hiW && h >= loH && h <= hiH;
}

/** The exception that names this control on this screen, matched exactly; its floor not applied. */
export function touchExceptionFor(
  screen: TouchScreen,
  control: string,
): TouchTargetException | undefined {
  return TOUCH_TARGET_EXCEPTIONS.find(
    (e) =>
      coversViewport(e, screen.viewport) &&
      e.mode === screen.mode &&
      e.format === screen.format &&
      (e.templates === 'every' || e.templates.includes(screen.template)) &&
      e.state === (screen.state ?? 'first') &&
      e.control === control,
  );
}

/** Whether a control measured `px` on this screen is excused: named exactly, and at its floor. */
export function excusedTarget(screen: TouchScreen, control: string, px: number): boolean {
  const e = touchExceptionFor(screen, control);
  return e !== undefined && px >= e.floorPx - TOUCH_SLACK_PX;
}

/** The floor a control on this screen must hold: its exception's, or its age mode's (06 §4). */
export function touchFloorFor(screen: TouchScreen, control: string): number {
  return touchExceptionFor(screen, control)?.floorPx ?? TOUCH_TARGET_PX[screen.mode];
}

// ---------- known touch defects: NOT exceptions (#268) ----------

/**
 * A screen known to break 06 §4 as measured on main at c3ce7248: a control, answer box or numeral
 * under its age mode's bar, or two controls closer than 12 px. 06 §4 excuses none of these, and
 * none may move into TOUCH_TARGET_EXCEPTIONS: this list only keeps an old defect from hiding a
 * new one until its owner fixes it. Every field is exact (viewport, age mode, template, screen
 * state, the bar or gap and its control or controls, each seed with its measured size). A listed seed that no
 * longer breaks fails (remove it), a size more than KNOWN_DEFECT_SLACK_PX under the one recorded
 * fails, and anything not listed fails.
 */
export interface KnownTouchDefect {
  viewport: string;
  mode: AgeMode;
  template: TemplateId;
  /**
   * `<bar> <control>` as the fit checks name a miss (`target ni-number`, `box ni-npw__blank`,
   * `numeral ni-npw__text`), or `gap <control> <control>` (in name order).
   */
  what: string;
  /** Each seed that breaks, with the size (or gap) measured there, CSS px. */
  seeds: Readonly<Record<number, number>>;
  /** Who fixes it. */
  owner: string;
  /** The screen state it is on: the item's first screen unless said (as TouchTargetException). */
  state?: TouchTargetException['state'];
}

/** How much smaller than recorded a known defect may measure before it counts as worse. */
export const KNOWN_DEFECT_SLACK_PX = 1;

/** Number-pad's kindergarten answer at 960 × 600 (a grade 1 layout kept), a follow-up's to fix. */
const NUMBER_PAD_K = 'number-pad kindergarten answer boxes at 960 × 600 (follow-up)';
/** The trading widget's grade 1 fallback outside its written row, the trading layout issue's. */
const TRADING = 'base-ten trading layout issue (#263)';

/**
 * Number-pad in kindergarten mode at 960 × 600: six grade 1 to 3 questions keep their grade 1
 * layout (pictures beside the pad), and one kindergarten question's pictures leave the pad a little
 * short, so the answer box and the pad's keys are drawn at the size measured, under 80 px. Seeds 1
 * to 9, measured on this branch (number-pad is unchanged from main, so main draws the same).
 */
const numberPadK = (
  template: TemplateId,
  seeds: Readonly<Record<number, number>>,
): KnownTouchDefect[] =>
  (['box ni-npw__blank', 'target ni-number'] as const).map((what) => ({
    viewport: '960x600',
    mode: 'k',
    template,
    what,
    seeds,
    owner: NUMBER_PAD_K,
  }));

/**
 * Trading in kindergarten mode: the grade 1 fallback (64 px parts) also at 1024 × 768, where no
 * exception names it, and the 8 px between a trade button and the drop pad beside it at every
 * supported size. Seeds 1 to 9, measured on main at c3ce7248 (`touchExceptionsFit`'s trading
 * check plays them all, on the first screen and the answer step, and fails on any change). On
 * the first screen unless `state` says the answer step.
 */
const trading = (
  viewport: string,
  template: TemplateId,
  what: string,
  seeds: Readonly<Record<number, number>>,
  state?: 'answer-step',
): KnownTouchDefect => ({
  viewport,
  mode: 'k',
  template,
  what,
  seeds,
  owner: TRADING,
  ...(state ? { state } : {}),
});

/** These seeds, each at `px`. */
const each = (seeds: readonly number[], px: number): Record<number, number> =>
  Object.fromEntries(seeds.map((s) => [s, px]));
const SEEDS_1_TO_9 = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const KNOWN_TOUCH_DEFECTS: readonly KnownTouchDefect[] = [
  ...numberPadK('CNT.11.t3', { 2: 65.3, 3: 68.4, 8: 68.4, 9: 68.4 }),
  ...numberPadK('MUL.06.t3', { 4: 78.3, 8: 78.3 }),
  ...numberPadK('MUL.09.t1', { 9: 74.1 }),
  ...numberPadK('MUL.17.t1', { 3: 74.1 }),
  ...numberPadK('MUL.18.t2', { 2: 74.1, 4: 74.1, 7: 74.1 }),
  ...numberPadK('MUL.21.t2', { 5: 69.9 }),
  // A kindergarten template in its own mode (the pier's own sweep holds it to 80 px since #268,
  // which found it; main measured it against 64 px).
  ...numberPadK('CNT.06.t3', { 6: 79.1 }),
  // The grade 1 fallback at 1024 × 768: the same parts as at 960 × 600, at 64 px (some pieces 70
  // and 74), on the seeds whose arrangement does not fit there: in one step (the pad beside the
  // mat), or in two (the pad on the answer step) on MDA.07.t1, MDA.18.t2, MDA.21.t1 and MDA.03.t1's
  // seed 3.
  trading('1024x768', 'MDA.03.t1', 'target ni-btn', each([1, 2, 3, 4, 6, 9], 64)),
  trading('1024x768', 'MDA.03.t1', 'target ni-draggable', {
    1: 64,
    2: 70,
    3: 64,
    4: 70,
    6: 70,
    9: 64,
  }),
  trading('1024x768', 'MDA.03.t1', 'target ni-pad__key', each([1, 2, 4, 6, 9], 64)),
  trading('1024x768', 'MDA.03.t1', 'target ni-btn', each([3], 64), 'answer-step'),
  trading('1024x768', 'MDA.03.t1', 'target ni-pad__key', each([3], 64), 'answer-step'),
  trading('1024x768', 'MDA.05.t1', 'target ni-btn', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.05.t1', 'target ni-draggable', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.05.t1', 'target ni-pad__key', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.07.t1', 'target ni-btn', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.07.t1', 'target ni-draggable', each([2, 3, 4, 6, 7, 8, 9], 64)),
  trading('1024x768', 'MDA.07.t1', 'target ni-btn', each(SEEDS_1_TO_9, 64), 'answer-step'),
  trading('1024x768', 'MDA.07.t1', 'target ni-btt__box', each(SEEDS_1_TO_9, 64), 'answer-step'),
  trading('1024x768', 'MDA.07.t1', 'target ni-pad__key', each(SEEDS_1_TO_9, 64), 'answer-step'),
  trading('1024x768', 'MDA.08.t1', 'target ni-btn', each([1, 2, 4, 6], 64)),
  trading('1024x768', 'MDA.08.t1', 'target ni-draggable', { 1: 74, 2: 70, 4: 64, 6: 74 }),
  trading('1024x768', 'MDA.08.t1', 'target ni-pad__key', each([1, 2, 4, 6], 64)),
  trading('1024x768', 'MDA.10.t1', 'target ni-btn', each([3, 4, 5, 6, 7, 8], 64)),
  trading('1024x768', 'MDA.10.t1', 'target ni-pad__key', each([3, 4, 5, 6, 7, 8], 64)),
  trading('1024x768', 'MDA.12.t1', 'target ni-btn', each([1, 2, 4, 5, 6, 7, 8], 64)),
  trading('1024x768', 'MDA.12.t1', 'target ni-pad__key', each([1, 2, 4, 5, 6, 7, 8], 64)),
  trading('1024x768', 'MDA.17.t1', 'target ni-btn', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.17.t1', 'target ni-pad__key', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.18.t1', 'target ni-btn', each(SEEDS_1_TO_9, 64)),
  trading('1024x768', 'MDA.18.t1', 'target ni-pad__key', each(SEEDS_1_TO_9, 64)),
  ...(['MDA.18.t2', 'MDA.21.t1'] as const).flatMap((template) => [
    trading('1024x768', template, 'target ni-btn', each(SEEDS_1_TO_9, 64)),
    trading('1024x768', template, 'target ni-btn', each(SEEDS_1_TO_9, 64), 'answer-step'),
    trading('1024x768', template, 'target ni-btt__box', each(SEEDS_1_TO_9, 64), 'answer-step'),
    trading('1024x768', template, 'target ni-pad__key', each(SEEDS_1_TO_9, 64), 'answer-step'),
  ]),
  // A trade button 8 px from the drop pad beside it, every seed, at every size played.
  ...(['960x600', '1024x768', '1280x800', '800x1280'] as const).flatMap((viewport) =>
    (
      ['PV.04.t2', 'PV.14.t2', 'PV.15.t3', 'PV.16.t2', 'PV.16.t3', 'PV.21.t1', 'PV.24.t2'] as const
    ).map((template) =>
      trading(viewport, template, 'gap ni-btn ni-btt__pad', each(SEEDS_1_TO_9, 8)),
    ),
  ),
];

/** The known defect that names this miss on this screen and seed, if any. */
export function knownTouchDefect(
  screen: Pick<TouchScreen, 'viewport' | 'mode' | 'template' | 'state'>,
  seed: number,
  what: string,
): KnownTouchDefect | undefined {
  return KNOWN_TOUCH_DEFECTS.find(
    (d) =>
      d.viewport === screen.viewport &&
      d.mode === screen.mode &&
      d.template === screen.template &&
      (d.state ?? 'first') === (screen.state ?? 'first') &&
      d.what === what &&
      d.seeds[seed] !== undefined,
  );
}

/** Whether a miss measured `px` is a known defect at no worse than its recorded size. */
export function isKnownTouchDefect(
  screen: Pick<TouchScreen, 'viewport' | 'mode' | 'template' | 'state'>,
  seed: number,
  what: string,
  px: number,
): boolean {
  const d = knownTouchDefect(screen, seed, what);
  const was = d?.seeds[seed];
  return was !== undefined && px >= was - KNOWN_DEFECT_SLACK_PX;
}

/**
 * What does not fit yet, from a seeds 1 to 9 run (one entry per template and viewport, its worst
 * finding as measured). No kind `outside` at a landscape size: number-bond, make-set and
 * tap-count's biggest items fit since #36.
 * No size of a control, answer box or numeral is allowed here (#268): the six number-pad templates
 * once listed as kind `small` are known touch defects now (KNOWN_TOUCH_DEFECTS, each seed with its
 * size), and CNT.11.t3 and MUL.21.t2 stay below for their counted pieces only. The 800 × 1280
 * entries moved to `pierPortraitFitTracking.ts` (#260).
 */
export const K_FIT_ALLOWANCES: readonly KFitAllowance[] = [
  // area-tiles (#267): the ask step draws the region at 26 px squares (MIN_CELL) or not at all,
  // and these regions (7 to 10 columns with their side lengths, 3 to 8 rows) fit no answer layout
  // in the 858 × 366 room. A region with its side lengths needs columns × 26 + 68 wide (8 px
  // frame, 60 px labels) and rows × 26 + 56 tall: 7 columns need 250 px, 3 rows 134 px. The short
  // pad (4 × 3 keys at 80 px, Check beside them) is 589 × 276: 245 × 366 is left beside it, 858 ×
  // 66 under it. The one-row pad is 773 × 214: 858 × 128 under it. The compact pad (3 columns of
  // keys, 497 wide) is 372 tall, 6 px over the room. So these draw no picture and say so
  // (`data-fits="false"`).
  {
    template: 'MEA.12.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [6, 9],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.12.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [5, 6],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.20.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 5, 6, 8, 9],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MUL.03.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'array-build: pieces drawn under their floor',
  },
  {
    template: 'MUL.04.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'array-build: pieces drawn under their floor',
  },
  {
    template: 'ALG.06.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'balance: pieces drawn under their floor',
  },
  {
    template: 'ALG.07.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 6, 7, 9],
    measured: 'balance: pieces drawn under their floor',
  },
  {
    template: 'ALG.08.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'balance: pieces drawn under their floor',
  },
  {
    template: 'MDA.15.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'balance: pieces drawn under their floor',
  },
  {
    template: 'MDA.22.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'balance: pieces drawn under their floor',
  },
  {
    template: 'CPS.10.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 3, 4, 5, 6, 8],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'PV.01.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'PV.14.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'PV.15.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'PV.16.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 3, 4, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'MUL.13.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [7, 8, 9],
    measured: 'equal-groups: pieces drawn under their floor',
  },
  {
    template: 'MUL.15.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 3, 4, 5, 6, 8],
    measured: 'equal-groups: pieces drawn under their floor',
  },
  {
    template: 'MUL.16.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 5, 8, 9],
    measured: 'equal-groups: pieces drawn under their floor',
  },
  {
    template: 'FRA.09.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 8],
    measured: 'fraction-pick: counted 21 px (part)',
  },
  {
    template: 'ALG.02.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'hundred-chart: pieces drawn under their floor',
  },
  {
    template: 'ALG.03.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'hundred-chart: pieces drawn under their floor',
  },
  {
    template: 'ADD.08.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ADD.16.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ADD.18.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ADD.19.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ADD.27.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ADD.27.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'ALG.02.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'CPS.10.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.01.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.02.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.03.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.05.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.08.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.10.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.12.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.13.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.13.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.14.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.15.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.17.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MDA.22.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'MON.07.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'TIM.06.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'TIM.07.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'number-line-jump: pieces drawn under their floor',
  },
  {
    template: 'CNT.11.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 3, 6, 8, 9],
    measured:
      'number-pad: box 68.4 px (ni-npw__blank); target 68.4 px (ni-number); counted 19.9 px (shell)',
  },
  {
    template: 'MUL.16.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 8, 9],
    measured: 'number-pad: counted 20.4 px (pebble)',
  },
  {
    template: 'MUL.21.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [5, 9],
    measured: 'number-pad: counted 13.1 px (crab)',
  },
  {
    template: 'PV.04.t5',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 5],
    measured: 'number-pad: rod 6.9 px (ni-baseten__block--rod); rodGap 4.9 px (rod gap)',
  },
  {
    template: 'CPS.06.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [8],
    measured: 'order: counted 21 px (shell)',
  },
];
