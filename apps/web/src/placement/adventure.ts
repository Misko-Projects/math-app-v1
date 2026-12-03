// The placement adventure's state (05 §10 step 4, 04 §5; Refs #26): what the child gets before
// the island, rebuilt from the event log every time. The run itself is never stored.
//
// - Days. One mini-session per local calendar day, for every grade. The engine starts a
//   mini-session at each `session.started` it is given (`resumePlacement`), so it is given only the
//   first `session.started` of each local day: Home, a closed tab or a wind-down the same day
//   carry on the same mini-session, and the next day starts the next one.
// - A frustration stop is not in the probe events (a probe event cannot carry the signal), so the
//   device keeps the day of one (`restedToday`); the next day's first session ends it anyway.
// - The adventure starts and resumes from the log without the grade prior (`placementEvents.ts`).

import type * as EngineModule from '@number-island/engine';
import { foldLearnerState, isEvent, sortEvents } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildContext,
  LearnerState,
  SkillGraph,
} from '@number-island/shared';
import {
  ADVENTURE_PREFIX,
  countedLearnerEvents,
  hasMeasuredPlacement,
} from '@/data/placementEvents';

export type PlacementEngine = Pick<
  typeof EngineModule,
  | 'startPlacement'
  | 'resumePlacement'
  | 'beginPlacementSession'
  | 'nextProbe'
  | 'recordProbe'
  | 'completePlacement'
  | 'probeTemplates'
  | 'generateItem'
  | 'checkResponse'
>;

export type PlacementRun = ReturnType<PlacementEngine['startPlacement']>;

/** The local calendar day of a timestamp ("2026-12-02"), in the device's time zone. */
export function localDay(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * What the replay reads: this placement's probes, each seed once (the first in fold order: two
 * paired tablets that both answered one open box count it once, and the device whose answer lost
 * is left out from there on), and one `session.started` at the
 * start of each local day that has a session or a probe, so the engine opens one mini-session a
 * day even when an app session ran past midnight. A day whose first event is a probe gets its start
 * just before that probe.
 */
export function replayEvents(
  events: readonly AnyEventEnvelope[],
  childId: string,
  placementId: string,
): AnyEventEnvelope[] {
  const days = new Set<string>();
  const seeds = new Set<number>();
  // A device that answered a box another device had already answered (offline, or two tabs) went
  // on from a history the replay does not keep: its later boxes are left out too, so the run
  // follows one consistent answer history.
  const forked = new Set<string>();
  const out: AnyEventEnvelope[] = [];
  const dayStart = (e: AnyEventEnvelope): AnyEventEnvelope | null => {
    const day = localDay(e.ts);
    if (days.has(day)) return null;
    days.add(day);
    if (isEvent(e, 'session.started')) return e;
    // A start of the day for the replay only (never written), 1 ms before the probe.
    return {
      ...e,
      id: `${e.id}~day`,
      ts: e.ts - 1,
      type: 'session.started',
      payload: { sessionId: `day:${day}`, budgetMinutes: 0, trigger: 'child' },
    } as AnyEventEnvelope;
  };
  for (const e of sortEvents(events)) {
    if (e.childId === null || e.childId.toLowerCase() !== childId.toLowerCase()) continue;
    if (isEvent(e, 'session.started')) {
      const start = dayStart(e);
      if (start) out.push(start);
    } else if (isEvent(e, 'placement.probe') && e.payload.placementId === placementId) {
      const device = e.deviceId.toLowerCase();
      if (forked.has(device)) continue;
      if (seeds.has(e.payload.seed)) {
        forked.add(device);
        continue;
      }
      seeds.add(e.payload.seed);
      const start = dayStart(e);
      if (start) out.push(start);
      out.push(e);
    }
  }
  return out;
}

/** Whether the log already holds an answer to this probe of this placement (any device). */
export function probeAnswered(
  events: readonly AnyEventEnvelope[],
  placementId: string,
  seed: number,
): boolean {
  return events.some(
    (e) =>
      isEvent(e, 'placement.probe') &&
      e.payload.placementId === placementId &&
      e.payload.seed === seed,
  );
}

/** The child's adventure placement id: the same on every device (#23's reset will need its own). */
export const adventurePlacementId = (childId: string): string =>
  `${ADVENTURE_PREFIX}${childId.toLowerCase()}`;

export type AdventureStatus =
  /** A measured initial placement has completed: nothing to offer, ever. */
  | 'done'
  /** No adventure has started: the invitation (once a day, until the first probe). */
  | 'invite'
  /** A mini-session is open: the next probe. */
  | 'play'
  /** Today's mini-session has ended: the island. */
  | 'rested'
  /** Every mini-session is used: `placement.completed` is owed (then the island). */
  | 'finish';

export interface Adventure {
  status: AdventureStatus;
  /** The run (for `invite`, a fresh one under a new id). Null when `done`. */
  run: PlacementRun | null;
  /** The learner state the run started from (the log without the grade prior). */
  state: LearnerState | null;
}

export interface AdventureInput {
  events: readonly AnyEventEnvelope[];
  graph: SkillGraph;
  child: ChildContext;
  /** The day a frustration stop ended a mini-session of this run on this device, if any. */
  restedDay: { placementId: string; day: string } | null;
  /** Now (the store's clock). */
  now: number;
}

/** The adventure as the log has it now. */
export function adventureState(engine: PlacementEngine, input: AdventureInput): Adventure {
  const { events, graph, child } = input;
  if (hasMeasuredPlacement(events, child.childId))
    return { status: 'done', run: null, state: null };
  const state = foldLearnerState(countedLearnerEvents(events, child.childId, 'adventure'), graph, {
    childId: child.childId,
    isK: child.isK,
  });
  const inProgress = state.placement.inProgress;
  if (inProgress === null || !inProgress.startsWith(ADVENTURE_PREFIX)) {
    const run = engine.startPlacement({
      graph,
      child,
      state,
      // One initial placement per child: two tablets that both start it start the same one.
      placementId: adventurePlacementId(child.childId),
      strand: null,
    });
    // A prior that has already converged leaves nothing to ask.
    if (run.done !== null) return { status: 'done', run: null, state: null };
    return { status: 'invite', run, state };
  }
  const replay = replayEvents(events, child.childId, inProgress);
  let run = engine.resumePlacement(
    { graph, child, state, placementId: inProgress, strand: null },
    replay,
  );
  // Today has begun but nothing of it is in the log yet (an app session that ran past midnight):
  // today's mini-session opens now, as the replay will open it at today's first probe.
  const lastDay = replay.length > 0 ? localDay((replay.at(-1) as AnyEventEnvelope).ts) : null;
  if (lastDay !== null && lastDay !== localDay(input.now)) run = engine.beginPlacementSession(run);
  if (run.done !== null) return { status: 'finish', run, state };
  const rested =
    run.session.ended !== null ||
    (input.restedDay?.placementId === inProgress && input.restedDay.day === localDay(input.now));
  return { status: rested ? 'rested' : 'play', run, state };
}
