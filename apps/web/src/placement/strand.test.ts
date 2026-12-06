// Per-strand mini-placement (04 §5 incremental placement, Refs #26): the rule for when a strand
// gets one, what it writes, what it pays, and the first-run rules and the cargo it must not touch.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import { foldLearnerState } from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type ChildProfile,
  defaultChildSettings,
  type Grade,
  type PlannedRequest,
  type StrandId,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { countedLearnerEvents, hasMeasuredPlacement } from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, type TestEnv, testEnv } from '@/data/store.test-support';
import { hasSortedBox, isNewcomer } from '@/island/firstRun';
import { strandStep } from '@/island/planRequests';
import { childContext } from '@/runner/childContext';
import { createPlacementRunner } from '@/runner/PlacementRunner';
import { shellOf } from '@/runner/weeklyGoal';
import { adventurePlacementId, adventureState, type PlacementRun } from './adventure';
import { cargoOwed, cargoRule, placementCargo } from './cargo';
import { endStrandPlacement } from './StrandPlacementPlay';
import * as strandRules from './strand';
import {
  findMiniPlacement,
  openStrandPlacements,
  settleStrandPlacements,
  startStrandPlacement,
  stoppedStrandRun,
  strandPlacementId,
  strandToPlace,
} from './strand';

const { graph: contentGraph } = fixtureContent();
const graph = { ...contentGraph, contentVersion: 'strand-test' };
const DAY = 86_400_000;
const CARD = { stone: 2, light: 3 } as const;

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

const kid = (grade: Grade): ChildProfile => ({
  ...profile(CHILD_K, grade),
  skipPlacement: undefined,
});
const ctx = (p: ChildProfile) => childContext(p, defaultChildSettings(p.grade));

const answering = (correct: boolean) => ({
  ...engine,
  checkResponse: () => ({
    correct,
    partialCredit: correct ? 1 : 0,
    misconceptionIds: [],
    feedback: 'fb.ok' as never,
  }),
});

let sessions = 0;
async function startSession(store: DataStore, p: ChildProfile) {
  sessions += 1;
  const id = `019b0000-5e55-7000-8000-${sessions.toString(16).padStart(12, '0')}`;
  await store.append(
    'session.started',
    { sessionId: id, budgetMinutes: 10, trigger: 'child' },
    { childId: p.id },
  );
}

function runnerFor(store: DataStore, p: ChildProfile, run: PlacementRun, correct: boolean) {
  return createPlacementRunner(
    {
      engine: answering(correct),
      store,
      graph,
      child: ctx(p),
      hosts: () => true,
      session: { sessionId: 's', recordMath: () => {}, recordItem: () => {} },
    },
    run,
  );
}

/** Plays `n` items of a run (all of them by default) with every answer right or skipped. */
async function play(
  store: DataStore,
  p: ChildProfile,
  run: PlacementRun,
  correct: boolean,
  n = Number.POSITIVE_INFINITY,
): Promise<PlacementRun> {
  const r = runnerFor(store, p, run, correct);
  let out = r.run();
  for (let i = 0; i < n && r.current(); i++) {
    out = await r.answer(correct ? { kind: 'number', value: 1 } : { kind: 'skip' }, {
      latencyMs: 3000,
    });
  }
  return out;
}

/** A child who has played the whole adventure (every answer right), on store `name`. */
async function placedChild(env: TestEnv, grade: Grade = 'K', name = 'placed') {
  const p = kid(grade);
  const store = await env.open(name);
  await store.putProfile(p);
  await startSession(store, p);
  for (let d = 0; d < 5; d++) {
    const adv = adventureState(engine, {
      events: await store.events(),
      graph,
      child: ctx(p),
      restedDay: null,
      now: store.now(),
    });
    if (adv.status === 'done') break;
    if (adv.status === 'finish' && adv.run) {
      await store.append('placement.completed', engine.completePlacement(adv.run), {
        childId: p.id,
      });
      break;
    }
    if (adv.run) await play(store, p, adv.run, true);
    env.clock.advance(DAY);
    await startSession(store, p);
  }
  expect(hasMeasuredPlacement(await store.events(), p.id)).toBe(true);
  return { p, store };
}

const strandsOf = () =>
  [...new Set(Object.values(graph.skills).map((s) => s.strand))].sort() as StrandId[];

/** A strand the adventure left untouched whose mini-placement has something to ask. */
async function aStrandToPlace(store: DataStore, p: ChildProfile): Promise<StrandId> {
  const events = await store.events();
  const state = await store.skillStates(p.id);
  if (!state) throw new Error('no state');
  for (const strand of strandsOf()) {
    if (!strandToPlace(events, graph, p.id, strand)) continue;
    const run = startStrandPlacement(engine, {
      graph,
      child: ctx(p),
      state,
      strand,
      placementId: strandPlacementId(p.id, strand),
    });
    if (run.done === null) return strand;
  }
  throw new Error('the adventure left no strand to place');
}

async function strandRun(store: DataStore, p: ChildProfile, strand: StrandId) {
  const state = await store.skillStates(p.id);
  if (!state) throw new Error('no state');
  return startStrandPlacement(engine, {
    graph,
    child: ctx(p),
    state,
    strand,
    placementId: strandPlacementId(p.id, strand),
  });
}

const end = (store: DataStore, p: ChildProfile, strand: StrandId) =>
  endStrandPlacement(engine, store, {
    child: p,
    graph,
    strand,
    placementId: strandPlacementId(p.id, strand),
    card: CARD,
    sessionId: 's',
  });

const ofType = (events: AnyEventEnvelope[], type: string) => events.filter((e) => e.type === type);

describe('when a strand gets its mini-placement', () => {
  it('never without a measured initial placement (the grade prior only)', async () => {
    const env = testEnv();
    const p = kid('2');
    const store = await env.open('prior-only');
    await store.putProfile(p);
    for (const strand of strandsOf())
      expect(strandToPlace(await store.events(), graph, p.id, strand)).toBe(false);
  });

  it('a strand the adventure never probed, until anything touches it', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const events = await store.events();
    const skill = Object.keys(graph.skills).find((s) => graph.skills[s]?.strand === strand);
    if (!skill) throw new Error('empty strand');
    const base = events[0] as AnyEventEnvelope;
    const at = (type: string, payload: unknown): AnyEventEnvelope =>
      ({ ...base, id: `019b0000-aaaa-7000-8000-${type.length}`, type, payload }) as never;
    // An ordinary attempt on one of its skills: reached by practice, no mini-placement.
    const practised = at('attempt', { skillId: skill, context: 'practice' });
    expect(strandToPlace([...events, practised], graph, p.id, strand)).toBe(false);
    // A placement attempt alone does not count as practice (its probe does, below).
    const placed = at('attempt', { skillId: skill, context: 'placement' });
    expect(strandToPlace([...events, placed], graph, p.id, strand)).toBe(true);
    const probe = at('placement.probe', { skillId: skill, placementId: 'x' });
    expect(strandToPlace([...events, probe], graph, p.id, strand)).toBe(false);
    const done = at('placement.completed', { strand, placementId: 'strand:x' });
    expect(strandToPlace([...events, done], graph, p.id, strand)).toBe(false);
  });

  it('the plan’s first request with new learning in that strand is the one', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const state = await store.skillStates(p.id);
    if (!state) throw new Error('no state');
    const skill = Object.keys(graph.skills)
      .sort()
      .find((s) => graph.skills[s]?.strand === strand && !state.skills[s]?.assumed) as string;
    const other = Object.keys(graph.skills).find(
      (s) => graph.skills[s]?.strand !== strand && !strandToPlace([], graph, p.id, strand),
    ) as string;
    const request = (id: string, skillId: string): PlannedRequest => ({
      id,
      residentId: 'nib' as never,
      workshopId: 'practice-pier' as never,
      tasks: [{ skillId, templateId: 't' as never, seed: 1, context: 'practice', mode: 'item' }],
      reward: { materials: CARD },
      narration: 'req.x' as never,
      vars: {},
    });
    const found = findMiniPlacement(engine, {
      requests: [request('r1', other), request('r2', skill), request('r3', skill)],
      events: await store.events(),
      graph,
      child: ctx(p),
      state,
    });
    expect(found).toEqual({
      requestId: 'r2',
      strand,
      placementId: strandPlacementId(p.id, strand),
    });
  });
});

describe('what a mini-placement writes and pays', () => {
  it('one transaction per answer under a strand id, at most six items, the card paid once', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const before = await store.events();
    const run = await play(store, p, await strandRun(store, p, strand), true);
    expect(run.done).not.toBeNull();
    expect(run.items).toBeGreaterThanOrEqual(1);
    expect(run.items).toBeLessThanOrEqual(6);
    const added = (await store.events()).slice(before.length);
    const probes = ofType(added, 'placement.probe');
    expect(probes).toHaveLength(run.items);
    expect(ofType(added, 'attempt')).toHaveLength(run.items);
    const completed = ofType(added, 'placement.completed');
    expect(completed).toHaveLength(1);
    expect(completed[0]?.payload).toMatchObject({
      placementId: `strand:${p.id.toLowerCase()}:${strand}`,
      strand,
      items: run.items,
    });
    // The card's materials, whatever the answers; a second end pays nothing.
    expect(await end(store, p, strand)).toEqual(CARD);
    expect(await end(store, p, strand)).toEqual({});
    const paid = ofType(await store.events(), 'material.produced');
    expect(paid.map((e) => e.payload)).toEqual([
      expect.objectContaining({ requestId: strandPlacementId(p.id, strand), materials: CARD }),
    ]);
    // The child helped that Pebbling: one shell in the week's jar, with the payment (#25).
    const shells = ofType(await store.events(), 'goal.progress');
    expect(shells.map((e) => e.payload)).toEqual([
      expect.objectContaining({ requestId: strandPlacementId(p.id, strand), delta: 1 }),
    ]);
    expect(shells[0]?.ts).toBe(paid[0]?.ts);
    expect(strandToPlace(await store.events(), graph, p.id, strand)).toBe(false);
  });

  it('its shell can fill the jar, and says so once (#25)', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const { weekStartOf } = await import('@number-island/shared');
    const { timezone } = await store.familySettings();
    const { weeklyGoal } = await store.childSettings(p.id);
    for (let i = 0; i < Math.min(10, weeklyGoal) - 1; i++)
      await store.append(
        'goal.progress',
        { weekStart: weekStartOf(store.now(), timezone), delta: 1, requestId: `earlier-${i}` },
        { childId: p.id },
      );
    await play(store, p, await strandRun(store, p, strand), true, 1);
    const filled: unknown[] = [];
    const endWith = () =>
      endStrandPlacement(engine, store, {
        child: p,
        graph,
        strand,
        placementId: strandPlacementId(p.id, strand),
        card: CARD,
        sessionId: 's',
        onJarFilled: (jar) => filled.push(jar),
      });
    await endWith();
    await endWith();
    const places = Math.min(10, weeklyGoal);
    expect(filled).toEqual([{ places, shells: places }]);
  });

  it('pays the same for a child who says "I haven’t learned this" to everything', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    await play(store, p, await strandRun(store, p, strand), false);
    expect(await end(store, p, strand)).toEqual(CARD);
  });

  it('left before its first answer it writes nothing and is offered again', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const n = (await store.events()).length;
    expect(await end(store, p, strand)).toEqual({});
    expect(await store.events()).toHaveLength(n);
    expect(ofType(await store.events(), 'goal.progress')).toHaveLength(0);
    expect(strandToPlace(await store.events(), graph, p.id, strand)).toBe(true);
  });

  it('left part-way (Home), it ends with what was answered: one completion, the card paid', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const run = await play(store, p, await strandRun(store, p, strand), true, 1);
    expect(run.done).toBeNull();
    expect(await end(store, p, strand)).toEqual(CARD);
    const done = ofType(await store.events(), 'placement.completed').filter(
      (e) => (e.payload as { placementId: string }).placementId === strandPlacementId(p.id, strand),
    );
    expect(done.map((e) => (e.payload as { items: number }).items)).toEqual([1]);
    expect(strandToPlace(await store.events(), graph, p.id, strand)).toBe(false);
  });

  it('a reload mid-way: the next plan completes it from its probes', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    await play(store, p, await strandRun(store, p, strand), true, 2);
    expect(openStrandPlacements(await store.events(), p.id)).toHaveLength(1);
    expect(await settleStrandPlacements(engine, store, graph, ctx(p))).toBe(true);
    expect(openStrandPlacements(await store.events(), p.id)).toEqual([]);
    const done = ofType(await store.events(), 'placement.completed').at(-1);
    expect(done?.payload).toMatchObject({ strand, items: 2 });
  });

  it('a reload mid-way still earns its shell, once (#25 review round 2)', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const placementId = strandPlacementId(p.id, strand);
    const shells = async () =>
      ofType(await store.events(), 'goal.progress').filter(
        (e) => (e.payload as { requestId: string }).requestId === placementId,
      );
    await play(store, p, await strandRun(store, p, strand), true, 2);
    expect(await settleStrandPlacements(engine, store, graph, ctx(p))).toBe(true);
    const [shell, ...more] = await shells();
    expect(more).toEqual([]);
    const completed = ofType(await store.events(), 'placement.completed').at(-1);
    expect(shell?.ts).toBe(completed?.ts);
    // A second settle, and the child's own end after it (another tablet), add none.
    expect(await settleStrandPlacements(engine, store, graph, ctx(p))).toBe(false);
    expect(await end(store, p, strand)).toEqual(CARD);
    expect(await shells()).toHaveLength(1);
  });

  it('a reload after its last answer (completed, not ended) earns its shell once (#25 review round 3)', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const placementId = strandPlacementId(p.id, strand);
    const shells = async () =>
      ofType(await store.events(), 'goal.progress').filter(
        (e) => (e.payload as { requestId: string }).requestId === placementId,
      );
    // Every item answered: the last answer wrote the completion; the request was never ended.
    await play(store, p, await strandRun(store, p, strand), true);
    expect(openStrandPlacements(await store.events(), p.id)).toEqual([]);
    expect(await shells()).toEqual([]);
    const completed = ofType(await store.events(), 'placement.completed').at(-1);
    env.clock.advance(DAY);
    for (let open = 0; open < 3; open++) await settleStrandPlacements(engine, store, graph, ctx(p));
    const [shell, ...more] = await shells();
    expect(more).toEqual([]);
    // Its week is the week it was completed in, not the day the island opened again.
    const then = { ...store, now: () => completed?.ts ?? 0 };
    expect(shell?.payload).toMatchObject({
      weekStart: (await shellOf(then, p.id, placementId)).goal.weekStart,
    });
    // Ending it later (another visit) pays the card and adds no shell.
    expect(await end(store, p, strand)).toEqual(CARD);
    expect(await shells()).toHaveLength(1);
  });

  it('a placement reset before the next visit still recovers the shell it earned, once (#23 review round 1)', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const placementId = strandPlacementId(p.id, strand);
    const shells = async () =>
      ofType(await store.events(), 'goal.progress').filter(
        (e) => (e.payload as { requestId: string }).requestId === placementId,
      );
    await play(store, p, await strandRun(store, p, strand), true);
    const completed = ofType(await store.events(), 'placement.completed').at(-1);
    env.clock.advance(60_000);
    await store.append('placement.reset', { resetId: 'r1' }, { childId: p.id });
    env.clock.advance(DAY);
    // Through the island's own entry (review round 2): the new adventure has not ended, so the
    // child has no measured placement and no strand work is offered, but the shell is recovered.
    for (let open = 0; open < 3; open++) {
      const step = await strandStep(
        store,
        p.id,
        async () => strandRules,
        (rules) => rules.settleStrandPlacements(engine, store, graph, ctx(p)),
      );
      expect(step.placedAt).toBeNull();
      expect(step.strands).toBeNull();
    }
    const [shell, ...more] = await shells();
    expect(more).toEqual([]);
    const then = { ...store, now: () => completed?.ts ?? 0 };
    expect(shell?.payload).toMatchObject({
      weekStart: (await shellOf(then, p.id, placementId)).goal.weekStart,
    });
  });
});

describe('what a mini-placement never touches (the first run and the cargo)', () => {
  it('the newcomer rule, the measured placement, the sorted boxes and the cargo stay as they were', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const adventure = adventurePlacementId(p.id);
    const rule = cargoRule({ stone: 4, light: 2 } as never, { stone: 4, light: 2 } as never);
    const look = (events: AnyEventEnvelope[]) => ({
      newcomer: isNewcomer(events, p.id),
      measured: hasMeasuredPlacement(events, p.id),
      boxes: hasSortedBox(events, p.id),
      cargo: placementCargo(events, adventure, rule),
      owed: cargoOwed(events, adventure, rule),
    });
    const before = look(await store.events());
    await play(store, p, await strandRun(store, p, strand), false);
    await end(store, p, strand);
    expect(look(await store.events())).toEqual(before);
  });

  it('a child whose only probes are a strand’s sorts no adventure box', () => {
    const e = {
      id: 'e1',
      childId: CHILD_K,
      type: 'placement.probe',
      ts: 1,
      payload: { placementId: strandPlacementId(CHILD_K, 'FRA' as StrandId) },
    } as unknown as AnyEventEnvelope;
    expect(hasSortedBox([e], CHILD_K)).toBe(false);
  });
});

describe('review round 4: a reload, then an answer synced while the strand rules load', () => {
  it('the completion the next plan writes holds both answers', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const id = strandPlacementId(p.id, strand);
    // One answer, then the screen was closed (a reload): the placement is open.
    const run = await play(store, p, await strandRun(store, p, strand), true, 1);
    expect(run.done).toBeNull();
    const step = await strandStep(
      store,
      p.id,
      async () => {
        // Another tablet's second answer to the same run arrives while the rules load.
        const next = await play(store, p, run, true, 1);
        expect(next.items).toBe(2);
        return strandRules;
      },
      (rules) => rules.settleStrandPlacements(engine, store, graph, ctx(p)),
    );
    expect(step.strands).toBe(strandRules);
    const events = await store.events();
    const done = ofType(events, 'placement.completed').filter(
      (e) => (e.payload as { placementId: string }).placementId === id,
    );
    expect(done).toHaveLength(1);
    const state = await store.skillStates(p.id);
    if (!state) throw new Error('no state');
    // The posterior is the replay of both answers.
    const replay = engine.completePlacement(
      stoppedStrandRun(engine, { events, graph, child: ctx(p), state, strand, placementId: id }),
    );
    expect(done[0]?.payload).toMatchObject({ items: 2, posterior: replay.posterior });
  });

  it('an answer that commits after the settle read the log is caught by its guard', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const id = strandPlacementId(p.id, strand);
    const run = await play(store, p, await strandRun(store, p, strand), true, 1);
    let first = true;
    const racing = {
      ...store,
      events: async () => {
        const snapshot = await store.events();
        if (first) {
          first = false;
          await play(store, p, run, true, 1);
        }
        return snapshot;
      },
    } as DataStore;
    expect(await strandRules.settleStrandPlacements(engine, racing, graph, ctx(p))).toBe(true);
    const done = ofType(await store.events(), 'placement.completed').filter(
      (e) => (e.payload as { placementId: string }).placementId === id,
    );
    expect(done.map((e) => (e.payload as { items: number }).items)).toEqual([2]);
  });
});

describe('review round 1', () => {
  it('an answer that commits while the end is being written is in the completion', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env);
    const strand = await aStrandToPlace(store, p);
    const run = await play(store, p, await strandRun(store, p, strand), true, 1);
    expect(run.done).toBeNull();
    // The end reads the log before the second answer commits, and writes after it.
    const r = runnerFor(store, p, run, true);
    let answer: Promise<unknown> | null = null;
    let first = true;
    const racing = {
      ...store,
      events: async () => {
        const snapshot = await store.events();
        if (first) {
          first = false;
          answer = r.answer({ kind: 'number', value: 1 }, { latencyMs: 3000 });
          await answer;
        }
        return snapshot;
      },
    } as DataStore;
    const paid = await endStrandPlacement(engine, racing, {
      child: p,
      graph,
      strand,
      placementId: strandPlacementId(p.id, strand),
      card: CARD,
      sessionId: 's',
    });
    expect(paid).toEqual(CARD);
    const events = await store.events();
    const id = strandPlacementId(p.id, strand);
    const probes = ofType(events, 'placement.probe').filter(
      (e) => (e.payload as { placementId: string }).placementId === id,
    );
    const done = ofType(events, 'placement.completed').filter(
      (e) => (e.payload as { placementId: string }).placementId === id,
    );
    expect(probes).toHaveLength(2);
    expect(done.map((e) => (e.payload as { items: number }).items)).toEqual([2]);
  });

  it('two offline tablets that both end the same mini-placement: the card counts once after sync', async () => {
    const env = testEnv();
    const { p, store: a } = await placedChild(env, 'K', 'tablet-a');
    const strand = await aStrandToPlace(a, p);
    const shared = await a.events();
    const b = await env.open('tablet-b');
    await b.putProfile(p);
    await b.ingest(shared, { source: 'server' });
    const before = await a.inventory();
    for (const s of [a, b]) {
      await play(s, p, await strandRun(s, p, strand), false);
      expect(await end(s, p, strand)).toEqual(CARD);
    }
    const fromA = (await a.events()).slice(shared.length);
    const fromB = (await b.events()).filter((e) => !shared.some((x) => x.id === e.id));
    await a.ingest(fromB, { source: 'server' });
    await b.ingest(fromA, { source: 'server' });
    for (const s of [a, b]) {
      const inv = await s.inventory();
      for (const [m, n] of Object.entries(CARD))
        expect(inv.materials[m as keyof typeof inv.materials], m).toBe(
          (before.materials[m as keyof typeof before.materials] ?? 0) + n,
        );
      const all = await s.events();
      expect(ofType(all, 'material.produced')).toHaveLength(2);
    }
  });

  it('one tablet recovers it, the other ends it minutes later: the jar counts one shell after sync (#25 review round 3)', async () => {
    const env = testEnv();
    const { p, store: a } = await placedChild(env, 'K', 'tablet-a');
    const strand = await aStrandToPlace(a, p);
    const key = p.id.toLowerCase() as keyof Awaited<ReturnType<DataStore['goals']>>['byChild'];
    const progress = async (s: DataStore) => (await s.goals()).byChild[key]?.progress ?? 0;
    // Tablet A: one answer, synced to B.
    await play(a, p, await strandRun(a, p, strand), true, 1);
    const shared = await a.events();
    const b = await env.open('tablet-b');
    await b.putProfile(p);
    await b.ingest(shared, { source: 'server' });
    const before = await progress(a);
    // B opens the child's island: it recovers the open placement, with its shell.
    expect(await settleStrandPlacements(engine, b, graph, ctx(p))).toBe(true);
    // Minutes later A, not having B's writes yet, ends it normally, with its own shell.
    env.clock.advance(5 * 60_000);
    expect(await end(a, p, strand)).toEqual(CARD);
    const fromA = (await a.events()).filter((e) => !shared.some((x) => x.id === e.id));
    const fromB = (await b.events()).filter((e) => !shared.some((x) => x.id === e.id));
    await a.ingest(fromB, { source: 'server' });
    await b.ingest(fromA, { source: 'server' });
    for (const s of [a, b]) {
      expect(ofType(await s.events(), 'goal.progress')).toHaveLength(2);
      expect(await progress(s)).toBe(before + 1);
    }
  });
});

describe('the cache equals a full fold with strand placements', () => {
  it('in any arrival order, with a second tablet’s copy of the completion and a late probe', async () => {
    const env = testEnv();
    const { p, store } = await placedChild(env, 'K', 'source');
    const strand = await aStrandToPlace(store, p);
    const before = (await store.events()).length;
    await play(store, p, await strandRun(store, p, strand), true);
    await end(store, p, strand);
    const events = await store.events();
    const mine = events.slice(before);
    const completion = mine.find((e) => e.type === 'placement.completed') as AnyEventEnvelope;
    const probe = mine.filter((e) => e.type === 'placement.probe').at(-1) as AnyEventEnvelope;
    const copy = {
      ...completion,
      id: '019b0000-ffff-7000-8000-0000000000c2',
      deviceId: '019b0000-ffff-7000-8000-0000000000e9',
      ts: completion.ts + 5,
      payload: { ...completion.payload, items: 1, posterior: {} },
    } as AnyEventEnvelope;
    const late = {
      ...probe,
      id: '019b0000-ffff-7000-8000-0000000000e1',
      deviceId: '019b0000-ffff-7000-8000-0000000000e9',
      ts: completion.ts + 10,
    } as AnyEventEnvelope;
    const parts = [...mine, copy, late];
    const rest = events.slice(0, before);
    const full = (all: AnyEventEnvelope[]) =>
      foldLearnerState(countedLearnerEvents(all, p.id, 'projection'), graph, {
        childId: p.id,
        isK: true,
      });
    const n = parts.length;
    const orders = [
      [...parts.keys()],
      [...parts.keys()].reverse(),
      [...parts.keys()].map((i) => (i * 3) % n),
      [n - 2, n - 1, ...[...parts.keys()].slice(0, n - 2)],
    ].filter((o) => new Set(o).size === n);
    expect(orders.length).toBeGreaterThanOrEqual(3);
    for (const [k, order] of orders.entries()) {
      const s = await env.open(`order-${k}`);
      await s.putProfile(p);
      await s.ingest(rest, { source: 'server' });
      for (const i of order) await s.ingest([parts[i] as AnyEventEnvelope], { source: 'server' });
      const cached = await s.skillStates(p.id);
      const all = await s.events();
      expect(cached?.skills, `order ${order}`).toEqual(full(all).skills);
      expect(cached?.placement, `order ${order}`).toEqual(full(all).placement);
      expect(cached?.placement.inProgress, `order ${order}`).toBeNull();
      // The second tablet's copy does not count: the first completion's posterior stands.
      expect(countedLearnerEvents(all, p.id, 'projection')).not.toContainEqual(copy);
    }
  });
});
