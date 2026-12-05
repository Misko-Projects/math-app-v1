// The Rhythm Orchard (#33 W12): the tray's truth, the per-fact pacing, the ghost, and no hurry.
// Waiting changes nothing on the screen and nothing the orchard records; the item reaches the band
// only as a sway duration; the ghost shows only for grade 1+ with the setting on and a best run.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AnyEventEnvelope, AttemptPayload, Recipe } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dealMaterials } from '@/runner/TaskRunner';
import { createPaidLedger, payOrder, viewFor } from '../play/payOrder';
import type { SceneMoment } from '../play/RequestPlay';
import { createTrayTally } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { rhythmOrchard } from '.';
import { bestRun, ghostPlace, ghostShown, liveThinking, runOf } from './ghost';
import { isOrchardProduct, OrchardBottom } from './OrchardScene';
import {
  BEAT_MAX_MS,
  BEAT_MIN_MS,
  beatMs,
  createBeatBook,
  factKey,
  type PaceSample,
  paceFor,
  paceSamples,
} from './pacing';
import RhythmOrchardWorkshop from './RhythmOrchardWorkshop';

// The workshop's own wiring (the log read, the first beat) is tried with the shared screen reduced
// to the band of one question, and a store whose log arrives when the test says so.
const services = vi.hoisted(() => ({
  events: () => Promise.resolve([] as unknown[]),
  settings: undefined as { timedChallenges?: boolean } | undefined,
  /** The shared screen: the band on show (not the break offer), and the fruit earned so far. */
  play: { band: true, earned: 0 },
  app: {
    store: { events: () => services.events(), now: () => 0 },
    content: { store: { graph: { skills: { 'ADD.06': { fluency: { medianLatencyMs: 3000 } } } } } },
  },
}));
vi.mock('@/app/AppServices', async (orig) => ({
  ...(await orig<object>()),
  // One services object, as the app provides: its store is the same on every render.
  useAppServices: () => services.app,
  useChildSettings: () => services.settings,
}));
vi.mock('@/app/session/SessionProvider', async (orig) => ({
  ...(await orig<object>()),
  useSession: () => ({ session: { sessionId: 'here' }, windDown: null }),
}));
vi.mock('../play/RequestPlay', async (orig) => ({
  ...(await orig<object>()),
  RequestPlay: ({ scene }: { scene: import('../play/RequestPlay').PlayScene }) => {
    const moment = {
      key: 'q1',
      phase: 'answer',
      cue: null,
      given: null,
      item: { skillId: 'ADD.06', params: { a: 3, b: 4, op: '+', unknown: 'result' } },
    } as SceneMoment;
    const { band, earned } = services.play;
    return (
      <>
        {band ? scene.bottom({ done: earned, total: 3 } as never, moment) : <p>break</p>}
        {earned > 0 && scene.over?.({ materialEarned: earned } as never, moment)}
      </>
    );
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const CHILD = 'c1';
const graph = {
  skills: {
    'ADD.06': { fluency: { medianLatencyMs: 3000 } },
    'MUL.09': { fluency: { medianLatencyMs: 4000 } },
    'FRA.17': {},
  },
} as never;

let seq = 0;
function attempt(p: Partial<AttemptPayload> & { latencyMs: number }, childId = CHILD) {
  seq += 1;
  return {
    id: `e${seq}`,
    childId,
    ts: seq,
    type: 'attempt',
    payload: {
      skillId: 'ADD.06',
      params: { a: 3, b: 4, op: '+', unknown: 'result' },
      correct: true,
      attemptNo: 1,
      hintsUsed: 0,
      context: 'practice',
      workshopId: 'rhythm-orchard',
      ...p,
    },
  } as unknown as AnyEventEnvelope;
}
const event = (type: string, payload: object, childId = CHILD) => {
  seq += 1;
  return { id: `e${seq}`, childId, ts: seq, type, payload } as unknown as AnyEventEnvelope;
};

describe('the orchard makes fruit, one per right answer (04 §6.3)', () => {
  it('registers fruit only, number-pad and numeral-pick, and no planner strands', () => {
    expect(rhythmOrchard.produces).toEqual(['fruit']);
    expect(rhythmOrchard.formats).toEqual(['number-pad', 'numeral-pick']);
    expect(rhythmOrchard.strands).toEqual([]);
    expect(rhythmOrchard.routeStrands).toEqual(['ADD', 'MUL']);
  });

  // The planned lengths: 7 (K) and 9 (G2/G3) fruit; every length up to 10 is checked.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'tray place k is fruit the runner pays, %i fruit',
    (n) => {
      const reward: Recipe = { fruit: n };
      const places = payOrder(reward, isOrchardProduct);
      expect(places).toHaveLength(n);
      for (let k = 1; k <= n; k += 1) expect(dealMaterials(reward, k)).toEqual({ fruit: k });
    },
  );

  const places = payOrder({ fruit: 7 }, isOrchardProduct);
  const given = { widget: {} as never, response: {} as never };
  const right = { kind: 'right', say: 'fb.correct.1' } as const;
  const again = { kind: 'again', say: 'fb.retry' } as const;
  it('picked only by a right answer that paid; a wrong try leaves the fruit waiting', () => {
    expect(viewFor({ key: 1, cue: null, given: null }, places, null, 0)).toBeNull();
    expect(viewFor({ key: 2, cue: right, given }, places, { key: 2, unit: 2 }, 3)).toEqual({
      product: 'fruit',
      made: true,
    });
    expect(viewFor({ key: 3, cue: right, given }, places, { key: 2, unit: 2 }, 3)).toBeNull();
    expect(viewFor({ key: 4, cue: again, given }, places, null, 3)).toEqual({
      product: 'fruit',
      made: false,
    });
    expect(viewFor({ key: 5, cue: again, given }, places, null, 7)).toBeNull();
  });
});

describe('per-fact pacing (05 §4 W12; P = clamp(L / 3, 1500, 3000) ms)', () => {
  const q = (params: Record<string, number | string>, skillId = 'ADD.06') => ({ skillId, params });

  it('one fact whatever its order for + and ×; a difference keeps its order', () => {
    expect(factKey({ a: 3, b: 4, op: '+', unknown: 'result' })).toBe(
      factKey({ a: 4, b: 3, op: '+', unknown: 'result' }),
    );
    expect(factKey({ a: 7, b: 6 })).toBe(factKey({ a: 6, b: 7, op: '×' }));
    expect(factKey({ a: 7, b: 3, op: '-' })).not.toBe(factKey({ a: 3, b: 7, op: '-' }));
    expect(factKey({ n: 4 })).toBeNull();
    // Two operands: the key is as before.
    expect(factKey({ a: 7, b: 6, op: '×', unknown: 'result' })).toBe('×|6|7|result');
  });

  it('a third factor is part of the fact (MUL.16.t3: a × b × c)', () => {
    const key = (a: number, b: number, c: number) =>
      factKey({ a, b, c, op: '×', unknown: 'result' });
    expect(key(2, 3, 4)).not.toBe(key(2, 3, 5));
    expect(key(2, 3, 4)).not.toBe(factKey({ a: 2, b: 3, op: '×', unknown: 'result' }));
    expect(key(4, 2, 3)).toBe(key(2, 3, 4));
    // Two facts that share a and b never share a pace.
    const samples: PaceSample[] = [
      { skillId: 'MUL.16', fact: key(2, 3, 5), latencyMs: 9000 },
      { skillId: 'MUL.16', fact: key(2, 3, 5), latencyMs: 9000 },
    ];
    const q = { skillId: 'MUL.16', params: { a: 2, b: 3, c: 4, op: '×', unknown: 'result' } };
    expect(paceFor(samples, q, graph, false).from).not.toBe('fact');
  });

  it('a turn-around (3 × 4 = 4 × ?) is not the product 3 × 4 = ?', () => {
    // MUL.06.t4's params, then MUL.09.t2's ordinary product on the same operands.
    const turnAround = factKey({ a: 3, b: 4, form: 'turn-around' });
    expect(turnAround).not.toBe(factKey({ a: 3, b: 4 }));
    const samples: PaceSample[] = [
      { skillId: 'MUL.06', fact: turnAround, latencyMs: 9000 },
      { skillId: 'MUL.06', fact: turnAround, latencyMs: 9000 },
    ];
    expect(paceFor(samples, { skillId: 'MUL.09', params: { a: 3, b: 4 } }, graph, false)).toEqual({
      ms: 4000,
      from: 'content',
    });
  });

  it('a fact never seen: the child’s own pace on the skill', () => {
    const samples: PaceSample[] = [
      { skillId: 'ADD.06', fact: factKey({ a: 2, b: 5, op: '+' }), latencyMs: 6000 },
      { skillId: 'ADD.06', fact: factKey({ a: 1, b: 8, op: '+' }), latencyMs: 7200 },
    ];
    expect(paceFor(samples, q({ a: 3, b: 4, op: '+' }), graph, false)).toEqual({
      ms: 6600,
      from: 'skill',
    });
    expect(beatMs(6600)).toBe(2200);
  });

  it('a new skill: the content’s fluency median, and × 1.5 in kindergarten', () => {
    expect(paceFor([], q({ a: 3, b: 4, op: '+' }), graph, false)).toEqual({
      ms: 3000,
      from: 'content',
    });
    expect(paceFor([], q({ a: 3, b: 4, op: '+' }), graph, true)).toEqual({
      ms: 4500,
      from: 'content',
    });
    expect(beatMs(4500)).toBe(BEAT_MIN_MS);
  });

  it('a slow fact sways at the slowest beat, never slower', () => {
    const fact = factKey({ a: 7, b: 8, op: '×' });
    const samples = [12000, 15000, 14000].map((latencyMs) => ({
      skillId: 'MUL.09',
      fact,
      latencyMs,
    }));
    const pace = paceFor(samples, q({ a: 8, b: 7 }, 'MUL.09'), graph, false);
    expect(pace).toEqual({ ms: 14000, from: 'fact' });
    expect(beatMs(pace.ms)).toBe(BEAT_MAX_MS);
  });

  it('a fast fact sways at the fastest beat, never faster', () => {
    const fact = factKey({ a: 2, b: 2, op: '+' });
    const samples = [900, 1100].map((latencyMs) => ({ skillId: 'ADD.06', fact, latencyMs }));
    const pace = paceFor(samples, q({ a: 2, b: 2, op: '+' }), graph, false);
    expect(pace.from).toBe('fact');
    expect(beatMs(pace.ms)).toBe(BEAT_MIN_MS);
  });

  it('a review of another skill without a fluency median: the abstract expected latency', () => {
    expect(paceFor([], q({}, 'FRA.17'), graph, false)).toEqual({ ms: 8000, from: 'content' });
  });

  it('reads only this child’s correct, unhinted first tries outside lessons and placement', () => {
    const events = [
      attempt({ latencyMs: 1000 }),
      attempt({ latencyMs: 2000, correct: false }),
      attempt({ latencyMs: 3000, attemptNo: 2 }),
      attempt({ latencyMs: 4000, hintsUsed: 1 }),
      attempt({ latencyMs: 5000, context: 'lesson' }),
      attempt({ latencyMs: 6000 }, 'c2'),
      event('request.completed', { workshopId: 'rhythm-orchard', endedEarly: false }),
    ];
    expect(paceSamples(events, CHILD).map((s) => s.latencyMs)).toEqual([1000]);
  });

  it('a question keeps the beat it first got, while the log changes under it', () => {
    const book = createBeatBook();
    expect(book('q1', () => 2200)).toBe(2200);
    expect(book('q1', () => 1500)).toBe(2200);
    expect(book('q2', () => 1500)).toBe(1500);
  });
});

// ---------------------------------------------------------------- the band

const ORDER = payOrder({ fruit: 7 }, isOrchardProduct);
function band(moment: Partial<SceneMoment>, beat: number, ghostAt: number | null = null, lit = 2) {
  const tally = createTrayTally();
  tally.set({ lit });
  return (
    <UiProvider ageMode="k" reducedMotion={false} narrationText={(k) => k}>
      <OrchardBottom
        done={lit + 1}
        total={7}
        order={ORDER}
        tally={tally}
        ledger={createPaidLedger()}
        moment={{ key: 1, cue: null, given: null, ...moment }}
        beatMs={beat}
        ghostAt={ghostAt}
      />
    </UiProvider>
  );
}
/** The band's markup with the sway's duration taken out. */
const withoutBeat = (html: string) =>
  html.replace(/--beat: \d+ms;?/g, '').replace(/data-beat="\d+"/g, '');

describe('the band shows nothing of the item but the sway’s duration', () => {
  const fact = (a: number, b: number, op: string) => ({
    skillId: 'ADD.06',
    params: { a, b, op, unknown: 'result' },
  });

  it('two different facts draw the same band', () => {
    const one = render(band({ item: fact(3, 4, '+') }, 2000)).container.innerHTML;
    cleanup();
    const two = render(band({ item: fact(9, 8, '-') }, 2000)).container.innerHTML;
    expect(two).toBe(one);
  });

  it('the same fact at two paces differs only in the sway’s duration', () => {
    const slow = render(band({ item: fact(3, 4, '+') }, 3000)).container.innerHTML;
    cleanup();
    const fast = render(band({ item: fact(3, 4, '+') }, 1500)).container.innerHTML;
    expect(fast).not.toBe(slow);
    expect(withoutBeat(fast)).toBe(withoutBeat(slow));
    expect(slow).toContain('--beat: 3000ms');
    expect(fast).toContain('--beat: 1500ms');
  });
});

describe('no hurry: waiting changes nothing', () => {
  it('after 60 s of waiting the fruit, its beat, the band and the tray are unchanged', () => {
    vi.useFakeTimers();
    const view = render(band({}, 2200));
    const before = view.container.innerHTML;
    expect(
      view.container.querySelector('[data-part="tree-fruit"]')?.getAttribute('data-beat'),
    ).toBe('2200');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(view.container.innerHTML).toBe(before);
    expect(view.container.querySelectorAll('[data-fruit-piece="set"]')).toHaveLength(2);
  });

  it('the orchard writes nothing of its own: the runner records every attempt as everywhere', () => {
    const here = 'src/workshops/rhythm-orchard';
    const dir = [resolve(here), resolve('apps/web', here)].find((d) => existsSync(d)) as string;
    for (const f of readdirSync(dir).filter((n) => /\.tsx?$/.test(n) && !n.includes('test'))) {
      expect(readFileSync(`${dir}/${f}`, 'utf8'), f).not.toMatch(/\.append\(|putEvent|appendEvent/);
    }
  });
});

// ---------------------------------------------------------------- the ghost

describe('the ghost (G1+, timedChallenges on, self-comparison only)', () => {
  let sessions = 0;
  /** One orchard request in its own play session; `paid`: the fruit it recorded (default: every right answer). */
  const orchardRun = (
    lat: number[],
    childId = CHILD,
    endedEarly = false,
    paid = lat.filter((l) => l > 0).length,
  ) => {
    sessions += 1;
    const sessionId = `s${sessions}`;
    return [
      event('request.accepted', { workshopId: 'rhythm-orchard', sessionId }, childId),
      ...lat.map((l) => attempt({ latencyMs: Math.abs(l), correct: l > 0, sessionId }, childId)),
      event(
        'material.produced',
        { workshopId: 'rhythm-orchard', sessionId, materials: { fruit: paid } },
        childId,
      ),
      event('request.completed', { workshopId: 'rhythm-orchard', endedEarly, sessionId }, childId),
    ];
  };

  it('a run is the thinking time at each fruit picked', () => {
    const run = runOf([
      { latencyMs: 2000, correct: true },
      { latencyMs: 3000, correct: false },
      { latencyMs: 1000, correct: true },
    ] as AttemptPayload[]);
    expect(run).toEqual([2000, 6000]);
  });

  it('the best is the child’s own fastest finished run, over this request’s fruit', () => {
    const events = [
      ...orchardRun([4000, 4000, 4000]),
      ...orchardRun([2000, 2000, 3000]),
      ...orchardRun([1000, 1000, 1000], 'sibling'),
      ...orchardRun([500, 500, 500], CHILD, true),
      ...orchardRun([1000, 1000]),
    ];
    expect(bestRun(events, CHILD, 3)).toEqual([2000, 4000, 7000]);
    expect(ghostPlace(bestRun(events, CHILD, 3), 4500)).toBe(1);
    expect(ghostPlace(bestRun(events, CHILD, 3), 1000)).toBeNull();
  });

  it('a run counts its first picks only: right answers after the tray is full pick nothing', () => {
    // Four right answers for three fruit (the request's last item came after the tray filled).
    const events = [...orchardRun([1000, -500, 1000, 1000, 1000], CHILD, false, 3)];
    expect(bestRun(events, CHILD, 3)).toEqual([1000, 2500, 3500]);
    // A shorter request (fewer fruit) stands for as far as it went; a full one beats it.
    expect(bestRun(orchardRun([1000, -500, 1000]), CHILD, 3)).toEqual([1000, 2500]);
    expect(
      bestRun([...orchardRun([500, 500]), ...orchardRun([3000, 3000, 3000])], CHILD, 3),
    ).toEqual([3000, 6000, 9000]);
    // A longer request (9 fruit) is compared over this request's fruit only.
    expect(bestRun(orchardRun([1000, 1000, 1000, 1000, 1000]), CHILD, 3)).toEqual([
      1000, 2000, 3000,
    ]);
  });

  it('a run is cut at the fruit its request recorded, not at its right answers', () => {
    // Five right answers, but the request paid two fruit: the run picked two.
    expect(bestRun(orchardRun([1000, 1000, 1000, 1000, 1000], CHILD, false, 2), CHILD, 3)).toEqual([
      1000, 2000,
    ]);
    // Recorded nothing (no material.produced): no run.
    const unpaid = orchardRun([1000, 1000, 1000]).filter((e) => e.type !== 'material.produced');
    expect(bestRun(unpaid, CHILD, 3)).toBeNull();
  });

  it('two play sessions interleaved in the synced log are read apart', () => {
    const a = orchardRun([1000, 1000, 1000]);
    const b = orchardRun([4000, 4000, 4000]);
    // a.accepted, b.accepted, then their attempts alternating, then each one's payout and end.
    const mixed = [a[0], b[0], a[1], b[1], a[2], b[2], a[3], b[3], a[4], b[4], a[5], b[5]];
    expect(mixed.map((e) => e?.type)).toEqual([
      'request.accepted',
      'request.accepted',
      ...Array(6).fill('attempt'),
      'material.produced',
      'material.produced',
      'request.completed',
      'request.completed',
    ]);
    expect(bestRun(mixed as AnyEventEnvelope[], CHILD, 3)).toEqual([1000, 2000, 3000]);
    // Without a's run, b's own run stands, unmixed with a's attempts.
    const bOnly = mixed.filter((e) => !a.includes(e as AnyEventEnvelope));
    expect(bestRun(bOnly as AnyEventEnvelope[], CHILD, 3)).toEqual([4000, 8000, 12000]);
  });

  it('this run’s thinking time: the request being played, in its session, only', () => {
    expect(liveThinking([], CHILD, 'r1', 'here')).toBe(0);
    const earlier = orchardRun([5000, 5000]);
    const elsewhereFirst = event('request.accepted', {
      workshopId: 'rhythm-orchard',
      sessionId: 'tab',
      requestId: 'r0',
    });
    const now = event('request.accepted', {
      workshopId: 'rhythm-orchard',
      sessionId: 'here',
      requestId: 'r1',
    });
    // Another tablet starts an orchard request after this one began, and plays 9 s of it.
    const elsewhereLater = event('request.accepted', {
      workshopId: 'rhythm-orchard',
      sessionId: 'tab2',
      requestId: 'r2',
    });
    const log = [
      ...earlier,
      elsewhereFirst,
      now,
      attempt({ latencyMs: 2000, sessionId: 'here' }),
      attempt({ latencyMs: 9000, sessionId: 'tab' }),
      attempt({ latencyMs: 1500, correct: false, sessionId: 'here' }),
      attempt({ latencyMs: 7000, sessionId: 'here' }, 'sibling'),
      elsewhereLater,
      attempt({ latencyMs: 9000, sessionId: 'tab2' }),
    ];
    expect(liveThinking(log, CHILD, 'r1', 'here')).toBe(3500);
    expect(liveThinking(log, CHILD, 'r2', 'tab2')).toBe(9000);
  });

  it('two tablets that planned the same request id: only this session’s play counts', () => {
    const here = event('request.accepted', {
      workshopId: 'rhythm-orchard',
      sessionId: 'here',
      requestId: 'same',
    });
    const there = event('request.accepted', {
      workshopId: 'rhythm-orchard',
      sessionId: 'there',
      requestId: 'same',
    });
    const log = [
      here,
      attempt({ latencyMs: 2000, sessionId: 'here' }),
      there,
      attempt({ latencyMs: 9000, sessionId: 'there' }),
    ];
    expect(liveThinking(log, CHILD, 'same', 'here')).toBe(2000);
    expect(liveThinking(log, CHILD, 'same', 'there')).toBe(9000);
  });

  const shown = (isK: boolean, setting: boolean | undefined) => {
    const best = ghostShown(isK, setting)
      ? bestRun(orchardRun([2000, 2000, 3000]), CHILD, 3)
      : null;
    const view = render(band({}, 2000, ghostPlace(best, 4500), 3));
    const ghost = view.container.querySelector('[data-testid="orchard-ghost"]');
    const html = view.container.innerHTML;
    cleanup();
    return { ghost, html };
  };

  it('off, or in kindergarten: no trace of it', () => {
    const none = render(band({}, 2000, null, 3)).container.innerHTML;
    cleanup();
    expect(shown(false, false)).toEqual({ ghost: null, html: none });
    expect(shown(false, undefined)).toEqual({ ghost: null, html: none });
    expect(shown(true, true)).toEqual({ ghost: null, html: none });
  });

  it('on with no earlier run: nothing', () => {
    expect(ghostShown(false, true)).toBe(true);
    expect(ghostPlace(bestRun([], CHILD, 3), 9000)).toBeNull();
  });

  it('on with a best run: an outline leaf over the place it had reached; no number, no word', () => {
    const { ghost } = shown(false, true);
    expect(ghost).not.toBeNull();
    expect(ghost?.closest('[data-fruit-slot]')?.getAttribute('data-fruit-slot')).toBe('1');
    expect(ghost?.textContent).toBe('');
    expect(ghost?.querySelector('path')?.getAttribute('fill')).toBe('none');
  });
});

describe('the first question’s beat is the child’s own, however late the log arrives', () => {
  it('nothing is played until the log is read; then the first beat is from the child’s pace', async () => {
    // This child's pace on 3 + 4: 9 s (P = 3000 ms). The content's (K): 3000 × 1.5 = 4500 (P = 1500).
    const pace = Array.from({ length: 5 }, () => attempt({ latencyMs: 9000 }));
    let arrive: (events: unknown[]) => void = () => {};
    services.events = () => new Promise((r) => (arrive = r));
    const view = render(
      <UiProvider ageMode="k" reducedMotion={false} narrationText={(k) => k}>
        <RhythmOrchardWorkshop
          {...({
            request: { reward: { materials: { fruit: 3 } } },
            runner: {},
            onExit: () => {},
            childId: CHILD,
          } as unknown as AppWorkshopProps)}
        />
      </UiProvider>,
    );
    expect(view.container.textContent).toBe('');
    expect(view.container.innerHTML).not.toContain('--beat');
    await act(async () => {
      arrive(pace);
      await Promise.resolve();
    });
    expect(view.container.innerHTML).toContain('--beat: 3000ms');
    expect(view.container.innerHTML).not.toContain('--beat: 1500ms');
    services.events = () => Promise.resolve([]);
  });
});

describe('the workshop keeps playing, and the ghost keeps its place, whatever the log does', () => {
  const props = {
    request: { id: 'r1', reward: { materials: { fruit: 3 } } },
    runner: {},
    onExit: () => {},
    childId: CHILD,
  } as unknown as AppWorkshopProps;
  const play = (ageMode: 'k' | 'g1-up') => (
    <UiProvider ageMode={ageMode} reducedMotion={false} narrationText={(k) => k}>
      <RhythmOrchardWorkshop {...props} />
    </UiProvider>
  );
  const flush = () =>
    act(async () => {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    });
  afterEach(() => {
    services.events = () => Promise.resolve([]);
    services.settings = undefined;
    services.play = { band: true, earned: 0 };
  });

  it('a log that cannot be read: the request is played at the content’s pace', async () => {
    services.events = () => Promise.reject(new Error('IndexedDB read failed'));
    const view = render(play('k'));
    await flush();
    // ADD.06's fluency median 3000 ms × 1.5 in kindergarten: L = 4500, P = 1500.
    expect(view.container.innerHTML).toContain('--beat: 1500ms');
  });

  it('back from the break offer, the ghost is where it was until the next fruit', async () => {
    services.settings = { timedChallenges: true };
    const log: AnyEventEnvelope[] = [
      event('request.accepted', { workshopId: 'rhythm-orchard', sessionId: 's0', requestId: 'r0' }),
      ...[1000, 1000, 1000].map((l) => attempt({ latencyMs: l, sessionId: 's0' })),
      event('material.produced', {
        workshopId: 'rhythm-orchard',
        sessionId: 's0',
        materials: { fruit: 3 },
      }),
      event('request.completed', {
        workshopId: 'rhythm-orchard',
        sessionId: 's0',
        endedEarly: false,
      }),
      event('request.accepted', {
        workshopId: 'rhythm-orchard',
        sessionId: 'here',
        requestId: 'r1',
      }),
      attempt({ latencyMs: 2500, sessionId: 'here' }),
    ];
    services.events = () => Promise.resolve([...log]);
    const view = render(play('g1-up'));
    await flush();
    const ghostSlot = () =>
      view.container
        .querySelector('[data-testid="orchard-ghost"]')
        ?.closest('[data-fruit-slot]')
        ?.getAttribute('data-fruit-slot') ?? null;
    expect(ghostSlot()).toBeNull();
    // The first fruit, at 2.5 s: the best run had picked two by then.
    services.play = { band: true, earned: 1 };
    view.rerender(play('g1-up'));
    await flush();
    expect(ghostSlot()).toBe('1');
    // Wrong tries (9 s), the break offer, and back to play: no fruit picked, the ghost stays.
    log.push(attempt({ latencyMs: 9000, correct: false, sessionId: 'here' }));
    services.play = { band: false, earned: 1 };
    view.rerender(play('g1-up'));
    await flush();
    services.play = { band: true, earned: 1 };
    view.rerender(play('g1-up'));
    await flush();
    expect(ghostSlot()).toBe('1');
    // The next fruit: asked again (11.5 s + 1 s: the best run had picked all three).
    log.push(attempt({ latencyMs: 1000, sessionId: 'here' }));
    services.play = { band: true, earned: 2 };
    view.rerender(play('g1-up'));
    await flush();
    expect(ghostSlot()).toBe('2');
  });
});

describe('a break before the pick’s ghost read has answered', () => {
  afterEach(() => {
    services.events = () => Promise.resolve([]);
    services.settings = undefined;
    services.play = { band: true, earned: 0 };
  });

  it('the read is not asked again for that fruit when play resumes', async () => {
    services.settings = { timedChallenges: true };
    const log: AnyEventEnvelope[] = [
      event('request.accepted', { workshopId: 'rhythm-orchard', sessionId: 's0', requestId: 'r0' }),
      ...[1000, 1000, 1000].map((l) => attempt({ latencyMs: l, sessionId: 's0' })),
      event('material.produced', {
        workshopId: 'rhythm-orchard',
        sessionId: 's0',
        materials: { fruit: 3 },
      }),
      event('request.completed', {
        workshopId: 'rhythm-orchard',
        sessionId: 's0',
        endedEarly: false,
      }),
      event('request.accepted', {
        workshopId: 'rhythm-orchard',
        sessionId: 'here',
        requestId: 'r1',
      }),
      attempt({ latencyMs: 2500, sessionId: 'here' }),
    ];
    let reads = 0;
    const pending: Array<() => void> = [];
    // The first read (the log, at the start) answers; the pick's read waits until the test says.
    services.events = () => {
      reads += 1;
      if (reads === 1) return Promise.resolve([...log]);
      return new Promise((r) => pending.push(() => r([...log])));
    };
    const props = {
      request: { id: 'r1', reward: { materials: { fruit: 3 } } },
      runner: {},
      onExit: () => {},
      childId: CHILD,
    } as unknown as AppWorkshopProps;
    const play = () => (
      <UiProvider ageMode="g1-up" reducedMotion={false} narrationText={(k) => k}>
        <RhythmOrchardWorkshop {...props} />
      </UiProvider>
    );
    const flush = () =>
      act(async () => {
        for (let i = 0; i < 5; i += 1) await Promise.resolve();
      });
    const view = render(play());
    await flush();
    services.play = { band: true, earned: 1 };
    view.rerender(play());
    await flush();
    expect(reads).toBe(2);
    // The break offer, before the pick's read answers; then back to play, no fruit picked.
    services.play = { band: false, earned: 1 };
    view.rerender(play());
    await flush();
    services.play = { band: true, earned: 1 };
    view.rerender(play());
    await flush();
    expect(reads).toBe(2);
    // The late answer still places the ghost (2.5 s: the best run had picked two).
    await act(async () => {
      for (const go of pending) go();
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    });
    services.play = { band: false, earned: 1 };
    view.rerender(play());
    await flush();
    services.play = { band: true, earned: 1 };
    view.rerender(play());
    await flush();
    const slot = view.container
      .querySelector('[data-testid="orchard-ghost"]')
      ?.closest('[data-fruit-slot]')
      ?.getAttribute('data-fruit-slot');
    expect(slot).toBe('1');
    expect(reads).toBe(2);
  });
});
