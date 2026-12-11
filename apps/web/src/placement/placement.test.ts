// @vitest-environment node
// The placement adventure's data (04 §5, 05 §10 step 4; Refs #26) over the real store and the
// fixture content: the probe's events in one transaction, the grade prior beside a measured
// placement (one rule, fold order, the switch in the measured placement's own transaction), the
// day rule of mini-sessions, and resuming from the log.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import { foldLearnerState } from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type ChildProfile,
  defaultChildSettings,
  type Grade,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { ensureGradePlacement } from '@/data/gradePlacement';
import { countedLearnerEvents, isGradePrior, isMeasuredInitial } from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, type TestEnv, testEnv } from '@/data/store.test-support';
import { planIslandRequests } from '@/island/planRequests';
import { childContext } from '@/runner/childContext';
import {
  createPlacementRunner,
  DayChanged,
  type PlacementRunner,
  ProbeAnsweredElsewhere,
} from '@/runner/PlacementRunner';
import {
  adventurePlacementId,
  adventureState,
  localDay,
  type PlacementRun,
  probeAnswered,
  replayEvents,
} from './adventure';

const { graph: contentGraph, gameData } = fixtureContent();
const graph = { ...contentGraph, contentVersion: 'placement-test' };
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

async function open(p: ChildProfile, env: TestEnv, name = 'test'): Promise<DataStore> {
  const store = await env.open(name);
  await store.putProfile(p);
  return store;
}

/** Every answer right, or every answer skipped: the engine's check is the only thing replaced. */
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
async function startSession(store: DataStore, p: ChildProfile): Promise<string> {
  sessions += 1;
  const id = `019b0000-5e55-7000-8000-${sessions.toString(16).padStart(12, '0')}`;
  await store.append(
    'session.started',
    { sessionId: id, budgetMinutes: 10, trigger: 'child' },
    { childId: p.id },
  );
  return id;
}

function runnerFor(
  store: DataStore,
  p: ChildProfile,
  run: PlacementRun,
  correct = true,
  sessionId = 's',
): PlacementRunner {
  return createPlacementRunner(
    {
      engine: answering(correct),
      store,
      graph,
      child: ctx(p),
      hosts: () => true,
      session: { sessionId, recordMath: () => {}, recordItem: () => {} },
    },
    run,
  );
}

async function today(store: DataStore, p: ChildProfile, restedDay = null) {
  return adventureState(engine, {
    events: await store.events(),
    graph,
    child: ctx(p),
    restedDay,
    now: store.now(),
  });
}

/** Plays the open mini-session to its end with every answer right (or skipped). */
async function playDay(store: DataStore, p: ChildProfile, correct = true): Promise<PlacementRun> {
  const adv = await today(store, p);
  if (!adv.run) throw new Error(`nothing to play: ${adv.status}`);
  const r = runnerFor(store, p, adv.run, correct);
  let run = r.run();
  while (r.current()) {
    run = await r.answer(correct ? { kind: 'number', value: 1 } : { kind: 'skip' }, {
      latencyMs: 3000,
    });
  }
  return run;
}

const ofType = (events: AnyEventEnvelope[], type: string) => events.filter((e) => e.type === type);

describe('one probe, one transaction', () => {
  it('writes attempt and placement.probe together, and placement.completed with the stopping probe', async () => {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env);
    await startSession(store, p);
    let run: PlacementRun | null = null;
    for (let day = 0; day < 3; day += 1) {
      run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    const events = await store.events();
    const attempts = ofType(events, 'attempt');
    const probes = ofType(events, 'placement.probe');
    expect(attempts.length).toBe(probes.length);
    expect(attempts.every((e) => (e.payload as { context: string }).context === 'placement')).toBe(
      true,
    );
    const done = ofType(events, 'placement.completed').filter((e) => !isGradePrior(e));
    expect(done).toHaveLength(1);
    // Within one probe the attempt comes first, then its probe, then (last) the completion.
    const last = events
      .filter((e) => e.type !== 'session.started')
      .slice(-3)
      .map((e) => e.type);
    expect(last).toEqual(['attempt', 'placement.probe', 'placement.completed']);
    expect(String((done[0]?.payload as { placementId?: string } | undefined)?.placementId)).toMatch(
      /^adventure:/,
    );
  });

  it('a batch with an invalid event writes nothing of it', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    const before = (await store.events()).length;
    await expect(
      store.appendBatch(
        [
          {
            type: 'session.started',
            payload: {
              sessionId: '019b0000-5e55-7000-8000-0000000fffff',
              budgetMinutes: 10,
              trigger: 'child',
            },
          },
          { type: 'placement.probe', payload: { placementId: '' } as never },
        ],
        { childId: p.id },
      ),
    ).rejects.toThrow();
    expect((await store.events()).length).toBe(before);
  });

  it('refuses a second answer to the same probe', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    const adv = await today(store, p);
    const r = runnerFor(store, p, adv.run as PlacementRun);
    const first = r.answer({ kind: 'skip' }, { latencyMs: 3000 });
    await expect(r.answer({ kind: 'skip' }, { latencyMs: 3000 })).rejects.toThrow();
    await first;
    expect(ofType(await store.events(), 'placement.probe')).toHaveLength(1);
  });

  it('counts the probe span as math time, not the latency (04 §7a, #34)', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    const adv = await today(store, p);
    const math: number[] = [];
    const r = createPlacementRunner(
      {
        engine: answering(true),
        store,
        graph,
        child: ctx(p),
        hosts: () => true,
        session: { sessionId: 's', recordMath: (ms) => math.push(ms), recordItem: () => {} },
      },
      adv.run as PlacementRun,
    );
    await r.answer({ kind: 'skip' }, { latencyMs: 3_000, itemMs: 9_400.6 });
    expect(math).toEqual([9_401]);
  });
});

describe('the grade prior beside a measured placement', () => {
  /** A K child (advanced) with the grade prior, then a whole measured placement, all skipped. */
  async function measured(env: TestEnv) {
    const p = kid('K', true);
    const store = await open(p, env);
    await ensureGradePlacement(engine, store, graph, ctx(p));
    const priorAssumed = Object.values((await store.skillStates(p.id))?.skills ?? {}).filter(
      (s) => s.assumed,
    ).length;
    await startSession(store, p);
    for (let day = 0; day < 6; day += 1) {
      const run = await playDay(store, p, false);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    return { p, store, priorAssumed };
  }

  const full = (events: AnyEventEnvelope[], p: ChildProfile) =>
    foldLearnerState(countedLearnerEvents(events, p.id, 'projection'), graph, {
      childId: p.id,
      isK: p.grade === 'K',
    });

  it('the measured posterior replaces the prior: skills the prior assumed are no longer assumed', async () => {
    const env = testEnv();
    const { p, store, priorAssumed } = await measured(env);
    expect(priorAssumed).toBeGreaterThan(0);
    const state = await store.skillStates(p.id);
    const events = await store.events();
    // The incremental path (the projection) and a full fold give the same skill states.
    expect(state?.skills).toEqual(full(events, p).skills);
    // Assumed now is exactly what the measured placement assumed: the prior's extra assumptions
    // (every skill one grade down for an advanced K child) are gone.
    const measuredDone = events.find(
      (e) => e.type === 'placement.completed' && !isGradePrior(e),
    ) as AnyEventEnvelope;
    const assumedNow = Object.entries(state?.skills ?? {})
      .filter(([, s]) => s.assumed)
      .map(([id]) => id)
      .sort();
    expect(assumedNow).toEqual((measuredDone.payload as { assumed: string[] }).assumed);
    expect(assumedNow.length).toBeLessThan(priorAssumed);
  });

  it('a grade prior that arrives later, in either fold order, changes nothing', async () => {
    const env = testEnv();
    const { p, store } = await measured(env);
    const before = await store.skillStates(p.id);
    const events = await store.events();
    const prior = events.find(isGradePrior) as AnyEventEnvelope;
    // Another device's prior for another grade: once written before the measured placement (an
    // early ts, synced late), once after it.
    for (const [n, ts] of [
      [1, (events[0]?.ts ?? 0) - 1],
      [2, store.now() + 1],
    ] as const) {
      await store.ingest(
        [
          {
            ...prior,
            id: `019b0000-ffff-7000-8000-00000000000${n}`,
            ts,
            payload: { ...(prior.payload as object), placementId: `grade-prior:${n}` },
          },
        ],
        { source: 'server' },
      );
      expect((await store.skillStates(p.id))?.skills).toEqual(before?.skills);
    }
    // And no new prior is written, even for a changed grade (only the prior is frozen).
    expect(await ensureGradePlacement(engine, store, graph, ctx(kid('1')))).toBe(false);
  });

  it('a store reopened from the log (the next boot) has the same state', async () => {
    const env = testEnv();
    const { p, store } = await measured(env);
    const before = await store.skillStates(p.id);
    store.close();
    const again = await env.open('test');
    expect((await again.skillStates(p.id))?.skills).toEqual(before?.skills);
  });
});

describe('review R1: paired tablets, midnight, a frustration stop', () => {
  it('two paired tablets that answer the same open box count it once, and the second is refused', async () => {
    const env = testEnv();
    const p = kid('K');
    const a = await open(p, env, 'a');
    await startSession(a, p);
    const start = (await today(a, p)).run as PlacementRun;
    const ra = runnerFor(a, p, start, false);
    await ra.answer({ kind: 'skip' }, { latencyMs: 3000 });
    // Tablet B gets the log, and both show box 2.
    const b = await open(p, env, 'b');
    await b.ingest(await a.events(), { source: 'server' });
    const rb = runnerFor(b, p, (await today(b, p)).run as PlacementRun, false);
    expect(rb.current()?.task.seed).toBe(ra.current()?.task.seed);
    await rb.answer({ kind: 'skip' }, { latencyMs: 3000 });
    // The other tablet already answered it (synced): refused, nothing written.
    await a.ingest(await b.events(), { source: 'server' });
    const guarded = createPlacementRunner(
      {
        engine: answering(false),
        store: a,
        graph,
        child: ctx(p),
        hosts: () => true,
        session: { sessionId: 's', recordMath: () => {}, recordItem: () => {} },
        answered: async (id, seed) => probeAnswered(await a.events(), id, seed),
      },
      ra.run(),
    );
    await expect(guarded.answer({ kind: 'skip' }, { latencyMs: 3000 })).rejects.toBeInstanceOf(
      ProbeAnsweredElsewhere,
    );
    // Even when both answers reached the log (no guard), the replay counts the box once.
    await ra.answer({ kind: 'skip' }, { latencyMs: 3000 });
    await b.ingest(await a.events(), { source: 'server' });
    const events = await b.events();
    expect(ofType(events, 'placement.probe')).toHaveLength(3);
    expect((await today(b, p)).run?.items).toBe(2);
  });

  it("a session that ran past midnight: the morning answers are today's, and today gets one set", async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    env.clock.set(new Date(2026, 11, 1, 20, 0).getTime());
    await startSession(store, p);
    const r = runnerFor(store, p, (await today(store, p)).run as PlacementRun, false);
    await r.answer({ kind: 'skip' }, { latencyMs: 3000 });
    // The tablet sleeps with the box open; the next morning the child answers it.
    env.clock.set(new Date(2026, 11, 2, 8, 0).getTime());
    await r.answer({ kind: 'skip' }, { latencyMs: 3000 });
    // A new app session that morning: the morning answer belongs to today's set.
    env.clock.advance(60_000);
    await startSession(store, p);
    const morning = await today(store, p);
    expect(morning.status).toBe('play');
    expect(morning.run?.session).toMatchObject({ index: 1, items: 1 });
  });

  it('a frustration stop is told before the answer resolves (the beat can be cut by a reload)', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    const stops: PlacementRun[] = [];
    const r = createPlacementRunner(
      {
        engine: answering(false),
        store,
        graph,
        child: ctx(p),
        hosts: () => true,
        session: { sessionId: 's', recordMath: () => {}, recordItem: () => {} },
        onStop: (run) => stops.push(run),
      },
      (await today(store, p)).run as PlacementRun,
    );
    // Two quick wrong answers in a row: a frustration signal on the second (a rapid tap).
    await r.answer({ kind: 'number', value: 0 }, { latencyMs: 3000 });
    expect(stops).toHaveLength(0);
    await r.answer({ kind: 'number', value: 0 }, { latencyMs: 100 });
    expect(stops.map((s) => s.session.ended)).toEqual(['frustration']);
  });
});

describe('review R1 round 1: midnight, two first starts, racing answers', () => {
  const guarded = (store: DataStore, p: ChildProfile, run: PlacementRun, correct = false) =>
    createPlacementRunner(
      {
        engine: answering(correct),
        store,
        graph,
        child: ctx(p),
        hosts: () => true,
        session: { sessionId: 's', recordMath: () => {}, recordItem: () => {} },
        answered: async (id, seed) =>
          probeAnswered(
            await store.db.events.where('type').equals('placement.probe').toArray(),
            id,
            seed,
          ),
        dayOf: localDay,
      },
      run,
    );

  it("an answer given after midnight is not written into yesterday's set; the box comes back today", async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    env.clock.set(new Date(2026, 11, 1, 20, 0).getTime());
    await startSession(store, p);
    const r = guarded(store, p, (await today(store, p)).run as PlacementRun);
    await r.answer({ kind: 'skip' }, { latencyMs: 3000 });
    const box = r.current()?.task.seed;
    env.clock.set(new Date(2026, 11, 2, 8, 0).getTime());
    await expect(r.answer({ kind: 'skip' }, { latencyMs: 3000 })).rejects.toBeInstanceOf(
      DayChanged,
    );
    expect(ofType(await store.events(), 'placement.probe')).toHaveLength(1);
    // Rebuilt from the log: today's set, and the same box.
    const morning = await today(store, p);
    expect(morning.run?.session).toMatchObject({ index: 1, items: 0 });
    const again = guarded(store, p, morning.run as PlacementRun);
    expect(again.current()?.task.seed).toBe(box);
  });

  it('two tablets that both start the adventure start the same placement', async () => {
    const env = testEnv();
    const p = kid('K');
    const a = await open(p, env, 'a');
    const b = await open(p, env, 'b');
    const ra = (await today(a, p)).run as PlacementRun;
    const rb = (await today(b, p)).run as PlacementRun;
    expect(ra.placementId).toBe(adventurePlacementId(p.id));
    expect(rb.placementId).toBe(ra.placementId);
  });

  it('of two measured placements that completed apart, only the first counts', async () => {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env);
    await startSession(store, p);
    for (let d = 0; d < 3; d += 1) {
      const run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    const events = await store.events();
    const done = events.find(isMeasuredInitial) as AnyEventEnvelope;
    // Another tablet's completion, later, that assumed nothing.
    await store.ingest(
      [
        {
          ...done,
          id: '019b0000-ffff-7000-8000-0000000000c2',
          ts: store.now() + 1,
          payload: { ...(done.payload as object), assumed: [], posterior: {} },
        },
      ],
      { source: 'server' },
    );
    const counted = countedLearnerEvents(await store.events(), p.id, 'projection');
    expect(counted.filter(isMeasuredInitial).map((e) => e.id)).toEqual([done.id]);
    const state = await store.skillStates(p.id);
    expect(Object.values(state?.skills ?? {}).some((s) => s.assumed)).toBe(true);
  });

  it('two tabs answering one box at once: only the first is written', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    const run = (await today(store, p)).run as PlacementRun;
    const one = guarded(store, p, run);
    const two = guarded(store, p, run);
    const results = await Promise.allSettled([
      one.answer({ kind: 'skip' }, { latencyMs: 3000 }),
      two.answer({ kind: 'skip' }, { latencyMs: 3000 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const refused = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(refused.reason).toBeInstanceOf(ProbeAnsweredElsewhere);
    expect(ofType(await store.events(), 'placement.probe')).toHaveLength(1);
    expect(ofType(await store.events(), 'attempt')).toHaveLength(1);
  });

  it('after an offline fork both tablets go on: each box counts once, and new answers are kept', async () => {
    const env = testEnv();
    const p = kid('K');
    const a = await open(p, env, 'a');
    await startSession(a, p);
    const shared = (await today(a, p)).run as PlacementRun;
    const b = await open(p, env, 'b');
    await b.ingest(await a.events(), { source: 'server' });
    // A answers box 1 and stops; B, offline, answers boxes 1 and 2.
    await guarded(a, p, shared).answer({ kind: 'skip' }, { latencyMs: 3000 });
    env.clock.advance(1000);
    const rb = guarded(b, p, (await today(b, p)).run as PlacementRun);
    await rb.answer({ kind: 'skip' }, { latencyMs: 3000 });
    await rb.answer({ kind: 'skip' }, { latencyMs: 3000 });
    await a.ingest(await b.events(), { source: 'server' });
    await b.ingest(await a.events(), { source: 'server' });
    // Rebuilt on B: boxes 1 and 2 are sorted (A's box 1, B's box 2), and B answers box 3.
    const onB = (await today(b, p)).run as PlacementRun;
    expect(onB.items).toBe(2);
    await guarded(b, p, onB).answer({ kind: 'skip' }, { latencyMs: 3000 });
    await a.ingest(await b.events(), { source: 'server' });
    expect((await today(a, p)).run?.items).toBe(3);
    expect((await today(b, p)).run?.items).toBe(3);
  });

  it("a completed placement stays closed when another tablet's later probes arrive", async () => {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env);
    await startSession(store, p);
    for (let d = 0; d < 3; d += 1) {
      const run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    const events = await store.events();
    const done = events.find(isMeasuredInitial) as AnyEventEnvelope;
    const probe = events.filter((e) => e.type === 'placement.probe').at(-1) as AnyEventEnvelope;
    const before = await store.skillStates(p.id);
    expect(before?.placement.inProgress).toBeNull();
    await store.ingest(
      [
        { ...probe, id: '019b0000-ffff-7000-8000-0000000000d1', ts: store.now() + 1 },
        {
          ...done,
          id: '019b0000-ffff-7000-8000-0000000000d2',
          ts: store.now() + 2,
          payload: { ...(done.payload as object), assumed: [], posterior: {} },
        },
      ],
      { source: 'server' },
    );
    const after = await store.skillStates(p.id);
    expect(after?.placement.inProgress).toBeNull();
    expect(after?.skills).toEqual(before?.skills);
    store.close();
    const again = await env.open('test');
    expect((await again.skillStates(p.id))?.placement.inProgress).toBeNull();
  });

  it('every event of an answer carries one timestamp, the one the day is checked on', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    await guarded(store, p, (await today(store, p)).run as PlacementRun).answer(
      { kind: 'skip' },
      { latencyMs: 3000 },
    );
    const written = (await store.events()).filter(
      (e) => e.type === 'attempt' || e.type === 'placement.probe',
    );
    expect(new Set(written.map((e) => e.ts)).size).toBe(1);
  });
});

describe('review round 3: the cache always equals a full fold', () => {
  /** A finished grade 2 placement's log, and a late probe from a second device. */
  async function finished() {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env, 'source');
    await ensureGradePlacement(engine, store, graph, ctx(p));
    await startSession(store, p);
    for (let d = 0; d < 3; d += 1) {
      const run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    const events = await store.events();
    const probe = events.filter((e) => e.type === 'placement.probe').at(-1) as AnyEventEnvelope;
    const late = {
      ...probe,
      id: '019b0000-ffff-7000-8000-0000000000e1',
      deviceId: '019b0000-ffff-7000-8000-0000000000e9',
      ts: store.now() + 10,
    };
    return { env, p, events, late };
  }

  const full = (events: AnyEventEnvelope[], p: ChildProfile) =>
    foldLearnerState(countedLearnerEvents(events, p.id, 'projection'), graph, {
      childId: p.id,
      isK: false,
    });

  it('a late probe synced alone keeps the placement closed', async () => {
    const { env, p, events, late } = await finished();
    const store = await open(p, env, 'late-alone');
    await store.ingest(events, { source: 'server' });
    await store.ingest([late], { source: 'server' });
    const cached = await store.skillStates(p.id);
    expect(cached?.placement.inProgress).toBeNull();
    const all = await store.events();
    expect(cached?.skills).toEqual(full(all, p).skills);
    expect(cached?.placement).toEqual(full(all, p).placement);
  });

  it('placement events in any arrival order end with the cache equal to a full fold', async () => {
    const { env, p, events, late } = await finished();
    const prior = events.find(isGradePrior) as AnyEventEnvelope;
    const done = events.find(isMeasuredInitial) as AnyEventEnvelope;
    const probes = events.filter((e) => e.type === 'placement.probe').slice(-2);
    const rest = events.filter((e) => ![prior, done, ...probes].includes(e));
    const parts = [prior, ...probes, done, late];
    const orders = [
      [0, 1, 2, 3, 4],
      [4, 3, 2, 1, 0],
      [3, 4, 0, 1, 2],
      [4, 0, 3, 2, 1],
      [1, 3, 4, 2, 0],
    ];
    for (const [n, order] of orders.entries()) {
      const store = await open(p, env, `order-${n}`);
      await store.ingest(rest, { source: 'server' });
      for (const i of order)
        await store.ingest([parts[i] as AnyEventEnvelope], { source: 'server' });
      const cached = await store.skillStates(p.id);
      const all = await store.events();
      expect(cached?.skills, `order ${order}`).toEqual(full(all, p).skills);
      expect(cached?.placement, `order ${order}`).toEqual(full(all, p).placement);
      expect(cached?.placement.inProgress, `order ${order}`).toBeNull();
    }
  });

  it('every event of a batch carries the one timestamp the guard checked, even as the clock moves', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    let checked = -1;
    const written = await store.appendBatch(
      [
        {
          type: 'session.started',
          payload: {
            sessionId: '019b0000-5e55-7000-8000-0000000aaaa1',
            budgetMinutes: 10,
            trigger: 'child',
          },
        },
        {
          type: 'session.started',
          payload: {
            sessionId: '019b0000-5e55-7000-8000-0000000aaaa2',
            budgetMinutes: 10,
            trigger: 'child',
          },
        },
      ],
      {
        childId: p.id,
        guard: async (ts) => {
          checked = ts;
          // Midnight passes while the batch is being written.
          env.clock.advance(DAY);
        },
      },
    );
    expect(written.map((e) => e.ts)).toEqual([checked, checked]);
  });
});

describe('days and resuming', () => {
  it('one mini-session a local day: the same day carries on, the next day opens the next one', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    expect((await today(store, p)).status).toBe('invite');
    // Three answers, then the child leaves; a second session the same day.
    const r = runnerFor(store, p, (await today(store, p)).run as PlacementRun, false);
    for (let i = 0; i < 3; i += 1) await r.answer({ kind: 'skip' }, { latencyMs: 3000 });
    env.clock.advance(60_000);
    await startSession(store, p);
    const same = await today(store, p);
    expect(same.status).toBe('play');
    expect(same.run?.session).toMatchObject({ index: 0, items: 3 });
    // The rest of today's boxes, then the day is over.
    const end = await playDay(store, p, false);
    expect(end.session.ended).toBe('budget');
    expect((await today(store, p)).status).toBe('rested');
    env.clock.advance(60_000);
    await startSession(store, p);
    expect((await today(store, p)).status).toBe('rested');
    // The next day: the next mini-session, rebuilt from the log alone.
    env.clock.advance(DAY);
    await startSession(store, p);
    const next = await today(store, p);
    expect(next.status).toBe('play');
    expect(next.run?.session).toMatchObject({ index: 1, items: 0 });
    expect(next.run?.items).toBe(12);
  });

  it('a frustration stop noted on this device rests the day', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    const adv = await today(store, p);
    const day = localDay(store.now());
    const rested = await adventureState(engine, {
      events: await store.events(),
      graph,
      child: ctx(p),
      restedDay: { placementId: adv.run?.placementId ?? '', day },
      now: store.now(),
    });
    // No run is in progress yet: the note is for nothing.
    expect(rested.status).toBe('invite');
  });

  it('only the first session.started of a day reaches the replay', async () => {
    const env = testEnv();
    const p = kid('K');
    const store = await open(p, env);
    await startSession(store, p);
    env.clock.advance(1000);
    await startSession(store, p);
    env.clock.advance(DAY);
    await startSession(store, p);
    const picked = replayEvents(await store.events(), p.id, 'adventure:x');
    expect(picked.map((e) => e.type)).toEqual(['session.started', 'session.started']);
  });

  it('journey 3: grade 2 above grade, all right: grade-3 skills assumed, then verified on the island', async () => {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env);
    await ensureGradePlacement(engine, store, graph, ctx(p));
    await startSession(store, p);
    for (let d = 0; d < 3; d += 1) {
      const run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    const state = await store.skillStates(p.id);
    if (!state) throw new Error('no learner state');
    const assumed3 = Object.entries(state.skills)
      .filter(([id, st]) => st.assumed && graph.skills[id]?.grade === '3')
      .map(([id]) => id);
    expect(assumed3.length).toBeGreaterThan(10);
    // Week-one verification (04 §5): within 1–3 days the island asks review items of assumed
    // grade-3 skills.
    const island = await store.island();
    const inventory = await store.inventory();
    const { requests } = planIslandRequests(engine, {
      child: ctx(p),
      state,
      graph,
      gameData,
      island,
      inventory,
      now: store.now() + 2 * DAY,
      minutes: 15,
    });
    const reviewed = requests.flatMap((r) => r.tasks).filter((t) => assumed3.includes(t.skillId));
    expect(reviewed.length).toBeGreaterThan(0);
  });

  it('a child with a measured placement is never invited again', async () => {
    const env = testEnv();
    const p = kid('2', true);
    const store = await open(p, env);
    await startSession(store, p);
    for (let d = 0; d < 3; d += 1) {
      const run = await playDay(store, p, true);
      if (run.done !== null) break;
      env.clock.advance(DAY);
      await startSession(store, p);
    }
    expect((await today(store, p)).status).toBe('done');
  });
});
