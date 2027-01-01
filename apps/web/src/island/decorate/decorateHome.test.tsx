// Putting things down on the real home (05 §6, §8; 06 §2 "Build / Decorate"; #285): what is in hand
// beside the guide's line, the preview, what is written and what the undo gives back, a change from
// another tablet, and the time cap with a piece in hand. Every order of the touches and answers is
// run through the pure state in state.test.ts, and the preview and the keyboard on their own in
// placing/PlaceLayer.test.tsx; here they come from the app itself.

import '../island.test-support';
import * as engine from '@number-island/engine';
import type { AnyEventEnvelope } from '@number-island/shared';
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
import { afterEach, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import type { SessionTimers } from '@/app/session/SessionController';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { settleResidents } from '../building/actions';
import { buildClock, manualClock } from '../building/clock';
import { familyFacts, loadFamilyLearners } from '../building/familyFacts';
import { ChildHomePage } from '../ChildHomePage';
import { PlayLayout } from '../PlayLayout';
import { planIslandRequests } from '../planRequests';
import { decorItems } from './rules';

vi.mock('../planRequests', async (original) => {
  const actual = await original<typeof import('../planRequests')>();
  return { ...actual, planIslandRequests: vi.fn(actual.planIslandRequests) };
});

configure({
  asyncUtilTimeout: 15_000,
  // Without the whole page, which the library's own error prints at each look of a `findBy…`.
  getElementError: (message) => new Error(message ?? ''),
});
vi.setConfig({ testTimeout: 60_000 });

const MINUTE = 60_000;
const BENCH = 'shell-bench-1';
const OTHER_TABLET = '019a0000-0000-7000-8000-00000000d0b2';

const booted: AppServices[] = [];
let restore = () => {};
const realClock = buildClock.current;
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  buildClock.current = realClock;
  localStorage.clear();
  vi.mocked(planIslandRequests).mockReset();
});

/** A family with its starter pieces and two rings of land, `played` ms into the child's session. */
async function home({ played = 6 * MINUTE, materials = {} } = {}) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const clock = manualClock();
  buildClock.current = clock;
  const handlers = new Set<() => void>();
  const timers: SessionTimers = {
    setInterval: (fn) => {
      handlers.add(fn);
      return fn;
    },
    clearInterval: (h) => void handlers.delete(h as () => void),
  };
  const app = await device.boot({
    session: { timers, visibility: { visible: () => true, subscribe: () => () => {} } },
  });
  booted.push(app);
  const { store } = app;
  await store.putProfile(profile(CHILD_K, 'K', 'Mia'));
  const by = { childId: CHILD_K };
  const cottage = 'shell-cottage';
  const stood = { instanceId: cottage, buildingId: cottage };
  await store.append('building.placed', { ...stood, plot: [3, 4] }, by);
  const hobb = { residentId: 'hobb', homeInstanceId: cottage, via: 'home' as const };
  await store.append('resident.arrived', hobb, by);
  await store.append('road.extended', { to: 20 }, by);
  await store.append('island.named', { name: 'Stone' }, by);
  const made = { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier' as const };
  await store.append('material.produced', { ...made, materials }, by);
  // The friends whose rules are met came on an earlier visit: no card welcomes them now.
  const { gameData, graph } = app.content.store;
  const learners = await loadFamilyLearners(store, await store.allProfiles());
  const facts = familyFacts(engine, graph, await store.island(), learners, store.now());
  await settleResidents(store, CHILD_K, gameData, facts);
  await app.session.start(CHILD_K);
  const tick = (ms: number) => {
    device.clock.advance(ms);
    for (const fn of handlers) fn();
  };
  tick(played);
  const say = vi.spyOn(app.audio, 'say');
  const show = async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/play/:childId',
          Component: PlayLayout,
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
    await waitFor(() => expect(key('decor-open').disabled).toBe(false));
  };
  await show();
  /** The pieces on the island and in the tray, as the log gives them: together what is owned. */
  const pieces = async () => {
    const island = await store.island();
    const items = decorItems(gameData, island, await store.collection());
    const at = items.find((i) => i.instanceId === BENCH)?.pos ?? null;
    return { owned: items.length, stand: items.filter((i) => i.pos).length, at };
  };
  const log = async () => (await store.events()).filter((e) => e.type.startsWith('decor.'));
  let n = 0;
  /** Another tablet's event arrives. */
  const arrives = async (type: string, payload: Record<string, unknown>) => {
    const event = {
      id: `019b0000-00d2-7000-8000-${(++n).toString(16).padStart(12, '0')}`,
      familyId: (await store.device()).familyId,
      childId: CHILD_G2,
      deviceId: OTHER_TABLET,
      ts: device.clock.now(),
      type,
      v: 1,
      payload,
      contentVersion: 'test',
    } as unknown as AnyEventEnvelope;
    await act(async () => {
      expect((await store.ingest([event], { source: 'server' })).added).toHaveLength(1);
    });
  };
  /** Session time passes on the island. */
  const pass = (ms: number) =>
    act(() => {
      tick(ms);
      clock.advance(ms);
    });
  return { app, say, show, pieces, log, arrives, pass, tick: (ms = 1000) => tick(ms) };
}

const key = (testId: string) => screen.getByTestId(testId) as HTMLButtonElement;
const inTray = () =>
  screen.getByTestId('decor-tray').querySelector(`[data-decor-item="${BENCH}"]`) as HTMLElement;
const preview = () => screen.queryByTestId('placing')?.dataset.preview;
const plots = () =>
  [...screen.getByTestId('plot-targets').querySelectorAll<HTMLElement>('[data-plot]')].map(
    (b) => b.dataset.plot as string,
  );
const plotKey = (plot: string) =>
  screen.getByTestId('plot-targets').querySelector(`[data-plot="${plot}"]`) as HTMLElement;
const decorate = async () => {
  fireEvent.click(key('decor-open'));
  await screen.findByTestId('decor-tray');
  await waitFor(() => expect(inTray()).toBeTruthy());
};
/** Takes the bench in hand and gives the plot its preview stands on. */
const take = async () => {
  fireEvent.click(inTray());
  await waitFor(() => expect(preview()).toBeTruthy());
  return preview() as string;
};
const stands = (at: string | null) =>
  waitFor(() => expect(inTray().dataset.state).toBe(at === null ? 'spare' : 'placed'));

it('places, moves and puts away a piece, and takes each back once: what is owned stays the same', async () => {
  const { pieces, log, show, tick } = await home();
  const { owned } = await pieces();
  await decorate();
  expect(key('decor-undo').disabled).toBe(true);
  const first = await take();
  expect((await screen.findByTestId('in-hand')).querySelector('svg')).toBeTruthy();
  expect(await log()).toEqual([]);

  // Two fast taps on one place: one event, and the piece is not taken up again.
  const target = plotKey(first);
  fireEvent.click(target);
  fireEvent.click(target);
  await stands(first);
  expect(await log()).toHaveLength(1);
  expect((await pieces()).at?.join()).toBe(first);
  expect(screen.queryByTestId('in-hand')).toBeNull();

  // Taken back, it is in the tray, and there is nothing more to take back.
  tick();
  fireEvent.click(key('decor-undo'));
  await stands(null);
  expect(await pieces()).toEqual({ owned, stand: 0, at: null });
  await waitFor(() => expect(key('decor-undo').disabled).toBe(true));

  // Placed again and moved: the undo gives back the place it had.
  tick();
  await take();
  fireEvent.click(plotKey(first));
  await stands(first);
  tick();
  await take();
  const other = plots().find((p) => p !== first) as string;
  fireEvent.click(plotKey(other));
  await waitFor(async () => expect((await pieces()).at?.join()).toBe(other));
  await waitFor(() => expect(key('decor-undo').disabled).toBe(false));
  tick();
  fireEvent.click(key('decor-undo'));
  await waitFor(async () => expect((await pieces()).at?.join()).toBe(first));

  // Put away and taken back.
  await waitFor(() => expect(key('decor-undo').disabled).toBe(true));
  tick();
  fireEvent.click(inTray());
  await waitFor(() => expect(key('decor-away').disabled).toBe(false));
  fireEvent.click(key('decor-away'));
  await stands(null);
  expect(await pieces()).toEqual({ owned, stand: 0, at: null });
  await waitFor(() => expect(key('decor-undo').disabled).toBe(false));
  tick();
  fireEvent.click(key('decor-undo'));
  await stands(first);
  const after = await pieces();
  expect({ ...after, at: after.at?.join() }).toEqual({ owned, stand: 1, at: first });

  // Opened again, the island is the same, and the last visit's change can no longer be taken back.
  cleanup();
  await show();
  await decorate();
  expect(inTray().dataset.state).toBe('placed');
  expect(key('decor-undo').disabled).toBe(true);
  expect(await pieces()).toEqual(after);
});

it('another tablet has moved the piece since: the undo says so and writes nothing', async () => {
  const { pieces, log, say, arrives, tick } = await home();
  await decorate();
  const first = await take();
  const other = plots().find((p) => p !== first) as string;
  fireEvent.click(plotKey(first));
  await stands(first);
  tick();
  await arrives('decor.moved', { instanceId: BENCH, pos: other.split(',').map(Number) });
  const before = await log();
  await waitFor(() => expect(key('decor-undo').disabled).toBe(false));
  fireEvent.click(key('decor-undo'));
  await waitFor(() => expect(say).toHaveBeenLastCalledWith('ui.decor.late', undefined));
  expect(screen.getByText("It can't go back now. That is okay!")).toBeTruthy();
  expect(await log()).toEqual(before);
  expect((await pieces()).at?.join()).toBe(other);
  expect(key('decor-undo').disabled).toBe(true);

  // The time is up, and the press comes before the clock that closes the mode: it writes nothing.
  tick();
  await take();
  fireEvent.click(plotKey(first));
  await waitFor(() => expect(key('decor-undo').disabled).toBe(false));
  const then = await log();
  expect(then).toHaveLength(before.length + 1);
  tick(2 * MINUTE);
  expect(key('decor-undo').disabled).toBe(false);
  fireEvent.click(key('decor-undo'));
  await waitFor(() => expect(screen.queryByTestId('decor-tray')).toBeNull());
  expect(say).toHaveBeenLastCalledWith('ui.decor.closed', undefined);
  expect(await log()).toEqual(then);
  expect((await pieces()).at?.join()).toBe(first);
});

it('the time is up with a piece in hand: nothing is written, and the hand shows a friend', async () => {
  const { log, say, pass } = await home();
  await waitFor(() => expect(document.querySelector('[data-recommended="true"]')).toBeTruthy());
  await decorate();
  await take();
  pass(2 * MINUTE);
  expect(screen.queryByTestId('decor-tray')).toBeNull();
  expect(screen.queryByTestId('plot-targets')).toBeNull();
  expect(screen.queryByTestId('in-hand')).toBeNull();
  expect(say).toHaveBeenLastCalledWith('ui.decor.closed', undefined);
  const hand = await screen.findByTestId('help-hand');
  const first = document.querySelector<HTMLElement>('[data-request][data-recommended="true"]');
  expect(first?.dataset.request).toBeTruthy();
  expect(hand.dataset.pointsAt).toBe(first?.dataset.request);
  expect(await log()).toEqual([]);
  // The hand holds nothing back: the first touch ends it, the line stays.
  fireEvent.pointerDown(document.body);
  await waitFor(() => expect(screen.queryByTestId('help-hand')).toBeNull());
  expect(screen.getByText('Decorating is open after you help a friend!')).toBeTruthy();
});

it('closed while no friend asks: no hand, and a line that is true', async () => {
  vi.mocked(planIslandRequests).mockReturnValue({ requests: [], warmup: null } as never);
  const { say } = await home({ played: 0 });
  fireEvent.click(key('decor-open'));
  await waitFor(() => expect(say).toHaveBeenLastCalledWith('ui.decor.later', undefined));
  expect(screen.getByText('We can decorate more later!')).toBeTruthy();
  expect(screen.queryByTestId('decor-tray')).toBeNull();
  expect(screen.queryByTestId('help-hand')).toBeNull();
});

it('a new building: its picture stands by the line, Escape lets it go, a tap on a place builds it', async () => {
  const { app, say, arrives } = await home({
    materials: { stone: 400, light: 100, plank: 100, gem: 40, brick: 100, coin: 100 },
  });
  const built = async () =>
    (await app.store.events())
      .filter((e) => e.type === 'building.placed')
      .slice(1)
      .map((e) => e.payload);
  const choose = async () => {
    await waitFor(() => expect(key('build-open').disabled).toBe(false));
    fireEvent.click(key('build-open'));
    const sheet = () => screen.getByTestId('build-sheet');
    await waitFor(() => expect(sheet().closest('dialog')?.open).toBe(true));
    const ready = () => within(sheet()).queryAllByRole('button', { name: 'Build it' })[0];
    while (!ready()) fireEvent.click(screen.getByTestId('build-next'));
    const card = ready()?.closest('[data-card]') as HTMLElement;
    fireEvent.click(ready() as HTMLElement);
    // At once: both came with the sheet (a part that is waited for shows late).
    expect(preview()).toBeTruthy();
    expect(screen.getByTestId('in-hand').querySelector('svg')).toBeTruthy();
    return card.dataset.card as string;
  };
  await choose();
  plotKey(plots()[0] as string).focus();
  fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('plot-targets')).toBeNull());
  expect(document.activeElement).toBe(key('build-open'));
  // The words stand where they always do: no room is kept for a picture.
  expect(document.querySelector('[data-testid="island-line"] .ni-bubble__pictures')).toBeNull();
  expect(await built()).toEqual([]);

  // Another tablet puts the same one up meanwhile: the choice ends at once, before another press,
  // and nobody says that there is no place, for there are places.
  const same = await choose();
  const plot = (plots()[0] as string).split(',').map(Number);
  await arrives('building.placed', { instanceId: same, buildingId: same, plot });
  await waitFor(() => expect(screen.queryByTestId('plot-targets')).toBeNull());
  expect(preview()).toBeUndefined();
  expect(screen.queryByTestId('in-hand')).toBeNull();
  expect(await built()).toHaveLength(1);
  expect(say).not.toHaveBeenCalledWith('ui.build.noroom', undefined);

  await choose();
  const to = plots().at(-1) as string;
  fireEvent.click(plotKey(to));
  await waitFor(async () => expect(await built()).toHaveLength(2));
  expect(((await built())[1] as { plot: number[] }).plot.join()).toBe(to);
});
