// @vitest-environment node
// Start placement again (#23 slice 5) over the real store and the fixture content: the one cut
// line (`placementEvents.ts`), the grade prior and the adventure after it, two tablets in both
// arrival orders, older builds, old logs, a backup, a tombstone, and what the reset never touches
// (the island's folds, unlocks, payments, the welcome).

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  foldCollection,
  foldGoals,
  foldIsland,
  foldLearnerState,
} from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type ChildId,
  type ChildProfile,
  defaultChildSettings,
  type Grade,
  type LearnerState,
  type SkillId,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportBackup, importBackup } from '@/data/backup';
import { ensureGradePlacement } from '@/data/gradePlacement';
import {
  adventurePlacementId,
  countedFamilyEvents,
  countedLearnerEvents,
  hasMeasuredPlacement,
  isGradePrior,
  isMeasuredInitial,
  measuredPlacementAt,
  placementReset,
  sinceReset,
} from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, type TestEnv, testEnv } from '@/data/store.test-support';
import { familyFacts, learnedSkills, loadFamilyLearners } from '@/island/building/familyFacts';
import { firstRunStep } from '@/island/firstRun';
import { parentFacts } from '@/parent/gifts/model';
import { childContext } from '@/runner/childContext';
import { createPlacementRunner, type PlacementRunner } from '@/runner/PlacementRunner';
import { adventureState, type PlacementRun } from './adventure';
import { strandPlacementId } from './strand';

const { graph: contentGraph, gameData } = fixtureContent();
const graph = { ...contentGraph, contentVersion: 'reset-test' };
const DAY = 86_400_000;

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

const kid = (grade: Grade, advanced = false): ChildProfile => ({
  ...profile(CHILD_K, grade),
  advanced,
  skipPlacement: undefined,
});
const ctx = (p: ChildProfile) => childContext(p, defaultChildSettings(p.grade));

async function open(p: ChildProfile, env: TestEnv, name: string): Promise<DataStore> {
  const store = await env.open(name);
  await store.putProfile(p);
  return store;
}

const answering = {
  ...engine,
  checkResponse: () => ({
    correct: true,
    partialCredit: 1,
    misconceptionIds: [],
    feedback: 'fb.ok' as never,
  }),
};

let sessions = 0;
async function startSession(store: DataStore, p: ChildProfile) {
  sessions += 1;
  await store.append(
    'session.started',
    {
      sessionId: `019b0000-5e55-7000-8000-${sessions.toString(16).padStart(12, '0')}`,
      budgetMinutes: 10,
      trigger: 'child',
    },
    { childId: p.id },
  );
}

function runnerFor(store: DataStore, p: ChildProfile, run: PlacementRun): PlacementRunner {
  return createPlacementRunner(
    {
      engine: answering,
      store,
      graph,
      child: ctx(p),
      hosts: () => true,
      session: { sessionId: 's', recordMath: () => {}, recordItem: () => {} },
    },
    run,
  );
}

const today = async (store: DataStore, p: ChildProfile) =>
  adventureState(engine, {
    events: await store.events(),
    graph,
    child: ctx(p),
    restedDay: null,
    now: store.now(),
  });

/** Plays the adventure to its end, a day at a time (every answer right). */
async function finishAdventure(env: TestEnv, store: DataStore, p: ChildProfile) {
  for (let d = 0; d < 5; d += 1) {
    await startSession(store, p);
    const adv = await today(store, p);
    if (adv.status === 'done') return;
    if (!adv.run) throw new Error(`nothing to play: ${adv.status}`);
    const r = runnerFor(store, p, adv.run);
    let run = r.run();
    while (r.current()) run = await r.answer({ kind: 'number', value: 1 }, { latencyMs: 3000 });
    if (run.done !== null) return;
    env.clock.advance(DAY);
  }
  throw new Error('the adventure did not finish');
}

/** A grade 2 child who did the adventure, a day later. */
async function placed(name = 'source') {
  const env = testEnv();
  const p = kid('2', true);
  const store = await open(p, env, name);
  await ensureGradePlacement(engine, store, graph, ctx(p));
  await finishAdventure(env, store, p);
  env.clock.advance(DAY);
  return { env, p, store };
}

async function reset(env: TestEnv, store: DataStore, p: ChildProfile, resetId: string) {
  env.clock.advance(60_000);
  await store.append('placement.reset', { resetId }, { childId: p.id });
}

const full = (events: readonly AnyEventEnvelope[], p: ChildProfile): LearnerState =>
  foldLearnerState(countedLearnerEvents(events, p.id, 'projection'), graph, {
    childId: p.id,
    isK: p.grade === 'K',
  });
const assumed = (s: LearnerState | null | undefined) =>
  Object.entries(s?.skills ?? {})
    .filter(([, st]) => st?.assumed === true)
    .map(([id]) => id)
    .sort();

/** A copy of `e` from another device at another time. */
const copyAt = (e: AnyEventEnvelope, ts: number, n: number): AnyEventEnvelope => ({
  ...e,
  id: `019b0000-ffff-7000-8000-${n.toString(16).padStart(12, '0')}`,
  deviceId: '019b0000-ffff-7000-8000-0000000000e9',
  ts,
});

describe('the cut line', () => {
  it('after a reset the child is where a new child of that grade is, and a new prior is written', async () => {
    const { env, p, store } = await placed();
    expect(hasMeasuredPlacement(await store.events(), p.id)).toBe(true);
    await reset(env, store, p, 'r1');
    const events = await store.events();
    expect(hasMeasuredPlacement(events, p.id)).toBe(false);
    expect(measuredPlacementAt(events, p.id)).toBeNull();
    expect(await ensureGradePlacement(engine, store, graph, ctx(p))).toBe(true);
    // A second call writes nothing: the prior after the reset is for this grade.
    expect(await ensureGradePlacement(engine, store, graph, ctx(p))).toBe(false);
    const fresh = await open(p, env, 'fresh');
    await ensureGradePlacement(engine, fresh, graph, ctx(p));
    const after = await store.skillStates(p.id);
    expect(assumed(after)).toEqual(assumed(await fresh.skillStates(p.id)));
    expect(after?.sessionsSeen).toBe(0);
    expect(after?.placement.inProgress).toBeNull();
    expect(after?.skills).toEqual(full(await store.events(), p).skills);
  });

  it('"Mark as learned" before the reset stays learned after it, through the new prior', async () => {
    const { env, p, store } = await placed();
    const skill = Object.keys(graph.skills).find(
      (s) => graph.skills[s as SkillId]?.grade === '3',
    ) as SkillId;
    await store.append('skill.override', { skillId: skill, to: 'mastered' }, { childId: p.id });
    await reset(env, store, p, 'r1');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    const after = await store.skillStates(p.id);
    expect(after?.skills[skill]?.masteredAt).not.toBeNull();
    expect(after?.skills[skill]?.override).toBe('mastered');
  });

  it('"Mark as learned" after the reset is never backdated into the earlier placement (review round 3)', async () => {
    const { env, p, store } = await placed();
    const skill = Object.keys(graph.skills).find(
      (s) => graph.skills[s as SkillId]?.grade === '3',
    ) as SkillId;
    expect((await store.skillStates(p.id))?.skills[skill]?.masteredAt ?? null).toBeNull();
    await reset(env, store, p, 'r1');
    await store.append('skill.override', { skillId: skill, to: 'mastered' }, { childId: p.id });
    const attempt = (await store.events()).find((e) => e.type === 'attempt') as AnyEventEnvelope & {
      payload: Record<string, unknown>;
    };
    for (let n = 0; n < 8; n += 1) {
      env.clock.advance(DAY);
      await store.append(
        'attempt',
        {
          ...attempt.payload,
          skillId: skill,
          seed: 700 + n,
          correct: false,
          partialCredit: 0,
          context: 'review',
        } as never,
        { childId: p.id },
      );
    }
    const [learner] = await loadFamilyLearners(store, [p]);
    if (!learner) throw new Error('no learner');
    expect(learner.ever).toHaveLength(1);
    expect(learner.ever?.[0]?.skills[skill]?.masteredAt ?? null).toBeNull();
    // Learned only as far as the current picture says: one count for Gifts and the milestones.
    const now = learner.state.skills[skill]?.masteredAt ?? null;
    expect(learnedSkills(learner).has(skill)).toBe(now !== null);
    const island = await store.island();
    expect(parentFacts(island, [learner]).maxMasteredCount).toBe(
      familyFacts(engine, graph, island, [learner], store.now()).maxMasteredCount,
    );
  });

  it('a log without a reset folds exactly as before', async () => {
    const { p, store } = await placed();
    const events = await store.events();
    expect(placementReset(events, p.id)).toBeNull();
    expect(sinceReset(events, p.id)).toEqual(events);
    expect(adventurePlacementId(p.id)).toBe(`adventure:${p.id.toLowerCase()}`);
    expect(strandPlacementId(p.id, 'ADD' as never)).toBe(`strand:${p.id.toLowerCase()}:ADD`);
  });
});

describe('the adventure after a reset', () => {
  it('is offered again with its own id, and its completion is the one that counts', async () => {
    const { env, p, store } = await placed();
    const before = (await store.events()).find(isMeasuredInitial) as AnyEventEnvelope;
    await reset(env, store, p, 'r1');
    await startSession(store, p);
    const adv = await today(store, p);
    expect(adv.status).toBe('invite');
    expect(adv.run?.placementId).toBe(adventurePlacementId(p.id, 'r1'));
    await finishAdventure(env, store, p);
    const events = await store.events();
    const done = events.filter(isMeasuredInitial);
    expect(done).toHaveLength(2);
    expect(measuredPlacementAt(events, p.id)).toBe((done.at(-1) as AnyEventEnvelope).ts);
    expect(measuredPlacementAt(events, p.id)).toBeGreaterThan(before.ts);
    expect((await today(store, p)).status).toBe('done');
    // Its own probes leave the fold once it completed, as the first one's did.
    expect((await store.skillStates(p.id))?.placement.inProgress).toBeNull();
  });

  it('left unfinished, it keeps waiting, the prior carries the plan, and a second tablet resumes it', async () => {
    const { env, p, store } = await placed();
    await reset(env, store, p, 'r1');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    await startSession(store, p);
    const adv = await today(store, p);
    if (!adv.run) throw new Error('no run');
    await runnerFor(store, p, adv.run).answer({ kind: 'number', value: 1 }, { latencyMs: 3000 });
    const events = await store.events();
    expect(hasMeasuredPlacement(events, p.id)).toBe(false);
    expect(countedLearnerEvents(events, p.id, 'projection').filter(isGradePrior)).toHaveLength(1);
    const other = await open(p, env, 'tablet-b');
    await other.ingest(events, { source: 'server' });
    const resumed = await today(other, p);
    expect(resumed.status).not.toBe('invite');
    expect(resumed.run?.placementId).toBe(adventurePlacementId(p.id, 'r1'));
  });

  it('an adventure a tablet kept open across the reset can neither resume nor stand for the new one (review round 1)', async () => {
    const env = testEnv();
    const p = kid('2');
    const store = await open(p, env, 'kept-open');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    await startSession(store, p);
    const first = await today(store, p);
    if (!first.run) throw new Error('no run');
    const old = runnerFor(store, p, first.run);
    await old.answer({ kind: 'number', value: 1 }, { latencyMs: 3000 });
    await reset(env, store, p, 'r1');
    // The old screen goes on after the reset: a probe, then its completion, under the old id.
    let run = old.run();
    if (old.current()) run = await old.answer({ kind: 'number', value: 1 }, { latencyMs: 3000 });
    expect(run.done).toBeNull();
    // A late answer that does not finish it: the cache stays a full fold, nothing in progress
    // (review round 2).
    const midway = await store.events();
    expect((await store.skillStates(p.id))?.placement).toEqual(full(midway, p).placement);
    expect((await store.skillStates(p.id))?.placement.inProgress).toBeNull();
    // Its budget runs out there: the screen writes the completion under the old id.
    await store.append(
      'placement.completed',
      engine.completePlacement(run.done === null ? { ...run, done: 'budget' } : run),
      { childId: p.id },
    );
    const events = await store.events();
    const oldId = adventurePlacementId(p.id);
    expect(
      events.some(
        (e) =>
          e.type === 'placement.completed' &&
          (e.payload as { placementId: string }).placementId === oldId,
      ),
    ).toBe(true);
    expect(hasMeasuredPlacement(events, p.id)).toBe(false);
    expect(measuredPlacementAt(events, p.id)).toBeNull();
    const adv = await today(store, p);
    expect(adv.status).toBe('invite');
    expect(adv.run?.placementId).toBe(adventurePlacementId(p.id, 'r1'));
    expect(
      firstRunStep({
        child: { id: p.id, guide: 'guide-a', avatarMade: true } as never,
        madeHere: false,
        log: { events, island: { name: 'Isle', buildings: {} } },
        gameData,
        boxesDone: false,
        left: false,
      }),
    ).toBe('boxes');
  });

  it('offers the boxes again without the welcome, even to a profile that skips placement', async () => {
    const { env, p, store } = await placed();
    const child = { id: p.id, guide: 'guide-a' as never, avatarMade: true, skipPlacement: true };
    const step = async () =>
      firstRunStep({
        child: child as never,
        madeHere: false,
        log: { events: await store.events(), island: { name: null, buildings: {} } },
        gameData,
        boxesDone: false,
        left: false,
      });
    expect(await step()).toBe('none');
    await reset(env, store, p, 'r1');
    // No naming of the island, even with no name: the child knows it.
    expect(await step()).toBe('boxes');
    await finishAdventure(env, store, p);
    expect(await step()).toBe('none');
  });
});

describe('two tablets, older builds, two resets', () => {
  async function storesInOrders(
    base: readonly AnyEventEnvelope[],
    parts: readonly AnyEventEnvelope[],
    p: ChildProfile,
    env: TestEnv,
  ) {
    const out: { order: number[]; cached: LearnerState | null; all: AnyEventEnvelope[] }[] = [];
    for (const [n, order] of [
      [0, 1, 2],
      [2, 1, 0],
    ].entries()) {
      const s = await open(p, env, `order-${n}-${Math.random()}`);
      await s.ingest(base, { source: 'server' });
      for (const i of order) await s.ingest([parts[i] as AnyEventEnvelope], { source: 'server' });
      out.push({ order, cached: await s.skillStates(p.id), all: await s.events() });
    }
    return out;
  }

  it('an offline tablet’s answers before the reset are out and those after count, in either order', async () => {
    const { env, p, store } = await placed();
    const base = await store.events();
    const attempt = base.filter((e) => e.type === 'attempt').at(-1) as AnyEventEnvelope;
    await reset(env, store, p, 'r1');
    const r = (await store.events()).find((e) => e.type === 'placement.reset') as AnyEventEnvelope;
    const early = copyAt(attempt, r.ts - 1000, 1);
    // An older build ignores the reset: its later answers are real answers after it, and count.
    const late = copyAt(attempt, r.ts + 1000, 2);
    for (const { order, cached, all } of await storesInOrders(base, [r, early, late], p, env)) {
      const kept = sinceReset(all, p.id).map((e) => e.id);
      expect(kept, `order ${order}`).not.toContain(early.id);
      expect(kept, `order ${order}`).toContain(late.id);
      expect(cached?.skills, `order ${order}`).toEqual(full(all, p).skills);
      expect(cached?.placement, `order ${order}`).toEqual(full(all, p).placement);
    }
  });

  it('two resets: the newest cuts, and the prior between them is out, in either order', async () => {
    const { env, p, store } = await placed();
    const base = await store.events();
    await reset(env, store, p, 'r1');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    await reset(env, store, p, 'r2');
    const added = (await store.events()).filter((e) => !base.some((b) => b.id === e.id));
    expect(added.map((e) => e.type)).toEqual([
      'placement.reset',
      'placement.completed',
      'placement.reset',
    ]);
    for (const { order, cached, all } of await storesInOrders(base, added, p, env)) {
      expect(placementReset(all, p.id)?.resetId, `order ${order}`).toBe('r2');
      expect(countedLearnerEvents(all, p.id, 'projection').filter(isGradePrior)).toHaveLength(0);
      expect(cached?.skills, `order ${order}`).toEqual(full(all, p).skills);
      expect(assumed(cached), `order ${order}`).toEqual([]);
    }
  });

  it('a backup restore that carries a reset gives the same picture', async () => {
    const { env, p, store } = await placed();
    await reset(env, store, p, 'r1');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    const file = await exportBackup(store);
    const restored = await open(p, env, 'restored');
    await importBackup(restored, JSON.parse(JSON.stringify(file)));
    expect(placementReset(await restored.events(), p.id)?.resetId).toBe('r1');
    expect((await restored.skillStates(p.id))?.skills).toEqual(
      (await store.skillStates(p.id))?.skills,
    );
  });

  it('a tombstoned child stays empty whether the reset comes before or after the tombstone', async () => {
    const { env, p, store } = await placed();
    await reset(env, store, p, 'r1');
    const events = await store.events();
    const r = events.find((e) => e.type === 'placement.reset') as AnyEventEnvelope;
    const tomb: AnyEventEnvelope = {
      ...r,
      id: '019b0000-ffff-7000-8000-00000000dead',
      childId: null,
      type: 'child.deleted',
      payload: { childId: p.id as ChildId },
    } as AnyEventEnvelope;
    for (const ts of [r.ts - 1, r.ts + 1]) {
      const all = [...events, { ...tomb, ts }];
      expect((full(all, p) as { _deleted?: boolean })._deleted).toBe(true);
    }
  });
});

describe('what a reset never touches', () => {
  it('the island, collection and goals folds are the same with and without the reset', async () => {
    const { env, p, store } = await placed();
    const before = await store.events();
    await reset(env, store, p, 'r1');
    const after = await store.events();
    expect(foldIsland(after, gameData)).toEqual(foldIsland(before, gameData));
    expect(foldCollection(after, gameData)).toEqual(foldCollection(before, gameData));
    expect(foldGoals(after, {})).toEqual(foldGoals(before, {}));
  });

  it('a reset locks nothing again: unlock facts read what was ever reached, and the Gifts page counts the same', async () => {
    const { env, p, store } = await placed();
    const island = await store.island();
    const learnersBefore = await loadFamilyLearners(store, [p]);
    const factsBefore = familyFacts(engine, graph, island, learnersBefore, store.now());
    const reached = assumed(learnersBefore[0]?.state) as SkillId[];
    expect(reached.length).toBeGreaterThan(0);
    await reset(env, store, p, 'r1');
    const learners = await loadFamilyLearners(store, [p]);
    expect(learners[0]?.ever).not.toBeNull();
    // The new picture alone would lock them again.
    const cutOnly = familyFacts(
      engine,
      graph,
      island,
      [{ profile: p, state: learners[0]?.state as LearnerState }],
      store.now(),
    );
    expect(reached.some((s) => !cutOnly.skillAtLeast?.(s, 'practiced'))).toBe(true);
    const facts = familyFacts(engine, graph, island, learners, store.now());
    for (const s of reached) expect(facts.skillAtLeast?.(s, 'practiced'), s).toBe(true);
    expect(facts.maxMasteredCount).toBe(factsBefore.maxMasteredCount);
    expect(parentFacts(island, learners).maxMasteredCount).toBe(facts.maxMasteredCount);
  });

  it('a second reset keeps what the adventure between the two reached (review round 1)', async () => {
    // A real adventure's completion, as the template of two written here.
    const template = (await (await placed('template')).store.events()).find(
      isMeasuredInitial,
    ) as AnyEventEnvelope & { payload: { posterior: Record<string, number>; assumed: string[] } };
    const extra = template.payload.assumed[0] as SkillId;
    expect(extra).toBeDefined();
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env, 'middle');
    const adventure = async (placementId: string, reached: string[]) => {
      env.clock.advance(60_000);
      await store.append(
        'placement.completed',
        {
          ...template.payload,
          placementId,
          posterior: Object.fromEntries(
            Object.keys(template.payload.posterior).map((s) => [
              s,
              reached.includes(s) ? 0.99 : 0.05,
            ]),
          ),
          assumed: reached,
        } as never,
        { childId: p.id },
      );
    };
    // The first adventure reached nothing of `extra`; the one after the first reset reached it.
    await adventure(adventurePlacementId(p.id), []);
    await reset(env, store, p, 'r1');
    await adventure(adventurePlacementId(p.id, 'r1'), [extra]);
    const firstReached: string[] = [];
    const island = await store.island();
    const between = familyFacts(
      engine,
      graph,
      island,
      await loadFamilyLearners(store, [p]),
      store.now(),
    );
    expect(between.skillAtLeast?.(extra, 'practiced')).toBe(true);
    await reset(env, store, p, 'r2');
    const learners = await loadFamilyLearners(store, [p]);
    expect(learners[0]?.ever).toHaveLength(2);
    const facts = familyFacts(engine, graph, island, learners, store.now());
    expect(facts.skillAtLeast?.(extra, 'practiced')).toBe(true);
    for (const s of firstReached)
      expect(facts.skillAtLeast?.(s as SkillId, 'practiced'), s).toBe(true);
    expect(parentFacts(island, learners).maxMasteredCount).toBe(facts.maxMasteredCount);

    // Review round 2: the newest adventure assumes it too, then its reviews go wrong. The
    // projection may demote it; what the earlier placements reached is frozen at their reset.
    await adventure(adventurePlacementId(p.id, 'r2'), [extra]);
    const attempt = (await (await placed('attempts')).store.events()).find(
      (e) => e.type === 'attempt',
    ) as AnyEventEnvelope & { payload: Record<string, unknown> };
    for (let n = 0; n < 8; n += 1) {
      env.clock.advance(DAY);
      await store.append(
        'attempt',
        {
          ...attempt.payload,
          skillId: extra,
          seed: 900 + n,
          correct: false,
          partialCredit: 0,
          context: 'review',
        } as never,
        { childId: p.id },
      );
    }
    const later = await loadFamilyLearners(store, [p]);
    expect(later[0]?.ever).toEqual(learners[0]?.ever);
    const after = familyFacts(engine, graph, island, later, store.now());
    expect(after.skillAtLeast?.(extra, 'practiced')).toBe(true);
  });

  it('a strand checked again after a reset pays once under its own id, however many tablets end it', () => {
    const pay = (requestId: string, n: number): AnyEventEnvelope =>
      ({
        id: `019b0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`,
        familyId: '019a0000-0000-7000-8000-00000000f001',
        childId: CHILD_K,
        deviceId: '019a0000-0000-7000-8000-00000000d001',
        ts: 1000 + n,
        type: 'material.produced',
        v: 1,
        payload: { requestId, workshopId: null, materials: { stone: 2 } },
      }) as unknown as AnyEventEnvelope;
    const old = strandPlacementId(CHILD_K, 'ADD' as never);
    const again = strandPlacementId(CHILD_K, 'ADD' as never, 'r1');
    expect(again).not.toBe(old);
    const events = [pay(old, 1), pay(old, 2), pay(again, 3), pay(again, 4)];
    const paid = countedFamilyEvents(events).map((e) => e.id);
    expect(paid).toEqual([events[0]?.id, events[2]?.id]);
  });
});
