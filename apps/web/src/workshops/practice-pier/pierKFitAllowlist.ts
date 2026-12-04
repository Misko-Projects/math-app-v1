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

/** Generated from a seeds 1 to 9 run; see the PR that lists each. */
export const K_FIT_ALLOWANCES: readonly KFitAllowance[] = [];
