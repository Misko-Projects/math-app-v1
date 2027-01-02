// An island on which the Lighthouse is open, for the tests of its pilot (#369): booted on a device of
// its own, with the build clock in the test's hand. A test file mocks `familyFacts` itself.
import '../island.test-support';
import * as engine from '@number-island/engine';
import type { BuildingId, Recipe } from '@number-island/shared';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { settleResidents } from '../building/actions';
import { buildClock, manualClock } from '../building/clock';
import { ChildHomePage } from '../ChildHomePage';
import { resetHandoverForTests } from '../handover';
import { type Hub, useHub } from '../hub';
import { PlayLayout } from '../PlayLayout';

const booted: AppServices[] = [];
let restore = () => {};
const realClock = buildClock.current;
/** The build clock of the test that runs. */
export const clock = { current: manualClock() };
beforeEach(() => {
  clock.current = manualClock();
  buildClock.current = clock.current;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetHandoverForTests();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  buildClock.current = realClock;
  localStorage.clear();
});

export const hubNow: { current: Hub | null } = { current: null };
function Probe() {
  hubNow.current = useHub();
  return <p>probe</p>;
}

export const produce = (app: AppServices, materials: Recipe, childId = CHILD_K) =>
  app.store.append(
    'material.produced',
    { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier', materials },
    { childId },
  );
export const spend = (app: AppServices, materials: Recipe) =>
  app.store.append(
    'material.spent',
    { materials, purpose: { kind: 'upgrade', ref: 'shell-cottage' } },
    { childId: CHILD_G2 },
  );

/** An island with the first home and the Dock, so the Lighthouse is open, and this much stock. */
export async function renderIsland(stock: Recipe, from: string = CHILD_K) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot({
    session: {
      timers: { setInterval: () => 0, clearInterval: () => {} },
      visibility: { visible: () => true, subscribe: () => () => {} },
    },
  });
  booted.push(app);
  const { gameData } = app.content.store;
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), skipPlacement: true });
  await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Leo'), createdAt: 1 });
  const place = async (id: BuildingId) => {
    const plot = engine.surveySites(gameData, await app.store.island()).offers(id)[0];
    if (!plot) throw new Error(`no place for ${id}`);
    await app.store.append(
      'building.placed',
      { instanceId: id, buildingId: id, plot: [plot[0], plot[1]] },
      { childId: CHILD_G2 },
    );
  };
  await place('shell-cottage');
  await settleResidents(app.store, CHILD_G2, gameData, {});
  await place('ten-boat-dock');
  if (Object.keys(stock).length > 0) await produce(app, stock, from as typeof CHILD_K);
  await app.session.start(CHILD_K);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'probe', Component: Probe },
        ],
      },
    ],
    { initialEntries: [`/play/${CHILD_K}`] },
  );
  const said: string[] = [];
  const { say, sayPhrases } = app.audio;
  vi.spyOn(app.audio, 'say').mockImplementation((key, ...rest) => {
    said.push(key);
    return say.call(app.audio, key, ...rest);
  });
  vi.spyOn(app.audio, 'sayPhrases').mockImplementation((parts) => {
    for (const p of parts) if ('id' in p) said.push(p.id);
    return sayPhrases.call(app.audio, parts);
  });
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await screen.findByTestId('requests');
  return { app, router, said };
}
export const settle = async () => {
  for (let i = 0; i < 25; i += 1)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
};
export const cards = () =>
  within(screen.getByTestId('requests'))
    .getAllByRole('button', { name: /\?/ })
    .map((b) => b.getAttribute('aria-label') ?? '');
