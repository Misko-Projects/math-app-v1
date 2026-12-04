// The kindergarten-mode fit check's allowances (`pierFit.browser.test.tsx`, "in kindergarten
// mode"). Age mode follows the child, not the content (02; `ChildHomePage`: a kindergartner plays
// in kindergarten mode), and nothing caps the grade a kindergartner meets: working above grade
// shifts the priors (04 §5), placement probes any grade and the frontier follows the graph. So
// every grade 1 to 3 template is checked at 80 px targets (06 §4) at the three supported
// viewports. This list only shrinks: an entry that holds again fails the check.
import type { ItemFormat, TemplateId } from '@number-island/shared';

/** The supported viewports (06 §1): both landscape sizes and the portrait baseline. */
export const K_FIT_VIEWPORTS = ['960x600', '1280x800', '800x1280'] as const;
export type KFitViewport = (typeof K_FIT_VIEWPORTS)[number];

/**
 * What a screen breaks, in order of harm:
 * - `outside`: a control the child must touch is outside the room, or the widget is taller or
 *   wider than it (the child cannot answer without scrolling, and nothing says to scroll);
 * - `small`: a control or answer box under the kindergarten target (80 px, 06 §4);
 * - `floor`: counted pieces drawn under their floor (22 px, base-ten rods by their own bars).
 */
export type KFitKind = 'outside' | 'small' | 'floor';

export interface KFitAllowance {
  template: TemplateId;
  at: KFitViewport;
  /** The kinds it breaks on the listed seeds; any other kind fails. */
  kinds: readonly KFitKind[];
  /** The seeds that break (every run plays the seeds it is given; a listed seed that holds fails). */
  seeds: readonly number[];
  /** As measured when listed. */
  measured: string;
  /**
   * `portrait-both-modes`: it does not fit at 800 × 1280 in grade 1+ mode either (the pier's own
   * sweep never checks portrait); its own follow-up, not a kindergarten defect.
   */
  group?: 'portrait-both-modes';
}

/**
 * A control drawn under 80 px on purpose, by the owner's named exception: its widget, the control's
 * class, where, and the smallest it may be.
 */
export interface KTargetException {
  format: ItemFormat;
  /** One template of the format; absent: every template of it. */
  template?: TemplateId;
  /** The control's class, or '*' for every target the widget draws. */
  control: string;
  at: readonly KFitViewport[];
  floorPx: number;
  reason: string;
}

export const K_TARGET_EXCEPTIONS: readonly KTargetException[] = [
  {
    format: 'clock-read',
    control: 'ni-pad__key',
    at: ['960x600'],
    floorPx: 78,
    reason:
      'Typed time at 960 × 600: the 3 × 4 pad at 80 px is 372 px tall in the 366 px room, and the 4 × 3 pad is 896 of 834 px wide beside the face and 368+ px tall under the answer; its keys are 78 px (owner exception, at least 76 px). Every other target stays 80 px.',
  },
  {
    format: 'base-ten-trade',
    control: '*',
    at: ['960x600'],
    floorPx: 64,
    reason:
      "Kindergarten at 960 × 600: where K's 80 px parts fit the room in no arrangement, the widget takes grade 1's sizes and its two-step layout (BaseTenTradeWidget g1Room; owner exception). It stays 80 px at 1280 × 800 and 800 × 1280.",
  },
  {
    format: 'puzzle-grid',
    template: 'PUZ.03.t2',
    control: 'ni-pz__cell',
    at: ['960x600'],
    floorPx: 78,
    reason:
      'Shape fill at 960 × 600: its boxes are 78 px (owner exception). Every other target stays 80 px.',
  },
];

/**
 * What does not fit yet, from a seeds 1 to 9 run (one entry per template and viewport, its worst
 * finding as measured). Kind `outside` at a landscape size: number-bond SUB.06.t1 and CPS.06.t1,
 * make-set CNT.19.t1 and PV.09.t1, tap-count CNT.19.t2 (counts of 30 to 40, paging deferred).
 * Kind `small`: six number-pad templates whose question keeps its grade 1 layout (answer boxes
 * 65 to 78 px), so a kindergarten-grade question that fits keeps its layout too. Each has a
 * follow-up; `portrait-both-modes` entries do not fit in grade 1+ mode either.
 */
export const K_FIT_ALLOWANCES: readonly KFitAllowance[] = [
  {
    template: 'MEA.05.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [4, 7, 9],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.05.t3',
    at: '960x600',
    kinds: ['floor'],
    seeds: [3, 4, 5, 6, 7],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.12.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 5, 6, 9],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.12.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 4, 5, 6, 7],
    measured: 'area-tiles: pieces drawn under their floor',
  },
  {
    template: 'MEA.13.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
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
    template: 'SUB.06.t1',
    at: '960x600',
    kinds: ['outside'],
    seeds: [5, 7],
    measured: 'number-bond: 38 px too tall; a control 35 px outside the area',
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
    kinds: ['small', 'floor'],
    seeds: [2, 3, 6, 8, 9],
    measured:
      'number-pad: box 68.4 px (ni-npw__blank); target 68.4 px (ni-number); counted 19.9 px (shell)',
  },
  {
    template: 'MUL.06.t3',
    at: '960x600',
    kinds: ['small'],
    seeds: [4, 8],
    measured: 'number-pad: box 78.3 px (ni-npw__blank); target 78.3 px (ni-number)',
  },
  {
    template: 'MUL.09.t1',
    at: '960x600',
    kinds: ['small'],
    seeds: [9],
    measured: 'number-pad: box 74.1 px (ni-npw__blank); target 74.1 px (ni-number)',
  },
  {
    template: 'MUL.16.t2',
    at: '960x600',
    kinds: ['floor'],
    seeds: [2, 8, 9],
    measured: 'number-pad: counted 20.4 px (pebble)',
  },
  {
    template: 'MUL.17.t1',
    at: '960x600',
    kinds: ['small'],
    seeds: [3],
    measured: 'number-pad: box 74.1 px (ni-npw__blank); target 74.1 px (ni-number)',
  },
  {
    template: 'MUL.18.t2',
    at: '960x600',
    kinds: ['small'],
    seeds: [2, 4, 7],
    measured: 'number-pad: box 74.1 px (ni-npw__blank); target 74.1 px (ni-number)',
  },
  {
    template: 'MUL.21.t2',
    at: '960x600',
    kinds: ['small', 'floor'],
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
  {
    template: 'MDA.19.t1',
    at: '960x600',
    kinds: ['floor'],
    seeds: [6],
    measured: 'story-problem: pieces drawn under their floor',
  },
  {
    template: 'CNT.19.t1',
    at: '1280x800',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'make-set: 534 px too tall; a control 516 px outside the area',
  },
  {
    template: 'PV.09.t1',
    at: '1280x800',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 6, 7, 8],
    measured: 'make-set: 534 px too tall; a control 516 px outside the area',
  },
  {
    template: 'CPS.06.t1',
    at: '1280x800',
    kinds: ['outside'],
    seeds: [6],
    measured: 'number-bond: 48 px too tall',
  },
  {
    template: 'CNT.19.t2',
    at: '1280x800',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'tap-count: 360 px too tall; a control 350 px outside the area',
  },
  {
    template: 'MEA.13.t1',
    at: '800x1280',
    kinds: ['outside', 'floor'],
    seeds: [2, 3, 5, 8],
    measured: 'area-tiles: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'MUL.08.t2',
    at: '800x1280',
    kinds: ['outside', 'floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured:
      'array-build: 11 px too wide; a control 11 px outside the area; pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'MUL.18.t1',
    at: '800x1280',
    kinds: ['outside', 'floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured:
      'array-build: 11 px too wide; a control 11 px outside the area; pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'PUZ.08.t1',
    at: '800x1280',
    kinds: ['outside', 'floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured:
      'array-build: 11 px too wide; a control 11 px outside the area; pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'CPS.10.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'PV.04.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'PV.16.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-build: pieces drawn under their floor',
  },
  {
    template: 'MDA.05.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.07.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [4],
    measured: 'base-ten-trade: 228 px too tall; a control 220 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.08.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.10.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.12.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.17.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.18.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'base-ten-trade: 108 px too tall; a control 98 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.18.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [3, 8],
    measured: 'base-ten-trade: 228 px too tall; a control 220 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.21.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [2, 8],
    measured: 'base-ten-trade: 228 px too tall; a control 220 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MON.06.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'coin-count: 68 px too wide; a control 32 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MON.06.t3',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'coin-count: 68 px too wide; a control 32 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'FRA.04.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'fraction-line: 44 px too wide; a control 44 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'FRA.11.t3',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'fraction-line: 44 px too wide; a control 44 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'FRA.12.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'fraction-line: 44 px too wide; a control 44 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'FRA.02.t3',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 6, 7, 8, 9],
    measured: 'fraction-pick: counted 19.7 px (part)',
  },
  {
    template: 'FRA.09.t3',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [2, 8],
    measured: 'fraction-pick: counted 21 px (part)',
  },
  {
    template: 'CNT.19.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'make-set: 238 px too tall; 194 px too wide; a control 220 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'PV.09.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 6, 7, 8],
    measured: 'make-set: 238 px too tall; 194 px too wide; a control 220 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.02.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.03.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.03.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.03.t3',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.09.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.22.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.22.t3',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'measure-length: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'CPS.06.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [6],
    measured: 'number-bond: 11 px too wide',
    group: 'portrait-both-modes',
  },
  {
    template: 'CPS.06.t2',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [8],
    measured: 'order: counted 19 px (shell)',
  },
  {
    template: 'FRA.08.t3',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 3, 6, 9],
    measured: 'order: counted 20.9 px (part)',
  },
  {
    template: 'MEA.06.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'perimeter-walk: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.06.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'perimeter-walk: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.11.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'perimeter-walk: 112 px too wide; a control 80 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.14.t1',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'perimeter-walk: 122 px too wide; a control 90 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'MEA.14.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'perimeter-walk: 122 px too wide; a control 90 px outside the area',
    group: 'portrait-both-modes',
  },
  {
    template: 'ADD.12.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'story-problem: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'ADD.21.t2',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'story-problem: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'ADD.25.t2',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'story-problem: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.19.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [1, 2, 4, 5, 6, 7, 8, 9],
    measured: 'story-problem: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'MDA.20.t1',
    at: '800x1280',
    kinds: ['floor'],
    seeds: [2, 3, 4, 6, 7, 8, 9],
    measured: 'story-problem: pieces drawn under their floor',
    group: 'portrait-both-modes',
  },
  {
    template: 'CNT.19.t2',
    at: '800x1280',
    kinds: ['outside'],
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    measured: 'tap-count: 654 px too tall; a control 644 px outside the area',
    group: 'portrait-both-modes',
  },
];
