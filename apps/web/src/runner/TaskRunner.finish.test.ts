// @vitest-environment node
// `finish()` on the feedback of an item (the child taps Home there): the request ends as "next"
// would end it, through the one decision both share (`moveOn`). One test per branch, each with
// "next" alongside, and the last task's wind-down (the day winds down after a whole request).

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  type AdaptDecision,
  defaultChildSettings,
  type GeneratedItem,
  type ResponseValue,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { browseRequest, pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { childContext } from './childContext';
import { createTaskRunner, type RunnerEngine, type RunnerSession } from './TaskRunner';

const kid = profile(CHILD_K, 'K');
const child = childContext(kid, defaultChildSettings('K'));
const BUDGET = 10 * 60_000;
const wrongAnswer: ResponseValue = { kind: 'skip' };

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

interface Setup {
  /** Planned item tasks in the request. */
  tasks: number;
  /** The session's elapsed time: past the budget, the wind-down is due. */
  elapsedMs?: number;
  /** What `adaptNext` decides on a resolved answer, instead of the engine's own rule. */
  decide?: AdaptDecision;
}

async function start({ tasks, elapsedMs = 0, decide }: Setup) {
  const store = await testEnv().open();
  await store.putProfile(kid);
  const graph = fixtureContent().graph;
  const skill = graph.nodes.find((s) =>
    (graph.skills[s]?.templates ?? []).some((id) => graph.templates[id]?.format === 'number-pad'),
  );
  if (!skill) throw new Error('no number-pad skill in the fixture content');
  const browse = browseRequest(graph, { skillId: skill, templateId: null }, 11);
  const item = browse.tasks.find((t) => t.mode === 'item');
  if (!item) throw new Error('no item to play');
  // `tasks` items of that template, nothing else (no lesson).
  const request = {
    ...browse,
    tasks: Array.from({ length: tasks }, (_, i) => ({ ...item, seed: item.seed + i * 7919 })),
  };
  const items: GeneratedItem[] = [];
  const spied: RunnerEngine = {
    ...engine,
    generateItem: (...args) => {
      const item = engine.generateItem(...args);
      items.push(item);
      return item;
    },
    adaptNext: (input, params) => {
      const own = engine.adaptNext(input, params);
      return decide && own.action !== 'retry' && own.action !== 'show-solution' ? decide : own;
    },
  };
  const session: RunnerSession = {
    sessionId: 'session-1',
    elapsedMs: () => elapsedMs,
    budgetMs: BUDGET,
    windingDown: () => false,
    recordMath: () => {},
    recordItem: () => {},
  };
  const runner = await createTaskRunner({
    residents: [],
    engine: spied,
    store,
    graph,
    child,
    session,
    request,
    hosts: pierPlayable,
  });
  const right = () =>
    runner.submit(engine.itemExampleCorrect(items.at(-1) as GeneratedItem), { latencyMs: 2000 });
  const completed = async () =>
    (await store.events()).filter((e) => e.type === 'request.completed').map((e) => e.payload);
  const types = async () => (await store.events()).map((e) => e.type);
  return { runner, right, completed, types };
}

describe('finish() on the feedback (Home) ends the request as next() would', () => {
  it('an item not resolved yet (a retry is due): child-exit, as before', async () => {
    const { runner, completed } = await start({ tasks: 1 });
    const fb = await runner.submit(wrongAnswer, { latencyMs: 2000 });
    expect(fb.retry).toBe(true);
    expect((await runner.finish()).reason).toBe('child-exit');
    expect(await completed()).toEqual([expect.objectContaining({ endedEarly: true })]);
  });

  it('the last task resolved: complete, and request.completed says it did not end early', async () => {
    const home = await start({ tasks: 1 });
    await home.right();
    expect((await home.runner.finish()).reason).toBe('complete');
    expect(await home.completed()).toEqual([expect.objectContaining({ endedEarly: false })]);
    // Nothing but the answer, the end and its shell (#25) is written: no lesson step, no second end.
    expect(await home.types()).toEqual([
      'request.accepted',
      'attempt',
      'request.completed',
      'goal.progress',
    ]);

    const next = await start({ tasks: 1 });
    await next.right();
    expect(next.runner.next()).toBeNull();
    expect(next.runner.endReason()).toBe('complete');
  });

  it('tasks left, the end decided complete on the answer (a failed probe): complete', async () => {
    const decide: AdaptDecision = { action: 'end-request', reason: 'complete' };
    const home = await start({ tasks: 3, decide });
    await home.right();
    expect((await home.runner.finish()).reason).toBe('complete');
    expect(await home.completed()).toEqual([expect.objectContaining({ endedEarly: false })]);

    const next = await start({ tasks: 3, decide });
    await next.right();
    expect(next.runner.next()).toBeNull();
    expect(next.runner.endReason()).toBe('complete');
  });

  it('tasks left, the wind-down due on the answer: wind-down', async () => {
    const home = await start({ tasks: 3, elapsedMs: BUDGET });
    await home.right();
    expect((await home.runner.finish()).reason).toBe('wind-down');
    expect(await home.completed()).toEqual([expect.objectContaining({ endedEarly: true })]);

    const next = await start({ tasks: 3, elapsedMs: BUDGET });
    await next.right();
    expect(next.runner.next()).toBeNull();
    expect(next.runner.endReason()).toBe('wind-down');
  });

  it('tasks left, nothing decided: child-exit, and nothing more is written', async () => {
    const home = await start({ tasks: 3 });
    await home.right();
    expect((await home.runner.finish()).reason).toBe('child-exit');
    expect(await home.types()).toEqual([
      'request.accepted',
      'attempt',
      'request.completed',
      'goal.progress',
    ]);
    expect(await home.completed()).toEqual([expect.objectContaining({ endedEarly: true })]);

    const next = await start({ tasks: 3 });
    await next.right();
    expect(next.runner.next()).toMatchObject({ kind: 'item' });
    expect(next.runner.endReason()).toBeNull();
  });
});

describe('the wind-down due on the answer that finishes the last task', () => {
  it('the request is complete, by Home and by next()', async () => {
    const home = await start({ tasks: 1, elapsedMs: BUDGET });
    await home.right();
    expect((await home.runner.finish()).reason).toBe('complete');

    const next = await start({ tasks: 1, elapsedMs: BUDGET });
    await next.right();
    expect(next.runner.next()).toBeNull();
    expect(next.runner.endReason()).toBe('complete');
    expect((await next.runner.finish()).reason).toBe('complete');
  });

  it('the day still winds down: the next request in that session ends after its first item', async () => {
    // The wind-down is the session's (its clock and budget), not the request's end reason: a
    // request that starts after a whole one still stops at the first item it finishes.
    const after = await start({ tasks: 3, elapsedMs: BUDGET });
    await after.right();
    expect(after.runner.next()).toBeNull();
    expect(after.runner.endReason()).toBe('wind-down');
  });
});
