// The Rhythm Orchard's "beat your best" ghost (05 §4 W12, §7 personal bests; 04 §6.5). Only for
// a child in grade 1 or above whose stored `timedChallenges` setting is on (02 §5.8: ignored for K).
// It compares the child with themselves only: their own earlier finished orchard requests, read
// from the attempt log (requests pay 7 or 9 fruit, so a run is compared over this request's fruit
// at most). A run is the thinking time (the runner's silent latencies, summed) at each fruit it
// picked; the best run picked the most of this request's fruit, in the least time. The ghost
// marks the tray place that best run had reached at the same thinking time as this run now. It is
// asked again only when the child picks a fruit, never while they think. No best: no ghost.
// Framework-free.

import type { AnyEventEnvelope, AttemptPayload, WorkshopId } from '@number-island/shared';

const ORCHARD: WorkshopId = 'rhythm-orchard';

/** A run: the summed thinking time (ms) when each fruit was picked, in order. */
export type Run = number[];

/** The thinking time at each pick of the attempts given (oldest first). */
export function runOf(attempts: readonly AttemptPayload[]): Run {
  const out: Run = [];
  let total = 0;
  for (const a of attempts) {
    total += a.latencyMs;
    if (a.correct) out.push(total);
  }
  return out;
}

/**
 * This child's best earlier orchard run for a request of `fruit` fruit: of the orchard requests
 * they finished (not ended early), each cut to its first `fruit` picks, the one with the most
 * picks, then the least time at its last. A shorter run (a request of 7 fruit, against one of 9)
 * stands for as far as it went: its ghost stops at its last place. Every right answer picks a
 * fruit until the tray is full (the runner's `earned`), so a right answer after that picks nothing
 * and does not count.
 */
export function bestRun(
  events: readonly AnyEventEnvelope[],
  childId: string,
  fruit: number,
): Run | null {
  let best: Run | null = null;
  let open: AttemptPayload[] = [];
  for (const e of events) {
    if (e.childId !== childId) continue;
    if (e.type === 'request.accepted') open = [];
    else if (e.type === 'attempt') {
      const a = e.payload as AttemptPayload;
      if (a.workshopId === ORCHARD) open.push(a);
    } else if (e.type === 'request.completed') {
      const p = e.payload as { workshopId: WorkshopId; endedEarly: boolean };
      const run = runOf(open).slice(0, fruit);
      open = [];
      if (p.workshopId !== ORCHARD || p.endedEarly || run.length === 0) continue;
      const better =
        best === null ||
        run.length > best.length ||
        (run.length === best.length && (run.at(-1) as number) < (best.at(-1) as number));
      if (better) best = run;
    }
  }
  return best;
}

/**
 * The tray place (0-based) the best run had reached at `now` ms of thinking time: its last fruit
 * picked by then. Null before its first pick, or without a best.
 */
export function ghostPlace(best: Run | null, now: number): number | null {
  if (!best) return null;
  const reached = best.filter((t) => t <= now).length;
  return reached > 0 ? reached - 1 : null;
}

/** Whether the ghost may show at all: grade 1+ and the setting on. */
export const ghostShown = (isK: boolean, timedChallenges: boolean | undefined) =>
  !isK && timedChallenges === true;
