// Moving several buildings at once on the real home (05 §6 "Rearranging the island"; #359): the way
// from the blocked card to the built Lighthouse, leaving, a sync at every moment, the write's
// refusals, the time limit, and the cards that never offer it. Every order of these events is run
// through the pure state in rearrangeState.test.ts; what the store writes and refuses is in
// rearrange.test.ts. Each test here boots the whole app, so each one tells a whole story, on a menu
// that is made up: planning a real one is most of a start's time, and no test here is about it.

import '../island.test-support';
import type {
  AnyEventEnvelope,
  BuildingId,
  IslandState,
  PlannedRequest,
  Plot,
  SkillGraph,
} from '@number-island/shared';
import { createAudioManager } from '@number-island/ui';
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import type { SessionTimers } from '@/app/session/SessionController';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { buildClock, manualClock } from '../building/clock';
import { ChildHomePage } from '../ChildHomePage';
import { PlayLayout } from '../PlayLayout';
import type { IslandPlan } from '../planRequests';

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
vi.mock('../planRequests', async (original) => ({
  ...(await original<typeof import('../planRequests')>()),
  planIslandRequests: (_engine: unknown, { graph }: { graph: SkillGraph }): IslandPlan => {
    const [t] = Object.values(graph.templates);
    if (!t) throw new Error('no template');
    const task = { skillId: t.skillId, templateId: t.id, seed: 3 };
    const asks: PlannedRequest = {
      id: 'request-1',
      residentId: 'hobb',
      workshopId: 'practice-pier',
      tasks: [{ ...task, context: 'practice', mode: 'item' }],
      reward: { materials: { stone: 4 } },
      narration: 'req.help',
      vars: { who: 'hobb', material: 'stone' },
    };
    return { requests: [asks], warmup: null };
  },
}));

configure({ asyncUtilTimeout: 15_000 });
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

/** Legal plots all, no place for the Lighthouse, and no single move gives it one. */
const DENSE: readonly (readonly [BuildingId, Plot])[] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [5, 0]],
  ['bakery', [7, 3]],
  ['builders-yard', [4, 1]],
  ['practice-pier', [2, 5]],
  ['rhythm-orchard', [7, 1]],
  ['weigh-station', [0, 0]],
  ['brick-factory', [2, 0]],
  ['lantern-grove', [2, 2]],
  ['burrow-house', [4, 5]],
  ['clock-tower', [1, 3]],
  ['puzzle-tower', [9, 1]],
];
type Move = { instanceId: string; from: Plot; to: Plot };
const DOCK: Move = { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 0] };
const YARD: Move = { instanceId: 'builders-yard', from: [4, 1], to: [4, 0] };
const back = ({ instanceId, from, to }: Move): Move => ({ instanceId, from: to, to: from });
const PLENTY = { stone: 363, light: 279, plank: 160, gem: 40, brick: 120, coin: 118 };
const MINUTE = 60_000;

/** The dense island on the home of a kindergartner who has played nothing yet in this session. */
async function home({
  materials = PLENTY as Record<string, number>,
  learned = true,
  before = async () => {},
}: {
  materials?: Record<string, number>;
  learned?: boolean;
  before?: (app: AppServices) => Promise<unknown>;
} = {}) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const clock = manualClock();
  buildClock.current = clock;
  const ticks = new Map<number, () => void>();
  let n = 0;
  const timers: SessionTimers = {
    setInterval: (fn) => {
      ticks.set(++n, fn);
      return n;
    },
    clearInterval: (h) => void ticks.delete(h as number),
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
          // A line ends at once, so a reading of two lines goes on to the second.
          speak: () => ({ done: Promise.resolve(), cancel: () => {} }),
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
  await store.append('material.produced', { ...made, materials }, by);
  for (const skillId of learned ? ['CPS.03', 'MUL.02', 'ADD.02'] : [])
    await store.append('skill.override', { skillId, to: 'mastered' }, by);
  for (const [id, [x, y]] of DENSE)
    await store.append('building.placed', { instanceId: id, buildingId: id, plot: [x, y] }, by);
  const hobb = { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' as const };
  await store.append('resident.arrived', hobb, by);
  await store.append('road.extended', { to: 100 }, by);
  await store.append('island.named', { name: 'Stone' }, by);
  await before(app);
  // Later than everything above: what another tablet does now comes after it.
  device.clock.advance(10_000);
  await app.session.start(CHILD_K);
  const say = vi.spyOn(app.audio, 'say');
  const router = createMemoryRouter(
    [
      {
        path: '/play/:childId',
        Component: PlayLayout,
        errorElement: <p data-testid="route-error" />,
        children: [{ index: true, Component: ChildHomePage }],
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
  // The home brings the friends whose homes and rules are met: from here on the test writes.
  let written = -1;
  await waitFor(
    async () => {
      const last = written;
      written = (await store.events()).length;
      expect(written).toBe(last);
    },
    { interval: 150 },
  );
  /** Session time passes on the island. */
  const pass = (ms: number) =>
    act(() => {
      device.clock.advance(ms);
      for (const fn of ticks.values()) fn();
      clock.advance(ms);
    });
  /** What the family's island and Storehouse are made of (the home also logs badges). */
  const log = async () =>
    (await store.events()).filter((e) => /^(building|material|decor|road|resident)\./.test(e.type));
  /** The moves of every `building.moved` that is written on this tablet. */
  const { deviceId } = await store.device();
  const written_ = async () =>
    (await store.events()).flatMap((e) =>
      e.type === 'building.moved' && e.deviceId === deviceId ? [e.payload.moves] : [],
    );
  /** Another tablet's event arrives. */
  const arrives = async (type: string, payload: Record<string, unknown>) => {
    const { familyId } = await store.device();
    n += 1;
    const event = {
      id: `019b0000-00d2-7000-8000-${n.toString(16).padStart(12, '0')}`,
      familyId,
      childId: type === 'building.moved' ? null : CHILD_G2,
      deviceId: '019a0000-0000-7000-8000-00000000d0b2',
      ts: device.clock.now(),
      type,
      v: 1,
      payload,
      contentVersion: 'test',
    } as unknown as AnyEventEnvelope;
    device.clock.advance(1);
    await act(async () => {
      expect((await store.ingest([event], { source: 'server' })).added).toHaveLength(1);
    });
  };
  const moves = (...all: Move[]) => arrives('building.moved', { moves: all });
  const places = (id: BuildingId, plot: Plot) =>
    arrives('building.placed', { instanceId: id, buildingId: id, plot });
  return { app, store, say, pass, log, written: written_, moves, places };
}

const button = (testId: string) => {
  const el = screen.getByTestId(testId);
  return (el.matches('button') ? el : el.querySelector('button')) as HTMLButtonElement;
};
const openSheet = async () => {
  await waitFor(() => expect(button('build-open').disabled).toBe(false));
  fireEvent.click(button('build-open'));
  await waitFor(() => expect(screen.getByTestId('build-sheet').closest('dialog')?.open).toBe(true));
};
/** The card of a building in the open Build sheet: on this page, or on the first one that has it. */
const cardOf = (id: string) => {
  const here = screen.getByTestId('build-sheet').querySelector<HTMLElement>(`[data-card="${id}"]`);
  if (here) return here;
  while (screen.getByTestId('build-sheet').dataset.page !== '0')
    fireEvent.click(screen.getByTestId('build-prev'));
  for (let p = Number(screen.getByTestId('build-sheet').dataset.pages); p > 0; p -= 1) {
    const sheet = screen.getByTestId('build-sheet');
    const card = sheet.querySelector<HTMLElement>(`[data-card="${id}"]`);
    if (card) return card;
    if (p > 1) fireEvent.click(screen.getByTestId('build-next'));
  }
  throw new Error(`no card for ${id}`);
};
const keyOn = (id: string) => cardOf(id).querySelector<HTMLElement>('[data-testid="move-for"]');
const plan = () => screen.queryByTestId('rearrange-screen') as HTMLDialogElement | null;
const step = () => plan()?.dataset.step;
const bubble = () => plan()?.querySelector('.ni-move__top')?.textContent;
const targets = () =>
  [...(plan()?.querySelectorAll<HTMLElement>('[data-move-plot="to"]') ?? [])]
    .map((e) => e.dataset.plot)
    .sort();
const tick = () => button('rearrange-yes');
/** From the Lighthouse's card; the plan is on the map. */
const openPlan = async () => {
  await openSheet();
  await waitFor(() => expect(keyOn('lighthouse')).toBeTruthy());
  fireEvent.click(keyOn('lighthouse') as HTMLElement);
  await waitFor(() => expect(step()).toBe('plan'));
};
const gone = () => waitFor(() => expect(plan()).toBeNull());

describe('the way through', () => {
  it('the card offers it, two buildings move at once for free, and the Lighthouse can be built', async () => {
    const bench = { instanceId: 'shell-bench-1', decorId: 'shell-bench' as const, pos: [4, 0] };
    const { store, say, log, written, pass } = await home({
      // Where the Builder's Yard will stand.
      before: ({ store }) =>
        store.append('decor.placed', { ...bench, pos: [4, 0] }, { childId: CHILD_K }),
    });
    await openSheet();
    expect(cardOf('lighthouse').dataset.state).toBe('no-room');
    await waitFor(() => expect(keyOn('lighthouse')).toBeTruthy());
    // The card's speaker says why, and that it takes some buildings.
    fireEvent.click(cardOf('lighthouse').querySelector('[aria-label="Hear it again"]') as Element);
    expect(say).toHaveBeenLastCalledWith('ui.build.blocked.all', undefined);

    const [before, stock] = [await log(), (await store.inventory()).materials];
    fireEvent.click(keyOn('lighthouse') as HTMLElement);
    await waitFor(() => expect(step()).toBe('plan'));
    expect(targets()).toEqual(['4,0', '6,0']);
    expect(bubble()).toContain('Move these for free! This one gets a place!');
    expect(screen.getByTestId('move-helps').dataset.helps).toBe('lighthouse');
    await waitFor(() => expect(say).toHaveBeenLastCalledWith('ui.move.all.room', undefined));
    // The speaker says it again with nothing chosen.
    say.mockClear();
    fireEvent.click(plan()?.querySelector('[aria-label="Hear it again"]') as Element);
    await waitFor(() =>
      expect(say.mock.calls.map(([line]) => line)).toEqual(['ui.move.all', 'ui.move.all.room']),
    );
    // The keyboard goes on from the tick.
    expect(document.activeElement).toBe(tick());

    // Nothing was played yet, so the island has no free time; the repair stays all the same.
    pass(5 * MINUTE);
    expect(step()).toBe('plan');
    expect(tick().disabled).toBe(false);
    expect(await log()).toEqual(before);

    // A double press writes one event with both moves, and nothing else.
    act(() => {
      tick().click();
      tick().click();
    });
    await waitFor(() => expect(step()).toBe('done'));
    expect(await written()).toEqual([[DOCK, YARD]]);
    expect((await log()).length).toBe(before.length + 1);
    expect((await store.inventory()).materials).toEqual(stock);
    // The bench has no place now: the child sees it go back to the tray.
    expect(screen.getByTestId('move-away').dataset.away).toBe('shell-bench-1');
    expect(bubble()).toContain('We did it!');
    await waitFor(() => expect(say).toHaveBeenLastCalledWith('ui.move.away', undefined));
    await waitFor(() => expect(document.activeElement).toBe(button('move-okay')));

    // Okay leads to where the Lighthouse can be built.
    fireEvent.click(button('move-okay'));
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(button('build-open')));
    await openSheet();
    await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('ready'));
    expect(keyOn('lighthouse')).toBeNull();
  });

  it('short of materials too: the offer is there, and afterwards the card says what is missing', async () => {
    const { log, written } = await home({ materials: { stone: 1 } });
    const before = (await log()).length;
    await openPlan();
    fireEvent.click(tick());
    await waitFor(() => expect(step()).toBe('done'));
    expect(await written()).toHaveLength(1);
    expect((await log()).length).toBe(before + 1);
    fireEvent.click(button('move-okay'));
    await gone();
    await openSheet();
    await waitFor(() => expect(cardOf('lighthouse').dataset.state).toBe('short'));
    expect(keyOn('lighthouse')).toBeNull();
    expect(cardOf('lighthouse').querySelector('[data-unit="missing"]')).toBeTruthy();
  });
});

describe('the cards that do not offer it', () => {
  it('locked by learning: its own reason, and no key', async () => {
    const { say } = await home({ learned: false });
    await openSheet();
    // The search has had its time: another card that is blocked has the offer by now.
    for (const id of ['lighthouse', 'reef-house', 'east-bridge']) {
      expect(cardOf(id).dataset.state, id).toBe('locked');
      expect(keyOn(id), id).toBeNull();
    }
    fireEvent.click(cardOf('lighthouse').querySelector('[aria-label="Hear it again"]') as Element);
    expect(String(say.mock.lastCall?.[0])).toMatch(/^ui\.build\.locked\./);
  });
});

describe('leaving', () => {
  it('works at once at every step; nothing is written, and a search that ends later is not heard', async () => {
    const { log, written, say } = await home();
    const before = await log();
    const leave = {
      cross: () => fireEvent.click(button('rearrange-no')),
      house: () => fireEvent.click(button('move-home')),
      escape: () => fireEvent(plan() as Element, new Event('cancel', { cancelable: true })),
    };
    for (const [how, go] of Object.entries(leave)) {
      await openPlan();
      go();
      expect(plan(), how).toBeNull();
      await waitFor(() => expect(document.activeElement).toBe(button('build-open')));
    }
    // While it searches: the screen opens in the same moment as it is left.
    await openSheet();
    await waitFor(() => expect(keyOn('lighthouse')).toBeTruthy());
    fireEvent.click(keyOn('lighthouse') as HTMLElement);
    await waitFor(() => expect(plan()).toBeTruthy());
    leave.cross();
    expect(plan()).toBeNull();
    say.mockClear();
    await new Promise((done) => setTimeout(done, 700));
    expect(say).not.toHaveBeenCalled();
    expect(await log()).toEqual(before);

    // While it is written: the one write goes on without the screen.
    await openPlan();
    act(() => {
      tick().click();
      button('move-home').click();
    });
    expect(plan()).toBeNull();
    await waitFor(async () => expect(await written()).toEqual([[DOCK, YARD]]));
  });

  it('a write that fails after the child left is reported, as one that fails before', async () => {
    const { store, written } = await home();
    await openPlan();
    let fail = () => {};
    const held = new Promise<never>((_, reject) => {
      fail = () => reject(new Error('the disk is full'));
    });
    const append = vi.spyOn(store, 'appendBatch').mockReturnValueOnce(held);
    fireEvent.click(tick());
    await waitFor(() => expect(append).toHaveBeenCalled());
    fireEvent.click(button('move-home'));
    expect(plan()).toBeNull();
    expect(screen.queryByTestId('route-error')).toBeNull();
    // React and the router tell of the error on the console too.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => fail());
    await screen.findByTestId('route-error');
    expect(await written()).toEqual([]);
  });
});

describe('a sync in the middle', () => {
  it('a place is taken: the old plan goes at once, a new one is said and can be made', async () => {
    const { places, written, say } = await home();
    await openPlan();
    say.mockClear();
    await places('market', [8, 0]);
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.move.all.again', undefined));
    await waitFor(() => expect(step()).toBe('plan'));
    expect(targets()).not.toEqual(['4,0', '6,0']);
    await waitFor(() => expect(bubble()).toContain('Move these for free!'));
    fireEvent.click(tick());
    await waitFor(() => expect(step()).toBe('done'));
    expect(await written()).toHaveLength(1);
  });

  it('one move is enough now, then it is not: each screen hands over to the other', async () => {
    const { moves, written } = await home();
    await openPlan();
    await moves(DOCK);
    const one = await screen.findByTestId('move-screen');
    expect(plan()).toBeNull();
    await waitFor(() =>
      expect(one.querySelector('[data-move="builders-yard"]')?.getAttribute('data-state')).toBe(
        'mends',
      ),
    );
    await moves(back(DOCK));
    await waitFor(() => expect(step()).toBe('plan'));
    expect(screen.queryByTestId('move-screen')).toBeNull();
    // Another tablet makes the whole plan: a calm end, with one key.
    await moves(DOCK, YARD);
    await waitFor(() => expect(step()).toBe('place'));
    expect(bubble()).toContain('There is a place for it now!');
    expect(screen.queryByTestId('rearrange-yes')).toBeNull();
    fireEvent.click(button('move-okay'));
    await gone();
    // Blocked again: the offer comes back.
    await moves(back(DOCK), back(YARD));
    await openSheet();
    await waitFor(() => expect(keyOn('lighthouse')).toBeTruthy());
    expect(await written()).toEqual([]);
  });
});

describe('the tick on an island the screen has not heard of', () => {
  it('nothing is written; it looks again on the island as it is', async () => {
    const { places, moves, written } = await home();
    await openPlan();
    // A place is taken in the same moment.
    late.on = true;
    await places('market', [8, 0]);
    expect(targets()).toEqual(['4,0', '6,0']);
    fireEvent.click(tick());
    await waitFor(() => expect(step()).toBe('search'));
    await waitFor(() => expect(step()).toBe('plan'));
    expect(targets()).not.toEqual(['4,0', '6,0']);
    expect(await written()).toEqual([]);
    // Another tablet repairs it in the same moment: a calm end, nothing written.
    const plots = targets();
    await moves(
      { instanceId: 'practice-pier', from: [2, 5], to: [3, 7] },
      { instanceId: 'clock-tower', from: [1, 3], to: [1, 1] },
      { instanceId: 'lantern-grove', from: [2, 2], to: [1, 4] },
    );
    expect(targets()).toEqual(plots);
    fireEvent.click(tick());
    await waitFor(() => expect(step()).toBe('place'));
    expect(await written()).toEqual([]);
  });

  it('one move is enough now: the Move screen opens on that island, and the old plan stays away', async () => {
    const { moves, written } = await home();
    await openPlan();
    late.on = true;
    await moves(DOCK);
    fireEvent.click(tick());
    const one = await screen.findByTestId('move-screen');
    const yard = () => one.querySelector('[data-move="builders-yard"]')?.getAttribute('data-state');
    await waitFor(() => expect(yard()).toBe('mends'));
    // Longer than its survey takes: it does not hand back what was refused.
    await act(() => new Promise<void>((done) => setTimeout(done, 700)));
    expect(plan()).toBeNull();
    expect(one.isConnected).toBe(true);
    expect(await written()).toEqual([]);
  });
});
