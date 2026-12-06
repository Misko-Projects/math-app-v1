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

const sortsAtOrBefore = (e: AnyEventEnvelope, cut: { ts: number; id: string }): boolean =>
  e.ts < cut.ts || (e.ts === cut.ts && e.id <= cut.id);

type Cut = { resetId: string; ts: number; id: string };

/** The child's `placement.reset`s in fold order (ts, then id). */
function placementResets(events: readonly AnyEventEnvelope[], childId: ChildId): Cut[] {
  const cuts: Cut[] = [];
  for (const e of events)
    if (sameChild(e, childId) && isEvent(e, 'placement.reset'))
      cuts.push({ resetId: e.payload.resetId, ts: e.ts, id: e.id });
  return cuts.sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The child's newest `placement.reset` in fold order (ts, then id), or null. */
export function placementReset(events: readonly AnyEventEnvelope[], childId: ChildId): Cut | null {
  return placementResets(events, childId).at(-1) ?? null;
}

/**
 * Whether a placement id (adventure or strand check) belongs to the run of reset `resetId`. A run
 * of an earlier reset, or of none, that a tablet left open and answers after the cut is
 * superseded: its probes and completion would otherwise resume or finish the new adventure.
 */
function ofReset(placementId: string, childId: ChildId, resetId: string): boolean {
  const child = childId.toLowerCase();
  if (placementId.startsWith(ADVENTURE_PREFIX))
    return placementId === adventurePlacementId(childId, resetId);
  if (placementId.startsWith(STRAND_PLACEMENT_PREFIX))
    return placementId.startsWith(`${STRAND_PLACEMENT_PREFIX}${child}:${resetId}:`);
  return true;
}

/** `events` cut at `cut`: the child's events at or before it, and runs of earlier resets, are out. */
function cutAt<E extends AnyEventEnvelope>(events: readonly E[], childId: ChildId, cut: Cut): E[] {
  return events.filter(
    (e) =>
      !sameChild(e, childId) ||
      e.type === 'skill.override' ||
      (!sortsAtOrBefore(e, cut) &&
        !(
          (isEvent(e, 'placement.probe') || isEvent(e, 'placement.completed')) &&
          !ofReset(e.payload.placementId, childId, cut.resetId)
        )),
  );
}

/**
 * The log as the child's placement sees it: the child's events at or before the newest reset are
 * out, except `skill.override`, and so are probes and completions of an adventure or strand check
 * of an earlier reset (a tablet that kept one open). The ONE cut line; everything placement-shaped
 * reads through it. A log without a reset is returned as it is.
 */
export function sinceReset<E extends AnyEventEnvelope>(
  events: readonly E[],
  childId: ChildId,
): E[] {
  const cut = placementReset(events, childId);
  return cut ? cutAt(events, childId, cut) : [...events];
}

/**
 * The log as each earlier placement of the child saw it, frozen at the reset that ended it: the
 * first placement's (up to the first reset), then each reset's but the newest (from it up to the
 * next; the newest's picture is the projection's own). The child's events after the reset that
 * ended an epoch never reach it, overrides too, so a review that goes wrong later
 * cannot take back what that epoch reached. Folding every epoch is what the child ever reached
 * (#23 slice 5): nothing reached in any placement is lost by a later reset or a later answer.
 * Empty when the child has no reset.
 */
export function earlierEpochs<E extends AnyEventEnvelope>(
  events: readonly E[],
  childId: ChildId,
): E[][] {
  const cuts = placementResets(events, childId);
  // Overrides too: one written after the epoch ended is the current picture's (which reads every
  // override), never backdated into a placement that did not have it (review round 3).
  const until = (log: readonly E[], end: Cut) =>
    log.filter((e) => !sameChild(e, childId) || sortsAtOrBefore(e, end));
  return cuts.map((end, i) => {
    const start = i === 0 ? null : (cuts[i - 1] as Cut);
    return until(start === null ? events : cutAt(events, childId, start), end);
  });
}

/** The child's current adventure id: its own reset's, or the first one's. */
export const currentAdventureId = (events: readonly AnyEventEnvelope[], childId: ChildId) =>
  adventurePlacementId(childId, placementReset(events, childId)?.resetId ?? null);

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
 * log as given, uncut: one of `earlierEpochs`, which unlock facts read so that a reset never
 * locks again what was earned. Events of other children pass through untouched
 * (the fold ignores them).
 */
export function countedLearnerEvents<E extends AnyEventEnvelope>(
  all: readonly E[],
  childId: ChildId,
  purpose: 'projection' | 'adventure' | 'ever',
): E[] {
  // `ever`: an earlier epoch's log, already cut by the caller (unlock facts, #23 slice 5).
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
