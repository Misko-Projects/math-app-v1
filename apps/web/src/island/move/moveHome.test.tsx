// Moving a building on the real home (05 §6 "Moving a building"; #358): the ways in, the repair of
// the issue's island, leaving at every step, a double press, a sync and the time limit in the
// middle, the keyboard, and what the family sees afterwards: a decoration back in the tray, a move
// that did not hold, and a paid building that can stand again for free. Every order of these events
// is run through the pure state in state.test.ts; here they come from the app itself.

import '../island.test-support';
import * as engine from '@number-island/engine';
import { unappliedMoves } from '@number-island/engine/shell';
import type { AnyEventEnvelope, BuildingId, IslandState, Plot } from '@number-island/shared';
import { type ArtSvgProps, createAudioManager } from '@number-island/ui';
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
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import type { SessionTimers } from '@/app/session/SessionController';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { settleResidents } from '../building/actions';
import { buildClock, CONSTRUCTION_MS, manualClock } from '../building/clock';
import { familyFacts, loadFamilyLearners } from '../building/familyFacts';
import { ChildHomePage } from '../ChildHomePage';
import { PlayLayout } from '../PlayLayout';
import { type IslandPlan, planIslandRequests } from '../planRequests';
import { undoneMove } from '../shared/family';
import { KEYS_WAIT_MS } from './useMove';

/** While `on`, no screen hears of a change of the island: the live query is late. */
const late: { on: boolean; last: IslandState | undefined } = { on: false, last: undefined };
vi.mock('@/data/hooks', async (original) => {
  const actual = await original<typeof import('@/data/hooks')>();
  return {
    ...actual,
    useIsland: () => {
      const live = actual.useIsland();
      if (!late.on) late.last = live;
      return late.last;
    },
  };
});
vi.mock('../planRequests', async (original) => {
  const actual = await original<typeof import('../planRequests')>();
  return { ...actual, planIslandRequests: vi.fn(actual.planIslandRequests) };
});
// Every picture keeps its frame, its name and its marks, without the shapes inside: an open Build
// sheet draws about 7,000 of them, and nothing here looks at one. The island's map (`fill`) is whole.
vi.mock('../../../../../packages/ui/src/art/core/ArtSvg', async (original) => {
  const { ArtSvg } = await original<Pick<typeof import('@number-island/ui'), 'ArtSvg'>>();
  return {
    ArtSvg: (props: ArtSvgProps) =>
      ArtSvg(props.fit === 'fill' ? props : { ...props, children: null }),
  };
});

configure({
  asyncUtilTimeout: 15_000,
  // The library's own error prints the whole page, each time a `findBy…` looks and does not find
  // yet: seconds of work in which the app cannot go on to what the test waits for.
  getElementError: (message) => {
    const error = new Error(message ?? '');
    error.name = 'TestingLibraryElementError';
    return error;
  },
});
vi.setConfig({ testTimeout: 60_000 });

const booted: AppServices[] = [];
let restore = () => {};
const realClock = buildClock.current;
afterEach(() => {
  late.on = false;
  vi.restoreAllMocks();
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  buildClock.current = realClock;
  localStorage.clear();
});

type Placed = readonly [BuildingId, Plot];
/** The issue's island: seven buildings on legal plots that leave the Lighthouse no place. */
const SEVEN: readonly Placed[] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
];
const MINUTE = 60_000;
/** The skills the child has learned: the home owes a badge for each. */
const LEARNED = ['CPS.03', 'MUL.02', 'ADD.02'] as const;
const OTHER_TABLET = '019a0000-0000-7000-8000-00000000d0b2';

/**
 * The friends whose homes and rules are met came on an earlier visit, by the app's own rule:
 * otherwise each test begins with eleven arrivals, a second plan and a card that welcomes them.
 */
async function friendsHaveCome({ store, content }: AppServices) {
  const { gameData, graph } = content.store;
  const learners = await loadFamilyLearners(store, await store.allProfiles());
  const facts = familyFacts(engine, graph, await store.island(), learners, store.now());
  await settleResidents(store, CHILD_K, gameData, facts);
}

async function home({
  buildings = SEVEN,
  played = 0,
  before = async () => {},
  speak = () => ({ done: Promise.resolve(), cancel: () => {} }),
}: {
  buildings?: readonly Placed[];
  /** Session time before the home opens, as in a request: a quarter of the session is the island's. */
  played?: number;
  before?: (app: AppServices, device: ReturnType<typeof testDevice>) => Promise<unknown>;
  /** The voice. Its lines end at once: a reading of two lines goes on to the second. */
  speak?: (text: string) => { done: Promise<void>; cancel: () => void };
} = {}) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const clock = manualClock();
  buildClock.current = clock;
  const handlers = new Map<number, () => void>();
  let n = 0;
  const timers: SessionTimers = {
    setInterval: (fn) => {
      handlers.set(++n, fn);
      return n;
    },
    clearInterval: (h) => void handlers.delete(h as number),
  };
  const app = await device.boot({
    session: { timers, visibility: { visible: () => true, subscribe: () => () => {} } },
    createAudio: (content) =>
      createAudioManager({
        narration: content.narration,
        manifest: null,
        createContext: () => null,
        warn: () => {},
        speech: {
          available: true,
          speak,
          cancel: () => {},
          prime: () => {},
        },
      }),
  });
  booted.push(app);
  await app.audio.unlock();
  const { store } = app;
  await store.putProfile(profile(CHILD_K, 'K', 'Mia'));
  const by = { childId: CHILD_K };
  const made = { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier' as const };
  const materials = { stone: 363, light: 279, plank: 160, gem: 40, brick: 120, coin: 118 };
  await store.append('material.produced', { ...made, materials }, by);
  for (const skillId of LEARNED)
    await store.append('skill.override', { skillId, to: 'mastered' }, by);
  for (const [id, [x, y]] of buildings)
    await store.append('building.placed', { instanceId: id, buildingId: id, plot: [x, y] }, by);
  if (buildings.length > 0) {
    const hobb = { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' as const };
    await store.append('resident.arrived', hobb, by);
    await store.append('road.extended', { to: 100 }, by);
  }
  await store.append('island.named', { name: 'Stone' }, by);
  await before(app, device);
  await app.session.start(CHILD_K);
  await friendsHaveCome(app);
  if (played > 0) {
    device.clock.advance(played);
    for (const fn of handlers.values()) fn();
  }
  const say = vi.spyOn(app.audio, 'say');
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'elsewhere', element: <p>elsewhere</p> },
        ],
      },
    ],
    { initialEntries: [`/play/${CHILD_K}`] },
  );
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await screen.findByTestId('requests');
  // The last the home writes by itself are the badges it owes: from here on the test writes.
  await waitFor(async () => {
    const badges = (await store.events()).filter((e) => e.type === 'collection.unlocked');
    expect(badges).toHaveLength(LEARNED.length);
  });
  /** Session time passes on the island: the session's clock, then the timers that wait for it. */
  const pass = (ms: number) =>
    act(() => {
      device.clock.advance(ms);
      for (const fn of handlers.values()) fn();
      clock.advance(ms);
    });
  /** `ms` away from the island, as in a request: a quarter of the session is the island's. */
  const away = async (ms: number) => {
    await act(async () => void (await router.navigate(`/play/${CHILD_K}/elsewhere`)));
    act(() => {
      device.clock.advance(ms);
      for (const fn of handlers.values()) fn();
    });
    await act(async () => void (await router.navigate(`/play/${CHILD_K}`)));
    await screen.findByTestId('requests');
  };
  /** What the family's island and Storehouse are made of (the home also logs plans and badges). */
  const log = async () =>
    (await store.events()).filter((e) => /^(building|material|decor|road|resident)\./.test(e.type));
  const moves = async () => (await log()).filter((e) => e.type === 'building.moved');
  const plot = async (id: string) => (await store.island()).buildings[id]?.plot;
  /** Another tablet's event arrives. */
  const arrives = async (
    type: string,
    payload: Record<string, unknown>,
    child: string | null = CHILD_G2,
    ts = device.clock.now(),
  ) => {
    const { familyId } = await store.device();
    n += 1;
    const event = {
      id: `019b0000-00d2-7000-8000-${n.toString(16).padStart(12, '0')}`,
      familyId,
      childId: child,
      deviceId: OTHER_TABLET,
      ts,
      type,
      v: 1,
      payload,
      contentVersion: 'test',
    } as unknown as AnyEventEnvelope;
    await act(async () => {
      expect((await store.ingest([event], { source: 'server' })).added).toHaveLength(1);
    });
  };
  return { app, store, say, device, clock, pass, away, log, moves, plot, arrives };
}

const openSheet = async () => {
  const open = screen.getByTestId('build-open') as HTMLButtonElement;
  await waitFor(() => expect(open.disabled).toBe(false));
  fireEvent.click(open);
  await waitFor(() => expect(screen.getByTestId('build-sheet').closest('dialog')?.open).toBe(true));
};
/** The card of a building in the open Build sheet, paging forward until it shows. */
const cardOf = (id: string) => {
  for (let p = Number(screen.getByTestId('build-sheet').dataset.pages); p > 0; p -= 1) {
    const card = screen
      .getByTestId('build-sheet')
      .querySelector<HTMLElement>(`[data-card="${id}"]`);
    if (card) return card;
    if (p > 1) fireEvent.click(screen.getByTestId('build-next'));
  }
  throw new Error(`no card for ${id}`);
};
const moveScreen = () => screen.queryByTestId('move-screen') as HTMLDialogElement | null;
const step = () => moveScreen()?.dataset.step;
const keys = () =>
  [...(moveScreen()?.querySelectorAll<HTMLElement>('[data-move]') ?? [])].map(
    (k) => [k.dataset.move, k.dataset.state] as const,
  );
const keyOf = (id: string) =>
  moveScreen()?.querySelector(`button[data-move="${id}"]`) as HTMLButtonElement;
const button = (testId: string) => {
  const el = screen.getByTestId(testId);
  return (el.matches('button') ? el : el.querySelector('button')) as HTMLButtonElement;
};
const target = () =>
  moveScreen()?.querySelector<HTMLElement>('[data-move-plot="to"]')?.dataset.plot;
/** From the Build sheet's header key; the keys are shown and every sign is known. */
const openMove = async () => {
  await openSheet();
  fireEvent.click(await screen.findByTestId('move-open'));
  await waitFor(() => expect(keys().length).toBeGreaterThan(0));
};
/** The building is in hand and its first place shows. */
const choose = async (id: string) => {
  fireEvent.click(keyOf(id));
  await waitFor(() => expect(step()).toBe('look'));
};
/**
 * The survey is over before the keys have waited long enough for it, on a slow machine too: after
 * `KEYS_WAIT_MS` of real time they show in their plain order and keep it (state.test.ts).
 */
const surveyInTime = () => {
  const later = globalThis.setTimeout;
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) =>
    later(ms === KEYS_WAIT_MS ? () => {} : fn, ms)) as typeof setTimeout);
};
const gone = () => waitFor(() => expect(moveScreen()).toBeNull());
const caption = () => screen.getByTestId('child-home').textContent;

describe('the ways in', () => {
  it('a family without a building has no Move key', async () => {
    await home({ buildings: [] });
    await openSheet();
    expect(screen.queryByTestId('move-open')).toBeNull();
  });

  it('the key in the sheet offers every building; the repairs stand first, with their sign', async () => {
    const { say } = await home({ played: 6 * MINUTE });
    surveyInTime();
    await openMove();
    expect(screen.queryByTestId('build-sheet')).toBeNull();
    await waitFor(() => expect(keys().filter(([, s]) => s === 'mends')).toHaveLength(4));
    expect(keys().map(([id]) => id)).toHaveLength(SEVEN.length);
    expect(
      keys()
        .slice(0, 4)
        .map(([, s]) => s),
    ).toEqual(['mends', 'mends', 'mends', 'mends']);
    expect(say).toHaveBeenLastCalledWith('ui.move.pick', undefined);
    // The speaker says it again with nothing chosen.
    say.mockClear();
    fireEvent.click(
      moveScreen()?.querySelector('.ni-move__top [aria-label="Hear it again"]') as Element,
    );
    expect(say).toHaveBeenCalledWith('ui.move.pick', undefined);
  });

  it("the Lighthouse's card says that a move makes room, and leads to the repairs only", async () => {
    const { store, log, moves, plot, say } = await home();
    await openSheet();
    const way = () => cardOf('lighthouse').querySelector('button[data-testid="move-for"]');
    await waitFor(() => expect(way()).toBeTruthy());
    expect(cardOf('lighthouse').dataset.state).toBe('no-room');
    const before = (await log()).length;
    fireEvent.click(way() as Element);
    // Nothing was played yet: the island has no free time, and still the repair is open.
    await waitFor(() => expect(keys()).toHaveLength(4));
    expect(keys().every(([, s]) => s === 'mends')).toBe(true);
    await choose('lantern-grove');
    expect(target()).toBe('4,0');
    expect(screen.getByTestId('move-helps').dataset.helps).toBe('lighthouse');
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.room', undefined));
    expect((await log()).length).toBe(before);
    // A double press writes one move.
    act(() => {
      button('move-yes').click();
      button('move-yes').click();
    });
    await waitFor(() => expect(step()).toBe('done'));
    expect(await moves()).toHaveLength(1);
    expect((await moves())[0]?.payload).toEqual({
      moves: [{ instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] }],
    });
    expect((await log()).length).toBe(before + 1);
    expect(await plot('lantern-grove')).toEqual([4, 0]);
    fireEvent.click(button('move-okay'));
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('build-open')));
    // The Lighthouse has a place now, and stands on it.
    await openSheet();
    await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('ready'));
    const stock = await store.inventory();
    expect(stock.materials.stone).toBe(363);
  });
});

describe('leaving', () => {
  const steps: [string, (id: string) => Promise<void>][] = [
    ['choosing', async () => {}],
    ['looking', choose],
    [
      'back at the buildings',
      async (id) => {
        await choose(id);
        fireEvent.click(button('move-back'));
        expect(step()).toBe('choose');
      },
    ],
  ];
  for (const [name, go] of steps)
    for (const how of ['the home key', 'Escape'] as const)
      it(`${name}: ${how} closes it at once and nothing is written`, async () => {
        const { log } = await home({ played: 6 * MINUTE });
        await openMove();
        await go('storehouse');
        const before = await log();
        if (how === 'Escape')
          fireEvent(moveScreen() as Element, new Event('cancel', { cancelable: true }));
        else fireEvent.click(button('move-home'));
        expect(moveScreen()).toBeNull();
        expect(await log()).toEqual(before);
        await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('build-open')));
      });
});

describe('the cross while the move is being written', () => {
  it('goes back at once; one move is written, and the screen says so when it is there', async () => {
    const { store, moves } = await home({ played: 6 * MINUTE });
    await openMove();
    await choose('lantern-grove');
    let go = () => {};
    const held = new Promise<void>((resolve) => {
      go = resolve;
    });
    const append = store.appendBatch.bind(store);
    vi.spyOn(store, 'appendBatch').mockImplementation(async (...args) => {
      await held;
      return append(...args);
    });
    fireEvent.click(button('move-yes'));
    fireEvent.click(button('move-back'));
    expect(step()).toBe('choose');
    // Another building cannot be moved before the answer is there.
    fireEvent.click(keyOf('puzzle-tower'));
    expect(step()).toBe('choose');
    expect(await moves()).toHaveLength(0);
    await act(async () => go());
    await waitFor(() => expect(step()).toBe('done'));
    expect((await moves()).map((e) => e.payload)).toEqual([
      { moves: [{ instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] }] },
    ]);
  });
});

describe('the menu and the Build hint afterwards (#362)', () => {
  /** Planks are asked for only on an island whose Lantern Grove stands at (4,0). */
  const menuByIsland = async () => {
    const actual = await vi.importActual<typeof import('../planRequests')>('../planRequests');
    vi.mocked(planIslandRequests).mockImplementation((engine, input): IslandPlan => {
      const { requests, warmup } = actual.planIslandRequests(engine, input);
      const moved = String(input.island.buildings['lantern-grove']?.plot) === '4,0';
      const reward = (i: number) => ({ materials: { [moved && i === 0 ? 'plank' : 'stone']: 4 } });
      return { requests: requests.map((q, i) => ({ ...q, reward: reward(i) })), warmup };
    });
  };
  afterEach(() => void vi.mocked(planIslandRequests).mockReset());
  const noPlanks = (app: AppServices) =>
    app.store.append(
      'material.spent',
      { materials: { plank: 160 }, purpose: { kind: 'build', ref: 'storehouse' } },
      { childId: CHILD_K },
    );
  const menu = () =>
    [...(screen.queryByTestId('requests')?.querySelectorAll('[data-request]') ?? [])].map((b) =>
      b.getAttribute('aria-label'),
    );
  /** From here on, every menu the child can see: each one that differs from the one before. */
  const watchMenus = () => {
    const seen: string[] = [];
    const look = () => {
      const now = menu().join(' | ');
      if (!moveScreen() && now !== '' && seen.at(-1) !== now) seen.push(now);
    };
    const watcher = new MutationObserver(look);
    watcher.observe(document.body, { childList: true, subtree: true, attributes: true });
    return () => {
      look();
      watcher.disconnect();
      return seen;
    };
  };
  /** What is written waits until the function this gives is called. */
  const holdWrites = (store: AppServices['store']) => {
    let go = () => {};
    const held = new Promise<void>((resolve) => {
      go = resolve;
    });
    const append = store.appendBatch.bind(store);
    vi.spyOn(store, 'appendBatch').mockImplementation(async (...args) => {
      await held;
      return append(...args);
    });
    return () => act(async () => go());
  };
  const planks = () => menu().filter((says) => /plank/i.test(says ?? ''));
  const plans = () => vi.mocked(planIslandRequests).mock.calls.length;

  it('a finished move plans it again, and the hint points at the friend of the new one', async () => {
    await menuByIsland();
    const { plot } = await home({ played: 6 * MINUTE, before: noPlanks });
    await waitFor(() => expect(menu().length).toBeGreaterThan(0));
    expect(planks()).toHaveLength(0);
    await openMove();
    await choose('lantern-grove');
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(step()).toBe('done'));
    expect(await plot('lantern-grove')).toEqual([4, 0]);
    const seen = watchMenus();
    fireEvent.click(button('move-okay'));
    await gone();
    await waitFor(() => expect(planks()).toHaveLength(1));
    // The menu before the move never shows again.
    expect(seen()).toEqual([menu().join(' | ')]);
    // The Lighthouse has a place now and is short of planks: the sheet's hint finds who makes them.
    await openSheet();
    await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('short'));
    fireEvent.click(screen.getByRole('button', { name: 'Close this' }));
    const friend = [...screen.getByTestId('requests').querySelectorAll('[data-request]')].find(
      (b) => /plank/i.test(b.getAttribute('aria-label') ?? ''),
    );
    await waitFor(() =>
      expect(screen.getByTestId('help-hand').getAttribute('data-points-at')).toBe(
        friend?.getAttribute('data-request'),
      ),
    );
  });

  it('left while the move is being written: the menu follows it all the same', async () => {
    await menuByIsland();
    const { store } = await home({
      played: 6 * MINUTE,
      before: ({ store: s, content }) => {
        const { id: festivalId, kind } = content.store.gameData.festivals[0] ?? {};
        return s.append('festival.started', { festivalId, kind, occurrence: 1 } as never, {
          childId: CHILD_K,
        });
      },
    });
    const sign = () => screen.queryByTestId('festival-sign');
    await waitFor(() => expect(sign()).not.toBeNull());
    await openMove();
    await choose('lantern-grove');
    const go = holdWrites(store);
    fireEvent.click(button('move-yes'));
    const seen = watchMenus();
    fireEvent.click(button('move-home'));
    await gone();
    // Not known yet where the building stands: no menu, rather than one that changes.
    await act(async () => void (await new Promise((done) => setTimeout(done, 200))));
    expect(menu()).toEqual([]);
    expect(sign()).toBeNull();
    await go();
    await waitFor(() => expect(planks()).toHaveLength(1));
    await waitFor(() => expect(sign()).not.toBeNull());
    expect(seen()).toEqual([menu().join(' | ')]);
  });

  it('closed before the screen hears that the island changed: the menu follows it all the same', async () => {
    await menuByIsland();
    const { plot } = await home({ played: 6 * MINUTE });
    await openMove();
    await choose('lantern-grove');
    late.on = true;
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(step()).toBe('done'));
    expect(await plot('lantern-grove')).toEqual([4, 0]);
    fireEvent.click(button('move-okay'));
    await gone();
    await waitFor(() => expect(planks()).toHaveLength(1));
  });

  it('a sync under the open screen plans it again; one the child sees stays as it is', async () => {
    await menuByIsland();
    const { arrives, store } = await home({ played: 6 * MINUTE });
    await openMove();
    const before = (await store.island()).buildings['lantern-grove']?.plot;
    expect(before).toEqual([4, 1]);
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] }] },
      null,
    );
    // The screen has heard of it: the Grove no longer makes room for another building.
    await waitFor(() => expect(keys()).toContainEqual(['lantern-grove', 'free']));
    const seen = watchMenus();
    // The next plan takes its time: until it is ready there is nothing to tap.
    let go = () => {};
    const held = new Promise<void>((resolve) => {
      go = resolve;
    });
    const profiles = store.allProfiles.bind(store);
    vi.spyOn(store, 'allProfiles').mockImplementation(async () => {
      await held;
      return profiles();
    });
    fireEvent.click(button('move-home'));
    await gone();
    await act(async () => void (await new Promise((done) => setTimeout(done, 200))));
    expect(menu()).toEqual([]);
    await act(async () => go());
    await waitFor(() => expect(planks()).toHaveLength(1));
    expect(seen()).toEqual([menu().join(' | ')]);
    const [shown, planned] = [menu(), plans()];
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'lantern-grove', from: [4, 0], to: [4, 1] }] },
      null,
    );
    await act(async () => void (await new Promise((done) => setTimeout(done, 400))));
    expect(menu()).toEqual(shown);
    expect(plans()).toBe(planned);
  });

  it('a write that is refused after the child has left: the menu is there, for the island as it is', async () => {
    const { store, moves } = await home({ played: 6 * MINUTE });
    await openMove();
    await choose('lantern-grove');
    let fail = () => {};
    const held = new Promise<void>((resolve) => {
      fail = resolve;
    });
    vi.spyOn(store, 'appendBatch').mockImplementation(async (_events, opts) => {
      await held;
      // Another tablet was quicker: the check in the transaction refuses.
      const { buildings } = await store.island();
      const elsewhere = {
        ...buildings,
        'lantern-grove': { ...buildings['lantern-grove'], plot: [4, 2] },
      };
      vi.spyOn(store, 'island').mockResolvedValueOnce({
        ...(await store.island()),
        buildings: elsewhere,
      } as never);
      await opts?.guard?.({} as never);
      throw new Error('the guard refuses before this');
    });
    fireEvent.click(button('move-yes'));
    fireEvent.click(button('move-home'));
    await gone();
    expect(menu()).toEqual([]);
    await act(async () => fail());
    await waitFor(() => expect(menu().length).toBeGreaterThan(0));
    expect(await moves()).toHaveLength(0);
  });

  it('looked at and left while only the road grew: the menu stays the one it was', async () => {
    const { arrives, store } = await home({ played: 6 * MINUTE });
    await waitFor(() => expect(menu().length).toBeGreaterThan(0));
    await openMove();
    const [shown, planned] = [menu(), plans()];
    const { buildings, roadLength } = await store.island();
    await arrives('road.extended', { to: roadLength + 10 });
    // The screen has heard of it.
    await waitFor(() => expect(late.last?.roadLength).toBe(roadLength + 10));
    expect((await store.island()).buildings).toEqual(buildings);
    const seen = watchMenus();
    fireEvent.click(button('move-home'));
    await gone();
    expect(menu()).toEqual(shown);
    await act(async () => void (await new Promise((done) => setTimeout(done, 400))));
    expect(seen()).toEqual([shown.join(' | ')]);
    expect(plans()).toBe(planned);
  });

  it('refused, then a sync the screen has not heard of: the menu follows it', async () => {
    await menuByIsland();
    const { store, moves, arrives } = await home({ played: 6 * MINUTE });
    await waitFor(() => expect(menu().length).toBeGreaterThan(0));
    await openMove();
    await choose('lantern-grove');
    const now = await store.island();
    // The land is not open any more for the check in the transaction; no building changed.
    const append = store.appendBatch.bind(store);
    vi.spyOn(store, 'appendBatch').mockImplementationOnce(async (events, opts) => {
      vi.spyOn(store, 'island').mockResolvedValueOnce({ ...now, ringsUnlocked: 0 });
      return append(events, opts);
    });
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(moveScreen()?.textContent).toContain('We need that place.'));
    expect(await moves()).toHaveLength(0);
    late.on = true;
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] }] },
      null,
    );
    const seen = watchMenus();
    fireEvent.click(button('move-home'));
    await gone();
    await waitFor(() => expect(planks()).toHaveLength(1));
    expect(seen()).toEqual([menu().join(' | ')]);
  });

  it('looked at and left: the menu stays the one it was', async () => {
    await home({ played: 6 * MINUTE });
    await waitFor(() => expect(menu().length).toBeGreaterThan(0));
    await openMove();
    await choose('lantern-grove');
    const [shown, planned] = [menu(), plans()];
    fireEvent.click(button('move-home'));
    await gone();
    await act(async () => void (await new Promise((done) => setTimeout(done, 400))));
    expect(menu()).toEqual(shown);
    expect(plans()).toBe(planned);
  });
});

describe('the time limit (05 §8)', () => {
  it('before anything was played, an island without a repair keeps it closed and says when it opens', async () => {
    const { log, say } = await home({ buildings: SEVEN.slice(0, 2) });
    const before = (await log()).length;
    await openSheet();
    fireEvent.click(await screen.findByTestId('move-open'));
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.closed', undefined));
    await gone();
    expect(caption()).toContain('Moving is open after you help a friend!');
    expect((await log()).length).toBe(before);
    // The Decorate key gives its own answer.
    fireEvent.click(screen.getByTestId('decor-open'));
    expect(caption()).toContain('Decorating is open after you help a friend!');
  });

  it('ends a casual move with its line, and writes nothing', async () => {
    const { pass, say, log } = await home({ played: 6 * MINUTE, buildings: SEVEN.slice(0, 2) });
    await openMove();
    await choose('ten-boat-dock');
    const before = (await log()).length;
    pass(MINUTE);
    expect(step()).toBe('look');
    say.mockClear();
    pass(MINUTE);
    await gone();
    expect(say).toHaveBeenCalledWith('ui.move.closed', undefined);
    expect((await log()).length).toBe(before);
  });

  it('never ends a repair that is being looked at: it can still be made', async () => {
    const { pass, plot, moves } = await home({ played: 6 * MINUTE });
    await openMove();
    await waitFor(() => expect(keyOf('lantern-grove').dataset.state).toBe('mends'));
    await choose('lantern-grove');
    pass(3 * MINUTE);
    expect(step()).toBe('look');
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(step()).toBe('done'));
    expect(await moves()).toHaveLength(1);
    expect(await plot('lantern-grove')).toEqual([4, 0]);
    fireEvent.click(button('move-okay'));
    await gone();
  });
});

describe('a sync in the middle', () => {
  it('a place taken by another tablet is let go; the child looks for a new one', async () => {
    const { arrives, log, say } = await home({ played: 6 * MINUTE });
    await openMove();
    await waitFor(() => expect(keyOf('lantern-grove').dataset.state).toBe('mends'));
    await choose('lantern-grove');
    expect(target()).toBe('4,0');
    say.mockClear();
    await arrives('building.placed', {
      instanceId: 'road-crew',
      buildingId: 'road-crew',
      plot: [4, 0],
    });
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.look', undefined));
    expect(target()).toBeUndefined();
    expect(button('move-yes').disabled).toBe(true);
    const before = (await log()).length;
    fireEvent.click(button('move-yes'));
    expect((await log()).length).toBe(before);
    fireEvent.click(button('move-next'));
    expect(target()).toBeTruthy();
    expect(button('move-yes').disabled).toBe(false);
  });

  it('the building in hand moved by another tablet: back to the buildings, nothing written', async () => {
    const { arrives, moves } = await home({ played: 6 * MINUTE });
    await openMove();
    await choose('storehouse');
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'storehouse', from: [2, 1], to: [2, 0] }] },
      null,
    );
    await waitFor(() => expect(step()).toBe('choose'));
    expect(await moves()).toHaveLength(1);
  });
});

describe('the keyboard', () => {
  it('goes on from the key each step begins with', async () => {
    await home({ played: 6 * MINUTE });
    await openMove();
    await waitFor(() => expect(document.activeElement).toBe(keyOf(keys()[0]?.[0] ?? '')));
    await choose('lantern-grove');
    expect(document.activeElement).toBe(button('move-yes'));
    fireEvent.click(button('move-back'));
    await waitFor(() => expect((document.activeElement as HTMLElement).dataset.move).toBeTruthy());
    await choose('lantern-grove');
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(step()).toBe('done'));
    await waitFor(() => expect(document.activeElement).toBe(button('move-okay')));
  });
});

describe('what the family sees afterwards', () => {
  it('a decoration under the new place is back in the tray, and the screen shows it', async () => {
    const { say, store } = await home({
      played: 6 * MINUTE,
      before: async ({ store }) => {
        const bench = { instanceId: 'shell-bench-1', decorId: 'shell-bench' };
        await store.append('decor.placed', { ...bench, pos: [4, 0] }, { childId: CHILD_K });
      },
    });
    await openMove();
    await waitFor(() => expect(keyOf('lantern-grove').dataset.state).toBe('mends'));
    await choose('lantern-grove');
    expect(target()).toBe('4,0');
    fireEvent.click(button('move-yes'));
    await waitFor(() => expect(step()).toBe('done'));
    expect(screen.getByTestId('move-away').dataset.away).toBe('shell-bench-1');
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.away', undefined));
    expect((await store.events()).filter((e) => e.type === 'decor.removed')).toHaveLength(0);
    fireEvent.click(button('move-okay'));
    await gone();
    fireEvent.click(screen.getByTestId('decor-open'));
    const tray = await screen.findByTestId('decor-tray');
    await waitFor(() =>
      expect(
        tray.querySelector('[data-decor-item="shell-bench-1"]')?.getAttribute('data-state'),
      ).toBe('spare'),
    );
  });

  /** This tablet moves the Storehouse; an earlier build of the other one has the place. */
  const crossed = async (app: AppServices, device: ReturnType<typeof testDevice>) => {
    const { store } = app;
    const { familyId } = await store.device();
    const ts = device.clock.now() + 1000;
    device.clock.advance(10_000);
    const to: [number, number] = [2, 0];
    await store.append(
      'building.moved',
      { moves: [{ instanceId: 'storehouse', from: [2, 1], to }] },
      { childId: null },
    );
    const event = {
      id: '019b0000-00d2-7000-8000-0000000000ff',
      familyId,
      childId: CHILD_G2,
      deviceId: OTHER_TABLET,
      ts,
      type: 'building.placed',
      v: 1,
      payload: { instanceId: 'road-crew', buildingId: 'road-crew', plot: [2, 0] },
      contentVersion: 'test',
    } as unknown as AnyEventEnvelope;
    await store.ingest([event], { source: 'server' });
  };

  it('a move that did not hold is explained once, on the tablet that made it, with the building named', async () => {
    const { say, away, plot, store } = await home({ before: crossed });
    expect(await plot('storehouse')).toEqual([2, 1]);
    const island = await store.island();
    const [undone] = unappliedMoves(island);
    expect(undone?.instanceId).toBe('storehouse');
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.undone', undefined));
    const said = say.mock.calls.map(([key]) => key);
    expect(said[said.indexOf('ui.move.undone') - 1]).toBe('game.building.storehouse');
    expect(caption()).toContain('It is at another place now. That is okay!');
    say.mockClear();
    await away(MINUTE);
    await waitFor(() => expect(say).toHaveBeenCalled());
    expect(say.mock.calls.map(([key]) => key)).not.toContain('ui.move.undone');
    expect(caption()).not.toContain('It is at another place now.');
    // Told on this tablet only: the other one has the same island and nothing to say.
    const { deviceId } = await store.device();
    expect(undoneMove(island, deviceId)).toBeUndefined();
    localStorage.clear();
    expect(undoneMove(island, deviceId)).toEqual(undone);
    expect(undoneMove(island, OTHER_TABLET)).toBeUndefined();
  });

  it('its explanation cut off by something else is still owed, and not said again once heard', async () => {
    let endless = true;
    const { app, say, away } = await home({
      before: crossed,
      // The building's name goes on until something else is said.
      speak: (text) => {
        let cancel = () => {};
        const done =
          endless && /storehouse/i.test(text)
            ? new Promise<void>((resolve) => {
                cancel = resolve;
              })
            : Promise.resolve();
        return { done, cancel: () => cancel() };
      },
    });
    const said = () => say.mock.calls.map(([key]) => key);
    await waitFor(() => expect(said()).toContain('game.building.storehouse'));
    await act(async () => void (await app.audio.say('ui.island.hello')));
    expect(said()).not.toContain('ui.move.undone');
    endless = false;
    say.mockClear();
    await away(MINUTE);
    await waitFor(() => expect(said()).toContain('ui.move.undone'));
    say.mockClear();
    await away(MINUTE);
    await waitFor(() => expect(say).toHaveBeenCalled());
    expect(said()).not.toContain('ui.move.undone');
  });

  it('its explanation stopped before it begins is still owed too', async () => {
    const { say, away } = await home({
      before: async (app, device) => {
        await crossed(app, device);
        // As a tap on a request does while the clip of the line is still loading.
        const { audio } = app;
        const ask = audio.say.bind(audio);
        let stopped = false;
        audio.say = (key, vars) => {
          const said = ask(key, vars);
          if (key === 'ui.move.undone' && !stopped) {
            stopped = true;
            audio.cancelSpeech();
          }
          return said;
        };
      },
    });
    const said = () => say.mock.calls.map(([key]) => key);
    for (const owed of [true, true, false]) {
      await waitFor(() => expect(say).toHaveBeenCalled());
      if (owed) await waitFor(() => expect(said()).toContain('ui.move.undone'));
      else expect(said()).not.toContain('ui.move.undone');
      say.mockClear();
      await away(MINUTE);
    }
  });

  /** The other tablet's earlier building has the plots of one this family paid for. */
  const displacedBy =
    (
      id: BuildingId,
      plot: Plot,
      spent: Record<string, number>,
      kind: 'build' | 'project',
      [payer, other] = [CHILD_K, CHILD_G2],
    ) =>
    async (app: AppServices, device: ReturnType<typeof testDevice>) => {
      const { store } = app;
      const { familyId } = await store.device();
      const ts = device.clock.now() + 1000;
      device.clock.advance(10_000);
      const by = { childId: payer };
      await store.append(
        'building.placed',
        { instanceId: id, buildingId: id, plot: [plot[0], plot[1]] },
        by,
      );
      await store.append('material.spent', { materials: spent, purpose: { kind, ref: id } }, by);
      const event = {
        id: '019b0000-00d2-7000-8000-0000000000fe',
        familyId,
        childId: other,
        deviceId: OTHER_TABLET,
        ts,
        type: 'building.placed',
        v: 1,
        payload: { instanceId: 'storehouse', buildingId: 'storehouse', plot },
        contentVersion: 'test',
      } as unknown as AnyEventEnvelope;
      await store.ingest([event], { source: 'server' });
    };
  const TWO = SEVEN.slice(0, 2);
  for (const [id, plot, spent, kind] of [
    ['puzzle-tower', [2, 1], { stone: 5 }, 'build'],
    ['lighthouse', [2, 1], { stone: 5 }, 'project'],
  ] as const)
    it(`a displaced ${id} is offered without a price, and stands again for free`, async () => {
      const { log, store, clock } = await home({
        buildings: TWO,
        before: displacedBy(id, [...plot], spent, kind),
      });
      expect((await store.island()).buildings[id]).toBeUndefined();
      await openSheet();
      await waitFor(() => expect(cardOf(id).dataset.state).toBe('ready'));
      const card = cardOf(id);
      expect(card.querySelectorAll('li[data-material]')).toHaveLength(0);
      const [before, stock] = [await log(), await store.inventory()];
      fireEvent.click(within(card).getByRole('button', { name: 'Build it' }));
      const targets = await screen.findByTestId('plot-targets');
      await act(async () => void fireEvent.click(targets.querySelector('button') as Element));
      await waitFor(async () => expect((await store.island()).buildings[id]).toBeTruthy());
      const written = (await log()).slice(before.length).map((e) => e.type);
      expect(written).toContain('building.placed');
      expect(written).not.toContain('material.spent');
      expect((await store.inventory()).materials).toEqual(stock.materials);
      act(() => clock.advance(CONSTRUCTION_MS));
    });

  /** The child who paid for a building is removed, and the payment with them. */
  const payerGone = async (store: AppServices['store']) => {
    const { familyId } = await store.device();
    const tombstone = {
      id: '019b0000-00d2-7000-8000-0000000000fd',
      familyId,
      childId: null,
      deviceId: familyId,
      ts: store.now(),
      type: 'child.deleted',
      v: 1,
      payload: { childId: CHILD_G2 },
      contentVersion: 'server',
    } as unknown as AnyEventEnvelope;
    await act(async () => void (await store.ingest([tombstone], { source: 'server' })));
  };
  /** The next write waits, before its check, until the function this gives is called. */
  const holdWrite = (store: AppServices['store']) => {
    let go = () => {};
    const held = new Promise<void>((resolve) => {
      go = resolve;
    });
    const append = store.appendBatch.bind(store);
    vi.spyOn(store, 'appendBatch').mockImplementationOnce(async (...args) => {
      await held;
      return append(...args);
    });
    return () => act(async () => go());
  };

  it.each([
    ['the island shows it', true],
    ['only the write finds out', false],
  ])(
    'one that has a price again while its plot is chosen goes back to the sheet: %s',
    async (_, shown) => {
      const { log, store, say } = await home({
        buildings: TWO,
        before: displacedBy('puzzle-tower', [2, 1], { stone: 5 }, 'build', [CHILD_G2, CHILD_K]),
      });
      await openSheet();
      await waitFor(() => expect(cardOf('puzzle-tower').dataset.state).toBe('ready'));
      expect(cardOf('puzzle-tower').querySelectorAll('li[data-material]')).toHaveLength(0);
      fireEvent.click(within(cardOf('puzzle-tower')).getByRole('button', { name: 'Build it' }));
      await screen.findByTestId('plot-targets');
      late.on = !shown;
      await payerGone(store);
      expect(screen.queryByTestId('build-sheet')).toBeNull();
      fireEvent.click(screen.getByTestId('plot-targets').querySelector('button') as Element);
      await waitFor(() =>
        expect(screen.getByTestId('build-sheet').closest('dialog')?.open).toBe(true),
      );
      expect(screen.queryByTestId('plot-targets')).toBeNull();
      if (!shown) {
        // The sheet may still offer it for nothing: the write refuses again, and nothing else is said.
        expect(cardOf('puzzle-tower').querySelectorAll('li[data-material]')).toHaveLength(0);
        fireEvent.click(within(cardOf('puzzle-tower')).getByRole('button', { name: 'Build it' }));
        fireEvent.click(
          (await screen.findByTestId('plot-targets')).querySelector('button') as Element,
        );
        await waitFor(() => expect(screen.queryByTestId('build-sheet')).not.toBeNull());
        expect(screen.queryByTestId('plot-targets')).toBeNull();
      }
      // The child is not asked for another place.
      expect(say.mock.calls.map(([key]) => key)).not.toContain('ui.build.other');
      late.on = false;
      await act(
        async () =>
          void (await store.append('island.named', { name: 'Reef' }, { childId: CHILD_K })),
      );
      await waitFor(() =>
        expect(cardOf('puzzle-tower').querySelectorAll('li[data-material]').length).toBeGreaterThan(
          0,
        ),
      );
      const written = (await log()).map((e) => e.type);
      expect(written).not.toContain('material.spent');
      expect((await store.island()).buildings['puzzle-tower']).toBeUndefined();
    },
  );

  it('the price comes back and the last place goes while it is written: the sheet, not "no place"', async () => {
    // The Grove stands where the Lighthouse has a place, until another tablet moves it.
    const { log, store, say, arrives } = await home({
      buildings: SEVEN.filter(([id]) => id !== 'storehouse').map(([id, at]) =>
        id === 'lantern-grove' ? [id, [4, 0]] : [id, at],
      ),
      before: displacedBy('lighthouse', [2, 1], { stone: 5 }, 'project', [CHILD_G2, CHILD_K]),
    });
    await openSheet();
    await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('ready'));
    fireEvent.click(within(cardOf('lighthouse')).getByRole('button', { name: 'Build it' }));
    const plot = (await screen.findByTestId('plot-targets')).querySelector('button') as Element;
    const go = holdWrite(store);
    fireEvent.click(plot);
    await payerGone(store);
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'lantern-grove', from: [4, 0], to: [4, 1] }] },
      null,
    );
    // The home has heard of both: no place is left to tap.
    await waitFor(() =>
      expect(screen.queryByTestId('plot-targets')?.querySelector('button') ?? null).toBeNull(),
    );
    await act(async () => void (await new Promise((done) => setTimeout(done, 200))));
    expect(screen.queryByTestId('build-sheet')).toBeNull();
    await go();
    await waitFor(() =>
      expect(screen.getByTestId('build-sheet').closest('dialog')?.open).toBe(true),
    );
    const said = say.mock.calls.map(([key]) => key);
    expect(said).not.toContain('ui.build.noroom');
    expect(said).not.toContain('ui.build.other');
    expect((await store.island()).buildings.lighthouse).toBeUndefined();
    expect((await log()).map((e) => e.type)).not.toContain('material.spent');
  });

  it('a late answer about the price leaves the same building, chosen again at its price, alone', async () => {
    const { log, store, say, arrives } = await home({
      buildings: SEVEN.filter(([id]) => id !== 'storehouse').map(([id, at]) =>
        id === 'lantern-grove' ? [id, [4, 0]] : [id, at],
      ),
      before: displacedBy('lighthouse', [2, 1], { stone: 5 }, 'project', [CHILD_G2, CHILD_K]),
    });
    const take = async () => {
      await openSheet();
      await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('ready'));
      return within(cardOf('lighthouse')).getByRole('button', { name: 'Build it' });
    };
    fireEvent.click(await take());
    const plot = (await screen.findByTestId('plot-targets')).querySelector('button') as Element;
    const go = holdWrite(store);
    fireEvent.click(plot);
    await payerGone(store);
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    const build = await take();
    // The price shows now, and the child takes it at that price.
    await waitFor(() =>
      expect(cardOf('lighthouse').querySelectorAll('li[data-material]').length).toBeGreaterThan(0),
    );
    fireEvent.click(build);
    await screen.findByTestId('plot-targets');
    await arrives(
      'building.moved',
      { moves: [{ instanceId: 'lantern-grove', from: [4, 0], to: [4, 1] }] },
      null,
    );
    await go();
    await waitFor(() => expect(say.mock.calls.map(([key]) => key)).toContain('ui.build.noroom'));
    await act(async () => void (await new Promise((done) => setTimeout(done, 200))));
    expect(screen.queryByTestId('build-sheet')).toBeNull();
    expect(screen.queryByTestId('plot-targets')).toBeNull();
    expect((await log()).map((e) => e.type)).not.toContain('material.spent');
  });

  it('a late answer about the price leaves another building in hand alone', async () => {
    const { store } = await home({
      buildings: TWO,
      before: displacedBy('puzzle-tower', [2, 1], { stone: 5 }, 'build', [CHILD_G2, CHILD_K]),
    });
    const take = async (id: string) => {
      await openSheet();
      await waitFor(() => expect(cardOf(id).dataset.state).toBe('ready'));
      fireEvent.click(within(cardOf(id)).getByRole('button', { name: 'Build it' }));
      return screen.findByTestId('plot-targets');
    };
    const targets = await take('puzzle-tower');
    const go = holdWrite(store);
    fireEvent.click(targets.querySelector('button') as Element);
    await payerGone(store);
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(screen.queryByTestId('plot-targets')).toBeNull());
    await take('lantern-grove');
    await go();
    await act(async () => void (await new Promise((done) => setTimeout(done, 200))));
    expect(screen.queryByTestId('build-sheet')).toBeNull();
    expect(screen.queryByTestId('plot-targets')).not.toBeNull();
  });
});
