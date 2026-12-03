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

import { isEvent, sortEvents } from '@number-island/engine/shell';
import type { AnyEventEnvelope, ChildId } from '@number-island/shared';

export const GRADE_PRIOR_PREFIX = 'grade-prior:';
/** The placement id prefix of the placement adventure (the measured initial placement). */
export const ADVENTURE_PREFIX = 'adventure:';

/** The child's adventure placement id: the same on every device (#23's reset will need its own). */
export const adventurePlacementId = (childId: string): string =>
  `${ADVENTURE_PREFIX}${childId.toLowerCase()}`;

const sameChild = (e: AnyEventEnvelope, childId: ChildId): boolean =>
  e.childId !== null && e.childId.toLowerCase() === childId.toLowerCase();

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

/** Whether the child's log holds a completed measured initial placement. */
export function hasMeasuredPlacement(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): boolean {
  return events.some((e) => sameChild(e, childId) && isMeasuredInitial(e));
}

/**
 * When the child's measured initial placement completed: the timestamp of the first one in fold
 * order (the one that counts), or null. The planner's week-one verification runs from it.
 */
export function measuredPlacementAt(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): number | null {
  const first = sortEvents(events.filter((e) => sameChild(e, childId) && isMeasuredInitial(e)))[0];
  return first ? first.ts : null;
}

/**
 * The events a fold of `childId`'s learner state counts. `projection`: the grade prior counts
 * until a measured initial placement exists. `adventure`: the grade prior never counts. Events of
 * other children pass through untouched (the fold ignores them).
 */
export function countedLearnerEvents<E extends AnyEventEnvelope>(
  events: readonly E[],
  childId: ChildId,
  purpose: 'projection' | 'adventure',
): E[] {
  const dropPrior = purpose === 'adventure' || hasMeasuredPlacement(events, childId);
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
