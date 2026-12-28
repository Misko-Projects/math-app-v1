// @vitest-environment jsdom
//
// The benchmark mirrors the order in which the app's screens do things. This checks that mirror
// against the screens: it plays a family in the benchmark, opens the real child home (`PlayLayout`,
// `ChildHomePage`, `IslandHub`, the build sheet and the workshop host, on the app's own boot and
// Dexie store) at chosen moments of that family's log, and requires the same plan, the same cards,
// the same build sheet, the same request started by a tap and the same events from a build.

import '@/island/island.test-support';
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
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { measuredPlacementAt } from '@/data/placementEvents';
import { offerHelpful } from '@/island/askingFriend';
import { ChildHomePage } from '@/island/ChildHomePage';
import { PlayLayout } from '@/island/PlayLayout';
import { localDay } from '@/placement/adventure';
import { markRested } from '@/placement/deviceNotes';
import { findMiniPlacement } from '@/placement/strand';
import { remediationQueue } from '@/runner/remediationQueue';
import { WorkshopHost } from '@/workshops/WorkshopHost';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, type MenuMoment, playFamily } from '../family';
import { NO_INTERVENTION } from '../intervention';
import { pierCards } from '../metrics';
import { scenarioById } from '../scenarios';
import { BENCHMARK_TIMEZONE } from '../store';

// Called through: the test reads the plan the island shows, and names one strand check itself.
vi.mock('@/placement/strand', async (original) => {
  const actual = await original<typeof import('@/placement/strand')>();
  return { ...actual, findMiniPlacement: vi.fn(actual.findMiniPlacement) };
});
vi.mock('@/island/askingFriend', async (original) => {
  const actual = await original<typeof import('@/island/askingFriend')>();
  return { ...actual, offerHelpful: vi.fn(actual.offerHelpful) };
});

configure({ asyncUtilTimeout: 20_000 });

interface Trace {
  run: FamilyRun;
  menus: MenuMoment[];
}

let content: BenchmarkContent;
const traces = new Map<string, Trace>();
const SCENARIOS = ['k-on-level/solo', 'g2-on-level/sibling', 'g2-advanced/saver'] as const;
const play = async (id: string, seed: number, days: number): Promise<Trace> => {
  const menus: MenuMoment[] = [];
  const run = await playFamily({
    content,
    scenario: scenarioById(id),
    seed,
    days,
    intervention: NO_INTERVENTION,
    onMenu: (m) => menus.push(m),
  });
  return { run, menus };
};
beforeAll(async () => {
  content = loadBenchmarkContent();
  bindContent(content);
  for (const id of SCENARIOS) traces.set(id, await play(id, 3, 9));
});

const booted: AppServices[] = [];
let restore = () => {};
const close = (childId?: string) => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
  while (childId && remediationQueue.take(childId));
};
afterEach(() => close());

/** What the app writes and the benchmark leaves out (docs/BENCHMARK.md): no menu or price reads it. */
const LEFT_OUT: ReadonlySet<string> = new Set(['festival.started']);

const trace = (id: string) => traces.get(id) as Trace;

/** Opens the home of `childId`, `ts` into the family's log, which holds its first `events` events. */
async function openAt(
  { run }: Trace,
  at: Pick<
    MenuMoment,
    'ts' | 'childId' | 'sessionId' | 'sessionStartedAt' | 'events' | 'remediation' | 'rested'
  >,
) {
  // What the app keeps outside the log: in memory, and in this browser's storage.
  if (at.remediation) remediationQueue.add(at.childId, at.remediation);
  if (at.rested) markRested(at.childId, at.rested.placementId, at.rested.day);
  const device = testDevice();
  restore = device.enableLiveQueries();
  device.clock.set(at.sessionStartedAt);
  const app = await device.boot({
    timezone: BENCHMARK_TIMEZONE,
    session: {
      // No tick: the clock stands where the benchmark's stood.
      timers: { setInterval: () => 0, clearInterval: () => {} },
      visibility: { visible: () => true, subscribe: () => () => {} },
    },
  });
  booted.push(app);
  await app.store.putProfiles(run.profiles);
  const log = run.events.slice(0, at.events);
  const start = log.findIndex(
    (e) => e.type === 'session.started' && e.payload.sessionId === at.sessionId,
  );
  await app.store.ingest(log.slice(0, start), { source: 'backup' });
  const started = await app.session.start(at.childId);
  expect(started.ok).toBe(true);
  await app.store.ingest(log.slice(start + 1), { source: 'backup' });
  device.clock.set(at.ts);
  vi.mocked(offerHelpful).mockClear();
  const before = new Set((await app.store.events()).map((e) => e.id));
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'workshop/:workshopId', Component: WorkshopHost },
        ],
      },
    ],
    { initialEntries: [`/play/${at.childId}`] },
  );
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return {
    app,
    /** What the app has written since the home opened. */
    written: async () =>
      (await app.store.events()).filter((e) => !before.has(e.id) && !LEFT_OUT.has(e.type)),
  };
}

/** The same, once the island shows its request cards. */
async function openHome(...at: Parameters<typeof openAt>) {
  const home = await openAt(...at);
  const cards = within(await screen.findByTestId('requests')).getAllByRole('button', {
    name: /\?/,
  });
  return { ...home, cards };
}

/** An event as both logs must have it: without its ids. */
const bare = ({ type, childId, payload }: AnyEventEnvelope) => {
  const { sessionId: _session, ...rest } = payload as unknown as Record<string, unknown>;
  return { type, childId, payload: rest };
};

const sameChild = (e: AnyEventEnvelope, childId: string) => e.childId === childId;

/** Opens the build sheet: every card on every page, as the child counts it. */
async function openSheet() {
  const button = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
  const dialog = (await screen.findByTestId('build-sheet')).closest('dialog') as HTMLElement;
  return [...dialog.querySelectorAll<HTMLElement>('[data-card]')];
}

const shownCard = (card: HTMLElement) => ({
  id: card.dataset.card,
  level: Number(card.dataset.level),
  state: card.dataset.state,
  needs: [...card.querySelectorAll<HTMLElement>('[data-need]')].map((n) => [
    n.dataset.material,
    Number(n.dataset.need),
    Number(n.dataset.missing),
  ]),
});

const plannedCard = (card: MenuMoment['cards'][number]) => ({
  id: card.building.id,
  level: card.level,
  state: card.state,
  needs: card.needs.map((n) => [n.materialId, n.need, n.missing]),
});

/** Menus spread over the run: the first of a session (its warmup is still owed) and later ones. */
function chosen({ menus }: Trace) {
  const first = menus.filter((m, i) => menus[i - 1]?.sessionId !== m.sessionId);
  const later = menus.filter((m) => !first.includes(m));
  const spread = <T,>(list: T[], n: number) =>
    Array.from(
      { length: Math.min(n, list.length) },
      (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)],
    ) as T[];
  return { first: spread(first, 3), later: spread(later, 2) };
}

describe('where a card is played, in the benchmark and in the app', () => {
  const pierName = () => {
    const line = content.narration['game.building.practice-pier' as keyof typeof content.narration];
    return (line as { text: string }).text;
  };
  const saysPier = (cards: HTMLElement[]) =>
    cards.map((c) => c.getAttribute('aria-label')?.endsWith(pierName()));

  // The planner need not offer such a check for this case: the test names it, to both of them.
  it('is the pier for a strand check named on a workshop’s card', async () => {
    const family = trace('g2-advanced/saver');
    // An ordinary menu with a workshop's card, of a child who may meet a strand check.
    const moment = family.menus.find(
      (m) =>
        m.mini === null &&
        m.onPier.includes(false) &&
        measuredPlacementAt(family.run.events.slice(0, m.events), m.childId) !== null,
    );
    if (!moment) throw new Error('no menu of a placed child holds a workshop’s card');
    const { requests } = moment.plan;
    const requestId = requests[moment.onPier.indexOf(false)]?.id as string;
    const check = { requestId, strand: 'GEO' as const, placementId: 'named-by-the-test' };
    const find = vi.mocked(findMiniPlacement);
    const real = find.getMockImplementation();
    find.mockImplementation(() => check);
    try {
      const { cards } = await openHome(family, moment);
      const counted = requests.map(pierCards(content.gameData, check));
      expect(counted).toEqual(moment.onPier.map((on, i) => on || requests[i]?.id === requestId));
      expect(saysPier(cards)).toEqual(counted);
    } finally {
      if (real) find.mockImplementation(real);
    }
  });

  it('is the pier for the same cards, also for a strand check on a themed card', async () => {
    const isCheck = (m: MenuMoment) =>
      m.plan.requests.some((r) => r.id === m.mini?.requestId && r.workshopId !== 'practice-pier');
    // Such a check is rare, so the first family that meets one is looked for. It is not required: a
    // change of the plans may leave none, and the case above has one of its own.
    let family = trace('g2-advanced/saver');
    for (let seed = 1; seed <= 60 && !family.menus.some(isCheck); seed += 1)
      family = await play('g2-advanced/saver', seed, 6);
    const check = family.menus.find(isCheck);
    const mixed = family.menus.find((m) => !isCheck(m) && new Set(m.onPier).size === 2);
    expect(mixed, 'no menu mixed the pier with a workshop').toBeDefined();
    for (const moment of [check, mixed]) {
      if (!moment) continue;
      const { cards } = await openHome(family, moment);
      expect(saysPier(cards)).toEqual(moment.onPier);
      close(moment.childId);
    }
  });
});

describe('the first run in the benchmark and in the app', () => {
  /** The benchmark's events from `from` to the next one of `type`, and what the app writes there. */
  const between = (events: readonly AnyEventEnvelope[], from: number, type: string) => {
    const to = events.findIndex((e, i) => i >= from && e.type === type);
    expect(to).toBeGreaterThan(from);
    return { to, ts: (events[to] as AnyEventEnvelope).ts, expected: events.slice(from, to) };
  };
  const sameWrites = async (
    written: () => Promise<AnyEventEnvelope[]>,
    expected: readonly AnyEventEnvelope[],
  ) => {
    await waitFor(async () =>
      expect((await written()).length).toBeGreaterThanOrEqual(expected.length),
    );
    expect((await written()).map(bare)).toEqual(expected.map(bare));
  };

  it('writes the same starting level while the first child names the island', async () => {
    const { run } = trace('k-on-level/solo');
    const { expected } = between(run.events, 1, 'island.named');
    expect(expected.map((e) => e.type)).toContain('placement.completed');
    const start = run.events[0] as Extract<AnyEventEnvelope, { type: 'session.started' }>;
    const { written } = await openAt(trace('k-on-level/solo'), {
      ts: start.ts,
      childId: start.childId as string,
      sessionId: start.payload.sessionId,
      sessionStartedAt: start.ts,
      events: 1,
      remediation: null,
      rested: null,
    });
    await screen.findByTestId('name-sheet');
    await sameWrites(written, expected);
  });

  it('writes the same cargo and starting level before a sibling’s first build', async () => {
    const id = 'g2-on-level/sibling';
    const { run } = trace(id);
    const sibling = run.profiles[1]?.id as string;
    const build = run.events.findIndex(
      (e) =>
        sameChild(e, sibling) && (e.type === 'building.placed' || e.type === 'building.upgraded'),
    );
    const from = run.events.slice(0, build).findLastIndex((e) => e.type === 'placement.probe') + 1;
    const last = run.events[from - 1] as Extract<AnyEventEnvelope, { type: 'placement.probe' }>;
    const expected = run.events.slice(from, build);
    // No measured placement yet, so the prior is due: by the build, not by the next day's menu.
    expect(expected.map((e) => e.type)).toEqual(
      expect.arrayContaining(['material.produced', 'placement.completed']),
    );
    const start = run.events
      .slice(0, from)
      .findLast((e) => e.type === 'session.started') as Extract<
      AnyEventEnvelope,
      { type: 'session.started' }
    >;
    expect(start.childId).toBe(sibling);
    const { written } = await openAt(trace(id), {
      ts: (run.events[from] as AnyEventEnvelope).ts,
      childId: sibling,
      sessionId: start.payload.sessionId,
      sessionStartedAt: start.ts,
      events: from,
      remediation: null,
      // Its boxes are over for the day; a stop for frustration is only a note on the device.
      rested: { placementId: last.payload.placementId, day: localDay(last.ts) },
    });
    await screen.findByTestId('build-sheet');
    await sameWrites(written, expected);
  });
});

describe.each(SCENARIOS)('%s in the benchmark and in the app', (id) => {
  it('plans the same menu and shows the same build sheet, first in a session and later', async () => {
    const { first, later } = chosen(trace(id));
    expect(first.length + later.length).toBeGreaterThanOrEqual(4);
    for (const moment of [...first, ...later]) {
      const { cards, written } = await openHome(trace(id), moment);
      const shown = await vi.mocked(offerHelpful).mock.results.at(-1)?.value;
      expect(shown).toEqual(moment.plan);
      expect(cards).toHaveLength(moment.plan.requests.length);
      for (const [i, request] of moment.plan.requests.entries()) {
        const asks = content.gameData.residents.find((r) => r.id === request.residentId);
        if (asks) expect(cards[i]?.getAttribute('aria-label')).toContain(asks.name);
      }
      expect((await openSheet()).map(shownCard)).toEqual(moment.cards.map(plannedCard));
      // The benchmark had already settled everything a visit writes.
      expect((await written()).map((e) => e.type)).toEqual([]);
      close(moment.childId);
    }
  });

  it('starts the same request, warmup included, when the same card is tapped', async () => {
    const { run } = trace(id);
    for (const moment of chosen(trace(id)).first) {
      const { cards, written } = await openHome(trace(id), moment);
      const index = moment.plan.requests.findIndex((r) => r.id === moment.picked.id);
      fireEvent.click(cards[index] as HTMLElement);
      const next = run.events[moment.events] as AnyEventEnvelope;
      expect(next.type).toBe(
        moment.mini?.requestId === moment.picked.id ? 'placement.started' : 'request.accepted',
      );
      await waitFor(async () => expect((await written()).length).toBeGreaterThan(0));
      expect(bare((await written())[0] as AnyEventEnvelope)).toEqual(bare(next));
      close(moment.childId);
    }
  });
});

describe('a build in the benchmark and in the app', () => {
  it('writes the same events when the same card is bought and the same plot is tapped', async () => {
    // A build of an ordinary visit: on a day with boxes the first run opens the sheet by itself.
    // Any narration line reseeds every plan, so which family has one is not fixed.
    const ordinary = ({ run }: Trace) =>
      run.events.findIndex((e, i) => {
        if (e.type !== 'building.placed') return false;
        const since = run.events.slice(0, i);
        const from = since.findLastIndex((s) => s.type === 'session.started');
        return !since.slice(from).some((s) => s.type === 'placement.probe');
      });
    const id = SCENARIOS.find((s) => ordinary(trace(s)) > 0) as string;
    expect(id).toBeDefined();
    const { run, menus } = trace(id);
    const index = ordinary(trace(id));
    const built = run.events[index] as Extract<AnyEventEnvelope, { type: 'building.placed' }>;
    const session = run.events
      .slice(0, index)
      .findLast((e) => e.type === 'session.started') as Extract<
      AnyEventEnvelope,
      { type: 'session.started' }
    >;
    const { written } = await openHome(trace(id), {
      ts: built.ts,
      childId: session.childId as string,
      sessionId: session.payload.sessionId,
      sessionStartedAt: session.ts,
      events: index,
      remediation: null,
      rested: menus.find((m) => m.sessionId === session.payload.sessionId)?.rested ?? null,
    });
    const card = (await openSheet()).find((c) => c.dataset.card === built.payload.buildingId);
    fireEvent.click(
      within(card as HTMLElement).getByRole('button', { name: 'Build it', hidden: true }),
    );
    const targets = await screen.findByTestId('plot-targets');
    const plot = within(targets)
      .getAllByRole('button')
      .find((b) => b.getAttribute('data-plot') === built.payload.plot.join(','));
    await act(async () => {
      fireEvent.click(plot as HTMLElement);
    });
    await screen.findByTestId('construction');
    const app = (await written()).map(bare);
    expect(app.map((e) => e.type).slice(0, 2)).toEqual(['building.placed', 'material.spent']);
    expect(app).toEqual(run.events.slice(index, index + app.length).map(bare));
  });
});
