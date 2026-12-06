// Per-strand mini-placement (04 §5 "Incremental placement", Refs #26): when a child first reaches a
// strand they were never placed into, the first request of that strand is a short placement of
// that strand, played like the adventure's probes but looking like an ordinary request. Pure rules
// over the log; loaded on demand with the engine (never on the shell's path, 02 §6a).
//
// - When: the child has a measured initial placement (the adventure), and nothing has touched the
//   strand yet: no `placement.probe` of any placement on one of its skills, no attempt outside a
//   placement on one, no completed placement of that strand. A child without a measured placement
//   (the grade prior only, or `skipPlacement`) gets none.
// - Which request: the first of the plan with a new-learning task (a skill off the practiced
//   track) in such a strand. If the runner would ask nothing there, the request stays ordinary and
//   nothing is written.
// - Its id `strand:<childId>:<STRAND>` is the same on every tablet, and never an `adventure:` or
//   `grade-prior:` id: the first-run rules and the cargo never see it.
// - It ends with what was answered, however the child leaves; an unanswered item writes nothing,
//   so one left before its first answer is offered again. One whose probes are in the log without
//   its completion (a reload, a closed tab) is completed at the next plan (`openStrandPlacements`).
// - It pays exactly the request card's materials, once per placement id (`strandPayOwed`).
// - It earns the week's shell once per placement id, however it ends: with the payment, or with
//   the completion a reload's settle writes (`shellGuard` refuses a second one).

import { isEvent } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildContext,
  ChildId,
  LearnerState,
  PlannedRequest,
  Recipe,
  SkillGraph,
  StrandId,
} from '@number-island/shared';
import {
  hasMeasuredPlacement,
  placementReset,
  STRAND_PLACEMENT_PREFIX,
  sinceReset,
} from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { AlreadyCounted, shellGuard, shellOf } from '@/runner/weeklyGoal';
import type { PlacementEngine, PlacementRun } from './adventure';

export const STRAND_PREFIX = STRAND_PLACEMENT_PREFIX;

/**
 * The child's mini-placement of one strand: the same on every device, and one per placement reset
 * (`strand:<child>:<STRAND>` before any, `strand:<child>:<resetId>:<STRAND>` after one), so a
 * strand checked again after a reset is paid and shelled as its own (the strand stays last).
 */
export const strandPlacementId = (
  childId: string,
  strand: StrandId,
  resetId: string | null = null,
): string =>
  `${STRAND_PREFIX}${childId.toLowerCase()}:${resetId === null ? '' : `${resetId}:`}${strand}`;

/** The strand placement id for `strand` since the child's newest reset in `events`. */
export const currentStrandPlacementId = (
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
  strand: StrandId,
): string => strandPlacementId(childId, strand, placementReset(events, childId)?.resetId ?? null);

export const isStrandPlacementId = (placementId: string): boolean =>
  placementId.startsWith(STRAND_PREFIX);

const sameChild = (e: AnyEventEnvelope, childId: string): boolean =>
  e.childId !== null && e.childId.toLowerCase() === childId.toLowerCase();

/**
 * Whether `strand` still waits for its mini-placement: the child has a measured initial placement
 * and no probe, no attempt outside a placement and no completed strand placement touches it.
 */
export function strandToPlace(
  events: readonly AnyEventEnvelope[],
  graph: SkillGraph,
  childId: ChildId,
  strand: StrandId,
): boolean {
  if (!hasMeasuredPlacement(events, childId)) return false;
  const inStrand = (skillId: string) => graph.skills[skillId]?.strand === strand;
  // Since the newest reset: after one, every strand waits for its check again.
  for (const e of sinceReset(events, childId)) {
    if (!sameChild(e, childId)) continue;
    if (isEvent(e, 'placement.probe') && inStrand(e.payload.skillId)) return false;
    if (isEvent(e, 'attempt') && e.payload.context !== 'placement' && inStrand(e.payload.skillId))
      return false;
    if (isEvent(e, 'placement.completed') && e.payload.strand === strand) return false;
  }
  return true;
}

/** The strands a request teaches something new in: its tasks on skills off the practiced track. */
export function newStrandsOf(
  request: PlannedRequest,
  state: LearnerState,
  graph: SkillGraph,
): StrandId[] {
  const out: StrandId[] = [];
  for (const t of request.tasks) {
    const st = state.skills[t.skillId];
    if (st && (st.practicedAt !== null || st.assumed)) continue;
    const strand = graph.skills[t.skillId]?.strand;
    if (strand && !out.includes(strand)) out.push(strand);
  }
  return out;
}

export interface MiniPlacement {
  /** The planned request it replaces: its card, resident and materials. */
  requestId: string;
  strand: StrandId;
  placementId: string;
}

/**
 * The plan's mini-placement, if any: the first request with new learning in a strand still to
 * place whose runner has something to ask. At most one per plan.
 */
export function findMiniPlacement(
  engine: Pick<PlacementEngine, 'startPlacement'>,
  input: {
    requests: readonly PlannedRequest[];
    events: readonly AnyEventEnvelope[];
    graph: SkillGraph;
    child: ChildContext;
    state: LearnerState;
  },
): MiniPlacement | null {
  const { events, graph, child, state } = input;
  if (!hasMeasuredPlacement(events, child.childId)) return null;
  const checked = new Map<StrandId, boolean>();
  for (const request of input.requests) {
    for (const strand of newStrandsOf(request, state, graph)) {
      let asks = checked.get(strand);
      if (asks === undefined) {
        asks =
          strandToPlace(events, graph, child.childId, strand) &&
          startStrandPlacement(engine, {
            graph,
            child,
            state,
            strand,
            placementId: currentStrandPlacementId(events, child.childId, strand),
          }).done === null;
        checked.set(strand, asks);
      }
      if (asks)
        return {
          requestId: request.id,
          strand,
          placementId: currentStrandPlacementId(events, child.childId, strand),
        };
    }
  }
  return null;
}

/** A fresh mini-placement of `strand` (the runner's strand budget: one mini-session, ≤ 6 items). */
export function startStrandPlacement(
  engine: Pick<PlacementEngine, 'startPlacement'>,
  input: {
    graph: SkillGraph;
    child: ChildContext;
    state: LearnerState;
    strand: StrandId;
    /** `currentStrandPlacementId`: the plan decided it from the log. */
    placementId: string;
  },
): PlacementRun {
  return engine.startPlacement(input);
}

/**
 * The child's strand placements with probes in the log but no completion: a screen that was
 * closed mid-way (a reload, a closed tab). Sorted.
 */
export function openStrandPlacements(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): { placementId: string; strand: StrandId }[] {
  const probed = new Map<string, StrandId>();
  const completed = new Set<string>();
  // Since the newest reset: one left open before it is out of the picture, never completed now.
  for (const e of sinceReset(events, childId)) {
    if (!sameChild(e, childId)) continue;
    if (isEvent(e, 'placement.completed') && isStrandPlacementId(e.payload.placementId))
      completed.add(e.payload.placementId);
    if (isEvent(e, 'placement.probe') && isStrandPlacementId(e.payload.placementId)) {
      const strand = e.payload.placementId.slice(e.payload.placementId.lastIndexOf(':') + 1);
      probed.set(e.payload.placementId, strand as StrandId);
    }
  }
  return [...probed]
    .filter(([id]) => !completed.has(id))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([placementId, strand]) => ({ placementId, strand }));
}

/**
 * The child's completed strand placements with neither the card's payment nor a shell: the last
 * answer wrote the completion, and the screen closed before the workshop ended the request (a
 * reload in the answer's feedback). Each with its completion's time, the week its shell belongs to.
 */
export function unshelledStrandPlacements(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
): { placementId: string; ts: number }[] {
  const completed = new Map<string, number>();
  const settled = new Set<string>();
  // The whole log, not `sinceReset`: a shell earned before a reset is the child's all the same
  // (the goals fold never sees the cut), and each reset's checks have ids of their own.
  for (const e of events) {
    if (!sameChild(e, childId)) continue;
    if (isEvent(e, 'placement.completed') && isStrandPlacementId(e.payload.placementId)) {
      const had = completed.get(e.payload.placementId);
      completed.set(e.payload.placementId, had === undefined ? e.ts : Math.min(had, e.ts));
    }
    if (isEvent(e, 'material.produced') && e.payload.requestId !== null)
      settled.add(e.payload.requestId);
    if (isEvent(e, 'goal.progress')) settled.add(e.payload.requestId);
  }
  return [...completed]
    .filter(([id]) => !settled.has(id))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([placementId, ts]) => ({ placementId, ts }));
}

/**
 * The run of an open strand placement as its probes left it, stopped: what its completion holds.
 * Each seed counts once (two tablets that answered one item).
 */
export function stoppedStrandRun(
  engine: Pick<PlacementEngine, 'startPlacement' | 'resumePlacement'>,
  input: {
    events: readonly AnyEventEnvelope[];
    graph: SkillGraph;
    child: ChildContext;
    state: LearnerState;
    strand: StrandId;
    placementId: string;
  },
): PlacementRun {
  const { events, graph, child, state, strand, placementId } = input;
  const seeds = new Set<number>();
  const probes = events.filter((e) => {
    if (!sameChild(e, child.childId) || !isEvent(e, 'placement.probe')) return false;
    if (e.payload.placementId !== placementId || seeds.has(e.payload.seed)) return false;
    seeds.add(e.payload.seed);
    return true;
  });
  const run = engine.resumePlacement({ graph, child, state, placementId, strand }, probes);
  return run.done !== null ? run : { ...run, done: 'budget' };
}

class SettledMeanwhile extends Error {}

/**
 * How far a strand placement is in a log: its answered items (each seed once) and whether it has
 * completed. An answer or a completion that arrives changes it.
 */
export function strandProgress(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
  placementId: string,
): { answered: number; completed: boolean } {
  const seeds = new Set<number>();
  let completed = false;
  for (const e of events) {
    if (!sameChild(e, childId)) continue;
    if (isEvent(e, 'placement.probe') && e.payload.placementId === placementId)
      seeds.add(e.payload.seed);
    if (isEvent(e, 'placement.completed') && e.payload.placementId === placementId)
      completed = true;
  }
  return { answered: seeds.size, completed };
}

/**
 * Writes the completion of every strand placement the log holds open (probes, no completion): a
 * screen closed mid-way. Before the island plans, so its result counts. It reads the log itself,
 * and writes each completion in a transaction that first checks the placement's progress is still
 * what the completion was made from: an answer synced meanwhile (another tablet) makes it start
 * again from the log, so every answer is in the completion. The completion carries the
 * placement's shell (the child answered, so they helped), unless one is in the log already. Resolves
 * whether it wrote any completion. Then a completed placement left with neither payment nor shell
 * (a reload after its last answer) gets its shell, in the week it was completed, once.
 */
export async function settleStrandPlacements(
  engine: Pick<PlacementEngine, 'startPlacement' | 'resumePlacement' | 'completePlacement'>,
  store: Pick<
    DataStore,
    'events' | 'skillStates' | 'appendBatch' | 'db' | 'childSettings' | 'familySettings' | 'now'
  >,
  graph: SkillGraph,
  child: ChildContext,
): Promise<boolean> {
  const first = await store.events();
  const open = openStrandPlacements(first, child.childId);
  let wrote = false;
  for (const { placementId, strand } of open) {
    const shell = await shellOf(store, child.childId, placementId);
    let withShell = true;
    for (let tries = 0; tries < 3; tries++) {
      const events = tries === 0 ? first : await store.events();
      const before = strandProgress(events, child.childId, placementId);
      if (before.completed || before.answered === 0) break;
      const state = await store.skillStates(child.childId);
      if (!state) return wrote;
      const run = stoppedStrandRun(engine, { events, graph, child, state, strand, placementId });
      try {
        await store.appendBatch(
          [
            { type: 'placement.completed', payload: engine.completePlacement(run) },
            ...(withShell ? [{ type: 'goal.progress' as const, payload: shell.goal }] : []),
          ],
          {
            childId: child.childId,
            guard: async () => {
              const now = (await store.db.events
                .where('type')
                .anyOf('placement.completed', 'placement.probe')
                .toArray()) as AnyEventEnvelope[];
              const again = strandProgress(now, child.childId, placementId);
              if (again.answered !== before.answered || again.completed)
                throw new SettledMeanwhile();
              if (withShell) await shellGuard(store.db, child.childId, shell.goal, shell.places);
            },
          },
        );
        wrote = true;
        break;
      } catch (e) {
        // A shell of this placement already in the log: the completion goes without one.
        if (e instanceof AlreadyCounted) withShell = false;
        else if (!(e instanceof SettledMeanwhile)) throw e;
      }
    }
  }
  for (const { placementId, ts } of unshelledStrandPlacements(
    await store.events(),
    child.childId,
  )) {
    const shell = await shellOf(
      {
        now: () => ts,
        familySettings: () => store.familySettings(),
        childSettings: (id) => store.childSettings(id),
      },
      child.childId,
      placementId,
    );
    try {
      await store.appendBatch([{ type: 'goal.progress', payload: shell.goal }], {
        childId: child.childId,
        guard: async () => {
          const paid = (await store.db.events
            .where('type')
            .equals('material.produced')
            .toArray()) as AnyEventEnvelope[];
          if (
            paid.some(
              (e) =>
                sameChild(e, child.childId) &&
                isEvent(e, 'material.produced') &&
                e.payload.requestId === placementId,
            )
          )
            throw new SettledMeanwhile();
          await shellGuard(store.db, child.childId, shell.goal, shell.places);
        },
      });
    } catch (e) {
      if (!(e instanceof SettledMeanwhile) && !(e instanceof AlreadyCounted)) throw e;
    }
  }
  return wrote;
}

/**
 * What the mini-placement still owes: the request card's materials, unless a payment for this
 * placement is already in the log (another tablet, an earlier visit). Never more than once.
 */
export function strandPayOwed(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
  placementId: string,
  card: Recipe,
): Recipe {
  const paid = events.some(
    (e) =>
      sameChild(e, childId) &&
      isEvent(e, 'material.produced') &&
      e.payload.requestId === placementId,
  );
  return paid ? {} : card;
}
