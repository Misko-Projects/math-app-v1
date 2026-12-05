// The weekly event's exactly-once rule (05 §7, 02 §4.3), shared by foldIsland and foldCollection.
//
// Two tablets, each offline, can both start the family's n-th event, both add items and both
// complete it. Folds run in (ts, id) order, so the rule only has to pick the same event on every
// device: the first `festival.started` of occurrence c + 1 (c = occurrences completed so far)
// starts it, the first `festival.completed` of occurrence c + 1 ends it, and every later copy is
// ignored. A start of c + 2 that sorts before the completion of c + 1 (a clock ahead) waits and
// starts when c + 1 ends. An item of an occurrence whose start sorts after it (its tablet's clock
// is behind the one that started it) waits in the island fold and counts when that start arrives.
// The start and the completion are the family's (no child): deleting a child keeps them.
//
// Events written before `occurrence` existed, or a copy an older build stored without it (it strips
// fields it does not know), count as follows: a start without one is occurrence c + 1, and a
// completion without one ends whatever is active (a second one, with nothing active, is ignored).

/** Items the family finishes together in one weekly event, whoever does them. */
export const FESTIVAL_ITEMS = 10;

export interface FestivalTrack {
  /** Occurrences completed so far. */
  completed: number;
  /** The active occurrence, if any. */
  active: number | null;
  /** A start of the occurrence after the active one that arrived before it ended. */
  next: number | null;
}

export type FestivalStep = 'start' | 'wait' | 'complete' | null;

export function festivalStartStep(t: FestivalTrack, occurrence: number | undefined): FestivalStep {
  const occ = occurrence ?? t.completed + 1;
  if (t.active === null) return occ === t.completed + 1 ? 'start' : null;
  if (occ === t.active + 1 && t.next === null) return 'wait';
  return null;
}

export function festivalCompleteStep(
  t: FestivalTrack,
  occurrence: number | undefined,
): FestivalStep {
  if (occurrence === undefined) return t.active !== null ? 'complete' : null;
  return occurrence === t.completed + 1 ? 'complete' : null;
}

/** The track after a step. */
export function stepFestival(
  t: FestivalTrack,
  step: FestivalStep,
  occurrence: number | undefined,
): FestivalTrack {
  if (step === 'start') return { ...t, active: occurrence ?? t.completed + 1 };
  if (step === 'wait') return { ...t, next: occurrence ?? (t.active ?? t.completed) + 1 };
  if (step === 'complete') {
    const completed = t.completed + 1;
    return { completed, active: t.next === completed + 1 ? t.next : null, next: null };
  }
  return t;
}
