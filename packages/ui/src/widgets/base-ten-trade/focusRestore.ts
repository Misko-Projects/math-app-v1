/**
 * Giving the keyboard focus back after a turn (#263, review rounds 6 and 7).
 *
 * A turn (or a re-plan in another room) can draw another arrangement, and the control that had the
 * focus goes with the old one. The widget then holds one record of it: what names the control and
 * the room change that took it away. The record never holds an element. It resolves exactly once:
 * the focus is given to the control's replacement in the first settled layout of that room change,
 * or the record is dropped. Nothing brings a dropped record back; a later turn starts from wherever
 * the focus is then.
 */

/** The control a room change took away while it had the focus. */
export interface LostFocus {
  /** What names the control and its replacement (`focusedControl` in the widget). */
  readonly sel: string;
  /** The room change that took it away (the widget's count of plan rooms). */
  readonly gen: number;
}

/** What one commit of the widget shows the record. */
export interface FocusCommit {
  readonly kind: 'commit';
  /** The control focused at the render before this commit, now gone from the page; else null. */
  readonly lost: string | null;
  /** The room change this commit is drawn for. */
  readonly gen: number;
  /** The focus is on something (not the page's body): the child's place for it. */
  readonly focusElsewhere: boolean;
  /** The widget takes no moves (an accepted answer, the guide's turn). */
  readonly locked: boolean;
  /** The layout is the room's own (`layoutSettled`). */
  readonly settled: boolean;
  /** Whether the settled layout draws a control that `sel` names. */
  readonly has: (sel: string) => boolean;
}

export type LostFocusEvent =
  | FocusCommit
  /** The focus moved anywhere, by the child (not a restore). */
  | { readonly kind: 'focusin' }
  /** The child's Next or Back. */
  | { readonly kind: 'step' };

export interface FocusOutcome {
  readonly record: LostFocus | null;
  /** The control to give the focus to now; null for none. */
  readonly restore: string | null;
}

/** The one record's next state, and the control to focus now, if any. */
export function nextLostFocus(record: LostFocus | null, e: LostFocusEvent): FocusOutcome {
  // The child put the focus somewhere, or changed the step: what they did stands.
  if (e.kind !== 'commit') return { record: null, restore: null };
  // A newer room change replaces an older record (never both).
  let r = record !== null && record.gen === e.gen ? record : null;
  if (e.lost !== null) r = { sel: e.lost, gen: e.gen };
  if (r === null || e.locked || e.focusElsewhere) return { record: null, restore: null };
  if (!e.settled) return { record: r, restore: null };
  return { record: null, restore: e.has(r.sel) ? r.sel : null };
}

/**
 * The layout is settled: drawn for the room it is planned for, nothing left to choose. The plan's
 * room is known, the arrangement was chosen for it, the parts were measured in the orientation
 * drawn, kindergarten's own sizes are not about to give way to grade 1's (the 960 × 600 exception)
 * nor grade 1's kept for another room, and two steps show the step of the child's last move.
 */
export function layoutSettled(s: {
  readonly planned: boolean;
  readonly arrangedForPlan: boolean;
  readonly measuredHere: boolean;
  readonly sizesPending: boolean;
  readonly stepPending: boolean;
}): boolean {
  return s.planned && s.arrangedForPlan && s.measuredHere && !s.sizesPending && !s.stepPending;
}
