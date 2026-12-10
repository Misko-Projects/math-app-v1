// @vitest-environment node
// The AI helper's window in the TaskRunner (07 §2): a line is delivered only if it arrives within
// `AI_WINDOW_MS` of the wrong answer and before the child's next action, at most once; a line
// never shown records nothing. Shipped content over the real data store on a fake IndexedDB.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  defaultChildSettings,
  type GeneratedItem,
  type PlannedRequest,
  type ResponseValue,
} from '@number-island/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { childContext } from './childContext';
import {
  AI_WINDOW_MS,
  type AiAsk,
  type AiHelper,
  type AiReply,
  createTaskRunner,
  type RunnerSession,
} from './TaskRunner';

const kid = profile(CHILD_K, 'K');
const child = childContext(kid, defaultChildSettings('K'));

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const session: RunnerSession = {
  sessionId: 'session-1',
  elapsedMs: () => 0,
  budgetMs: 10 * 60_000,
  windingDown: () => false,
  recordMath: () => {},
  recordItem: () => {},
};

const meta = { latencyMs: 3000 };
/** A shipped "how many?" item: its answer is a number. */
const COUNT = 'CNT.02.t1';

const REPLY: AiReply = {
  line: { mode: 'text', text: 'Touch each one as you count.' },
  misconceptionId: null,
  confidence: 0.4,
  intro: true,
};

/** A helper whose reply the test hands over when it chooses. */
function fakeHelper() {
  const asks: { ask: AiAsk; signal: AbortSignal; reply: (r: AiReply | null) => void }[] = [];
  const shown: Parameters<AiHelper['shown']>[0][] = [];
  const helper: AiHelper = {
    ask: (ask, signal) =>
      new Promise((resolve) => {
        asks.push({ ask, signal, reply: resolve });
      }),
    shown: async (s) => {
      shown.push(s);
    },
  };
  return { helper, asks, shown };
}

async function start(over: { event?: boolean } = {}) {
  const store: DataStore = await testEnv().open();
  await store.putProfile(kid);
  const items: GeneratedItem[] = [];
  const ai = fakeHelper();
  const t = fixtureContent().graph.templates[COUNT];
  if (!t) throw new Error(`no template ${COUNT}`);
  const request: PlannedRequest = {
    id: 'request-1',
    residentId: 'guide',
    workshopId: 'practice-pier',
    tasks: [
      { skillId: t.skillId, templateId: t.id, seed: 3, context: 'practice', mode: 'item' },
      { skillId: t.skillId, templateId: t.id, seed: 4, context: 'practice', mode: 'item' },
    ],
    reward: { materials: {} },
    narration: 'req.help',
    vars: {},
  };
  const runner = await createTaskRunner({
    residents: [],
    engine: {
      ...engine,
      generateItem: (...args) => {
        const item = engine.generateItem(...args);
        items.push(item);
        return item;
      },
    },
    store,
    graph: fixtureContent().graph,
    child,
    session,
    request,
    hosts: pierPlayable,
    ai: ai.helper,
    ...(over.event
      ? {
          event: {
            festivalId: 'festival-1',
            occurrence: 1,
            turnId: 'turn-1',
            stillOn: () => true,
          },
        }
      : {}),
  });
  const last = () => items.at(-1) as GeneratedItem;
  const wrongNumber = (): ResponseValue => {
    const right = engine.itemExampleCorrect(last());
    if (right.kind !== 'number') throw new Error(`${COUNT} does not take a number`);
    return { kind: 'number', value: right.value + 1 };
  };
  return { runner, store, ai, last, wrongNumber };
}

/** Lets the runner's promise callbacks run. */
const settle = () => new Promise<void>((r) => setImmediate(r));

describe('the AI helper window', () => {
  it('a reply at 4.9 s is delivered once, with the intro flag, and recorded only when shown', async () => {
    const play = await start();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    expect(play.ai.asks).toHaveLength(1);
    const [asked] = play.ai.asks;
    expect(asked?.ask).toMatchObject({ attemptNo: 1, sameSkillWrongInRow: 1 });
    expect(asked?.ask.response).toEqual(play.wrongNumber());
    const got: [string, boolean][] = [];
    let showIt: ((words: string) => void) | null = null;
    fb.onAiFeedback((line, shown, intro) => {
      got.push([line.mode === 'text' ? line.text : '', intro]);
      showIt = shown;
    });
    vi.advanceTimersByTime(AI_WINDOW_MS - 100);
    asked?.reply(REPLY);
    await settle();
    expect(got).toEqual([['Touch each one as you count.', true]]);
    expect(asked?.signal.aborted).toBe(false);
    // Delivered, not shown yet: nothing recorded.
    expect(play.ai.shown).toEqual([]);
    (showIt as unknown as (words: string) => void)('Touch each one as you count.');
    await settle();
    expect(play.ai.shown).toHaveLength(1);
    expect(play.ai.shown[0]).toMatchObject({
      words: 'Touch each one as you count.',
      skillId: play.last().skillId,
    });
    expect(play.ai.shown[0]?.attemptEventId).toEqual(expect.any(String));
  });

  it('a reply that arrives first and is asked for later is still delivered', async () => {
    const play = await start();
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    play.ai.asks[0]?.reply(REPLY);
    await settle();
    const got: string[] = [];
    fb.onAiFeedback((line) => got.push(line.mode));
    expect(got).toEqual(['text']);
  });

  it('a reply at 5.1 s is never delivered: the request is aborted at 5 s', async () => {
    const play = await start();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    const got: string[] = [];
    fb.onAiFeedback((line) => got.push(line.mode));
    vi.advanceTimersByTime(AI_WINDOW_MS);
    expect(play.ai.asks[0]?.signal.aborted).toBe(true);
    vi.advanceTimersByTime(100);
    play.ai.asks[0]?.reply(REPLY);
    await settle();
    expect(got).toEqual([]);
    expect(play.ai.shown).toEqual([]);
  });

  it('the child answering before the reply arrives drops it', async () => {
    const play = await start();
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    const got: string[] = [];
    fb.onAiFeedback((line) => got.push(line.mode));
    fb.shown();
    play.runner.next();
    // The second try: a new request; the first one is aborted.
    const second = await play.runner.submit(play.wrongNumber(), meta);
    expect(play.ai.asks[0]?.signal.aborted).toBe(true);
    play.ai.asks[0]?.reply(REPLY);
    await settle();
    expect(got).toEqual([]);
    expect(play.ai.asks).toHaveLength(2);
    expect(play.ai.asks[1]?.ask).toMatchObject({ attemptNo: 2, sameSkillWrongInRow: 2 });
    const later: string[] = [];
    second.onAiFeedback((line) => later.push(line.mode));
    play.ai.asks[1]?.reply(REPLY);
    await settle();
    expect(later).toEqual(['text']);
  });

  it('asking for a hint before the reply arrives drops it', async () => {
    const play = await start();
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    const got: string[] = [];
    fb.onAiFeedback((line) => got.push(line.mode));
    fb.shown();
    play.runner.next();
    play.runner.hint();
    expect(play.ai.asks[0]?.signal.aborted).toBe(true);
    play.ai.asks[0]?.reply(REPLY);
    await settle();
    expect(got).toEqual([]);
  });

  it('the child leaving before the reply arrives drops it, and a line shown after records nothing', async () => {
    const play = await start();
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    let showIt: ((words: string) => void) | null = null;
    fb.onAiFeedback((_line, shown) => {
      showIt = shown;
    });
    play.ai.asks[0]?.reply(REPLY);
    await settle();
    expect(showIt).not.toBeNull();
    await play.runner.finish();
    (showIt as unknown as (words: string) => void)('Touch each one as you count.');
    await settle();
    expect(play.ai.shown).toEqual([]);

    const left = await start();
    const fb2 = await left.runner.submit(left.wrongNumber(), meta);
    const got: string[] = [];
    fb2.onAiFeedback((line) => got.push(line.mode));
    void left.runner.finish();
    expect(left.ai.asks[0]?.signal.aborted).toBe(true);
    left.ai.asks[0]?.reply(REPLY);
    await settle();
    expect(got).toEqual([]);
  });

  it('a null reply, a right answer, an answer that is not a number or a choice, and a weekly-event turn deliver nothing', async () => {
    const play = await start();
    const fb = await play.runner.submit(play.wrongNumber(), meta);
    const got: string[] = [];
    fb.onAiFeedback((line) => got.push(line.mode));
    play.ai.asks[0]?.reply(null);
    await settle();
    expect(got).toEqual([]);

    const right = await start();
    await right.runner.submit(engine.itemExampleCorrect(right.last()), meta);
    expect(right.ai.asks).toEqual([]);

    const skip = await start();
    await skip.runner.submit({ kind: 'skip' }, meta);
    expect(skip.ai.asks).toEqual([]);

    const festival = await start({ event: true });
    await festival.runner.submit(festival.wrongNumber(), meta);
    expect(festival.ai.asks).toEqual([]);
  });
});
