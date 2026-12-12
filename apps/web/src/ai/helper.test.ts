// @vitest-environment node
// The helper's client (07 §2): silent on every failure, the introduction once per child, and a
// line recorded only when it is shown.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  AI_TEXT_MAX_CHARS,
  type AiFeedbackOutput,
  type AnyEventEnvelope,
  type ChildId,
  type EventId,
  type MisconceptionId,
  type SkillId,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import type { AiAsk } from '@/runner/TaskRunner';
import {
  AI_DIAGNOSIS_MIN_CONFIDENCE,
  type AiHelperDeps,
  createAiHelper,
  replyLine,
} from './helper';

let ask: AiAsk;
let content: AiHelperDeps['content'];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
  content = {
    graph: fixtureContent().graph,
    misconceptions: compiled.misconceptions,
    narrationKeys: Object.keys(compiled.narration),
  };
  const t = fixtureContent().graph.templates['CNT.02.t1'];
  if (!t) throw new Error('no CNT.02.t1');
  ask = {
    item: engine.generateItem(t, 3),
    response: { kind: 'number', value: 99 },
    attemptNo: 1,
    misconceptionIds: [],
    sameSkillWrongInRow: 1,
  };
});

const KID = 'child-1' as ChildId;
const OTHER = 'child-2' as ChildId;

const out = (over: Partial<AiFeedbackOutput> = {}): AiFeedbackOutput => ({
  mode: 'text',
  phrases: [],
  text: 'Touch each one as you count.',
  likelyMisconception: null,
  confidence: 0.5,
  revealsAnswer: false,
  ...over,
});

function fakeStore(events: Partial<AnyEventEnvelope>[] = [], token: string | null = 'dev-token') {
  const appended: { type: string; payload: unknown; childId: unknown }[] = [];
  const logged: unknown[] = [];
  const store = {
    device: async () => ({ deviceToken: token }),
    eventsOfType: async () => events as AnyEventEnvelope[],
    append: async (type: string, payload: unknown, opts: { childId: unknown }) => {
      appended.push({ type, payload, childId: opts.childId });
      return {} as AnyEventEnvelope;
    },
    logAi: async (row: unknown) => {
      logged.push(row);
      return row;
    },
  } as unknown as AiHelperDeps['store'];
  return { store, appended, logged };
}

function helper(
  over: {
    reply?: () => Promise<Response>;
    events?: Partial<AnyEventEnvelope>[];
    token?: string | null;
    online?: boolean;
    mode?: AiHelperDeps['mode'];
  } = {},
) {
  const s = fakeStore(over.events, over.token === undefined ? 'dev-token' : over.token);
  const sent: { url: string; init?: RequestInit }[] = [];
  const h = createAiHelper({
    store: s.store,
    content,
    child: { childId: KID, ageBand: '5-6', grade: 'K' },
    mode: over.mode ?? 'text',
    online: () => over.online ?? true,
    fetch: async (url, init) => {
      sent.push({ url, init });
      return (over.reply ?? (async () => Response.json({ feedback: out() })))();
    },
  });
  return { h, sent, ...s };
}

const live = () => new AbortController().signal;

describe('the helper line', () => {
  it('keeps a line in the family’s mode, not empty, at most AI_TEXT_MAX_CHARS long', () => {
    expect(replyLine(out(), 'text')).toEqual({
      mode: 'text',
      text: 'Touch each one as you count.',
    });
    expect(replyLine(out(), 'phrases')).toBeNull();
    expect(replyLine(out({ text: '   ' }), 'text')).toBeNull();
    expect(replyLine(out({ text: 'a'.repeat(AI_TEXT_MAX_CHARS) }), 'text')).not.toBeNull();
    expect(replyLine(out({ text: 'a'.repeat(AI_TEXT_MAX_CHARS + 1) }), 'text')).toBeNull();
    expect(replyLine(out({ mode: 'phrases', phrases: [] }), 'phrases')).toBeNull();
    const parts = [{ id: 'ph.kind.good-try' }];
    expect(replyLine(out({ mode: 'phrases', phrases: parts }), 'phrases')).toEqual({
      mode: 'phrases',
      parts,
    });
  });
});

describe('asking for a line', () => {
  it('posts the request with the device token, and the first line to a child brings the introduction', async () => {
    const { h, sent } = helper();
    const reply = await h.ask(ask, live());
    expect(reply).toEqual({
      line: { mode: 'text', text: 'Touch each one as you count.' },
      misconceptionId: null,
      confidence: 0.5,
      intro: true,
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe('/api/ai/feedback');
    expect(sent[0]?.init?.method).toBe('POST');
    expect((sent[0]?.init?.headers as Record<string, string> | undefined)?.authorization).toBe(
      'Bearer dev-token',
    );
    const body = JSON.parse(String(sent[0]?.init?.body));
    expect(body.grade).toBe('K');
    expect(JSON.stringify(body)).not.toContain(KID);
  });

  it('introduces the helper once: not after a line was shown here, nor after one synced from another tablet', async () => {
    const here = helper();
    const r = await here.h.ask(ask, live());
    if (!r) throw new Error('no reply');
    await here.h.shown({
      reply: r,
      words: 'Touch each one as you count.',
      attemptEventId: 'e1' as EventId,
      skillId: ask.item.skillId,
    });
    expect((await here.h.ask(ask, live()))?.intro).toBe(false);

    const synced = helper({ events: [{ type: 'ai.feedback.shown', childId: KID }] });
    expect((await synced.h.ask(ask, live()))?.intro).toBe(false);
    const sibling = helper({ events: [{ type: 'ai.feedback.shown', childId: OTHER }] });
    expect((await sibling.h.ask(ask, live()))?.intro).toBe(true);
  });

  it('is silent on every failure: offline, no token, refused, failed, invalid, null, wrong mode, aborted', async () => {
    const cases: Parameters<typeof helper>[0][] = [
      { online: false },
      { token: null },
      { reply: async () => new Response('{}', { status: 403 }) },
      { reply: async () => new Response('down', { status: 503 }) },
      {
        reply: async () =>
          Response.json(
            { error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
            { status: 429, headers: { 'Retry-After': '600' } },
          ),
      },
      {
        reply: async () => {
          throw new TypeError('Failed to fetch');
        },
      },
      { reply: async () => new Response('not json', { status: 200 }) },
      { reply: async () => Response.json({ feedback: { mode: 'text' } }) },
      { reply: async () => Response.json({ feedback: null }) },
      { mode: 'phrases' },
    ];
    for (const c of cases) {
      const { h, appended, logged } = helper(c);
      expect(await h.ask(ask, live()), JSON.stringify(c)).toBeNull();
      expect(appended).toEqual([]);
      expect(logged).toEqual([]);
    }
    const ctl = new AbortController();
    const { h } = helper();
    const pending = h.ask(ask, ctl.signal);
    ctl.abort();
    expect(await pending).toBeNull();
  });
});

describe('a line on screen', () => {
  it('records one ai.feedback.shown with a hash of the words, and one AI log row with the words', async () => {
    const { h, appended, logged } = helper();
    const words = 'Touch each one as you count.';
    await h.shown({
      reply: {
        line: { mode: 'text', text: words },
        misconceptionId: 'MC.off-by-one-counting' as MisconceptionId,
        confidence: AI_DIAGNOSIS_MIN_CONFIDENCE,
        intro: true,
      },
      words,
      attemptEventId: 'attempt-1' as EventId,
      skillId: 'CNT.02' as SkillId,
    });
    expect(appended).toHaveLength(1);
    expect(appended[0]).toMatchObject({
      type: 'ai.feedback.shown',
      childId: KID,
      payload: {
        attemptEventId: 'attempt-1',
        mode: 'text',
        aiMisconceptionId: 'MC.off-by-one-counting',
        confidence: AI_DIAGNOSIS_MIN_CONFIDENCE,
      },
    });
    const hash = (appended[0]?.payload as { textHash: string } | undefined)?.textHash;
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(appended[0]?.payload)).not.toContain('Touch');
    expect(logged).toEqual([
      { childId: KID, skillId: 'CNT.02', text: words, misconceptionId: 'MC.off-by-one-counting' },
    ]);
  });

  it('records the helper’s guess at the misconception only when it is sure enough', async () => {
    const { h, appended, logged } = helper();
    await h.shown({
      reply: {
        line: { mode: 'text', text: 'Look again.' },
        misconceptionId: 'MC.off-by-one-counting' as MisconceptionId,
        confidence: AI_DIAGNOSIS_MIN_CONFIDENCE - 0.01,
        intro: false,
      },
      words: 'Look again.',
      attemptEventId: 'attempt-1' as EventId,
      skillId: 'CNT.02' as SkillId,
    });
    expect(
      (appended[0]?.payload as { aiMisconceptionId: unknown } | undefined)?.aiMisconceptionId,
    ).toBeNull();
    expect((logged[0] as { misconceptionId: unknown }).misconceptionId).toBeNull();
  });
});
