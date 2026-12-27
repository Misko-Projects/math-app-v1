// What the island shows of a reward that was written late (#376; 06 §8 "Recovery from an update").
//
// The app's own routes over the real store, session, hub and error screen: a child plays a request
// to its end, a part of the workshop is gone, and a write of what they earned fails. The workshop,
// its island and the visit are gone by the time Try again writes it; the server is out of reach, so
// no page loads and the child goes on through the picker. Only the workshop's screen is a stand-in:
// it answers every question right and then asks for the part that is gone.
import './island.test-support';
import * as engine from '@number-island/engine';
import { type GeneratedItem, type SkillId, weekStartOf } from '@number-island/shared';
import type { AudioEvent } from '@number-island/ui';
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { RELOAD_MARK, writesSettled } from '@/app/moduleReload';
import { routes } from '@/app/router';
import type { SessionTimers } from '@/app/session/SessionController';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import type { PierTaskRunner } from '@/runner/TaskRunner';
import { WORKSHOPS } from '@/workshops/registry';
import { layParadeStone } from '@/workshops/road-crew/paradeStone';
import type { AppWorkshopProps } from '@/workshops/types';
import { buildClock, manualClock } from './building/clock';
import * as handover from './handover';
import { handOver, resetHandoverForTests } from './handover';
import type { RequestMoments } from './hub';
import * as brings from './requestMoments';

/** Every question made, so the stand-in screen can answer it. */
const items = vi.hoisted(() => [] as unknown[]);
vi.mock('@number-island/engine', async (original) => {
  const real = await original<typeof import('@number-island/engine')>();
  return {
    ...real,
    generateItem: (...args: Parameters<typeof real.generateItem>) => {
      const item = real.generateItem(...args);
      items.push(item);
      return item;
    },
  };
});
// The planner's own first request, with two questions and a piece of decor to earn.
vi.mock('./planRequests', async (original) => {
  const real = await original<typeof import('./planRequests')>();
  return {
    ...real,
    planIslandRequests: (...args: Parameters<typeof real.planIslandRequests>) => {
      const plan = real.planIslandRequests(...args);
      const [first] = plan.requests;
      const task = first?.tasks.find((t) => t.mode === 'item');
      if (!first || !task) throw new Error('the planner offered no question');
      const reward = { materials: { stone: 2 }, decor: ['telescope'] };
      const request = { ...first, workshopId: 'practice-pier', tasks: [task, task], reward };
      return { requests: [request], warmup: null };
    },
  };
});

configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 60_000 });

/** Whether the stand-in workshop lays a road stone at its end, as Road Crew does. */
let laysStone = false;
let services: AppServices | null = null;
let restore = () => {};
const reload = vi.fn();
/** The kinds of event the device has no room for. */
const full = new Set<string>();

const GONE = 'play, then the part that is gone';
const HOME = 'play, then go home';
const LEAVE = 'go home at once';

function StandIn({ runner, childId, onRoadStone, onExit }: AppWorkshopProps) {
  const [gone, setGone] = useState(false);
  if (gone) throw new TypeError('Failed to fetch dynamically imported module');
  const play = async () => {
    await playToEnd(runner);
    if (!laysStone || !services) return;
    const { store, content } = services;
    // What it made is in the Storehouse, whether or not the decor could be granted.
    await runner.finish().catch(() => {});
    const laying = layParadeStone(store, childId, content.store.gameData, { stone: 2 });
    onRoadStone(laying);
    await laying;
  };
  return (
    <>
      <button type="button" onClick={() => void play().then(() => setGone(true))}>
        {GONE}
      </button>
      <button type="button" onClick={() => void play().then(() => onExit('completed'))}>
        {HOME}
      </button>
      <button type="button" onClick={() => onExit('completed')}>
        {LEAVE}
      </button>
    </>
  );
}

async function playToEnd(runner: PierTaskRunner): Promise<void> {
  for (let task = runner.current(); task; task = runner.next())
    await runner.submit(engine.itemExampleCorrect(items.at(-1) as GeneratedItem), {
      latencyMs: 2000,
    });
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const w of WORKSHOPS) vi.spyOn(w, 'load').mockResolvedValue({ default: StandIn } as never);
  // The server is out of reach: no page would load.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
  vi.stubGlobal('location', { ...window.location, reload });
});
afterEach(async () => {
  full.clear();
  await writesSettled();
  cleanup();
  services?.dispose();
  services = null;
  resetHandoverForTests();
  laysStone = false;
  restore();
  localStorage.clear();
  sessionStorage.removeItem(RELOAD_MARK);
  reload.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Lets time pass on the device's clock, and the session count it. */
let pass: (ms: number) => Promise<void> = async () => {};

async function open({ strict = false } = {}): Promise<AppServices> {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const ticks = new Set<() => void>();
  const timers: SessionTimers = {
    setInterval: (fn) => {
      ticks.add(fn);
      return fn;
    },
    clearInterval: (fn) => void ticks.delete(fn as () => void),
  };
  const app = await device.boot({
    session: { timers, visibility: { visible: () => true, subscribe: () => () => {} } },
  });
  services = app;
  pass = (ms) =>
    act(async () => {
      device.clock.advance(ms);
      for (const tick of [...ticks]) tick();
    });
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
  await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Leo'), createdAt: 2 });
  const { append, appendBatch } = app.store;
  const noRoom = () => Promise.reject(new DOMException('Full', 'QuotaExceededError'));
  vi.spyOn(app.store, 'append').mockImplementation(((...args: Parameters<typeof append>) =>
    full.has(args[0]) ? noRoom() : append.apply(app.store, args)) as never);
  vi.spyOn(app.store, 'appendBatch').mockImplementation((events, opts) =>
    events.some((e) => full.has(e.type)) ? noRoom() : appendBatch.call(app.store, events, opts),
  );
  const page = (
    <AppProviders services={app}>
      <RouterProvider router={createMemoryRouter(routes)} />
    </AppProviders>
  );
  render(strict ? <StrictMode>{page}</StrictMode> : page);
  await click(await screen.findByTestId('tap-to-start'));
  return app;
}

const click = (button: HTMLElement) => act(async () => void fireEvent.click(button));
const tap = async (name: string | RegExp) => click(await screen.findByRole('button', { name }));
const card = () => document.querySelector<HTMLElement>('[data-request]');

/** From the picker to the child's island, its request on screen. */
async function pick(name: string) {
  await tap(name);
  await screen.findByTestId('child-home');
  await waitFor(() => expect(card()).not.toBeNull());
}
/** Opens the island's request, plays it to its end and leaves it one way or the other. */
async function playRequest(then: string) {
  await click(card() as HTMLElement);
  await tap(then);
}

/** What the island shows arriving beside the Storehouse, or null. */
const arriving = () => {
  const tray = screen.queryByTestId('arrived');
  if (!tray) return null;
  return {
    materials: Number(tray.dataset.count),
    decor: (tray.dataset.decor ?? '').split(' ').filter(Boolean),
  };
};
const payloads = async (type: string) =>
  ((await services?.store.events()) ?? []).filter((e) => e.type === type).map((e) => e.payload);

/** The write that failed is made by Try again; no page loads, so the child goes back themselves. */
async function writeLate(type: string) {
  await screen.findByTestId('route-error');
  expect(await payloads(type)).toEqual([]);
  full.clear();
  await tap('Try again');
  await waitFor(async () => expect(await payloads(type)).toHaveLength(1));
  await tap('Back to the island');
  await screen.findByTestId('profile-cards');
}
/** The visit ends: the picker is back. */
async function allDone() {
  await tap('All done');
  await screen.findByTestId('profile-cards');
}

const BOTH = { materials: 2, decor: ['telescope'] };

/** One request, played right to its end: everything it earned is in the log once. */
async function expectPaidOnce() {
  expect(await payloads('collection.unlocked')).toEqual([{ kind: 'decor', id: 'telescope' }]);
  expect(await payloads('material.produced')).toEqual([
    expect.objectContaining({ materials: { stone: 2 } }),
  ]);
  expect(await payloads('request.completed')).toHaveLength(1);
  expect(await payloads('goal.progress')).toHaveLength(1);
  expect(reload).not.toHaveBeenCalled();
}

it.each([
  ['', false],
  [' (StrictMode)', true],
])(
  'decor granted late, after the workshop and its island are gone, arrives on the next island, once%s',
  async (_, strict) => {
    const app = await open({ strict });
    await pick('Mia');
    full.add('collection.unlocked');
    await playRequest(GONE);
    await writeLate('collection.unlocked');
    await pick('Mia');
    expect((await app.store.collection()).decorOwned.telescope).toBe(1);
    await expectPaidOnce();
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    // The next visit shows it no second time.
    await allDone();
    await pick('Mia');
    expect(arriving()).toBeNull();
    await expectPaidOnce();
  },
);

it.each([
  ['materials', 'material.produced'],
  ['the shell', 'goal.progress'],
])('%s written late: what the request earned arrives on the next island', async (_, type) => {
  await open();
  await pick('Mia');
  full.add(type);
  await playRequest(GONE);
  await writeLate(type);
  await pick('Mia');
  await expectPaidOnce();
  await waitFor(() => expect(arriving()).toEqual(BOTH));
});

it('a road stone laid before a late write: the next island counts on to it', async () => {
  laysStone = true;
  const app = await open();
  await pick('Mia');
  full.add('collection.unlocked');
  await playRequest(GONE);
  await writeLate('collection.unlocked');
  const phrases = vi.spyOn(app.audio, 'sayPhrases');
  await pick('Mia');
  await expectPaidOnce();
  expect(await payloads('road.extended')).toEqual([{ to: 1 }]);
  await waitFor(() => expect(arriving()).toEqual({ materials: 1, decor: ['telescope'] }));
  await waitFor(() =>
    expect(phrases.mock.calls.map(([parts]) => parts[0])).toContainEqual({ number: 1 }),
  );
});

it('nothing failed but the part: what was earned arrives on the next island too', async () => {
  await open();
  await pick('Mia');
  await playRequest(GONE);
  await screen.findByTestId('route-error');
  await tap('Back to the island');
  await pick('Mia');
  await expectPaidOnce();
  await waitFor(() => expect(arriving()).toEqual(BOTH));
});

it('a sibling who plays first sees and uses up nothing of it; it waits for the child who earned it', async () => {
  await open();
  await pick('Mia');
  full.add('collection.unlocked');
  await playRequest(GONE);
  await writeLate('collection.unlocked');
  await expectPaidOnce();
  await pick('Leo');
  expect(arriving()).toBeNull();
  // Leo's own request brings his own things, and those alone.
  await playRequest(HOME);
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await allDone();
  await pick('Mia');
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  expect(await payloads('collection.unlocked')).toHaveLength(2);
});

it('two requests owed: nothing shown arrives again, and what is new of both is one arrival', async () => {
  await open();
  await pick('Mia');
  full.add('collection.unlocked');
  // The workshop closes as it should: its island shows the materials, the grant is owed.
  await playRequest(HOME);
  await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor: [] }));
  await waitFor(() => expect(card()).not.toBeNull());
  await pass(1000);
  // The island plans again, so the next request is another one.
  await allDone();
  await pick('Mia');
  expect(arriving()).toBeNull();
  await playRequest(GONE);
  await screen.findByTestId('route-error');
  full.clear();
  await tap('Try again');
  await waitFor(async () => expect(await payloads('collection.unlocked')).toHaveLength(2));
  await tap('Back to the island');
  await pick('Mia');
  // Both pieces, and the second request's stones alone.
  await waitFor(() =>
    expect(arriving()).toEqual({ materials: 2, decor: ['telescope', 'telescope'] }),
  );
  expect(await payloads('material.produced')).toHaveLength(2);
});

/** Mia fills her jar with a request whose end is written late; she is back at the picker. */
async function fillJarLate(): Promise<number> {
  const app = await open();
  const target = (await app.store.childSettings(CHILD_K)).weeklyGoal;
  const { timezone } = await app.store.familySettings();
  const weekStart = weekStartOf(app.store.now(), timezone);
  for (let n = 1; n < target; n += 1)
    await app.store.append(
      'goal.progress',
      { weekStart, delta: 1, requestId: `before-${n}`, target },
      { childId: CHILD_K },
    );
  await pick('Mia');
  full.add('request.completed');
  await playRequest(GONE);
  await writeLate('request.completed');
  return target;
}

it('the code of a late card is gone too: the island stays, and the rest arrives without the card', async () => {
  // First of the two, while the card's code has not been loaded.
  vi.doMock('./moments/MomentCards', () => {
    throw new TypeError('Failed to fetch dynamically imported module');
  });
  try {
    const target = await fillJarLate();
    await pick('Mia');
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    await pass(1000);
    expect(screen.queryByTestId('route-error')).toBeNull();
    expect(screen.queryByTestId('jar-full-moment')).toBeNull();
    // The jar itself is full.
    expect(screen.getByTestId('weekly-jar').dataset.shells).toBe(String(target));
  } finally {
    vi.doUnmock('./moments/MomentCards');
  }
});

it('a shell that filled the jar, written late: its card shows on the next island, once', async () => {
  const target = await fillJarLate();
  await pick('Mia');
  const jar = await screen.findByTestId('jar-full-moment');
  await act(async () => void fireEvent.click(jar));
  await waitFor(() => expect(screen.queryByTestId('jar-full-moment')).toBeNull());
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await allDone();
  await pick('Mia');
  await pass(1000);
  expect(screen.queryByTestId('jar-full-moment')).toBeNull();
  expect(await payloads('goal.progress')).toHaveLength(target);
});

const LATE = { requestId: 'late', materials: { stone: 3 }, decor: [] };

it('a visit that winds down shows nothing late: it waits for the next island', async () => {
  await open();
  await pick('Mia');
  await click(card() as HTMLElement);
  await screen.findByRole('button', { name: LEAVE });
  // An earlier request of hers is written now, and her time is up during this one.
  handOver(CHILD_K, LATE);
  await pass(10 * 60_000);
  await tap(LEAVE);
  await screen.findByTestId('sunset');
  await tap('Okay!');
  await pick('Mia');
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
});

it('a write that ends while the island is open arrives there; during a request, with its result', async () => {
  await open();
  await pick('Mia');
  await act(async () => handOver(CHILD_G2, LATE));
  expect(arriving()).toBeNull();
  await act(async () => handOver(CHILD_K, LATE));
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
  await waitFor(() => expect(card()).not.toBeNull());
  await click(card() as HTMLElement);
  await screen.findByRole('button', { name: HOME });
  await act(async () => handOver(CHILD_K, { ...LATE, requestId: 'later' }));
  await tap(HOME);
  await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
});

/** The first of what `sayPhrases` was asked to say, call by call: a stone's number is one. */
const counted = (phrases: { mock: { calls: unknown[][] } }) =>
  phrases.mock.calls.flatMap(([parts]) => {
    const first = (parts as { number?: number }[])[0];
    return first?.number === undefined ? [] : [first.number];
  });
/** Whatever was asked to be said by its key, call by call. */
const said = (say: { mock: { calls: unknown[][] } }, key: string) =>
  say.mock.calls.filter(([id]) => id === key).length;

it('what comes in after the island greeted the child is still told: the stone counted, the things named, once', async () => {
  const app = await open();
  const phrases = vi.spyOn(app.audio, 'sayPhrases');
  const say = vi.spyOn(app.audio, 'say');
  await pick('Mia');
  await waitFor(() => expect(say).toHaveBeenCalled());
  expect(said(say, 'ui.island.made')).toBe(0);
  // A stone: the island counts on to it.
  await act(async () =>
    handOver(CHILD_K, { requestId: 'road', materials: {}, decor: [], road: 1 }),
  );
  await waitFor(() => expect(counted(phrases)).toEqual([1]));
  // Then stones for the Storehouse: they are named, and the road is not counted again.
  await waitFor(() => expect(screen.queryByTestId('home-corner')).not.toBeNull());
  await act(async () => handOver(CHILD_K, LATE));
  await pass(5000);
  await waitFor(() => expect(said(say, 'ui.island.made')).toBe(1));
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
  expect(counted(phrases)).toEqual([1]);
  // The next visit tells none of it again.
  await allDone();
  await pick('Mia');
  await pass(5000);
  expect(counted(phrases)).toEqual([1]);
  expect(said(say, 'ui.island.made')).toBe(1);
});

// Its stones reached an island at once; its decor could only be granted later (#364).
const FIRST = { requestId: 'two-parts', materials: { stone: 2 }, decor: [] };
const WITH_DECOR = { ...FIRST, decor: ['telescope'] };
/** Every key asked to be said, call by call. */
const keysOf = (say: { mock: { calls: unknown[][] } }) => say.mock.calls.map(([key]) => key);
/** Every line that names what arrived, in the order it was said. */
const arrivalLines = (say: { mock: { calls: unknown[][] } }) =>
  keysOf(say).filter((k) => k === 'ui.island.made' || k === 'ui.puzzle.card');

/** The speaker beside the guide's bubble. */
const replay = () =>
  click(within(screen.getByTestId('island-line')).getByRole('button', { name: 'Hear it again' }));

it('decor that comes in after its materials, on the same island: named for its place, the Storehouse not again', async () => {
  const app = await open();
  const say = vi.spyOn(app.audio, 'say');
  await pick('Mia');
  await waitFor(() => expect(say).toHaveBeenCalled());
  await act(async () => handOver(CHILD_K, FIRST));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made']));
  await act(async () => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
  await pass(5000);
  expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']);
  // The bubble and its speaker are about the news too, not about the Storehouse again.
  expect(screen.getByTestId('island-line').textContent).toContain('A new thing for your island');
  await replay();
  expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card', 'ui.puzzle.card']);
});

/** A look at the guides and back: the island is another one, with the same things beside it. */
async function lookAtGuides(meanwhile: () => void = () => {}) {
  await click(screen.getByTestId('island-guide'));
  await waitFor(() => expect(screen.queryByTestId('child-home')).toBeNull());
  await act(async () => meanwhile());
  await tap('Go home');
  await screen.findByTestId('child-home');
  await pass(5000);
}

it('the news stays the news after a look at the guides', async () => {
  const app = await open();
  await pick('Mia');
  const say = voice(app.audio);
  await act(async () => handOver(CHILD_K, FIRST));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made']));
  await act(async () => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
  await lookAtGuides();
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  expect(screen.getByTestId('island-line').textContent).toContain('A new thing for your island');
  await replay();
  expect(arrivalLines(say).filter((k) => k === 'ui.island.made')).toHaveLength(1);
});

it('decor that comes in while the child looks at the guides: it alone is named on the way back', async () => {
  const app = await open();
  await pick('Mia');
  const say = voice(app.audio);
  await act(async () => handOver(CHILD_K, FIRST));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made']));
  await lookAtGuides(() => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
  expect(screen.getByTestId('island-line').textContent).toContain('A new thing for your island');
});

it('the same after a stone was counted: the decor is named, the stone not counted again', async () => {
  const app = await open();
  const phrases = vi.spyOn(app.audio, 'sayPhrases');
  await pick('Mia');
  const say = voice(app.audio);
  const road = { ...FIRST, road: 1 };
  await act(async () => handOver(CHILD_K, road));
  await waitFor(() => expect(counted(phrases)).toEqual([1]));
  await waitFor(() => expect(screen.queryByTestId('home-corner')).not.toBeNull());
  await lookAtGuides(() => handOver(CHILD_K, { ...road, decor: ['telescope'] }));
  await waitFor(() => expect(arrivalLines(say).at(-1)).toBe('ui.puzzle.card'));
  expect(arrivalLines(say)).not.toContain('ui.island.made');
  expect(counted(phrases)).toEqual([1]);
});

/** The audio is busy with another line until the returned call: whatever is queued waits. */
function busy(manager: AppServices['audio']): () => void {
  Object.defineProperty(manager, 'speaking', { configurable: true, get: () => true });
  return () => Reflect.deleteProperty(manager, 'speaking');
}

it('a stone still waiting to be counted when the child looks at the guides is counted on the way back, once', async () => {
  const app = await open();
  const phrases = vi.spyOn(app.audio, 'sayPhrases');
  await pick('Mia');
  await pass(5000);
  const free = busy(app.audio);
  const road = { ...FIRST, road: 1 };
  await act(async () => handOver(CHILD_K, road));
  await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor: [] }));
  await lookAtGuides(() => handOver(CHILD_K, { ...road, decor: ['telescope'] }));
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  expect(counted(phrases)).toEqual([]);
  free();
  await pass(5000);
  await waitFor(() => expect(counted(phrases)).toEqual([1]));
  await pass(5000);
  expect(counted(phrases)).toEqual([1]);
});

it.each([
  ['the decor comes in meanwhile', true],
  ['the decor was waiting too', false],
])(
  'goods still waiting to be named when the child looks at the guides are named on the way back: %s',
  async (_, meanwhile) => {
    const app = await open();
    await pick('Mia');
    await pass(5000);
    const say = voice(app.audio);
    const free = busy(app.audio);
    await act(async () => handOver(CHILD_K, FIRST));
    await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor: [] }));
    const decor = () => handOver(CHILD_K, WITH_DECOR);
    if (!meanwhile) {
      await act(async () => decor());
      await waitFor(() => expect(arriving()).toEqual(BOTH));
    }
    await lookAtGuides(meanwhile ? decor : undefined);
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    expect(arrivalLines(say)).toEqual([]);
    free();
    await pass(5000);
    await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
    expect(screen.getByTestId('island-line').textContent).toContain('Storehouse');
  },
);

/** Everything told of what arrived, in order: a line by its key, a counted stone by its number. */
function toldInOrder(manager: AppServices['audio']) {
  const say = voice(manager);
  const order: (string | number)[] = [];
  const speak = say.getMockImplementation();
  say.mockImplementation(async (key, vars) => {
    if (key === 'ui.island.made' || key === 'ui.puzzle.card') order.push(key);
    await speak?.(key, vars);
  });
  vi.spyOn(manager, 'sayPhrases').mockImplementation(async (parts) => {
    const first = (parts as { number?: number }[])[0];
    if (first?.number !== undefined) order.push(first.number);
  });
  return order;
}
const STONE = { requestId: 'stone', materials: {}, decor: [], road: 1 };
const DECOR = { requestId: 'decor', materials: {}, decor: ['telescope'] };
const GOODS = { requestId: 'goods', materials: { stone: 2 }, decor: [] };

// Goods are named; then, while the voice is busy, more comes in, before, during and after a look
// at the guides. A count tells of its stone alone: every other thing keeps its own line.
it.each([
  ['the stone waits, the decor comes in at the guides', [STONE], [DECOR], [1, 'ui.puzzle.card']],
  ['the stone and the decor come in at the guides', [], [STONE, DECOR], [1, 'ui.puzzle.card']],
  ['the stone and the decor both wait', [STONE, DECOR], [], [1, 'ui.puzzle.card']],
  ['the decor waits, the stone comes in at the guides', [DECOR], [STONE], ['ui.puzzle.card', 1]],
  ['the stone waits, more goods come in at the guides', [STONE], [GOODS], [1, 'ui.island.made']],
])(
  'a stone and other news across a look at the guides, each told once: %s',
  async (_, before, atGuides, after) => {
    const app = await open();
    await pick('Mia');
    await pass(5000);
    const order = toldInOrder(app.audio);
    await act(async () => handOver(CHILD_K, FIRST));
    await waitFor(() => expect(order).toEqual(['ui.island.made']));
    await pass(5000);
    const free = busy(app.audio);
    for (const done of before) await act(async () => handOver(CHILD_K, done));
    await lookAtGuides(() => {
      for (const done of atGuides) handOver(CHILD_K, done);
    });
    await waitFor(() => expect(screen.queryByTestId('arrived')).not.toBeNull());
    expect(order).toEqual(['ui.island.made']);
    free();
    await pass(5000);
    await waitFor(() => expect(order).toEqual(['ui.island.made', ...after]));
    await pass(5000);
    // Nothing is told again after another look at the guides, but the line the bubble shows.
    expect(order).toEqual(['ui.island.made', ...after]);
  },
);

it('goods, a stone and decor all waiting at a look at the guides: each is told once, in order', async () => {
  const app = await open();
  await pick('Mia');
  await pass(5000);
  const order = toldInOrder(app.audio);
  const free = busy(app.audio);
  await act(async () => handOver(CHILD_K, FIRST));
  await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor: [] }));
  await act(async () => handOver(CHILD_K, STONE));
  await lookAtGuides(() => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor: ['telescope'] }));
  free();
  await pass(5000);
  const all = ['ui.island.made', 1, 'ui.puzzle.card'];
  await waitFor(() => expect(order).toEqual(all));
  await pass(5000);
  expect(order).toEqual(all);
});

it('a stone and decor waiting on the same island: the decor is named once the count is over', async () => {
  const app = await open();
  await pick('Mia');
  await pass(5000);
  const order = toldInOrder(app.audio);
  const free = busy(app.audio);
  await act(async () => handOver(CHILD_K, STONE));
  await act(async () => handOver(CHILD_K, DECOR));
  free();
  await waitFor(() => expect(order).toEqual([1]));
  // The count's step has not passed: its next number would cut a line that started now.
  await act(async () => {});
  expect(order).toEqual([1]);
  await pass(5000);
  await waitFor(() => expect(order).toEqual([1, 'ui.puzzle.card']));
});

it('leaving for the guides while the goods are named: the decor is still named on the way back', async () => {
  const app = await open();
  await pick('Mia');
  await pass(5000);
  const say = voice(app.audio);
  const speak = say.getMockImplementation();
  // The goods' line is cut off: it never reports its end.
  say.mockImplementation(async (key, vars) => {
    if (key !== 'ui.island.made') await speak?.(key, vars);
  });
  await act(async () => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made']));
  await pass(5000);
  expect(arrivalLines(say)).toEqual(['ui.island.made']);
  await lookAtGuides();
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
});

// Every order of up to three arrivals, instead of the orders someone thought of: goods, a road
// stone, the goods' own decor, and decor of an earlier request. Each comes in while the voice is
// free or busy; the child looks at the guides at every position or not at all, with none, some or
// all of the rest coming in there; and every line is said to its end before the next step, or none
// is (so the child also leaves, and more comes in, in the middle of a line or a count).
// The rule: every arrival is told exactly once, in the order it came, and then nothing more.
type Kind = 'goods' | 'stone' | 'decor' | 'earlier';
interface Order {
  kinds: Kind[];
  busy: boolean[];
  /** The look at the guides: before which arrival, and how many come in there. */
  guides: { at: number; there: number } | null;
  /** No line is said to its end before the next step. */
  cut: boolean;
}
function everyOrder(): Order[] {
  const kinds: Kind[] = ['goods', 'stone', 'decor', 'earlier'];
  const sequences: Kind[][] = [];
  const grow = (sequence: Kind[]) => {
    if (sequence.length > 0) sequences.push(sequence);
    if (sequence.length < 3)
      for (const kind of kinds) if (!sequence.includes(kind)) grow([...sequence, kind]);
  };
  grow([]);
  const orders: Order[] = [];
  for (const sequence of sequences) {
    const n = sequence.length;
    const looks: Order['guides'][] = [null];
    for (let pos = 0; pos <= n; pos += 1)
      for (let there = 0; there <= n - pos; there += 1) looks.push({ at: pos, there });
    for (const guides of looks) {
      // At the guides the voice is the guide chooser's: free or busy makes no difference there.
      const outside = n - (guides?.there ?? 0);
      for (let bits = 0; bits < 2 ** outside; bits += 1)
        for (const cut of [false, true]) {
          const busyOf = (i: number) => Math.floor(bits / 2 ** i) % 2 === 1;
          let seen = -1;
          const busyNow = sequence.map((_, i) => {
            if (guides && i >= guides.at && i < guides.at + guides.there) return false;
            seen += 1;
            return busyOf(seen);
          });
          orders.push({ kinds: sequence, busy: busyNow, guides, cut });
        }
    }
  }
  return orders;
}
const nameOf = (o: Order) =>
  `${o.kinds.map((k, i) => (o.busy[i] ? `${k} (busy)` : k)).join(', ')}; ${
    o.guides ? `guides before ${o.guides.at} with ${o.guides.there}` : 'no guides'
  }${o.cut ? '; lines cut' : ''}`;

/** A voice the test moves: a line lasts until it is ended or another one cuts it. */
function slowVoice(manager: AppServices['audio'], told: string[], firstOf: () => number) {
  const listeners = new Set<(event: AudioEvent) => void>();
  vi.spyOn(manager, 'subscribe').mockImplementation((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  });
  const tell = (event: AudioEvent) => {
    for (const listener of [...listeners]) listener(event);
  };
  let lineId = 1_000_000;
  let now: { id: number; over: () => void } | null = null;
  let held = false;
  Object.defineProperty(manager, 'speaking', { configurable: true, get: () => held || !!now });
  const end = (reason: 'done' | 'cancelled') => {
    const line = now;
    now = null;
    if (!line) return;
    tell({ type: 'line-end', lineId: line.id, reason });
    line.over();
  };
  vi.spyOn(manager, 'cancelSpeech').mockImplementation(() => end('cancelled'));
  vi.spyOn(manager, 'say').mockImplementation((key) => {
    end('cancelled');
    if (key === 'ui.island.made' || key === 'ui.puzzle.card') told.push(key);
    lineId += 1;
    const id = lineId;
    return new Promise<void>((over) => {
      now = { id, over };
      tell({
        type: 'line-start',
        lineId: id,
        key,
        text: key,
        voice: 'guide',
        via: 'clips',
        clips: [],
      });
    });
  });
  vi.spyOn(manager, 'sayPhrases').mockImplementation(async (parts) => {
    end('cancelled');
    const [part] = parts as { number?: number }[];
    if (part?.number === firstOf()) told.push('stone');
  });
  return {
    speaking: () => now !== null,
    finish: () => end('done'),
    hold(on: boolean) {
      held = on;
      if (!on) tell({ type: 'line-end', lineId: 0, reason: 'done' });
    },
  };
}

// All of them take minutes: `ARRIVAL_ORDERS=all` runs them, and a gate a fixed spread of them.
const EVERY = process.env.ARRIVAL_ORDERS === 'all' ? 1 : 83;
const ORDERS = everyOrder().filter((_, i) => i % EVERY === 0);
const PER_VISIT = 12;
const VISITS = Array.from({ length: Math.ceil(ORDERS.length / PER_VISIT) }, (_, i) =>
  ORDERS.slice(i * PER_VISIT, (i + 1) * PER_VISIT),
);

it.each(VISITS.map((orders, i) => [i + 1, orders] as const))(
  'whatever order things come in, each is told once, in that order: visit %i',
  async (_, orders) => {
    const clock = manualClock();
    const realClock = buildClock.current;
    buildClock.current = clock;
    const takes = vi.spyOn(handover, 'takeWaiting');
    try {
      const app = await open();
      const told: string[] = [];
      let road = 0;
      // The count starts at most four stones before the one it counts on to.
      const voiceNow = slowVoice(app.audio, told, () => Math.max(1, road - 4));
      await pick('Mia');
      const tick = () => act(async () => new Promise((r) => setTimeout(r, 0)));
      const settle = async () => {
        for (let i = 0; i < 4; i += 1) await tick();
      };
      /** Every line said to its end and every count over, until nothing more begins. */
      const quiet = async () => {
        for (let still = 0; still < 3; still += 1) {
          await tick();
          if (!voiceNow.speaking() && clock.pending() === 0) continue;
          still = -1;
          await act(async () => {
            voiceNow.finish();
            clock.advance(1000);
          });
        }
      };
      const look = async (meanwhile: () => void) => {
        await click(screen.getByTestId('island-guide'));
        await waitFor(() => expect(screen.queryByTestId('child-home')).toBeNull(), { interval: 5 });
        await act(async () => meanwhile());
        await tap('Go home');
        await waitFor(() => expect(screen.queryByTestId('home-corner')).not.toBeNull(), {
          interval: 5,
        });
        await settle();
      };
      await settle();
      await quiet();
      let id = 0;
      const wrong: string[] = [];
      for (const order of orders) {
        id += 1;
        told.length = 0;
        takes.mockClear();
        // The earlier request's goods are an old story: only its decor is still to come.
        const owed = { requestId: `earlier-${id}`, materials: { stone: 1 }, decor: [] };
        handover.noteShown(CHILD_K, owed);
        const goods = { requestId: `goods-${id}`, materials: {}, decor: [] as string[] };
        const come = (kind: Kind) => {
          if (kind === 'stone') {
            road += 1;
            handOver(CHILD_K, { requestId: `stone-${id}`, materials: {}, decor: [], road });
          } else if (kind === 'earlier') handOver(CHILD_K, { ...owed, decor: ['telescope'] });
          else {
            if (kind === 'goods') goods.materials = { stone: 1 };
            else goods.decor = ['telescope'];
            handOver(CHILD_K, { ...goods } as Parameters<typeof handOver>[1]);
          }
        };
        const step = () => (order.cut ? settle() : quiet());
        for (let i = 0; i <= order.kinds.length; i += 1) {
          if (order.guides?.at === i) {
            const there = order.kinds.slice(i, i + order.guides.there);
            await look(() => there.forEach(come));
            await step();
            i += there.length;
          }
          const kind = order.kinds[i];
          if (!kind) break;
          await act(async () => voiceNow.hold(order.busy[i] === true));
          await act(async () => come(kind));
          await step();
        }
        await act(async () => voiceNow.hold(false));
        await quiet();
        // What an island takes together is one arrival (06 §8): its stone's count stands for its
        // goods, and its decor has one line.
        const expected = takes.mock.results.flatMap(({ value }) => {
          if (!value) return [];
          const decor = value.decor.length > 0 ? ['ui.puzzle.card'] : [];
          if (value.road !== undefined) return ['stone', ...decor];
          return [...(handover.hasMaterials(value.materials) ? ['ui.island.made'] : []), ...decor];
        });
        // Every arrival was taken by an island: none is missing from what is due.
        const taken = takes.mock.results.flatMap(({ value }) => (value ? [value] : []));
        const has = (kind: Kind) => (order.kinds.includes(kind) ? 1 : 0);
        expect([
          taken.filter((r) => handover.hasMaterials(r.materials)).length,
          taken.filter((r) => r.road !== undefined).length,
          taken.flatMap((r) => r.decor).length,
        ]).toEqual([has('goods'), has('stone'), has('decor') + has('earlier')]);
        const once = [...told];
        await look(() => {});
        await quiet();
        if (told.join() !== expected.join())
          wrong.push(
            `${nameOf(order)}: due ${expected.join()}; told ${once.join()}; then ${told.slice(once.length).join()}`,
          );
      }
      expect(wrong).toEqual([]);
    } finally {
      buildClock.current = realClock;
      Reflect.deleteProperty(services?.audio ?? {}, 'speaking');
    }
  },
);

it('decor that comes in after its materials, on the next island: it alone is shown and named', async () => {
  const app = await open();
  const say = vi.spyOn(app.audio, 'say');
  await pick('Mia');
  await act(async () => handOver(CHILD_K, FIRST));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made']));
  await allDone();
  await act(async () => handOver(CHILD_K, WITH_DECOR));
  await pick('Mia');
  await waitFor(() => expect(arriving()).toEqual({ materials: 0, decor: ['telescope'] }));
  await waitFor(() => expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']));
  await pass(5000);
  expect(arrivalLines(say)).toEqual(['ui.island.made', 'ui.puzzle.card']);
});

/** A voice that says every line to its end: with none, a reading stops at its first line. */
function voice(manager: AppServices['audio']) {
  const listeners = new Set<(event: AudioEvent) => void>();
  const subscribe = manager.subscribe.bind(manager);
  vi.spyOn(manager, 'subscribe').mockImplementation((listener) => {
    listeners.add(listener);
    const off = subscribe(listener);
    return () => {
      listeners.delete(listener);
      off();
    };
  });
  let lineId = 1_000_000;
  return vi.spyOn(manager, 'say').mockImplementation(async (key) => {
    lineId += 1;
    for (const tell of [...listeners])
      tell({ type: 'line-start', lineId, key, text: key, voice: 'guide', via: 'clips', clips: [] });
    for (const tell of [...listeners]) tell({ type: 'line-end', lineId, reason: 'done' });
  });
}

it('materials and decor that come in together after the greeting: each is named once', async () => {
  const app = await open();
  const say = voice(app.audio);
  await pick('Mia');
  await waitFor(() => expect(say).toHaveBeenCalled());
  await act(async () => handOver(CHILD_K, WITH_DECOR));
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  const both = ['ui.island.made', 'ui.puzzle.card'];
  await waitFor(() => expect(arrivalLines(say)).toEqual(both));
  // Its speaker says both again.
  await replay();
  await waitFor(() => expect(arrivalLines(say)).toEqual([...both, ...both]));
});

it('back from a request with goods and decor: the bubble says where the goods are, its speaker says both', async () => {
  const app = await open();
  await pick('Mia');
  const say = voice(app.audio);
  await playRequest(HOME);
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  const both = ['ui.island.made', 'ui.puzzle.card'];
  await waitFor(() => expect(arrivalLines(say)).toEqual(both));
  expect(screen.getByTestId('island-line').textContent).toContain(
    'Look! Your new things are in the Storehouse.',
  );
  await replay();
  await waitFor(() => expect(arrivalLines(say)).toEqual([...both, ...both]));
});

/** Into the island's request, long enough to earn time for decorating, and home again. */
async function playThenDecorate() {
  await click(card() as HTMLElement);
  await screen.findByRole('button', { name: HOME });
  await pass(4 * 60_000);
  await tap(HOME);
  await screen.findByTestId('child-home');
  await tap('Decorate');
  await screen.findByTestId('decor-tray');
}

it('a child who is decorating is not shown it behind the mode: it waits, for the next island too', async () => {
  await open();
  await pick('Mia');
  await playThenDecorate();
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await act(async () => handOver(CHILD_K, LATE));
  expect(arriving()).toEqual(BOTH);
  // Closed, the mode makes room for it.
  await tap('Decorate');
  await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
  // She leaves with the mode open: nothing of what came in meanwhile is used up.
  await tap('Decorate');
  await screen.findByTestId('decor-tray');
  await act(async () =>
    handOver(CHILD_K, { ...LATE, requestId: 'later', materials: { brick: 1 } }),
  );
  await allDone();
  await pick('Mia');
  await waitFor(() => expect(arriving()).toEqual({ materials: 1, decor: [] }));
});

/** The end of the next request is not written until the returned call. */
function holdWrite(app: AppServices): () => void {
  const batch = vi.mocked(app.store.appendBatch);
  const append = batch.getMockImplementation();
  let write = () => {};
  const held = new Promise<void>((resolve) => {
    write = resolve;
  });
  batch.mockImplementation(async (events, opts) => {
    if (events.some((e) => e.type === 'request.completed')) await held;
    return append?.(events, opts) as never;
  });
  return () => write();
}

it('a request that ends while the child decorates does not use up what waits', async () => {
  const app = await open();
  await pick('Mia');
  // The request is still being written when its island opens.
  const write = holdWrite(app);
  await playThenDecorate();
  await act(async () => handOver(CHILD_K, LATE));
  expect(arriving()).toBeNull();
  await act(async () => write());
  // What this request made is the open island's; what waited is not taken with it.
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await allDone();
  await pick('Mia');
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
});

it('it arrives under no sheet and no card: once the home is free', async () => {
  await open();
  await pick('Mia');
  await tap('Storehouse');
  await act(async () => handOver(CHILD_K, LATE));
  expect(arriving()).toBeNull();
  await click(await screen.findByRole('button', { name: 'Close this' }));
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
  // A card of its own, and more that comes in under it.
  const jarFilled = { places: 6, shells: 6 };
  await act(async () =>
    handOver(CHILD_K, { ...LATE, requestId: 'jar', moments: Promise.resolve({ jarFilled }) }),
  );
  const jar = await screen.findByTestId('jar-full-moment');
  await act(async () => handOver(CHILD_K, { ...LATE, requestId: 'under' }));
  expect(arriving()).toEqual({ materials: 6, decor: [] });
  await click(jar);
  await waitFor(() => expect(arriving()).toEqual({ materials: 9, decor: [] }));
});

/** Mia is choosing her guide, her request still being written, when an earlier one comes in. */
async function chooseGuideMeanwhile(
  late: Promise<RequestMoments> = Promise.resolve({ jarFilled: { places: 6, shells: 6 } }),
) {
  const app = await open();
  await pick('Mia');
  const write = holdWrite(app);
  await playRequest(HOME);
  await screen.findByTestId('child-home');
  await click(screen.getByTestId('island-guide'));
  await waitFor(() => expect(screen.queryByTestId('child-home')).toBeNull());
  await act(async () => handOver(CHILD_K, { ...LATE, moments: late }));
  await act(async () => write());
  await waitFor(async () => expect(await payloads('request.completed')).toHaveLength(1));
  await waitFor(async () => expect(await payloads('collection.unlocked')).toHaveLength(1));
  await pass(1000);
}
/** The full jar's card shows; it is closed. */
async function closeJarCard() {
  await click(await screen.findByTestId('jar-full-moment'));
  await waitFor(() => expect(screen.queryByTestId('jar-full-moment')).toBeNull());
}

it('a request that ends while the child chooses a guide does not use up what waits', async () => {
  await chooseGuideMeanwhile();
  // Her time is up there: she never saw the island again.
  await pass(60 * 60_000);
  await screen.findByTestId('sunset');
  await tap('Okay!');
  await pick('Mia');
  await closeJarCard();
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
});

it('back from choosing a guide, what waited arrives with what the request made', async () => {
  await chooseGuideMeanwhile();
  await tap('Go home');
  await screen.findByTestId('child-home');
  await closeJarCard();
  await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
});

it.each([
  ['', false],
  [', the request before it still being written', true],
])(
  'the time for decorating runs out%s: what waited arrives and is named, after the guide said so',
  async (_, writing) => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    try {
      const app = await open();
      await pick('Mia');
      const write = holdWrite(app);
      if (!writing) write();
      await playThenDecorate();
      await waitFor(() => expect(arriving()).toEqual(writing ? null : BOTH));
      await waitFor(() =>
        expect((app.audio as unknown as { speaking: boolean }).speaking).toBe(false),
      );
      const say = vi.spyOn(app.audio, 'say');
      await act(async () => handOver(CHILD_K, LATE));
      await pass(3 * 60_000);
      await act(async () => clock.advance(3 * 60_000));
      expect(screen.queryByTestId('decor-tray')).toBeNull();
      await act(async () => write());
      await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
      await waitFor(() => expect(said(say, 'ui.island.made')).toBe(1));
      const keys = keysOf(say);
      expect(said(say, 'ui.decor.closed')).toBe(1);
      expect(keys.indexOf('ui.decor.closed')).toBeLessThan(keys.indexOf('ui.island.made'));
      // The bubble (and its replay) says what the guide said last.
      const bubble = () => screen.getByTestId('island-line').textContent;
      const made = bubble();
      expect(made).not.toContain('Decorating is open after');
      // Asked again, decorating is still closed, and the bubble says that.
      await tap('Decorate');
      expect(said(say, 'ui.decor.closed')).toBe(2);
      expect(bubble()).toContain('Decorating is open after');
      expect(said(say, 'ui.island.made')).toBe(1);
      // A piece of decor alone is news too: the bubble is about what arrived again.
      await act(async () => handOver(CHILD_K, { ...LATE, decor: ['moon-lamp'] }));
      await waitFor(() => expect(bubble()).toContain('A new thing for your island'));
      await waitFor(() => expect(keysOf(say).at(-1)).toBe('ui.puzzle.card'));
      expect(said(say, 'ui.island.made')).toBe(1);
    } finally {
      buildClock.current = real;
    }
  },
);

it('a building to place again was the greeting: what comes in later is named all the same', async () => {
  const displaced = await import('./shared/family');
  vi.spyOn(displaced, 'displacedFor').mockReturnValue(['home-1']);
  vi.spyOn(displaced, 'displacedKeys').mockReturnValue(['home-1']);
  const app = await open();
  const say = vi.spyOn(app.audio, 'say');
  await pick('Mia');
  await waitFor(() => expect(said(say, 'ui.island.displaced')).toBe(1));
  await act(async () => handOver(CHILD_K, LATE));
  await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor: [] }));
  await waitFor(() => expect(said(say, 'ui.island.made')).toBe(1));
  expect(said(say, 'ui.island.displaced')).toBe(1);
});

/** The cards a request with a mastery and a full jar brings. */
const LEARNED = {
  workshopId: 'practice-pier',
  mastered: ['CNT.01' as SkillId],
  jarFilled: { places: 6, shells: 6 },
};
/** Closes every card as it shows, for a while; the kinds of card seen, in order. */
async function cardsSeen(meanwhile: () => void = () => {}): Promise<string[]> {
  const seen: string[] = [];
  for (let quiet = 0; quiet < 12; quiet += 1) {
    const open = screen.queryByTestId('mastery-moment') ?? screen.queryByTestId('jar-full-moment');
    if (open) {
      seen.push(open.dataset.testid as string);
      quiet = 0;
      // The other request's cards are known only now.
      await act(async () => meanwhile());
      await click(open);
    }
    await act(async () => new Promise((r) => setTimeout(r, 50)));
  }
  return seen;
}

it('back from choosing a guide, the cards of both requests are one queue: one mastery, one full jar', async () => {
  vi.spyOn(brings, 'requestMoments').mockResolvedValue(LEARNED);
  let settle = (_: RequestMoments) => {};
  const late = new Promise<RequestMoments>((resolve) => {
    settle = resolve;
  });
  await chooseGuideMeanwhile(late);
  await tap('Go home');
  await screen.findByTestId('child-home');
  // Whatever shows already, the earlier request's mastery is known after it, or by then.
  const learned = () => settle({ workshopId: 'practice-pier', mastered: ['CNT.02' as SkillId] });
  const before = await cardsSeen(learned);
  await act(async () => learned());
  expect([...before, ...(await cardsSeen())]).toEqual(['mastery-moment', 'jar-full-moment']);
  // Shown once: not again after another look at the guides.
  await click(screen.getByTestId('island-guide'));
  await tap('Go home');
  await screen.findByTestId('child-home');
  expect(await cardsSeen()).toEqual([]);
});

it('cards that waited behind decorating and those that came in late are one queue too', async () => {
  vi.spyOn(brings, 'requestMoments').mockResolvedValue(LEARNED);
  const app = await open();
  await pick('Mia');
  const write = holdWrite(app);
  await playThenDecorate();
  // Her own cards are in, behind the mode; then an earlier request's come in.
  await act(async () => write());
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  await pass(1000);
  await act(async () => handOver(CHILD_K, { ...LATE, moments: Promise.resolve(LEARNED) }));
  expect(screen.queryByTestId('mastery-moment')).toBeNull();
  await tap('Decorate');
  expect(await cardsSeen()).toEqual(['mastery-moment', 'jar-full-moment']);
  await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
});

it('cards not known yet when something late comes in show with it, also after a look at the guides', async () => {
  let settle = (_: RequestMoments) => {};
  vi.spyOn(brings, 'requestMoments').mockReturnValue(
    new Promise<RequestMoments>((resolve) => {
      settle = resolve;
    }),
  );
  await open();
  await pick('Mia');
  await playRequest(HOME);
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  const [{ requestId }] = (await payloads('request.completed')) as [{ requestId: string }];
  // More of the same request, then things of another one; the cards are still being read.
  await act(async () =>
    handOver(CHILD_K, { requestId, materials: { stone: 2 }, decor: ['telescope', 'moon-lamp'] }),
  );
  await waitFor(() =>
    expect(arriving()).toEqual({ materials: 2, decor: ['telescope', 'moon-lamp'] }),
  );
  await act(async () => handOver(CHILD_K, LATE));
  await waitFor(() =>
    expect(arriving()).toEqual({ materials: 5, decor: ['telescope', 'moon-lamp'] }),
  );
  await click(screen.getByTestId('island-guide'));
  await act(async () => settle(LEARNED));
  await tap('Go home');
  await screen.findByTestId('child-home');
  expect(await cardsSeen()).toEqual(['mastery-moment', 'jar-full-moment']);
  expect(arriving()).toEqual({ materials: 5, decor: ['telescope', 'moon-lamp'] });
});

it('cards not known yet when something late comes in show once on the same island', async () => {
  let settle = (_: RequestMoments) => {};
  vi.spyOn(brings, 'requestMoments').mockReturnValue(
    new Promise<RequestMoments>((resolve) => {
      settle = resolve;
    }),
  );
  await open();
  await pick('Mia');
  await playRequest(HOME);
  await waitFor(() => expect(arriving()).toEqual(BOTH));
  // Both requests' cards are known in the same moment.
  await act(async () => {
    handOver(CHILD_K, { ...LATE, moments: Promise.resolve({ jarFilled: LEARNED.jarFilled }) });
    settle({ workshopId: LEARNED.workshopId, mastered: LEARNED.mastered });
  });
  expect(await cardsSeen()).toEqual(['mastery-moment', 'jar-full-moment']);
});

/** Another request's result, written late, with cards of its own that are known `ms` later. */
const lateLesson = (ms = 0) => ({
  ...LATE,
  moments: new Promise<RequestMoments>((resolve) => {
    setTimeout(() => resolve(LEARNED), ms);
  }),
});
const BOTH_CARDS = ['mastery-moment', 'jar-full-moment'];

/** When the late result comes in: `card` is the card it comes in under, counted from 0. */
interface Meets {
  during?: true;
  tick?: true;
  card?: number;
  after?: true;
  /** How long its own cards take to be known. */
  ms?: number;
}
it.each<[string, Meets]>([
  ['during the request, so it is first', { during: true }],
  ['in one tick with its result', { tick: true }],
  ['under its first card', { card: 0 }],
  ['under its last card', { card: 1 }],
  ['under its last card, its own cards known only later', { card: 1, ms: 300 }],
  ['when its cards are over', { after: true }],
])('a late result comes in %s: cards, tray, guide, one grant', async (_, when) => {
  vi.spyOn(brings, 'requestMoments').mockResolvedValue(LEARNED);
  const app = await open();
  await pick('Mia');
  const say = vi.spyOn(app.audio, 'say');
  let named = -1;
  const come = () => {
    named = said(say, 'ui.island.made');
    handOver(CHILD_K, lateLesson(when.ms));
  };
  const write = holdWrite(app);
  await click(card() as HTMLElement);
  await screen.findByRole('button', { name: HOME });
  if (when.during) await act(async () => come());
  await tap(HOME);
  await act(async () => {
    write();
    if (when.tick) come();
  });
  await waitFor(() => expect(arriving()).not.toBeNull());
  let at = 0;
  const seen = await cardsSeen(() => {
    if (at === when.card) come();
    at += 1;
  });
  // One return, one queue: no card twice, whichever result was first.
  expect(seen).toEqual(BOTH_CARDS);
  if (when.after) {
    // The return is over; what comes in now is a new arrival with its own cards.
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    await waitFor(() => expect(said(say, 'ui.island.made')).toBe(1));
    await act(async () => come());
    expect(await cardsSeen()).toEqual(BOTH_CARDS);
  }
  await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
  // The guide names what came in, once more than before it did.
  await waitFor(() => expect(said(say, 'ui.island.made')).toBe(named + 1));
  expect(screen.getByTestId('island-line').textContent).toContain('Your new things are in');
  await expectPaidOnce();
  // A second trip away and back brings none of it again.
  await allDone();
  await pick('Mia');
  await pass(1000);
  expect(said(say, 'ui.island.made')).toBe(named + 1);
  expect(await cardsSeen()).toEqual([]);
  expect(arriving()).toBeNull();
  await expectPaidOnce();
});

it('the time for decorating runs out over the cards of both requests: they are one queue then', async () => {
  vi.spyOn(brings, 'requestMoments').mockResolvedValue(LEARNED);
  const clock = manualClock();
  const real = buildClock.current;
  buildClock.current = clock;
  try {
    const app = await open();
    await pick('Mia');
    await playThenDecorate();
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    const say = vi.spyOn(app.audio, 'say');
    await act(async () => handOver(CHILD_K, lateLesson(300)));
    expect(await cardsSeen()).toEqual([]);
    await pass(3 * 60_000);
    await act(async () => clock.advance(3 * 60_000));
    expect(screen.queryByTestId('decor-tray')).toBeNull();
    expect(await cardsSeen()).toEqual(BOTH_CARDS);
    await waitFor(() => expect(arriving()).toEqual({ materials: 5, decor: ['telescope'] }));
    await waitFor(() => expect(said(say, 'ui.island.made')).toBe(1));
    expect(screen.getByTestId('island-line').textContent).toContain('Your new things are in');
    await expectPaidOnce();
  } finally {
    buildClock.current = real;
  }
});

it.each([
  ['', false],
  [', then another result with cards', true],
])(
  'more of an earlier request while the cards of the one just played are being read%s: they show, once',
  async (_, another) => {
    await open();
    await pick('Mia');
    // The earlier request: its card shows and is closed; its decor is still owed.
    const jarFilled = { places: 6, shells: 6 };
    const earlier = { ...LATE, moments: Promise.resolve({ jarFilled }) };
    await act(async () => handOver(CHILD_K, earlier));
    expect(await cardsSeen()).toEqual(['jar-full-moment']);
    let settle = (_: RequestMoments) => {};
    vi.spyOn(brings, 'requestMoments').mockReturnValue(
      new Promise<RequestMoments>((resolve) => {
        settle = resolve;
      }),
    );
    await playRequest(HOME);
    await waitFor(() => expect(arriving()).toEqual(BOTH));
    // Try again has granted the decor.
    await act(async () => handOver(CHILD_K, { ...earlier, decor: ['moon-lamp'] }));
    const decor = ['telescope', 'moon-lamp'];
    await waitFor(() => expect(arriving()).toEqual({ materials: 2, decor }));
    if (another) {
      await act(async () =>
        handOver(CHILD_K, { ...lateLesson(), requestId: 'another', materials: { brick: 1 } }),
      );
      await waitFor(() => expect(arriving()).toEqual({ materials: 3, decor }));
    }
    expect(await cardsSeen()).toEqual([]);
    await act(async () => settle({ workshopId: LEARNED.workshopId, mastered: LEARNED.mastered }));
    expect(await cardsSeen()).toEqual(another ? BOTH_CARDS : ['mastery-moment']);
    await expectPaidOnce();
    // Not again after a look at the guides.
    await click(screen.getByTestId('island-guide'));
    await tap('Go home');
    await screen.findByTestId('child-home');
    expect(await cardsSeen()).toEqual([]);
  },
);

it('the same result handed over twice, or one that made nothing, brings nothing more', async () => {
  await open();
  await pick('Mia');
  const once = { ...LATE, moments: Promise.resolve(LEARNED) };
  await act(async () => {
    handOver(CHILD_K, once);
    handOver(CHILD_K, once);
  });
  expect(await cardsSeen()).toEqual(BOTH_CARDS);
  await act(async () => handOver(CHILD_K, once));
  // A request that could not be written made nothing.
  await act(async () => handOver(CHILD_K, { requestId: 'failed', materials: {}, decor: [] }));
  expect(await cardsSeen()).toEqual([]);
  expect(arriving()).toEqual({ materials: 3, decor: [] });
});
