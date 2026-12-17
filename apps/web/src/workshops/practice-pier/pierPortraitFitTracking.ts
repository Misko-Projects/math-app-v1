// The portrait fit sweep's tracking list (#260, `pierPortraitFit.browser.test.tsx`): every screen
// that does not fit at 800 × 1280 yet, by template and age mode, each seed with exactly the kinds
// it breaks. Framework-free.
//
// The sweep plays every template in its own mode and every grade 1 to 3 template in kindergarten
// mode, on the seeds it is given (CI: 1 to 9). On each seed it plays:
// - a screen that breaks and is not listed, or breaks a kind its entry does not list, fails (new);
// - a listed seed that fits, or no longer breaks a kind its entry lists, fails (stale).
// No wildcard: an entry names its seeds and kinds. Retire an entry, or a whole format's block, in
// the change that makes its screens fit.
//
// Layout: one block per ItemFormat, in format order, each between its `// ── <format>` header
// (naming the issue that owns the fix, where one does) and its `// ── end <format>` line, entries
// sorted by template id, then mode (`g1-up` before `k`). A change that fixes a format deletes its
// block from its header line to its end line, both included, and nothing else: the lone `//` line
// between two blocks stays, so two changes retiring neighbouring blocks still merge cleanly (git
// treats deletions with no unchanged line between them as one conflict). A change that fixes only
// some templates or seeds edits their entries inside the block. Regenerate an entry from the
// sweep's own output: `VITE_FIT_MEASURE=1` prints each screen's measurements (pierFitHarness.tsx).
//
// Kindergarten mode at 800 × 1280 used to be tracked in `pierKFitAllowlist.ts` with a
// `portrait-both-modes` group that let a listed seed break in any way; its 37 entries are here now,
// per seed and kind, beside the grade 1+ screens no sweep measured before.
import type { ItemFormat, TemplateId } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';

/**
 * The conditions measured separately (`pierFitHarness.ts` `kindsOf`), each with a 1 px slack:
 * - `scroll-width`, `scroll-height`: content wider or taller than the room (the workshop area, or
 *   the page): the child would have to scroll, and nothing says so;
 * - `nested-scroll`: a part inside the widget scrolls;
 * - `outside`: a control the child must touch reaches past the room, or Check is painted short of
 *   its own bounds (clipped);
 * - `floor`: counted pieces drawn under their floor (22 px, base-ten rods by their own bars);
 * - `small`: a control, an answer box or a numeral under its bar (80 px targets and boxes in
 *   kindergarten mode, 64 in grade 1+, numerals 32 px; 06 §4, 05 §11).
 */
export const PORTRAIT_FIT_KINDS = [
  'scroll-width',
  'scroll-height',
  'nested-scroll',
  'outside',
  'floor',
  'small',
] as const;
export type FitKind = (typeof PORTRAIT_FIT_KINDS)[number];

/** Seeds that break exactly these kinds. */
export interface PortraitBreak {
  seeds: readonly number[];
  kinds: readonly FitKind[];
}

export interface PortraitFitEntry {
  template: TemplateId;
  /** `g1-up` for a grade 1+ template in its own mode; `k` for a K template, or a grade 1–3 one in K. */
  mode: AgeMode;
  /** Every seed it breaks on, grouped by the exact kinds it breaks there. */
  breaks: readonly PortraitBreak[];
  /** The worst of each kind as measured when listed, px. */
  measured: string;
}

/** The screens that do not fit at 800 × 1280 yet, by format. */
export const PORTRAIT_FIT_TRACKED: Readonly<
  Partial<Record<ItemFormat, readonly PortraitFitEntry[]>>
> = {
  // ── area-tiles: owned by #267
  'area-tiles': [
    {
      template: 'MEA.05.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MEA.13.t1',
      mode: 'g1-up',
      breaks: [
        { seeds: [2, 3, 4, 9], kinds: ['floor'] },
        { seeds: [5, 8], kinds: ['scroll-width', 'outside', 'floor'] },
      ],
      measured:
        '58 px too wide; a control 58.5 px outside (Line here, Move left, Next); pieces drawn under their floor',
    },
    {
      template: 'MEA.13.t1',
      mode: 'k',
      breaks: [
        { seeds: [2, 3], kinds: ['floor'] },
        { seeds: [5, 8], kinds: ['scroll-width', 'outside', 'floor'] },
      ],
      measured:
        '56 px too wide; a control 56 px outside (Line here, Move left, Next); pieces drawn under their floor',
    },
  ],
  // ── end area-tiles
  //
  // ── array-build: owned by #266
  'array-build': [
    {
      template: 'MUL.08.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '20 px too wide; a control 20.1 px outside (One less in each row, Check); pieces drawn under their floor',
    },
    {
      template: 'MUL.08.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '11 px too wide; a control 11 px outside (One less in each row, Check); pieces drawn under their floor',
    },
    {
      template: 'MUL.18.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '20 px too wide; a control 20.1 px outside (One less in each row, Check); pieces drawn under their floor',
    },
    {
      template: 'MUL.18.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '11 px too wide; a control 11 px outside (One less in each row, Check); pieces drawn under their floor',
    },
    {
      template: 'PUZ.08.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '20 px too wide; a control 20.1 px outside (One less in each row, Check); pieces drawn under their floor',
    },
    {
      template: 'PUZ.08.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside', 'floor'] }],
      measured:
        '11 px too wide; a control 11 px outside (One less in each row, Check); pieces drawn under their floor',
    },
  ],
  // ── end array-build
  //
  // ── base-ten-build: no owning issue yet
  'base-ten-build': [
    {
      template: 'CPS.10.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'CPS.10.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'PV.04.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'PV.16.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
  ],
  // ── end base-ten-build
  //
  // ── base-ten-trade: owned by #263
  'base-ten-trade': [
    {
      template: 'MDA.05.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.05.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.07.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [3, 4, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '24 px too tall; a control 16 px outside (Check)',
    },
    {
      template: 'MDA.07.t1',
      mode: 'k',
      breaks: [{ seeds: [4], kinds: ['scroll-height', 'outside'] }],
      measured: '228 px too tall; a control 220 px outside (4, 5, 6, 7, …)',
    },
    {
      template: 'MDA.08.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.08.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.10.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.10.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.12.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.12.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.17.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.17.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.18.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '32 px too tall; a control 22 px outside (0, Go back one)',
    },
    {
      template: 'MDA.18.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '108 px too tall; a control 98 px outside (7, 8, 9, 0, …)',
    },
    {
      template: 'MDA.18.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '24 px too tall; a control 16 px outside (Check)',
    },
    {
      template: 'MDA.18.t2',
      mode: 'k',
      breaks: [{ seeds: [3, 8], kinds: ['scroll-height', 'outside'] }],
      measured: '228 px too tall; a control 220 px outside (4, 5, 6, 7, …)',
    },
    {
      template: 'MDA.21.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-height', 'outside'] }],
      measured: '24 px too tall; a control 16 px outside (Check)',
    },
    {
      template: 'MDA.21.t1',
      mode: 'k',
      breaks: [{ seeds: [2, 8], kinds: ['scroll-height', 'outside'] }],
      measured: '228 px too tall; a control 220 px outside (4, 5, 6, 7, …)',
    },
  ],
  // ── end base-ten-trade
  //
  // ── coin-count: owned by #265
  'coin-count': [
    {
      template: 'MON.06.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '86 px too wide; a control 50.1 px outside (3, 6, 9, Go back one)',
    },
    {
      template: 'MON.06.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '68 px too wide; a control 32 px outside (3, 6, 9, Go back one)',
    },
    {
      template: 'MON.06.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '86 px too wide; a control 50.1 px outside (3, 6, 9, Go back one)',
    },
    {
      template: 'MON.06.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '68 px too wide; a control 32 px outside (3, 6, 9, Go back one)',
    },
  ],
  // ── end coin-count
  //
  // ── fraction-line: owned by #264
  'fraction-line': [
    {
      template: 'DEC.01.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '45 px too wide; a control 45.1 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.04.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '45 px too wide; a control 45.1 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.04.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '44 px too wide; a control 44 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.11.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '45 px too wide; a control 45.1 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.11.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '44 px too wide; a control 44 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.12.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '45 px too wide; a control 45.1 px outside (4, 8, Go back one)',
    },
    {
      template: 'FRA.12.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '44 px too wide; a control 44 px outside (4, 8, Go back one)',
    },
  ],
  // ── end fraction-line
  //
  // ── fraction-pick: no owning issue yet
  'fraction-pick': [
    {
      template: 'FRA.02.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'counted 17 px (part)',
    },
    {
      template: 'FRA.02.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'counted 18.2 px (part)',
    },
    {
      template: 'FRA.09.t3',
      mode: 'k',
      breaks: [{ seeds: [2, 8], kinds: ['floor'] }],
      measured: 'counted 21 px (part)',
    },
  ],
  // ── end fraction-pick
  //
  // ── measure-length: owned by #261
  'measure-length': [
    {
      template: 'MEA.02.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '78 px too wide; a control 46.1 px outside (Take one back, Check)',
    },
    {
      template: 'MEA.02.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Take one back, Check)',
    },
    {
      template: 'MEA.03.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '78 px too wide; a control 46.1 px outside (Take one back, Check)',
    },
    {
      template: 'MEA.03.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Take one back, Check)',
    },
    {
      template: 'MEA.03.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '61 px too wide; a control 29.3 px outside (Check)',
    },
    {
      template: 'MEA.03.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
    {
      template: 'MEA.03.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '61 px too wide; a control 29.3 px outside (Check)',
    },
    {
      template: 'MEA.03.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
    {
      template: 'MEA.09.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '78 px too wide; a control 46.1 px outside (Check)',
    },
    {
      template: 'MEA.09.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
    {
      template: 'MEA.22.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '78 px too wide; a control 46.1 px outside (Check)',
    },
    {
      template: 'MEA.22.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Take one back, Check)',
    },
    {
      template: 'MEA.22.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '78 px too wide; a control 46.1 px outside (Check)',
    },
    {
      template: 'MEA.22.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
  ],
  // ── end measure-length
  //
  // ── order: no owning issue yet
  order: [
    {
      template: 'ALG.01.t3',
      mode: 'k',
      breaks: [
        { seeds: [1, 5], kinds: ['scroll-width'] },
        { seeds: [3, 4, 7], kinds: ['scroll-width', 'outside'] },
      ],
      measured: "60 px too wide; a control 43 px outside (Picture 1 can't move, Box 9)",
    },
    {
      template: 'ALG.04.t3',
      mode: 'k',
      breaks: [
        { seeds: [1], kinds: ['scroll-width', 'outside'] },
        { seeds: [3, 4, 5, 7, 8], kinds: ['scroll-width'] },
      ],
      measured: "60 px too wide; a control 43 px outside (Picture 1 can't move, Box 9)",
    },
    {
      template: 'CMP.05.t4',
      mode: 'k',
      breaks: [{ seeds: [5], kinds: ['floor'] }],
      measured: 'counted 15.5 px (leaf (bar 16))',
    },
    {
      template: 'CPS.06.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [8], kinds: ['floor'] }],
      measured: 'counted 17 px (shell)',
    },
    {
      template: 'CPS.06.t2',
      mode: 'k',
      breaks: [{ seeds: [8], kinds: ['floor'] }],
      measured: 'counted 19 px (shell)',
    },
    {
      template: 'FRA.08.t3',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 3, 6, 9], kinds: ['floor'] }],
      measured: 'counted 20.9 px (part)',
    },
    {
      template: 'FRA.08.t3',
      mode: 'k',
      breaks: [{ seeds: [1, 3, 6, 9], kinds: ['floor'] }],
      measured: 'counted 20.9 px (part)',
    },
  ],
  // ── end order
  //
  // ── perimeter-walk: owned by #262
  'perimeter-walk': [
    {
      template: 'MEA.06.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '61 px too wide; a control 29.3 px outside (Check)',
    },
    {
      template: 'MEA.06.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
    {
      template: 'MEA.06.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '61 px too wide; a control 29.3 px outside (Check)',
    },
    {
      template: 'MEA.06.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '112 px too wide; a control 80 px outside (Check)',
    },
    {
      template: 'MEA.11.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '132 px too wide; a control 64.8 px outside (Check)',
    },
    {
      template: 'MEA.11.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '132 px too wide; a control 90 px outside (Check)',
    },
    {
      template: 'MEA.14.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '124 px too wide; a control 91.7 px outside (Check)',
    },
    {
      template: 'MEA.14.t1',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '122 px too wide; a control 89.6 px outside (Check)',
    },
    {
      template: 'MEA.14.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '124 px too wide; a control 91.7 px outside (Check)',
    },
    {
      template: 'MEA.14.t2',
      mode: 'k',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['scroll-width', 'outside'] }],
      measured: '122 px too wide; a control 89.6 px outside (Check)',
    },
  ],
  // ── end perimeter-walk
  //
  // ── shape-sort: no owning issue yet
  'shape-sort': [
    {
      template: 'DAT.01.t1',
      mode: 'k',
      breaks: [{ seeds: [5], kinds: ['small'] }],
      measured: 'target 72 px (ni-draggable)',
    },
    {
      template: 'TIM.08.t1',
      mode: 'k',
      breaks: [{ seeds: [2, 3], kinds: ['small'] }],
      measured: 'target 73 px (ni-draggable)',
    },
  ],
  // ── end shape-sort
  //
  // ── story-problem: no owning issue yet
  'story-problem': [
    {
      template: 'ADD.12.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'ADD.21.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'ADD.25.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MDA.06.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [2, 3, 5, 6, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MDA.19.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MDA.20.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MEA.04.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MEA.19.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 5, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MON.03.t1',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 4, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
    {
      template: 'MON.03.t2',
      mode: 'g1-up',
      breaks: [{ seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9], kinds: ['floor'] }],
      measured: 'pieces drawn under their floor',
    },
  ],
  // ── end story-problem
};

/** The kinds a template breaks on a seed in a mode, as listed; undefined when it is not listed. */
export function trackedKinds(
  templateId: string,
  mode: AgeMode,
  seed: number,
): readonly FitKind[] | undefined {
  for (const entries of Object.values(PORTRAIT_FIT_TRACKED)) {
    const entry = entries?.find((e) => e.template === templateId && e.mode === mode);
    if (entry) return entry.breaks.find((b) => b.seeds.includes(seed))?.kinds;
  }
  return undefined;
}
