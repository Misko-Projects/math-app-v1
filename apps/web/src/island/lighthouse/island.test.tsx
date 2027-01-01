// The Lighthouse pilot on the island itself (#369): why a card asks, what came back did, and the
// lamp as it is built. Its code is there, late, or cannot be loaded: the island is the same one.
import '../island.test-support';
import * as engine from '@number-island/engine';
import type { BuildingId, PlannedRequest, Recipe } from '@number-island/shared';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { settleResidents } from '../building/actions';
import { buildClock, CONSTRUCTION_MS, manualClock } from '../building/clock';
import { ChildHomePage } from '../ChildHomePage';
import { resetHandoverForTests } from '../handover';
import { type Hub, useHub } from '../hub';
import { PlayLayout } from '../PlayLayout';
import { planIslandRequests } from '../planRequests';
import { createLamp } from '.';
import { HAMMER_MS } from './LighthouseReveal';

vi.mock('../planRequests', async (original) => {
  const actual = await original<typeof import('../planRequests')>();
  return { ...actual, planIslandRequests: vi.fn(actual.planIslandRequests) };
});
vi.mock('.', async (original) => {
  const actual = await original<typeof import('.')>();
  return { ...actual, createLamp: vi.fn(actual.createLamp) };
});
// One of the children has the skill the Lighthouse asks for.
vi.mock('../building/familyFacts', async (original) => {
  const actual = await original<typeof import('../building/familyFacts')>();
  return {
    ...actual,
    familyFacts: (...args: Parameters<typeof actual.familyFacts>) => ({
      ...actual.familyFacts(...args),
      skillAtLeast: () => true,
    }),
  };
});

configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

const MADE = 'ui.island.made';
const MORE = 'ui.project.lighthouse.more';
const ALL = 'ui.project.lighthouse.all';
const UP = 'ui.project.lighthouse.up';

const booted: AppServices[] = [];
let restore = () => {};
const realClock = buildClock.current;
let clock = manualClock();
beforeEach(() => {
  clock = manualClock();
  buildClock.current = clock;
});
afterEach(() => {
  cleanup();
  vi.mocked(planIslandRequests).mockReset();
  vi.mocked(createLamp).mockReset();
  vi.restoreAllMocks();
  resetHandoverForTests();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  buildClock.current = realClock;
  localStorage.clear();
});

const hubNow: { current: Hub | null } = { current: null };
function Probe() {
  hubNow.current = useHub();
  return <p>probe</p>;
}

/** The planner's own plan, its cards making these in turn. */
const planMakes = async (...makes: Recipe[]) => {
  const actual = await vi.importActual<typeof import('../planRequests')>('../planRequests');
  vi.mocked(planIslandRequests).mockImplementation((e, input) => {
    const plan = actual.planIslandRequests(e, input);
    const requests = plan.requests.map(
      (r, i): PlannedRequest => ({ ...r, reward: { materials: makes[i % makes.length] ?? {} } }),
    );
    return { ...plan, requests, pier: [] };
  });
};
const actualLamp = async () => {
  const actual = await vi.importActual<typeof import('.')>('.');
  vi.mocked(createLamp).mockImplementation(actual.createLamp);
};

const produce = (app: AppServices, materials: Recipe, childId = CHILD_K) =>
  app.store.append(
    'material.produced',
    { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier', materials },
    { childId },
  );
const spend = (app: AppServices, materials: Recipe) =>
  app.store.append(
    'material.spent',
    { materials, purpose: { kind: 'upgrade', ref: 'shell-cottage' } },
    { childId: CHILD_G2 },
  );

/** An island with the first home and the Dock, so the Lighthouse is open, and this much stock. */
async function renderIsland(stock: Recipe, from: string = CHILD_K) {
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
const settle = async () => {
  for (let i = 0; i < 25; i += 1)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
};
const cards = () =>
  within(screen.getByTestId('requests'))
    .getAllByRole('button', { name: /\?/ })
    .map((b) => b.getAttribute('aria-label') ?? '');
const box = () => screen.queryByTestId('arrived');
const plan = () => box()?.querySelector('[data-arrived="lighthouse"]') ?? null;
const stages = () =>
  [...(plan()?.querySelectorAll('[data-stage]:not([data-building])') ?? [])].map((p) =>
    p.getAttribute('data-stage'),
  );

/** A request away from the island that makes this, as the workshop's host ends it. */
async function deliver(
  { app, router }: Pick<Awaited<ReturnType<typeof renderIsland>>, 'app' | 'router'>,
  materials: Recipe,
  { late = false } = {},
) {
  await act(async () => {
    await router.navigate(`/play/${CHILD_K}/probe`);
  });
  await screen.findByText('probe');
  // Not there yet as the request ends; the next menu has it.
  if (late && hubNow.current) hubNow.current.lamp.current = null;
  await act(async () => void (await produce(app, materials)));
  const lighthouse = await hubNow.current?.lamp.current?.delivered(materials).catch(() => null);
  act(() =>
    hubNow.current?.complete({
      requestId: `r-${Math.random()}`,
      materials,
      decor: [],
      ...(lighthouse ? { lighthouse } : {}),
    }),
  );
  // Every state of the box from its first frame on.
  const seen: string[] = [];
  const look = new MutationObserver(() => {
    if (!box()) return;
    const now = plan() ? 'with the plan' : 'without';
    if (seen.at(-1) !== now) seen.push(now);
  });
  look.observe(document.body, { childList: true, subtree: true, attributes: true });
  await act(async () => {
    await router.navigate(`/play/${CHILD_K}`);
  });
  await screen.findByTestId('requests');
  await settle();
  look.disconnect();
  return seen;
}

describe('why a card asks', () => {
  beforeEach(actualLamp);

  it('one card says what it is for, in its words and aloud; the others ask as ever', async () => {
    await planMakes({ light: 4 }, { plank: 4 }, { stone: 4 });
    const { said } = await renderIsland({ stone: 10 });
    const names = cards();
    expect(names.filter((n) => /for the Lighthouse\. Can you help\?/.test(n))).toHaveLength(1);
    expect(names[0]).toContain('We need light for the Lighthouse. Can you help?');
    for (const other of names.slice(1))
      expect(other).toContain('Can you help me make some things?');
    await settle();
    said.length = 0;
    const first = within(screen.getByTestId('requests'));
    fireEvent.click(first.getAllByRole('button', { name: /^Hear|again|listen/i })[0] as Element);
    expect(said[0]).toBe('req.lighthouse.light');
    expect(said).not.toContain('req.help');
  });

  it('a card that shows keeps its words when a sibling brings the light meanwhile', async () => {
    await planMakes({ light: 4 }, { plank: 4 });
    const { app } = await renderIsland({});
    const before = cards();
    await act(async () => void (await produce(app, { light: 10 }, CHILD_G2)));
    await settle();
    expect(cards()).toEqual(before);
  });

  it('nothing is missing there: every card asks as ever', async () => {
    await planMakes({ light: 4 }, { plank: 4 });
    await renderIsland({ stone: 10, light: 10, plank: 10 });
    for (const name of cards()) expect(name).toContain('Can you help me make some things?');
  });
});

describe('what came back', () => {
  it('helps: the plan is in the box from its first frame, and is said after the goods', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland({ stone: 10 }, CHILD_G2);
    await settle();
    home.said.length = 0;
    expect(await deliver(home, { light: 4 })).toEqual(['with the plan']);
    expect(stages()).toEqual(['here', 'begun', 'waiting']);
    expect(
      [...(plan()?.querySelectorAll('[data-badge]') ?? [])].map((b) =>
        b.getAttribute('data-badge'),
      ),
    ).toEqual([CHILD_K, CHILD_G2]);
    expect(home.said.filter((k) => k.startsWith('ui.'))).toEqual([MADE, MORE]);
    // Heard again from the bubble's speaker: both lines, once more.
    home.said.length = 0;
    fireEvent.click(
      within(screen.getByTestId('island-line')).getAllByRole('button', {
        name: /again/i,
      })[0] as Element,
    );
    await settle();
    expect(home.said).toEqual([MADE, MORE]);
  });

  it('the last of it: all is there; a sibling spends, and it goes back; all of it, and it goes', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland({ stone: 10, plank: 10, light: 6 });
    await deliver(home, { light: 4 });
    expect(stages()).toEqual(['here', 'here', 'here']);
    expect(home.said).toContain(ALL);
    await act(async () => void (await spend(home.app, { light: 8 })));
    await settle();
    expect(stages()).toEqual(['here', 'begun', 'here']);
    await act(async () => void (await spend(home.app, { light: 2 })));
    await settle();
    expect(plan()).toBeNull();
    expect(box()).not.toBeNull();
  });

  it('does not help: the box and its line are the ones before the pilot', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland({ light: 10 });
    await settle();
    home.said.length = 0;
    expect(await deliver(home, { light: 4 })).toEqual(['without']);
    expect(home.said.filter((k) => k.startsWith('ui.'))).toEqual([MADE]);
  });

  it('its code cannot be loaded: the menu shows, and the box has no plan', async () => {
    vi.mocked(createLamp).mockImplementation(() => {
      throw new Error('no such chunk');
    });
    await planMakes({ light: 4 });
    const home = await renderIsland({ stone: 10 });
    for (const words of cards()) expect(words).toContain('Can you help me make some things?');
    await settle();
    home.said.length = 0;
    expect(await deliver(home, { light: 4 })).toEqual(['without']);
    expect(home.said.filter((k) => k.startsWith('ui.'))).toEqual([MADE]);
  });

  it('its code is there only after the request: this box stays without, the next one has it', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland({ stone: 10 });
    await settle();
    home.said.length = 0;
    expect(await deliver(home, { light: 4 }, { late: true })).toEqual(['without']);
    expect(home.said.filter((k) => k.startsWith('ui.'))).toEqual([MADE]);
    expect(await deliver(home, { light: 4 })).toEqual(['with the plan']);
  });
});

describe('the lamp', () => {
  const build = async (home: Awaited<ReturnType<typeof renderIsland>>) => {
    await settle();
    const open = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
    await waitFor(() => expect(open.disabled).toBe(false));
    fireEvent.click(open);
    await screen.findByTestId('build-sheet');
    // Each page is a sheet of its own.
    const found = () =>
      screen.getByTestId('build-sheet').querySelector<HTMLElement>('[data-card="lighthouse"]');
    const pages = Number(screen.getByTestId('build-sheet').getAttribute('data-pages'));
    for (let p = 1; p < pages && !found(); p += 1)
      fireEvent.click(screen.getByTestId('build-next'));
    home.said.length = 0;
    fireEvent.click(
      await waitFor(() => within(found() as HTMLElement).getByRole('button', { name: 'Build it' })),
    );
    const [plot] = within(await screen.findByTestId('plot-targets')).getAllByRole('button');
    // Its preview stands on the map (#285): nothing is built, so no lamp, however long it stands.
    act(() => clock.advance(HAMMER_MS + CONSTRUCTION_MS));
    expect(screen.queryByTestId('lighthouse-reveal')).toBeNull();
    fireEvent.click(plot as HTMLElement);
    await screen.findByTestId('construction');
    await settle();
  };
  const lamp = () => screen.queryByTestId('lighthouse-reveal');
  const everything = { stone: 10, light: 10, plank: 10 };

  it('lights within the step with who made it, is said before “We did it!”, and is not on the map after', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland(everything, CHILD_G2);
    await build(home);
    expect(lamp()).toBeNull();
    act(() => clock.advance(HAMMER_MS));
    expect(
      [...(lamp()?.querySelectorAll('[data-badge]') ?? [])].map((b) =>
        b.getAttribute('data-badge'),
      ),
    ).toEqual([CHILD_K, CHILD_G2]);
    await settle();
    act(() => clock.advance(CONSTRUCTION_MS));
    await settle();
    expect(lamp()).toBeNull();
    expect(home.said.filter((k) => [UP, 'ui.build.done'].includes(k))).toEqual([
      UP,
      'ui.build.done',
    ]);
    // The same children on the building itself: who made it, and who placed it.
    const tag = document.querySelector('[data-built-by="lighthouse"]');
    expect(tag?.getAttribute('data-children')).toBe(`${CHILD_K} ${CHILD_G2}`);
  });

  it('skipped: the picture goes at once, and it does not come back', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland(everything);
    await build(home);
    act(() => clock.advance(HAMMER_MS));
    expect(lamp()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Go on' }));
    expect(lamp()).toBeNull();
    act(() => clock.advance(CONSTRUCTION_MS));
    await settle();
    expect(lamp()).toBeNull();
    expect(home.said.filter((k) => k === UP).length).toBeLessThanOrEqual(1);
    expect(home.said).toContain('ui.build.done');
  });

  it('without its code the step is the one before the pilot', async () => {
    vi.mocked(createLamp).mockImplementation(() => {
      throw new Error('no such chunk');
    });
    await planMakes({ light: 4 });
    const home = await renderIsland(everything);
    await build(home);
    act(() => clock.advance(HAMMER_MS));
    expect(screen.queryByTestId('construction')).not.toBeNull();
    expect(lamp()).toBeNull();
    act(() => clock.advance(CONSTRUCTION_MS));
    await settle();
    expect(home.said).not.toContain(UP);
    expect(home.said).toContain('ui.build.done');
  });
});
