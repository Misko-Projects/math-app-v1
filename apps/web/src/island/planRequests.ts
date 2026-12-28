// The island's requests (05 §2, 04 §6.3): the session planner with the workshops the island has
// (`workshopCapabilities`), each request without the tasks its screen cannot show, and only the
// requests that still hold something to play. The first one is the recommended one. Called when
// the island opens and again after every request, with the learner state as it is then, so the
// next requests reflect what was just played (02 §5.4 re-planning). Framework-free.
//
// The plan's warmup (04 §6.1, "easy win first") comes with it: the island puts it before the
// request the child picks (`withWarmup`), so the planner's run rule, which counts the warmup in a
// request's first run, holds whichever request that is. A request with challenge items carries a
// decor of the Puzzle Tower's (`reward.decor`, 04 §6.3): the planner is given the game's.

import type * as EngineModule from '@number-island/engine';
import type {
  AnyEventEnvelope,
  ChildContext,
  GameData,
  InventoryState,
  IslandState,
  LearnerState,
  MisconceptionId,
  PlannedRequest,
  PlannedTask,
  SkillGraph,
  SkillId,
} from '@number-island/shared';
import { measuredPlacementAt, placementReset } from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { practicePier } from '@/workshops/practice-pier';
import { playableTasks } from '@/workshops/practice-pier/pierRequest';
import { payAsPlayed, routeRequest, workshopCapabilities } from '@/workshops/registry';

export interface IslandPlan {
  requests: PlannedRequest[];
  /** The plan's warmup task, or null when the pier cannot show it. */
  warmup: PlannedTask | null;
  /**
   * The ids of the requests the planner planned for the Practice Pier, before any was routed
   * there: only their friend may change (`askingFriend.ts`). Without it none may.
   */
  pier?: readonly string[];
}

export function planIslandRequests(
  engine: Pick<typeof EngineModule, 'planSession'>,
  input: {
    child: ChildContext;
    state: LearnerState;
    graph: SkillGraph;
    gameData: Pick<GameData, 'buildings' | 'residents' | 'decor'>;
    island: IslandState;
    /** The Storehouse (which of a workshop's products is scarcer). */
    inventory?: Pick<InventoryState, 'materials'>;
    now: number;
    minutes: number;
    /** A remediation queued in an earlier request (04 §6.4 rule 5): the plan starts with it. */
    remediation?: { skillId: SkillId; misconceptionId: MisconceptionId };
    /** When the measured initial placement completed (`measuredPlacementAt`): week-one verification. */
    placedAt?: number | null;
  },
): IslandPlan {
  const { remediation, gameData, inventory, placedAt, ...rest } = input;
  const caps = workshopCapabilities(gameData, input.island, inventory);
  const plan = engine.planSession(
    { ...rest, workshopsAvailable: caps },
    {
      puzzleDecor: gameData.decor.filter((d) => d.source === 'puzzle').map((d) => d.id),
      ...(remediation ? { remediation } : {}),
      ...(placedAt != null ? { placedAt } : {}),
    },
  );
  const requests = plan.requests
    .map((request) => playableTasks(payAsPlayed(request, routeRequest(request), caps), input.graph))
    .filter((request) => request.tasks.length > 0);
  const [first] = requests;
  const warmup =
    first && playableTasks({ ...first, tasks: [plan.warmup] }, input.graph).tasks.length > 0
      ? plan.warmup
      : null;
  const planned = new Set(
    plan.requests.filter((r) => r.workshopId === practicePier.id).map((r) => r.id),
  );
  const pier = requests.filter((r) => planned.has(r.id)).map((r) => r.id);
  return { requests, warmup, pier };
}

/**
 * Whether a session's next request starts with the plan's warmup: the first request of the
 * session does, and so does every request while the warmup is a lesson. A lesson is the warmup
 * only while the child has attempted nothing (04 §6.1 (e)), and the requests of that plan leave
 * the lesson out because the warmup plays it: left before it was played, it is still owed.
 */
export const warmupDue = (warmup: PlannedTask | null, warmedUp: boolean): warmup is PlannedTask =>
  warmup !== null && (!warmedUp || warmup.mode === 'lesson');

/** The request as it is played: the warmup first. */
export const withWarmup = (request: PlannedRequest, warmup: PlannedTask): PlannedRequest => ({
  ...request,
  tasks: [warmup, ...request.tasks],
});

/** The strand mini-placement rules (`placement/strand.ts`), loaded on demand. */
export type StrandRules = typeof import('@/placement/strand');

export interface StrandStep {
  /** When the child's measured initial placement completed, or null (no strand work then). */
  placedAt: number | null;
  /** The log as the plan sees it (after any settled strand placement). */
  events: AnyEventEnvelope[];
  /** The strand rules, loaded only for a child with a measured initial placement. */
  strands: StrandRules | null;
}

/**
 * What the island needs about strand placements before a plan, reading the log once: for a child
 * without a measured initial placement (a first run, the grade prior only) nothing more happens,
 * no strand rules are loaded and the log is not read again. Otherwise the rules load, and a strand
 * placement left open (a reload) is completed first, from the log as it is after the load (the
 * settle reads it itself, under a guard); the log is read again only when one was completed.
 */
export async function strandStep(
  store: Pick<DataStore, 'events'>,
  childId: string,
  load: () => Promise<StrandRules>,
  settle: (strands: StrandRules) => Promise<boolean>,
): Promise<StrandStep> {
  const events = await store.events();
  const placedAt = measuredPlacementAt(events, childId);
  // After a placement reset the child has no measured placement until the new adventure ends,
  // but a strand check from before the reset may still owe its shell: the settle runs (it
  // recovers that shell from the whole log), and no strand work is offered (#23 review round 2).
  if (placedAt === null && placementReset(events, childId) === null)
    return { placedAt, events, strands: null };
  const strands = await load();
  const settled = await settle(strands);
  return {
    placedAt,
    events: settled ? await store.events() : events,
    strands: placedAt === null ? null : strands,
  };
}

/** A request the planner made for a queued remediation ("Pebbling has an idea!", 04 §6.4 rule 5). */
export const isRemediation = (request: PlannedRequest) => request.narration === 'req.idea';
