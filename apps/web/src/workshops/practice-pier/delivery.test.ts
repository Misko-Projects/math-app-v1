// @vitest-environment node
// What the Pier shows as delivered is what the request's end wrote (#364): the real TaskRunner
// plays a request, and every amount shown is compared with the committed `material.produced`.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  type DecorId,
  defaultChildSettings,
  type GeneratedItem,
  type Recipe,
  type ResponseValue,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { writeOnceGone, writesSettled } from '@/app/moduleReload';
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { childContext } from '@/runner/childContext';
import { createTaskRunner, type RunnerEngine, type RunnerSession } from '@/runner/TaskRunner';
import { withDecorGrant } from '../decorGrant';
import { deliveryLine, deliveryOf } from './delivery';
import { browseRequest, pierPlayable } from './pierRequest';

const kid = profile(CHILD_K, 'K');
const child = childContext(kid, defaultChildSettings('K'));
const BUDGET = 10 * 60_000;
const WRONG: ResponseValue = { kind: 'skip' };

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

async function start(
  tasks: number,
  materials: Recipe,
  {
    decor = [],
    elapsedMs = 0,
    breakAfterOne = false,
  }: { decor?: string[]; elapsedMs?: number; breakAfterOne?: boolean } = {},
) {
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
  const request = {
    ...browse,
    tasks: Array.from({ length: tasks }, (_, i) => ({ ...item, seed: item.seed + i * 7919 })),
    reward: { materials, decor: decor as DecorId[] },
  };
  const items: GeneratedItem[] = [];
  const spied: RunnerEngine = {
    ...engine,
    generateItem: (...args) => {
      const made = engine.generateItem(...args);
      items.push(made);
      return made;
    },
    // Every task is played: the adaptive rules neither shorten nor lengthen the request here.
    adaptNext: (input, params) => {
      const own = engine.adaptNext(input, params);
      if (own.action === 'retry' || own.action === 'show-solution') return own;
      return breakAfterOne
        ? { action: 'end-request', reason: 'frustration' }
        : { action: 'continue' };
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
  const base = await createTaskRunner({
    residents: [],
    engine: spied,
    store,
    graph,
    child,
    session,
    request,
    hosts: pierPlayable,
  });
  const granted: string[] = [];
  const { runner } = withDecorGrant(base, request.reward.decor, async (id) => {
    granted.push(id);
  });
  const right = () =>
    runner.submit(engine.itemExampleCorrect(items.at(-1) as GeneratedItem), { latencyMs: 2000 });
  const wrong = () => runner.submit(WRONG, { latencyMs: 2000 });
  /** Plays the tasks: `r` right, `t` wrong and then right, `x` wrong twice (the solution shown). */
  const play = async (how: string) => {
    for (const h of how) {
      if (h !== 'r') {
        (await wrong()).shown();
        runner.next();
      }
      (await (h === 'x' ? wrong() : right())).shown();
      runner.next();
    }
  };
  const committed = async () =>
    (await store.events())
      .filter((e) => e.type === 'material.produced')
      .map((e) => (e.payload as { materials: Recipe }).materials);
  const ended = async () => deliveryOf(await runner.finish(), request.reward.decor);
  return { runner, play, committed, ended, granted };
}

/** What a delivery shows, as the event writes it. */
const asRecipe = (goods: readonly { id: string; n: number }[]) =>
  Object.fromEntries(goods.map((g) => [g.id, g.n]));

describe('the goods shown are the goods the request wrote', () => {
  it.each<[string, string, Recipe, Recipe]>([
    ['full: every task right', 'rrr', { plank: 3 }, { plank: 3 }],
    ['retry: right on the second try pays the same', 'rtr', { plank: 3 }, { plank: 3 }],
    ['partial: a task that was shown pays nothing', 'rxr', { plank: 3 }, { plank: 2 }],
    ['capped: more right answers than the reward', 'rrrr', { plank: 2 }, { plank: 2 }],
    ['two products, dealt in turn', 'rrr', { glass: 2, beam: 2 }, { glass: 2, beam: 1 }],
  ])('%s', async (_, how, reward, want) => {
    const game = await start(how.length, reward);
    await game.play(how);
    // Nothing is written, so nothing may be shown as made, until the request ends.
    expect(await game.committed()).toEqual([]);
    const shown = await game.ended();
    expect(asRecipe(shown.goods)).toEqual(want);
    expect(await game.committed()).toEqual([want]);
  });

  it('zero: nothing right, nothing written, nothing shown, and no Storehouse in the line', async () => {
    const game = await start(2, { plank: 2 });
    await game.play('xx');
    const shown = await game.ended();
    expect(shown).toEqual({ goods: [], decor: [] });
    expect(await game.committed()).toEqual([]);
    expect(deliveryLine(shown)).toBe('ui.pier.done');
  });

  it('early exit: what was earned is kept, and the promised decor is not shown', async () => {
    const game = await start(3, { plank: 3 }, { decor: ['telescope'] });
    await game.play('r');
    expect(await game.ended()).toEqual({ goods: [{ id: 'plank', n: 1 }], decor: [] });
    expect(await game.committed()).toEqual([{ plank: 1 }]);
    expect(game.granted).toEqual([]);
  });

  it('the day winds down: the same as an early exit', async () => {
    const game = await start(3, { plank: 3 }, { decor: ['telescope'], elapsedMs: BUDGET });
    await game.play('r');
    expect(game.runner.endReason()).toBe('wind-down');
    expect(await game.ended()).toEqual({ goods: [{ id: 'plank', n: 1 }], decor: [] });
    expect(await game.committed()).toEqual([{ plank: 1 }]);
    expect(game.granted).toEqual([]);
  });

  it('a break taken: what was earned is kept, and no decor is shown', async () => {
    const game = await start(3, { plank: 3 }, { decor: ['telescope'], breakAfterOne: true });
    await game.play('r');
    expect(game.runner.endReason()).toBe('frustration');
    expect(await game.ended()).toEqual({ goods: [{ id: 'plank', n: 1 }], decor: [] });
    expect(await game.committed()).toEqual([{ plank: 1 }]);
    expect(game.granted).toEqual([]);
  });

  it('the app reloads itself for an update mid-request: it waits for the end, written once', async () => {
    const game = await start(3, { plank: 3 }, { decor: ['telescope'] });
    await game.play('r');
    // As the screen's hook does when its screen goes away (`useRequestRunner`).
    writeOnceGone(
      () => true,
      () => game.runner.finish(),
    );
    expect(await writesSettled()).toBe(true);
    expect(await game.committed()).toEqual([{ plank: 1 }]);
    expect(await writesSettled()).toBe(true);
    expect(await game.committed()).toEqual([{ plank: 1 }]);
    expect(game.granted).toEqual([]);
  });

  // Every way out ends in a second end: Okay or Home, and then the screen going away.
  it('asked for again (Okay, then the screen goes): the same delivery, written once', async () => {
    const game = await start(2, { plank: 2 }, { decor: ['telescope'] });
    await game.play('rr');
    const first = await game.ended();
    expect(first).toEqual({ goods: [{ id: 'plank', n: 2 }], decor: ['telescope'] });
    expect(await game.ended()).toEqual(first);
    expect(await game.committed()).toEqual([{ plank: 2 }]);
    expect(game.granted).toEqual(['telescope']);
  });
});

describe('the line says where it goes, and never more than there is', () => {
  const planks = (n: number) => [{ id: 'plank', n }];
  const oneOfEach = [
    { id: 'glass', n: 1 },
    { id: 'beam', n: 1 },
  ];
  it.each([
    ['several things', { goods: planks(3), decor: [] }, 'ui.pier.stored'],
    ['one thing', { goods: planks(1), decor: [] }, 'ui.pier.stored-one'],
    ['one of each of two products', { goods: oneOfEach, decor: [] }, 'ui.pier.stored'],
    ['goods and a piece of decor', { goods: planks(1), decor: ['telescope'] }, 'ui.pier.both'],
    ['a piece of decor alone', { goods: [], decor: ['telescope'] }, 'ui.puzzle.done'],
    ['nothing', { goods: [], decor: [] }, 'ui.pier.done'],
  ])('%s', (_, delivery, line) => {
    expect(deliveryLine(delivery)).toBe(line);
  });
});
