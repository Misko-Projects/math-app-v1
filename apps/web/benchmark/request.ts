// Plays one request, or one short placement, with the app's own runners (`runner/TaskRunner.ts`,
// `runner/PlacementRunner.ts`). They choose the items, judge the answers, show the hints, end the
// request and write what it pays. Only the child's answers and the time they take are simulated.

import type * as EngineModule from '@number-island/engine';
import { learnerModelFor, type Rng } from '@number-island/engine';
import { choiceCount, type ProbeItem, type SimLearner, TIMING } from '@number-island/engine/sim';
import type {
  ChildContext,
  ChildProfile,
  GeneratedItem,
  ItemTemplate,
  PlannedRequest,
  PresentedItem,
  Recipe,
  ResponseValue,
  StrandId,
} from '@number-island/shared';
import { type PlacementRun, probeAnswered } from '@/placement/adventure';
import { endStrandPlacement } from '@/placement/StrandPlacementPlay';
import { startStrandPlacement } from '@/placement/strand';
import { createPlacementRunner } from '@/runner/PlacementRunner';
import type { RemediationQueue } from '@/runner/remediationQueue';
import { requestingResident, residentEngine } from '@/runner/resident';
import {
  createTaskRunner,
  type PierItemTask,
  type PierLessonStep,
  type PierTaskRunner,
  type RequestSummary,
  type RunnerSession,
} from '@/runner/TaskRunner';
import { withDecorGrant } from '@/workshops/decorGrant';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { layParadeStone } from '@/workshops/road-crew/paradeStone';
import { rightResponse, wrongResponse } from './answers';
import type { BenchmarkContent } from './content';
import { BenchmarkError, LIMITS, progressGuard } from './guard';
import type { Counts } from './metrics';
import { ASSUMPTIONS } from './policy';
import type { BenchmarkStore } from './store';

type Engine = typeof EngineModule;

/** The simulated clock: time moves only when something takes time. */
export interface Clock {
  now(): number;
  advance(ms: number): void;
}

export interface PlayingChild {
  profile: ChildProfile;
  context: ChildContext;
  learner: SimLearner;
  /** The child's own choices (cards, breaks, builds). */
  rng: Rng;
  /** Which wrong answer the child gives. */
  slips: Rng;
  /** Items met in the run (template and numbers) and templates met in this session. */
  itemsMet: Set<string>;
  templatesMet: Set<string>;
}

export interface PlaySession extends RunnerSession {
  counts: Counts;
}

export interface World {
  engine: Engine;
  content: BenchmarkContent;
  store: BenchmarkStore;
  clock: Clock;
  remediation: RemediationQueue;
}

function probeOf(world: World, child: PlayingChild, item: GeneratedItem): ProbeItem {
  const choices = choiceCount(item);
  const model = learnerModelFor(world.content.graph, {
    childId: child.context.childId,
    isK: child.context.isK,
  });
  return {
    skillId: item.skillId,
    difficulty: item.difficulty,
    ...(choices !== undefined ? { choices } : {}),
    expectedLatencyMs: model.expectedLatency({ templateId: item.templateId, tier: item.tier }),
  };
}

/** The template an item was made from. */
function templateOf(world: World, item: Pick<GeneratedItem, 'templateId'>): ItemTemplate {
  const found = world.content.graph.templates[item.templateId];
  if (!found) throw new BenchmarkError(`no template ${item.templateId}`);
  return found;
}

function answerOf(
  world: World,
  child: PlayingChild,
  item: GeneratedItem,
  correct: boolean,
): ResponseValue {
  const template = templateOf(world, item);
  if (correct) return rightResponse(item, template);
  const wrong = wrongResponse(item, template, child.slips);
  if (!wrong) throw new BenchmarkError(`no wrong answer found for ${item.templateId}`);
  return wrong;
}

/** The engine as the runner gets it, keeping every whole item (the runner hides the answers). */
function keepItems<E extends Pick<Engine, 'generateItem' | 'generateItemFromParams'>>(engine: E) {
  const made: GeneratedItem[] = [];
  const keep = (item: GeneratedItem) => {
    made.push(item);
    return item;
  };
  return {
    engine: {
      ...engine,
      generateItem: (...a: Parameters<Engine['generateItem']>) => keep(engine.generateItem(...a)),
      generateItemFromParams: (...a: Parameters<Engine['generateItemFromParams']>) =>
        keep(engine.generateItemFromParams(...a)),
    },
    /** The item behind what is on screen. */
    find(templateId: string, widget: unknown): GeneratedItem {
      const shown = JSON.stringify(widget);
      const item = made.findLast(
        (m) => m.templateId === templateId && JSON.stringify(m.widget) === shown,
      );
      if (!item) throw new BenchmarkError(`the item on screen (${templateId}) was never made`);
      return item;
    },
  };
}

export interface PlayedRequest {
  summary: RequestSummary;
  /** The road stone its parade laid, or null. */
  laid: number | null;
}

/** Plays `request` from its first item to its parade, as `useRequestRunner` and the host do. */
export async function playRequest(
  world: World,
  child: PlayingChild,
  session: PlaySession,
  request: PlannedRequest,
): Promise<PlayedRequest> {
  const { content, store, clock } = world;
  const { gameData, graph } = content;
  const { learner } = child;
  const items = keepItems(
    residentEngine(world.engine, requestingResident(gameData.residents, request.residentId)),
  );
  const base = await createTaskRunner({
    engine: items.engine,
    residents: gameData.residents,
    store,
    graph,
    child: child.context,
    request,
    hosts: pierPlayable,
    misconceptions: content.misconceptions,
    queueRemediation: (r) => world.remediation.add(child.profile.id, r),
    session,
  });
  const { runner } = withDecorGrant<RequestSummary, PierTaskRunner>(
    base,
    request.reward.decor ?? [],
    (id) =>
      store.append('collection.unlocked', { kind: 'decor', id }, { childId: child.profile.id }),
  );

  const studied = new Set<string>();
  const lessonStep = (step: PierLessonStep) => {
    if (!studied.has(step.skillId)) {
      studied.add(step.skillId);
      session.counts.lessons += 1;
      learner.study(step.skillId, clock.now(), 'lesson');
    }
    if (!step._turn) {
      clock.advance(ASSUMPTIONS.lessonStepMs);
      return;
    }
    // The child's turn at the end of a faded example: helped by the example itself.
    const item = items.find(step.templateId, step.widget);
    for (;;) {
      const r = learner.respond(probeOf(world, child, item), clock.now(), true);
      clock.advance(r.latencyMs + TIMING.attemptOverheadMs);
      const next = runner.lessonAnswer(answerOf(world, child, item, r.correct), {
        latencyMs: r.latencyMs,
      });
      if (next === 'demo') clock.advance(TIMING.solutionMs);
      if (next !== 'again') return;
    }
  };

  const answerItem = async (task: PierItemTask) => {
    const from = clock.now();
    const item = items.find(task.item.templateId, task.item.widget);
    const helped = task.attemptNo > 1 || task._nudge !== undefined;
    const r = learner.respond(probeOf(world, child, item), clock.now(), helped);
    clock.advance(r.latencyMs);
    if (r.idle) runner.idle();
    const feedback = await runner.submit(answerOf(world, child, item, r.correct), {
      latencyMs: r.latencyMs,
    });
    if (feedback.correct !== r.correct)
      throw new BenchmarkError(`${item.templateId}: the runner judged the answer otherwise`);
    feedback.shown();
    if (task.attemptNo === 1) {
      countItem(child, session.counts, task.item, r.correct);
      learner.retrieve(item.skillId, clock.now(), r.correct);
    }
    clock.advance(TIMING.attemptOverheadMs + (feedback.solution ? TIMING.solutionMs : 0));
    const span = clock.now() - from;
    session.counts.itemMs += span;
    runner.itemTime(span);
    if (feedback.retry) return;
    learner.study(item.skillId, clock.now(), 'item');
    if (runner.breakOffered())
      runner.answerBreak(child.rng.bool(learner.profile.learning.takeBreak));
  };

  const step = progressGuard(`request ${request.id}`, LIMITS.stepsPerRequest, clock.now);
  let played = false;
  for (let task = runner.current(); task; task = runner.next()) {
    step();
    played = true;
    if (task.kind === 'lesson-step') lessonStep(task as PierLessonStep);
    else await answerItem(task);
  }
  if (!played) throw new BenchmarkError(`request ${request.id} has nothing to play`);
  const summary = await runner.finish();
  // Road Crew's parade lays one of the request's stones, for a request that was not left early.
  const laid =
    request.workshopId === 'road-crew' && summary.reason !== 'child-exit'
      ? await layParadeStone(store, child.profile.id, gameData, summary.materials)
      : null;
  return { summary, laid };
}

function countItem(
  child: PlayingChild,
  counts: Counts,
  item: PresentedItem,
  correct: boolean,
): void {
  counts.firstTries += 1;
  if (correct) counts.firstTriesRight += 1;
  if (child.templatesMet.has(item.templateId)) counts.sameTemplate += 1;
  child.templatesMet.add(item.templateId);
  const key = `${item.templateId}:${JSON.stringify(item.params)}`;
  if (child.itemsMet.has(key)) counts.sameItem += 1;
  child.itemsMet.add(key);
}

/**
 * Answers a placement's probes until it has nothing left to ask or the session is over. Returns the
 * run as it stands.
 */
export async function playProbes(
  world: World,
  child: PlayingChild,
  session: PlaySession,
  start: PlacementRun,
  options: { dayOf?: (ts: number) => string } = {},
): Promise<PlacementRun> {
  const { content, store, clock } = world;
  const { learner } = child;
  const items = keepItems(world.engine);
  const runner = createPlacementRunner(
    {
      engine: items.engine,
      store,
      graph: content.graph,
      child: child.context,
      hosts: pierPlayable,
      answered: async (placementId, seed) =>
        probeAnswered(
          await store.db.events.where('type').equals('placement.probe').toArray(),
          placementId,
          seed,
        ),
      session,
      ...options,
    },
    start,
  );
  const step = progressGuard(`placement ${start.placementId}`, LIMITS.stepsPerRequest, clock.now);
  for (let probe = runner.current(); probe; probe = runner.current()) {
    step();
    const item = items.find(probe.item.templateId, probe.item.widget);
    const a = learner.answer(probeOf(world, child, item));
    clock.advance(a.latencyMs);
    if (a.frustrationSignal) runner.idle();
    const response: ResponseValue = a.skipped
      ? { kind: 'skip' }
      : answerOf(world, child, item, a.correct);
    await runner.answer(response, {
      latencyMs: a.latencyMs,
      itemMs: a.latencyMs + TIMING.probeGapMs,
    });
    session.counts.probes += 1;
    learner.retrieve(item.skillId, clock.now(), a.correct && !a.skipped);
    clock.advance(TIMING.probeGapMs);
    if (session.windingDown()) break;
  }
  return runner.run();
}

/** Plays a strand's mini-placement in a request's place; resolves what it paid. */
export async function playStrandCheck(
  world: World,
  child: PlayingChild,
  session: PlaySession,
  request: PlannedRequest,
  strand: StrandId,
  placementId: string,
): Promise<Recipe> {
  const { engine, content, store } = world;
  const state = await store.skillStates(child.profile.id);
  if (!state) throw new BenchmarkError(`no learner state for ${child.profile.id}`);
  const run = startStrandPlacement(engine, {
    graph: content.graph,
    child: child.context,
    state,
    strand,
    placementId,
  });
  if (run.done === null) await playProbes(world, child, session, run);
  return endStrandPlacement(engine, store, {
    child: child.profile,
    graph: content.graph,
    strand,
    placementId,
    card: request.reward.materials,
    sessionId: session.sessionId,
  });
}
