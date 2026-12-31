// The friend who asked says thank you when their request really helped (#365): who speaks, after
// which line, how often, and what stops them. The real RequestPlay and the real audio manager; the
// voice is a Web Speech whose lines end when the test says so, so every order of events is a test's
// own. The question screen is a stand-in: only the way a request ends matters here.
import type {
  AudioManager,
  AudioManifest,
  NarrationJson,
  NarrationKey,
  WorkshopId,
} from '@number-island/shared';
import { createAudioManager, UiProvider } from '@number-island/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PierTaskRunner, RequestSummary } from '@/runner/TaskRunner';

const RESIDENTS = [
  {
    id: 'fig',
    name: 'Fig',
    species: 'hedgehog',
    number: 7,
    palette: 'leaf',
  },
  {
    id: 'wim',
    name: 'Wim',
    species: 'puffin',
    number: 4,
    palette: 'sky',
  },
  // Their own words claim a result: true only at the dock, and nowhere.
  {
    id: 'marlo',
    name: 'Marlo',
    species: 'starfish',
    number: 5,
    palette: 'sun',
    thanksAt: ['ten-boat-dock'],
  },
  { id: 'nib', name: 'Nib', species: 'hermit-crab', number: 1, palette: 'coral', thanksAt: [] },
];
const services = vi.hoisted(() => ({
  audio: null as unknown,
  content: null as unknown,
  raise: (e: unknown) => {
    throw e;
  },
}));
services.content = { store: { gameData: { residents: RESIDENTS } } };
vi.mock('@/app/AppServices', async (orig) => ({
  ...(await orig<object>()),
  useAppServices: () => services,
}));
vi.mock('@/runner/useRequestRunner', async (orig) => ({
  ...(await orig<object>()),
  useRaise: () => services.raise,
}));
vi.mock('./PlayScreen', async (orig) => ({
  ...(await orig<object>()),
  PlayItemScreen: (p: { onResponse: (r: object) => void; onNext: () => void }) => (
    <>
      <button type="button" onClick={() => p.onResponse({ kind: 'number', value: 1 })}>
        answer
      </button>
      <button type="button" onClick={p.onNext}>
        next
      </button>
    </>
  ),
}));

const { RequestPlay } = await import('./RequestPlay');

/** The UI package's own test context, by path: that package exports no test code. */
interface FakeContext {
  nodes: { kind: string; startedAt?: number | null; buffer?: { duration: number } | null }[];
}
const { FakeAudioContext } = await vi.importActual<{ FakeAudioContext: new () => FakeContext }>(
  '../../../../../packages/ui/src/audio/testing/fakeAudioContext',
);

const FB = 'fb.correct.1';
const DONE = 'ui.beach.done';
const FIG = 'res.fig.thanks';
const narration = Object.fromEntries(
  [FB, DONE, FIG, 'res.wim.thanks', 'res.marlo.thanks', 'req.thanks', 'island.hello'].map((key) => [
    key,
    { text: key, clips: [`${key}#0`] },
  ]),
) as unknown as NarrationJson;

interface Spoken {
  key: NarrationKey | undefined;
  end: () => void;
  cut: boolean;
}

/** The real manager over a voice the test holds. Without a voice, every line ends unheard. */
async function voice({
  available = true,
  manifest = null as AudioManifest | null,
  ctx = null as FakeContext | null,
  fetchClip = (): Promise<ArrayBuffer> => Promise.reject(new Error('no recordings here')),
} = {}) {
  const spoken: Spoken[] = [];
  const warned: string[] = [];
  let starting: NarrationKey | undefined;
  const manager = createAudioManager({
    narration,
    manifest,
    createContext: () => ctx as unknown as AudioContext | null,
    fetchClip,
    warn: (m) => warned.push(m),
    speech: {
      available,
      speak: () => {
        let end: () => void = () => {};
        const done = new Promise<void>((r) => {
          end = r;
        });
        const line: Spoken = { key: starting, end, cut: false };
        spoken.push(line);
        return {
          done,
          cancel: () => {
            line.cut = true;
            end();
          },
        };
      },
      cancel: () => {},
      prime: () => {},
    },
  });
  manager.subscribe((e) => {
    if (e.type === 'line-start') starting = e.key;
  });
  await manager.unlock();
  services.audio = manager;
  return {
    manager,
    warned,
    keys: () => spoken.map((s) => s.key),
    /** The lines sounding now: never more than one. */
    sounding: () => spoken.filter((s) => !s.cut && !ended.has(s)).map((s) => s.key),
    /** The line in progress is said to its end. */
    finish: async () => {
      const line = spoken.at(-1);
      if (!line) throw new Error('nothing is being said');
      ended.add(line);
      line.end();
      await settle();
    },
  };
}
const ended = new WeakSet<Spoken>();

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

interface End {
  who?: string;
  at?: WorkshopId;
  reason?: RequestSummary['reason'];
  materials?: Record<string, number>;
  decor?: string[];
  ageMode?: 'k' | 'g1-up';
}

function show({
  who = 'fig',
  at = 'treasure-beach',
  reason = 'complete',
  materials = { gem: 3 },
  decor,
  ageMode = 'g1-up',
}: End = {}) {
  const summary = { reason, items: 1, materials } as unknown as RequestSummary;
  const runner = {
    current: () => ({ kind: 'item', item: { prompt: {}, widget: {} } }),
    next: () => null,
    submit: () =>
      Promise.resolve({ correct: true, retry: false, say: { key: FB }, onAiFeedback: () => {} }),
    itemTime: () => {},
    idle: () => {},
    breakOffered: () => false,
    progress: () => ({ done: 1, total: 1, materialEarned: 3 }),
    finish: vi.fn(() => Promise.resolve(summary)),
  } as unknown as PierTaskRunner;
  const onLeave = vi.fn();
  const view = render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k) => k}
      audio={services.audio as AudioManager}
    >
      <RequestPlay
        runner={runner}
        onLeave={onLeave}
        request={{
          residentId: who,
          reward: { materials: { gem: 9 }, ...(decor ? { decor } : {}) },
        }}
        scene={{
          workshop: at,
          // Every workshop but the pier has a ground of its own.
          ...(at === 'practice-pier' ? {} : { ground: { frame: 'frame', strip: 'strip' } }),
          done: DONE,
          bottom: () => null,
          parade: () => <p>parade</p>,
        }}
      />
    </UiProvider>,
  );
  return { ...view, onLeave };
}

/** Plays the one question and goes on, with the feedback line said (or still sounding). */
async function toSummary(v: Awaited<ReturnType<typeof voice>>, end?: End, feedbackSaid = true) {
  const view = show(end);
  await settle();
  // The stand-in's prompt has no line of its own: the question is open.
  fireEvent.click(screen.getByText('answer'));
  await settle();
  if (feedbackSaid && v.keys().at(-1) === FB) await v.finish();
  fireEvent.click(screen.getByText('next'));
  await settle();
  expect(screen.getByTestId('pier-summary')).toBeTruthy();
  return view;
}
const thanks = () => screen.queryByTestId('friend-thanks');
const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
/** The child puts the page away, then (`shown`) comes back to it. */
function pageHidden() {
  const state = vi.spyOn(document, 'visibilityState', 'get');
  const turn = (to: DocumentVisibilityState) =>
    act(() => {
      state.mockReturnValue(to);
      document.dispatchEvent(new Event('visibilitychange'));
    });
  turn('hidden');
  return { shown: () => turn('visible') };
}
const afterFeedback = (keys: (string | undefined)[]) => keys.slice(keys.indexOf(FB) + 1);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('who says thank you, and for what', () => {
  it.each<[string, End, string | null]>([
    ['goods made: the friend who asked', {}, FIG],
    ['another friend: their own line', { who: 'wim' }, 'res.wim.thanks'],
    ['decor alone (the Puzzle Tower)', { materials: {}, decor: ['star'] }, FIG],
    ['played through, nothing made', { materials: {} }, null],
    ['a product counted as zero', { materials: { gem: 0 } }, null],
    ['ended by the day, goods kept', { reason: 'wind-down' }, null],
    ['a break after frustration', { reason: 'frustration' }, null],
    ['a break, decor promised but not granted', { reason: 'frustration', decor: ['star'] }, null],
    ['their claim is true here', { who: 'marlo', at: 'ten-boat-dock' }, 'res.marlo.thanks'],
    ['their claim is not true here', { who: 'marlo' }, 'req.thanks'],
    ['their claim is true nowhere', { who: 'nib', at: 'road-crew' }, 'req.thanks'],
    ['no such friend (the guide asked)', { who: 'guide' }, null],
  ])('%s', async (_, end, line) => {
    const v = await voice();
    await toSummary(v, end);
    expect(thanks()?.querySelector('.ni-bubble__text')?.textContent ?? null).toBe(line);
    expect(thanks()?.getAttribute('data-resident') ?? null).toBe(line ? (end.who ?? 'fig') : null);
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual(line ? [DONE, line] : [DONE]);
  });
});

it.each<[WorkshopId, 'k' | 'g1-up', number]>([
  ['treasure-beach', 'g1-up', 1],
  ['treasure-beach', 'k', 1],
  // The pier's parade shows the friend.
  ['practice-pier', 'g1-up', 0],
  ['practice-pier', 'k', 0],
])('%s, %s: the words are written, the friend drawn beside them (%i)', async (at, ageMode, n) => {
  await toSummary(await voice(), { at, ageMode });
  expect(thanks()?.querySelectorAll('[role="img"]')).toHaveLength(n);
  expect(thanks()?.querySelector('.ni-bubble__text')?.textContent).toBe(FIG);
});

describe('the order of voices: one at a time', () => {
  it('normal: the summary line, then the friend, once', async () => {
    const v = await voice();
    await toSummary(v);
    expect(v.sounding()).toEqual([DONE]);
    await v.finish();
    expect(v.sounding()).toEqual([FIG]);
    await v.finish();
    expect(v.sounding()).toEqual([]);
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
  });

  it('the last answer is still being praised: praise, summary line, friend', async () => {
    const v = await voice();
    await toSummary(v, {}, false);
    expect(v.sounding()).toEqual([FB]);
    await v.finish();
    expect(v.sounding()).toEqual([DONE]);
    await v.finish();
    expect(v.sounding()).toEqual([FIG]);
  });

  it('missing clip: the same order in the on-device voice', async () => {
    const v = await voice({ manifest: { version: 'x', clips: {} } as unknown as AudioManifest });
    await toSummary(v);
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
  });

  it.each([
    ['no voice at all', 'k'],
    ['no voice at all', 'g1-up'],
    ['voice volume 0', 'k'],
    ['voice volume 0', 'g1-up'],
  ] as const)('%s, %s: the words are on screen and Okay works', async (silent, ageMode) => {
    const v = await voice({ available: silent === 'voice volume 0' });
    if (silent === 'voice volume 0') v.manager.setVolumes({ voice: 0, sfx: 0, music: 0 });
    const { onLeave } = await toSummary(v, { ageMode });
    expect(thanks()?.querySelector('.ni-bubble__text')?.textContent).toBe(FIG);
    await press('ui.btn.okay');
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('muted: the same lines run silently, once each', async () => {
    const v = await voice();
    v.manager.setVolumes({ voice: 0, sfx: 0, music: 0 });
    await toSummary(v);
    await v.finish();
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
  });
});

describe('the child’s own taps', () => {
  it('replay: the friend’s bubble says it again, each tap once', async () => {
    const v = await voice();
    await toSummary(v);
    await v.finish();
    await v.finish();
    await press(FIG);
    expect(v.sounding()).toEqual([FIG]);
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG, FIG]);
  });

  it('the friend tapped before their turn: said now, and not again by itself', async () => {
    const v = await voice();
    await toSummary(v);
    await press(FIG);
    expect(v.sounding()).toEqual([FIG]);
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
  });

  it('the summary line asked for again over the friend: nobody starts afterwards', async () => {
    const v = await voice();
    await toSummary(v);
    await v.finish();
    await press(DONE);
    expect(v.sounding()).toEqual([DONE]);
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG, DONE]);
  });
});

describe('leaving and coming back', () => {
  it.each([
    ['during the summary line', 0, [DONE]],
    ['during the thanks', 1, [DONE, FIG]],
  ])('Okay %s: silence, and no friend later', async (_, lines, heard) => {
    const v = await voice();
    const { onLeave } = await toSummary(v);
    for (let i = 0; i < lines; i += 1) await v.finish();
    await press('ui.btn.okay');
    expect(onLeave).toHaveBeenCalledOnce();
    expect(v.sounding()).toEqual([]);
    expect(afterFeedback(v.keys())).toEqual(heard);
  });

  it.each([
    ['during the summary line', 0, [DONE]],
    ['during the thanks', 1, [DONE, FIG]],
  ])('Back %s: silence, and the island’s line is not spoken over', async (_, lines, heard) => {
    const v = await voice();
    const { unmount } = await toSummary(v);
    for (let i = 0; i < lines; i += 1) await v.finish();
    unmount();
    await settle();
    expect(v.sounding()).toEqual([]);
    void v.manager.say('island.hello' as NarrationKey);
    await settle();
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([...heard, 'island.hello']);
  });

  it('Back while the last answer is still praised: only the praise is heard', async () => {
    const v = await voice();
    const { unmount } = await toSummary(v, {}, false);
    unmount();
    await v.finish();
    expect(v.keys()).toEqual([FB]);
  });

  it('page hidden before the friend’s turn: they do not start; the bubble still says it', async () => {
    const v = await voice();
    await toSummary(v);
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await v.finish();
    expect(afterFeedback(v.keys())).toEqual([DONE]);
    hidden.mockRestore();
    await settle();
    expect(afterFeedback(v.keys())).toEqual([DONE]);
    await press(FIG);
    expect(v.sounding()).toEqual([FIG]);
  });

  it('page hidden while they speak: the friend stops; the bubble still says it', async () => {
    const v = await voice();
    await toSummary(v);
    await v.finish();
    expect(v.sounding()).toEqual([FIG]);
    const page = pageHidden();
    expect(v.sounding()).toEqual([]);
    page.shown();
    await settle();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
    await press(FIG);
    expect(v.sounding()).toEqual([FIG]);
  });

  it('page hidden while their recording is fetched: it never starts by itself; a tap plays it', async () => {
    const ctx = new FakeAudioContext();
    let arrive: (data: ArrayBuffer) => void = () => {};
    const fetchClip = vi.fn(() => new Promise<ArrayBuffer>((r) => (arrive = r)));
    const v = await voice({
      // Only the friend's line is recorded; the fake context decodes 1000 bytes as one second.
      manifest: { version: 'x', clips: { [`${FIG}#0`]: { file: 'fig.opus', durationMs: 900 } } },
      ctx,
      fetchClip,
    });
    const recordings = () =>
      ctx.nodes.filter(
        (n) => n.kind === 'bufferSource' && n.startedAt !== null && n.buffer?.duration === 0.9,
      );
    await toSummary(v);
    expect(fetchClip).not.toHaveBeenCalled();
    await v.finish();
    expect(fetchClip).toHaveBeenCalledOnce();
    const page = pageHidden();
    page.shown();
    arrive(new ArrayBuffer(900));
    await settle();
    expect(recordings()).toHaveLength(0);
    await press(FIG);
    expect(recordings()).toHaveLength(1);
    // Neither was ever said by the on-device voice instead.
    expect(afterFeedback(v.keys())).toEqual([DONE]);
  });

  it('the same summary drawn again says nothing by itself', async () => {
    const v = await voice();
    const { rerender } = await toSummary(v);
    await v.finish();
    await v.finish();
    rerender(<p>gone</p>);
    await settle();
    expect(afterFeedback(v.keys())).toEqual([DONE, FIG]);
  });
});
