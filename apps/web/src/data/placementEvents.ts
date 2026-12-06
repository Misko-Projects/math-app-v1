// Which placement events a fold of a child's learner state counts (04 §5, 02 "Grade-prior
// placement", Refs #26). The one place this is decided: the skills projection's full fold, its
// incremental path (which refolds whole whenever a `placement.completed` comes in) and the
// placement adventure's start and resume all go through `countedLearnerEvents`.
//
// - The zero-probe grade prior (`grade-prior:<grade>[+]`) is the child's starting level until a
//   measured initial placement (the adventure: strand null, at least one item) has completed.
//   From then on every grade-prior event is left out, whichever order the events were written or
//   synced in: the measured posterior is the child's level, and a later grade change by the
//   parent no longer moves it (it still changes everything else, such as kindergarten mode).
// - Only the first measured initial placement in fold order counts (two that completed on
//   offline tablets would otherwise be mixed), and the probes of the placement it completed leave
//   the fold (a late probe from another tablet would reopen it).
// - A per-strand mini-placement (`strand:<childId>:<STRAND>`, `placement/strand.ts`) never touches
//   the rules above (its strand is not null). Its first completion counts once, a second copy of
//   it does not, and its probes leave the fold once it has completed.
// - The adventure itself starts and resumes from the log without any grade-prior event: a skill
//   the grade prior assumed is on the practiced track, and the runner never probes those.
// - Start placement again (#23 slice 5): the child's newest `placement.reset` in fold order (ts,
//   then id) is a cut line. Every event of that child at or before it leaves the learner fold
//   (attempts, sessions, probes, completions, strand checks, the earlier grade prior), except the
//   parent's own `skill.override`s, which are statements, not measurements, and keep their order.
//   Everything above then runs on what is left, so after a reset the child is where a new child
//   of that grade is: a new grade prior is written (`ensureGradePlacement`), and the adventure and
//   the strand checks have ids of their own reset, so "only the first counts" holds per reset.
//   Other children's events, and every fold other than the learner's, never see the cut.

import { isEvent, sortEvents } from '@number-island/engine/shell';
import type { AnyEventEnvelope, ChildId } from '@number-island/shared';

export const GRADE_PRIOR_PREFIX = 'grade-prior:';
/** The placement id prefix of the placement adventure (the measured initial placement). */
export const ADVENTURE_PREFIX = 'adventure:';

/**
 * The child's adventure placement id: the same on every device, and one per reset
 * (`adventure:<child>` before any, `adventure:<child>:<resetId>` after one).
 */
export const adventurePlacementId = (childId: string, resetId: string | null = null): string =>
  `${ADVENTURE_PREFIX}${childId.toLowerCase()}${resetId === null ? '' : `:${resetId}`}`;

const sameChild = (e: AnyEventEnvelope, childId: ChildId): boolean =>
  e.childId !== null && e.childId.toLowerCase() === childId.toLowerCase();

const sortsAtOrBefore = (e: AnyEventEnvelope, cut: AnyEventEnvelope): boolean =>
  e.ts < cut.ts || (e.ts === cut.ts && e.id <= cut.id);

/** The child's newest `placement.reset` in fold order (ts, then id), or null. */
export function placementReset(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): { resetId: string; ts: number; id: string } | null {
  let cut: AnyEventEnvelope | null = null;
  for (const e of events) {
    if (!sameChild(e, childId) || !isEvent(e, 'placement.reset')) continue;
    if (cut === null || !sortsAtOrBefore(e, cut)) cut = e;
  }
  return cut && isEvent(cut, 'placement.reset')
    ? { resetId: cut.payload.resetId, ts: cut.ts, id: cut.id }
    : null;
}

/**
 * The log as the child's placement sees it: the child's events at or before the newest reset are
 * out, except `skill.override`. The ONE cut line; everything placement-shaped reads through it.
 * A log without a reset is returned as it is.
 */
export function sinceReset<E extends AnyEventEnvelope>(
  events: readonly E[],
  childId: ChildId,
): E[] {
  let cut: AnyEventEnvelope | null = null;
  for (const e of events) {
    if (!sameChild(e, childId) || !isEvent(e, 'placement.reset')) continue;
    if (cut === null || !sortsAtOrBefore(e, cut)) cut = e;
  }
  if (cut === null) return [...events];
  const line = cut;
  return events.filter(
    (e) => !sameChild(e, childId) || e.type === 'skill.override' || !sortsAtOrBefore(e, line),
  );
}

/** The child's current adventure id: its own reset's, or the first one's. */
export function currentAdventureId(events: readonly AnyEventEnvelope[], childId: ChildId): string {
  return adventurePlacementId(childId, placementReset(events, childId)?.resetId ?? null);
}

/** A `placement.completed` of the zero-probe grade prior. */
export function isGradePrior(e: AnyEventEnvelope): boolean {
  return isEvent(e, 'placement.completed') && e.payload.placementId.startsWith(GRADE_PRIOR_PREFIX);
}

/** A completed measured initial placement: strand null, at least one item, not a grade prior. */
export function isMeasuredInitial(e: AnyEventEnvelope): boolean {
  return (
    isEvent(e, 'placement.completed') &&
    e.payload.strand === null &&
    e.payload.items > 0 &&
    !e.payload.placementId.startsWith(GRADE_PRIOR_PREFIX)
  );
}

/** Whether the child's log holds a completed measured initial placement (since the newest reset). */
export function hasMeasuredPlacement(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): boolean {
  return sinceReset(events, childId).some((e) => sameChild(e, childId) && isMeasuredInitial(e));
}

/**
 * When the child's measured initial placement completed: the timestamp of the first one in fold
 * order since the newest reset (the one that counts), or null. The planner's week-one
 * verification runs from it.
 */
export function measuredPlacementAt(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): number | null {
  const first = sortEvents(
    sinceReset(events, childId).filter((e) => sameChild(e, childId) && isMeasuredInitial(e)),
  )[0];
  return first ? first.ts : null;
}

/**
 * The events a fold of `childId`'s learner state counts. `projection`: the grade prior counts
 * until a measured initial placement exists. `adventure`: the grade prior never counts. Both read
 * the log since the child's newest reset (`sinceReset`). `ever`: the projection's rules over the
 * whole log, as if no reset had happened: what the child ever reached, which unlock facts read so
 * that a reset never locks again what was earned. Events of other children pass through untouched
 * (the fold ignores them).
 */
export function countedLearnerEvents<E extends AnyEventEnvelope>(
  all: readonly E[],
  childId: ChildId,
  purpose: 'projection' | 'adventure' | 'ever',
): E[] {
  // `ever`: the picture as if no reset had happened (unlock facts, #23 slice 5); otherwise the cut.
  const events = purpose === 'ever' ? [...all] : sinceReset(all, childId);
  const dropPrior =
    purpose === 'adventure' || events.some((e) => sameChild(e, childId) && isMeasuredInitial(e));
  // Only the first measured initial placement (fold order) counts: two that completed apart
  // (offline tablets) would otherwise mix their posteriors and union their assumed skills.
  const first = sortEvents(events.filter((e) => sameChild(e, childId) && isMeasuredInitial(e)))[0];
  // Its probes leave the fold too: a probe another tablet wrote after the completion would mark
  // the finished placement as in progress again.
  const closed = first && isEvent(first, 'placement.completed') ? first.payload.placementId : null;
  // A strand mini-placement (`strand:` ids, one per child and strand): its first completion in fold
  // order counts and any later copy of it does not (two tablets that both ended it), and its probes
  // leave the fold once it has completed, as the initial placement's do.
  const strandFirst = new Map<string, string>();
  for (const e of sortEvents(
    events.filter((x) => sameChild(x, childId) && isStrandCompletion(x)),
  )) {
    if (!isEvent(e, 'placement.completed')) continue;
    if (!strandFirst.has(e.payload.placementId)) strandFirst.set(e.payload.placementId, e.id);
  }
  return events.filter(
    (e) =>
      !sameChild(e, childId) ||
      !(
        (dropPrior && isGradePrior(e)) ||
        (isMeasuredInitial(e) && e.id !== first?.id) ||
        (closed !== null && isEvent(e, 'placement.probe') && e.payload.placementId === closed) ||
        (isStrandCompletion(e) &&
          isEvent(e, 'placement.completed') &&
          strandFirst.get(e.payload.placementId) !== e.id) ||
        (isEvent(e, 'placement.probe') && strandFirst.has(e.payload.placementId))
      ),
  );
}

/**
 * A strand mini-placement's payment (`material.produced` whose `requestId` is the placement's
 * `strand:` id): the rule `countedFamilyEvents` keeps only the first of each.
 */
export function isStrandPayment(e: AnyEventEnvelope): boolean {
  return (
    isEvent(e, 'material.produced') &&
    typeof e.payload.requestId === 'string' &&
    e.payload.requestId.startsWith(STRAND_PLACEMENT_PREFIX)
  );
}

/**
 * The events the family's inventory fold counts: every event, except that a strand
 * mini-placement pays once (its first payment in fold order). Two offline tablets that both
 * ended the same child's mini-placement each wrote one; after sync only the first counts.
 */
export function countedFamilyEvents<E extends AnyEventEnvelope>(events: readonly E[]): E[] {
  if (!events.some(isStrandPayment)) return [...events];
  const first = new Map<string, string>();
  for (const e of sortEvents(events.filter(isStrandPayment))) {
    if (!isEvent(e, 'material.produced')) continue;
    const id = e.payload.requestId as string;
    if (!first.has(id)) first.set(id, e.id);
  }
  return events.filter(
    (e) =>
      !isStrandPayment(e) ||
      !isEvent(e, 'material.produced') ||
      first.get(e.payload.requestId as string) === e.id,
  );
}

/** The id prefix of a per-strand mini-placement (`strand:<childId>:<STRAND>`). */
export const STRAND_PLACEMENT_PREFIX = 'strand:';

/** A `placement.completed` of a per-strand mini-placement. */
function isStrandCompletion(e: AnyEventEnvelope): boolean {
  return (
    isEvent(e, 'placement.completed') &&
    e.payload.strand !== null &&
    e.payload.placementId.startsWith(STRAND_PLACEMENT_PREFIX)
  );
}
