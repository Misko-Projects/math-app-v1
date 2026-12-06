// @vitest-environment node
// A turn of the weekly event through the TaskRunner (#25 slice 3): every resolved item is one
// `festival.item`, right or not (it cannot be failed); nothing else is written for the turn (no
// acceptance, completion, shells or materials); one child alone can finish the event; and the
// family finishing it meanwhile ends the turn kindly at the next item boundary.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import { FESTIVAL_ITEMS } from '@number-island/engine/shell';
import {
  defaultChildSettings,
  type EventPayloads,
  type GeneratedItem,
  type PlannedRequest,
  type ResponseValue,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { settleFestival } from '@/festival/settle';
import { pierPlayable, planPierRequest } from '@/workshops/practice-pier/pierRequest';
import { childContext } from './childContext';
import { createTaskRunner, type RunnerEngine, type RunnerSession } from './TaskRunner';

const kid = profile(CHILD_K, 'K');
const child = childContext(kid, defaultChildSettings('K'));
const { gameData, graph } = fixtureContent();
const DAY = 86_400_000;
const wrong: ResponseValue = { kind: 'skip' };

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

function spiedEngine() {
  const items: GeneratedItem[] = [];
  const spied: RunnerEngine = {
    ...engine,
    generateItem: (...args) => {
      const item = engine.generateItem(...args);
      items.push(item);
      return item;
    },
  };
  return { engine: spied, last: () => items.at(-1) as GeneratedItem };
}

const session: RunnerSession = {
  sessionId: 'session-1',
  elapsedMs: () => 0,
  budgetMs: 10 * 60_000,
  windingDown: () => false,
  recordMath: () => {},
  recordItem: () => {},
};

/** A family whose first event is on: the days of play, then the start. */
async function eventOn() {
  const env = testEnv();
  const store = await env.open();
  await store.putProfile(kid);
  const first = gameData.festivals[0];
  if (!first) throw new Error('the game data has festivals');
  for (let d = 0; d < first.everyDaysOfPlay; d++) {
    await store.append(
      'session.started',
      { sessionId: `s-${d}`, budgetMinutes: 20, trigger: 'child' },
      { childId: CHILD_K },
    );
    env.clock.advance(DAY);
  }
  expect(await settleFestival(store, gameData)).toMatchObject({ kind: 'start' });
  return { store, festival: first };
}

/** One turn's request, as FestivalTurn plans it. */
async function turnRequest(store: DataStore, id: string, count: number): Promise<PlannedRequest> {
  const state = await store.skillStates(CHILD_K);
  if (!state) throw new Error('no learner state');
  const pier = planPierRequest(engine, {
    child,
    state,
    graph,
    island: await store.island(),
    now: store.now(),
    minutes: 10,
  });
  const tasks = engine.planEventItems(
    {
      requests: pier ? [pier] : [],
      state,
      graph,
      key: id,
      playable: (t) => {
        const tpl = graph.templates[t.templateId];
        return tpl !== undefined && pierPlayable(tpl);
      },
    },
    count,
  );
  return {
    id,
    residentId: 'guide',
    workshopId: 'practice-pier',
    tasks,
    reward: { materials: {} },
    narration: 'ui.festival.together',
    vars: {},
  };
}

async function turn(
  store: DataStore,
  festivalId: string,
  id: string,
  count: number,
  stillOn = () => true,
) {
  const request = await turnRequest(store, id, count);
  const { engine: spied, last } = spiedEngine();
  const runner = await createTaskRunner({
    residents: [],
    engine: spied,
    store,
    graph,
    child,
    session,
    request,
    hosts: pierPlayable,
    event: { festivalId, occurrence: 1, turnId: id, stillOn },
  });
  return { runner, last, request };
}

const typesOf = async (store: DataStore) => new Set((await store.events()).map((e) => e.type));

describe('a turn of the weekly event', () => {
  it('cannot be failed: an all-wrong turn still gives every item to the family, and writes nothing else', async () => {
    const { store, festival } = await eventOn();
    const before = (await store.events()).length;
    const { runner } = await turn(store, festival.id, 't1', 5);
    // Wrong every time: a second wrong resolves the item and moves on (the retry is `next`).
    for (let task = runner.current(); task; task = runner.next())
      await runner.submit(wrong, { latencyMs: 1000 });
    // The app's frustration rule may end the turn early (kindly); what was played still counts.
    const done = runner.progress().done;
    expect(done).toBeGreaterThanOrEqual(1);
    expect(['complete', 'frustration']).toContain(runner.endReason());
    const summary = await runner.finish();
    expect(summary).toMatchObject({
      items: done,
      firstTryCorrect: 0,
      materials: {},
      jarFilled: null,
    });

    const written = (await store.events()).slice(before);
    const items = written.filter((e) => e.type === 'festival.item');
    expect(items.map((e) => (e.payload as EventPayloads['festival.item']).itemId)).toEqual(
      Array.from({ length: done }, (_, i) => `t1:${i}`),
    );
    expect(new Set(written.map((e) => e.type))).toEqual(new Set(['attempt', 'festival.item']));
    const types = await typesOf(store);
    for (const t of ['request.accepted', 'request.completed', 'material.produced'] as const)
      expect(types.has(t)).toBe(false);
    expect((await store.island()).festival.active?.done).toEqual(Array(done).fill(CHILD_K));
  });

  it('one child alone finishes the event in two turns; the reward lands once', async () => {
    const { store, festival } = await eventOn();
    for (const id of ['a', 'b']) {
      const { runner, last } = await turn(store, festival.id, id, 5);
      for (let task = runner.current(); task; task = runner.next())
        await runner.submit(engine.itemExampleCorrect(last()), { latencyMs: 1000 });
      await runner.finish();
      await settleFestival(store, gameData);
    }
    const island = await store.island();
    expect(island.festival).toMatchObject({ active: null, completed: 1 });
    const done = (await store.events()).filter((e) => e.type === 'festival.completed');
    expect(done).toHaveLength(1);
    expect((await store.events()).filter((e) => e.type === 'festival.item')).toHaveLength(
      FESTIVAL_ITEMS,
    );
  });

  it('ends kindly at the next item boundary when the family finished the event meanwhile', async () => {
    const { store, festival } = await eventOn();
    let on = true;
    const { runner, last } = await turn(store, festival.id, 'x', 5, () => on);
    const task = runner.current();
    expect(task?.kind).toBe('item');
    await runner.submit(engine.itemExampleCorrect(last()), { latencyMs: 1000 });
    on = false; // another tablet's tenth item arrived
    expect(runner.next()).toBeNull();
    expect(runner.endReason()).toBe('complete');
    const summary = await runner.finish();
    expect(summary).toMatchObject({ items: 1, reason: 'complete' });
    expect((await store.events()).filter((e) => e.type === 'festival.item')).toHaveLength(1);
  });

  it('plays the items it planned, never more: adaptation inserts nothing into a turn', async () => {
    const { store, festival } = await eventOn();
    const request = await turnRequest(store, 'f', 3);
    const planned = request.tasks.length;
    const extra = request.tasks[0];
    if (!extra) throw new Error('a turn has items');
    const { engine: spied, last } = spiedEngine();
    // After every answer the engine asks for a confidence item, then for a remedial one.
    let calls = 0;
    const adapting: RunnerEngine = {
      ...spied,
      adaptNext: (...args) => {
        const real = spied.adaptNext(...args);
        if (real.action !== 'continue') return real;
        calls += 1;
        return calls % 2 === 1
          ? { ...real, action: 'confidence-then-offer-break', insert: [extra] }
          : { ...real, insert: [extra] };
      },
    };
    const runner = await createTaskRunner({
      residents: [],
      engine: adapting,
      store,
      graph,
      child,
      session,
      request,
      hosts: pierPlayable,
      event: { festivalId: festival.id, occurrence: 1, turnId: 'f', stillOn: () => true },
    });
    for (let task = runner.current(); task; task = runner.next()) {
      await runner.submit(engine.itemExampleCorrect(last()), { latencyMs: 3000 });
      if (runner.breakOffered()) runner.answerBreak(false);
    }
    expect(calls).toBeGreaterThan(0);
    expect(request.tasks).toHaveLength(planned);
    await runner.finish();
    expect((await store.events()).filter((e) => e.type === 'festival.item')).toHaveLength(planned);
  });

  it('shows no question when the family finished the event while the turn was loading', async () => {
    const { store, festival } = await eventOn();
    const before = (await store.events()).length;
    const { runner } = await turn(store, festival.id, 'late', 2, () => false);
    expect(runner.current()).toBeNull();
    expect(runner.endReason()).toBe('complete');
    await runner.finish();
    expect((await store.events()).length).toBe(before);
  });
});
