// The island's menu when the planner's own cards make nothing the family is short of (04 §6.3;
// Refs #362): one friend at the pier asks for it, and once a menu shows, nothing changes a card.
import './island.test-support';
import type { PlannedRequest } from '@number-island/shared';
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
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { WorkshopHost } from '@/workshops/WorkshopHost';
import { offerHelpful } from './askingFriend';
import { buildCards } from './building/rules';
import { ChildHomePage } from './ChildHomePage';
import { handOver, resetHandoverForTests } from './handover';
import { type Hub, useHub } from './hub';
import { PlayLayout } from './PlayLayout';
import { planIslandRequests } from './planRequests';

vi.mock('./planRequests', async (original) => {
  const actual = await original<typeof import('./planRequests')>();
  return { ...actual, planIslandRequests: vi.fn(actual.planIslandRequests) };
});
vi.mock('./askingFriend', async (original) => {
  const actual = await original<typeof import('./askingFriend')>();
  return { ...actual, offerHelpful: vi.fn(actual.offerHelpful) };
});

configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  vi.mocked(planIslandRequests).mockReset();
  vi.mocked(offerHelpful).mockReset();
  resetHandoverForTests();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
});

const hubNow: { current: Hub | null } = { current: null };
function Probe() {
  hubNow.current = useHub();
  return null;
}

/** A card's name: what it makes, what it has the child do, where, and whether it has a twin (#363). */
const LIGHT = /light [A-Z].* Practice Pier( Another card is the same\.)?$/;
const STONES = /road stones [A-Z].* Practice Pier( Another card is the same\.)?$/;

const STONE_FRIENDS = ['nib', 'wim', 'fig'];
/** The planner's own plan, but each card is asked for by a friend who makes stone, at the pier. */
const allStone = async () => {
  const actual = await vi.importActual<typeof import('./planRequests')>('./planRequests');
  vi.mocked(planIslandRequests).mockImplementation((engine, input) => {
    const plan = actual.planIslandRequests(engine, input);
    const requests = plan.requests.map((r, i): PlannedRequest => {
      const who = STONE_FRIENDS[i] as string;
      return {
        ...r,
        workshopId: 'practice-pier',
        residentId: who,
        reward: { materials: { stone: 4 } },
        vars: { ...r.vars, who, material: 'stone' },
      };
    });
    return { ...plan, requests, pier: requests.map((r) => r.id) };
  });
};

const produce = (app: AppServices, materials: Record<string, number>, childId = CHILD_K) =>
  app.store.append(
    'material.produced',
    { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier', materials },
    { childId },
  );
const spend = (app: AppServices, materials: Record<string, number>, childId = CHILD_G2) =>
  app.store.append(
    'material.spent',
    { materials, purpose: { kind: 'build', ref: 'storehouse' } },
    { childId },
  );

async function renderIsland(
  stock: Record<string, number>,
  { skipPlacement = true as boolean, sibling = true as boolean, plan = allStone } = {},
) {
  await plan();
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot({
    session: {
      timers: { setInterval: () => 0, clearInterval: () => {} },
      visibility: { visible: () => true, subscribe: () => () => {} },
    },
  });
  booted.push(app);
  const { skipPlacement: _skip, ...kid } = profile(CHILD_K, 'K', 'Mia');
  await app.store.putProfile(skipPlacement ? { ...kid, skipPlacement: true } : kid);
  if (sibling) await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Leo'), createdAt: 1 });
  await produce(app, stock);
  await app.session.start(CHILD_K);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          {
            index: true,
            element: (
              <>
                <ChildHomePage />
                <Probe />
              </>
            ),
          },
          {
            path: 'workshop/:workshopId',
            element: (
              <>
                <WorkshopHost />
                <Probe />
              </>
            ),
          },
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
  return { app, router, device };
}

const cards = async () =>
  within(await screen.findByTestId('requests'))
    .getAllByRole('button', { name: /\?/ })
    .map((b) => ({
      id: b.getAttribute('data-request'),
      says: b.getAttribute('aria-label'),
      recommended: b.getAttribute('data-recommended'),
    }));
/** Lets the local database, its live queries and any plan they started finish. */
const settle = async () => {
  for (let i = 0; i < 25; i += 1)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
};
const making = (list: Awaited<ReturnType<typeof cards>>, what: RegExp) =>
  list.filter((c) => what.test(c.says ?? '')).length;
/** Holds the next plan after it has read the Storehouse and before it shows, until released. */
const holdNextPlan = async ({ fails = false } = {}) => {
  const actual = await vi.importActual<typeof import('./askingFriend')>('./askingFriend');
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.mocked(offerHelpful).mockImplementationOnce(async (...args) => {
    await held;
    if (fails) throw new Error('the family could not be read');
    return actual.offerHelpful(...args);
  });
  return () => act(async () => release());
};
const planned = () =>
  vi.mocked(planIslandRequests).mock.results.at(-1)?.value.requests as PlannedRequest[];

describe('the menu of an island that is short of light (#362)', () => {
  it('one friend asks for light; the order, the recommended card and the plan stay', async () => {
    await renderIsland({ stone: 200 });
    const shown = await cards();
    expect(shown.map((c) => c.id)).toEqual(planned().map((r) => r.id));
    expect(making(shown, LIGHT)).toBe(1);
    expect(making(shown, STONES)).toBe(shown.length - 1);
    expect(shown.map((c) => c.recommended)).toEqual(['true', ...shown.slice(1).map(() => null)]);
  });

  it('cards that look alike in the plan say so only while they do in the menu (#363)', async () => {
    const twins = async () => {
      const actual = await vi.importActual<typeof import('./planRequests')>('./planRequests');
      vi.mocked(planIslandRequests).mockImplementation((engine, input) => {
        const plan = actual.planIslandRequests(engine, input);
        const first = plan.requests[0] as PlannedRequest;
        const requests = plan.requests.slice(0, 2).map(
          (r): PlannedRequest => ({
            ...first,
            id: r.id,
            workshopId: 'practice-pier',
            residentId: 'nib',
            reward: { materials: { stone: 4 } },
            vars: { ...first.vars, who: 'nib', material: 'stone' },
          }),
        );
        return { ...plan, requests, pier: requests.map((r) => r.id) };
      });
    };
    const same = /Another card is the same\.$/;
    // Nothing is short: both stay as planned, the same friend's same offer twice.
    const plenty = { stone: 400, light: 400, plank: 400, gem: 400, brick: 400 };
    await renderIsland(plenty, { plan: twins });
    expect(making(await cards(), same)).toBe(2);
    cleanup();
    // Short of light: another friend asks for one of them, so neither has a twin.
    await renderIsland({ stone: 200 }, { plan: twins });
    const shown = await cards();
    expect(making(shown, LIGHT)).toBe(1);
    expect(making(shown, STONES)).toBe(1);
    expect(making(shown, same)).toBe(0);
  });

  it('the Build sheet’s hint then finds that friend', async () => {
    await renderIsland({ stone: 200 });
    const shown = await cards();
    const open = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
    await waitFor(() => expect(open.disabled).toBe(false));
    fireEvent.click(open);
    await screen.findByTestId('build-sheet');
    fireEvent.click(await screen.findByRole('button', { name: 'Close this' }));
    const helper = shown.find((c) => LIGHT.test(c.says ?? ''));
    await waitFor(() =>
      expect(screen.getByTestId('help-hand').getAttribute('data-points-at')).toBe(helper?.id),
    );
  });

  it('nothing is short: the planner’s menu', async () => {
    const plenty = { stone: 400, light: 400, plank: 400, gem: 400, brick: 400 };
    await renderIsland(plenty);
    expect(making(await cards(), STONES)).toBe(planned().length);
  });

  it('a menu that shows never changes: a sibling spends, stock and profiles arrive, a sheet opens', async () => {
    const { app } = await renderIsland({ stone: 200 });
    const shown = await cards();
    await settle();
    const plans = vi.mocked(planIslandRequests).mock.calls.length;
    await act(async () => void (await spend(app, { stone: 200 })));
    await settle();
    expect(await cards()).toEqual(shown);
    await act(async () => void (await produce(app, { light: 200 }, CHILD_G2)));
    await settle();
    expect(await cards()).toEqual(shown);
    // Another tablet's profiles arrive: the sibling's, then this child's own, as they were.
    await act(async () => {
      await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Leo'), createdAt: 1, updatedAt: 9 });
      await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), updatedAt: 9 });
    });
    await settle();
    expect(await cards()).toEqual(shown);
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Close this' }));
    expect(await cards()).toEqual(shown);
    expect(vi.mocked(planIslandRequests).mock.calls.length).toBe(plans);
  });

  it('a grown-up changes this child’s grade: the cards stay, and the next menu is planned for it', async () => {
    const { app, router } = await renderIsland({ stone: 200 });
    const shown = await cards();
    await settle();
    const plans = vi.mocked(planIslandRequests).mock.calls.length;
    await act(async () => {
      await app.store.putProfile({ ...profile(CHILD_K, '2', 'Mia'), advanced: true, updatedAt: 9 });
    });
    await settle();
    expect(await cards()).toEqual(shown);
    expect(vi.mocked(planIslandRequests).mock.calls.length).toBe(plans);
    fireEvent.click(document.querySelector('button[data-request]') as Element);
    await waitFor(async () =>
      expect((await app.store.events()).map((e) => e.type)).toContain('request.accepted'),
    );
    await act(async () => {
      await router.navigate(-1);
    });
    await waitFor(() =>
      expect(vi.mocked(planIslandRequests).mock.calls.length).toBeGreaterThan(plans),
    );
    expect(vi.mocked(planIslandRequests).mock.calls.at(-1)?.[1].child).toMatchObject({
      grade: '2',
      advanced: true,
    });
  });

  it('a grade written just before the next plan starts: that plan is made for it', async () => {
    const { app } = await renderIsland({ stone: 200 });
    await cards();
    await settle();
    const plans = vi.mocked(planIslandRequests).mock.calls.length;
    await act(async () => {
      await app.store.putProfile({ ...profile(CHILD_K, '2', 'Mia'), updatedAt: 9 });
      // The result is on the island before the screen has heard of the new grade.
      handOver(CHILD_K, { requestId: 'late-1', materials: { light: 4 }, decor: [] });
    });
    await waitFor(() =>
      expect(vi.mocked(planIslandRequests).mock.calls.length).toBeGreaterThan(plans),
    );
    expect(vi.mocked(planIslandRequests).mock.calls[plans]?.[1].child.grade).toBe('2');
  });

  it('what is locked for the Build sheet is locked for the menu, also after a new grade', async () => {
    const { app } = await renderIsland({ stone: 8, light: 7 }, { sibling: false });
    await cards();
    await settle();
    await act(async () => {
      await app.store.putProfile({ ...profile(CHILD_K, '1', 'Mia'), updatedAt: 9 });
    });
    await settle();
    await act(async () => {
      handOver(CHILD_K, { requestId: 'late-1', materials: { light: 4 }, decor: [] });
    });
    await waitFor(() => expect(offerHelpful).toHaveBeenCalledTimes(2));
    await settle();
    const read = vi.mocked(offerHelpful).mock.calls.at(-1)?.[2];
    if (!read) throw new Error('no plan');
    const forMenu = buildCards(read.gameData, read.island, read.inventory, await read.facts());
    fireEvent.click(screen.getByRole('button', { name: 'Build' }));
    await screen.findByTestId('build-sheet');
    // Each page is a sheet of its own.
    const tower = () =>
      screen.getByTestId('build-sheet').querySelector('[data-card="puzzle-tower"]');
    const pages = Number(screen.getByTestId('build-sheet').getAttribute('data-pages'));
    for (let p = 1; p < pages && !tower(); p += 1)
      fireEvent.click(screen.getByTestId('build-next'));
    const inSheet = tower()?.getAttribute('data-state');
    expect(inSheet).toBeTruthy();
    expect(forMenu.find((c) => c.building.id === 'puzzle-tower')?.state).toBe(inSheet);
  });

  it('a sibling who spends while a request is played changes nothing of it; the next menu follows', async () => {
    const { app, router, device } = await renderIsland({ stone: 200 });
    const helper = (await cards()).find((c) => LIGHT.test(c.says ?? ''));
    fireEvent.click(document.querySelector(`button[data-request="${helper?.id}"]`) as HTMLElement);
    await waitFor(async () =>
      expect((await app.store.events()).map((e) => e.type)).toContain('request.accepted'),
    );
    const picked = structuredClone(hubNow.current?.picked);
    expect(picked?.reward.materials).toEqual({ light: 4 });
    // The sibling uses all the stone and brings all the light there could be wanted.
    await act(async () => {
      await spend(app, { stone: 200 });
      await produce(app, { light: 400 }, CHILD_G2);
    });
    await settle();
    expect(hubNow.current?.picked).toEqual(picked);
    device.clock.advance(30_000);
    await act(async () => {
      await router.navigate(-1);
    });
    // Stone is short now, and the planner's own cards make it: they stay as planned.
    await waitFor(async () => {
      const next = await cards();
      expect(next.map((c) => c.id)).not.toContain(helper?.id);
      expect(making(next, STONES)).toBe(next.length);
    });
  });

  it('a smaller payment: the sheet still says what is missing, and the next menu still offers it', async () => {
    const { app } = await renderIsland({ stone: 200 });
    // One light came of a request cut short, of the three the home needs.
    await act(async () => void (await produce(app, { light: 1 })));
    await cards();
    const open = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
    await waitFor(() => expect(open.disabled).toBe(false));
    fireEvent.click(open);
    await screen.findByTestId('build-sheet');
    const missing = () =>
      document
        .querySelector('dialog[open] [data-card="shell-cottage"] [data-material="light"]')
        ?.getAttribute('data-missing');
    await waitFor(() => expect(missing()).toBe('2'));
    cleanup();
    for (const s of booted.splice(0)) s.dispose();
    restore();
    await renderIsland({ stone: 200, light: 1 });
    expect(making(await cards(), LIGHT)).toBe(1);
  });

  it('a first run keeps the planner’s menu until the first home stands', async () => {
    await renderIsland({ stone: 200 }, { skipPlacement: false });
    // The name sheet is open over the island: its menu is planned already.
    await waitFor(() => expect(planIslandRequests).toHaveBeenCalled());
    await settle();
    const ids = [...document.querySelectorAll('button[data-request]')];
    expect(ids.length).toBeGreaterThan(0);
    for (const b of ids) expect(b.getAttribute('aria-label')).toMatch(STONES);
    // The child closes the sheet: the island is free, and the first home is still to come.
    const plans = vi.mocked(planIslandRequests).mock.calls.length;
    fireEvent.click(await screen.findByRole('button', { name: 'Close this' }));
    await waitFor(() =>
      expect(vi.mocked(planIslandRequests).mock.calls.length).toBeGreaterThan(plans),
    );
    const free = await cards();
    expect(making(free, STONES)).toBe(free.length);
    expect(offerHelpful).not.toHaveBeenCalled();
  });

  it('stock that arrives while the menu is being made: one plan, and its cards then stay', async () => {
    const release = await holdNextPlan();
    const { app } = await renderIsland({ stone: 200 });
    await waitFor(() => expect(offerHelpful).toHaveBeenCalledTimes(1));
    // Another tablet's delivery syncs in: light is no longer short, but this menu was read before.
    await act(async () => void (await produce(app, { light: 400 }, CHILD_G2)));
    await settle();
    expect(document.querySelector('button[data-request]')).toBeNull();
    await release();
    const shown = await cards();
    expect(making(shown, LIGHT)).toBe(1);
    await settle();
    expect(await cards()).toEqual(shown);
    expect(planIslandRequests).toHaveBeenCalledTimes(1);
  });

  it('a finished request’s late result: the next menu follows the stock it left', async () => {
    const { app } = await renderIsland({ stone: 200 });
    expect(making(await cards(), LIGHT)).toBe(1);
    await settle();
    await act(async () => {
      await produce(app, { light: 400 });
      handOver(CHILD_K, { requestId: 'late-1', materials: { light: 400 }, decor: [] });
    });
    await waitFor(() => expect(planIslandRequests).toHaveBeenCalledTimes(2));
    await waitFor(async () => expect(making(await cards(), LIGHT)).toBe(0));
  });

  it('a result that overtakes a plan: the older plan never shows, however late it is ready', async () => {
    const release = await holdNextPlan();
    const { app } = await renderIsland({ stone: 200 });
    await waitFor(() => expect(offerHelpful).toHaveBeenCalledTimes(1));
    await act(async () => {
      await produce(app, { light: 400 });
      handOver(CHILD_K, { requestId: 'late-1', materials: { light: 400 }, decor: [] });
    });
    const shown = await cards();
    expect(making(shown, LIGHT)).toBe(0);
    await release();
    await settle();
    expect(await cards()).toEqual(shown);
    expect(planIslandRequests).toHaveBeenCalledTimes(2);
  });

  it('an older plan that fails after the newer one shows leaves that menu alone', async () => {
    const release = await holdNextPlan({ fails: true });
    const { app } = await renderIsland({ stone: 200 });
    await waitFor(() => expect(offerHelpful).toHaveBeenCalledTimes(1));
    await act(async () => {
      await produce(app, { light: 400 });
      handOver(CHILD_K, { requestId: 'late-1', materials: { light: 400 }, decor: [] });
    });
    const shown = await cards();
    await release();
    await settle();
    expect(await cards()).toEqual(shown);
  });

  it('the child leaves while the menu is being made: the island they come back to plans its own', async () => {
    const release = await holdNextPlan();
    const { app, router } = await renderIsland({ stone: 200 });
    await waitFor(() => expect(offerHelpful).toHaveBeenCalledTimes(1));
    await act(async () => {
      await router.navigate('/');
    });
    await produce(app, { light: 400 }, CHILD_G2);
    await release();
    expect(document.querySelector('button[data-request]')).toBeNull();
    await act(async () => {
      await app.session.start(CHILD_K);
      await router.navigate(`/play/${CHILD_K}`);
    });
    expect(making(await cards(), LIGHT)).toBe(0);
  });
});
