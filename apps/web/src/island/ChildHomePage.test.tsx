import './island.test-support';
import { defaultChildSettings, type PlannedRequest, settingsKey } from '@number-island/shared';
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
import { CHILD_G2, CHILD_K, profile, testEnv } from '@/data/store.test-support';
import { remediationQueue } from '@/runner/remediationQueue';
import { WORKSHOPS } from '@/workshops/registry';
import { WorkshopHost } from '@/workshops/WorkshopHost';
import { settleResidents } from './building/actions';
import { buildClock, CONSTRUCTION_MS, COUNT_STEP_MS, manualClock } from './building/clock';
import { familyFacts, loadFamilyLearners } from './building/familyFacts';
import { ChildHomePage } from './ChildHomePage';
import { FIRST_PROBLEM_BUDGET_MS, firstProblem } from './firstProblem';
import { handOver, resetHandoverForTests } from './handover';
import { type Hub, type RequestMoments, useHub } from './hub';
import { type IslandNameChoice, markWelcomed } from './naming/names';
import { PlayLayout } from './PlayLayout';
import { type IslandPlan, planIslandRequests, type StrandRules, strandStep } from './planRequests';
import { displacedFor } from './shared/family';

// The island's planner, called through: the tests can see when the island plans and with what.
// Its strand step too: a test can hand the island a strand's mini-placement (#34).
const strandSpy = vi.hoisted(() => ({
  actual: null as unknown as typeof import('./planRequests').strandStep,
}));
vi.mock('./planRequests', async (original) => {
  const actual = await original<typeof import('./planRequests')>();
  strandSpy.actual = actual.strandStep;
  return {
    ...actual,
    planIslandRequests: vi.fn(actual.planIslandRequests),
    strandStep: vi.fn(actual.strandStep),
  };
});

// The badge back-fill, called through: a test can see when it starts.
const badgeSpy = vi.hoisted(() => ({ settleBadges: null as unknown as ReturnType<typeof vi.fn> }));
vi.mock('./badges', async (original) => {
  const actual = await original<typeof import('./badges')>();
  badgeSpy.settleBadges = vi.fn(actual.settleBadges);
  return { ...actual, settleBadges: badgeSpy.settleBadges };
});

// The moment cards' chunk is held until a test lets it load (only the test below shows one).
const cardsChunk = vi.hoisted(() => {
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release: () => release() };
});
// The island map, passed through and counted: a test can see when the map is drawn again (#34).
const sceneRenders = vi.hoisted(() => ({ n: 0 }));
vi.mock('@number-island/ui', async (original) => {
  const ui = await original<typeof import('@number-island/ui')>();
  const Scene = ui.IslandScene;
  return {
    ...ui,
    IslandScene: (props: Parameters<typeof Scene>[0]) => {
      sceneRenders.n += 1;
      return <Scene {...props} />;
    },
  };
});
vi.mock('./moments/MomentCards', async (original) => {
  await cardsChunk.ready;
  return original();
});

// Entering a workshop loads its code and writes to the local database: under a full test run that
// can take longer than the library's one second, so the waits here are given room.
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
});

/** The play area's hub, seen from a page beside the island: a test hands the island a result. */
const hubNow: { current: Hub | null } = { current: null };
function HubProbe() {
  hubNow.current = useHub();
  return <p>probe</p>;
}

async function renderHome({
  startSession = true,
  child = CHILD_K,
  grade = 'K' as 'K' | '2',
  before = async (_app: AppServices, _device: ReturnType<typeof testDevice>) => {},
} = {}) {
  const device = testDevice();
  restore = device.enableLiveQueries();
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
  });
  booted.push(app);
  await app.store.putProfile(profile(child, grade, 'Mia'));
  await before(app, device);
  if (startSession) await app.session.start(child);
  const say = vi.spyOn(app.audio, 'say');
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'workshop/:workshopId', Component: WorkshopHost },
          { path: 'probe', Component: HubProbe },
        ],
      },
    ],
    { initialEntries: [`/play/${child}`] },
  );
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  const tick = (ms: number) =>
    act(() => {
      device.clock.advance(ms);
      for (const fn of handlers.values()) fn();
    });
  return { app, router, say, tick, device };
}

/**
 * The log's event types, without the steps of a lesson: a new child's first request starts with
 * the plan's warmup, the lesson of its first skill, which logs its demo steps as they play.
 */
const types = async (app: AppServices) =>
  (await app.store.events()).map((e) => e.type).filter((type) => type !== 'lesson.step');
const ended = async (app: AppServices) =>
  (await app.store.events()).filter((e) => e.type === 'session.ended');
/** The request bubbles, once the island has planned. */
const bubbles = async () =>
  within(await screen.findByTestId('requests')).getAllByRole('button', { name: /\?/ });
/** Lets pending work (the local database, lazy chunks) run, without moving any timer. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
  });

describe('<ChildHomePage>: the island', () => {
  it('greets the child once, with a replay button and an All done button', async () => {
    const { say } = await renderHome();
    expect(await screen.findByTestId('child-home')).toBeTruthy();
    // Spoken from an effect once the session is ready: wait for it rather than racing it.
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith('ui.island.hello', undefined));
    expect(say.mock.calls.filter(([key]) => key === 'ui.island.hello')).toHaveLength(1);
    say.mockClear();
    fireEvent.click(screen.getAllByRole('button', { name: 'Hear it again' })[0] as HTMLElement);
    expect(say).toHaveBeenCalledWith('ui.island.hello', undefined);
    expect(screen.getByRole('button', { name: 'All done' })).toBeTruthy();
    // The island's exit leaves the island: it is not called Home, which goes back to it (#35).
    expect(screen.queryByRole('button', { name: 'Go home' })).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('draws the map from the island fold: the sandbar, no stone laid, and the first one to lay', async () => {
    await renderHome();
    const home = await screen.findByTestId('child-home');
    const scene = home.querySelector('[data-scene="island"]');
    expect(scene).toBeTruthy();
    await waitFor(() => expect(scene?.querySelectorAll('[data-hit="next"]')).toHaveLength(1));
    expect(scene?.querySelectorAll('[data-state="laid"]')).toHaveLength(0);
    expect(scene?.querySelectorAll('[data-building]')).toHaveLength(0);
  });

  it('goes back to the picker without a running session (a reload or a typed URL)', async () => {
    const { router } = await renderHome({ startSession: false });
    await screen.findByText('picker');
    expect(router.state.location.pathname).toBe('/');
  });

  it('at the budget, ends the session as wind-down and shows the calm sunset', async () => {
    const { app, say, tick, router } = await renderHome();
    await screen.findByTestId('child-home');
    tick(9 * 60_000);
    expect(screen.queryByTestId('sunset')).toBeNull();
    tick(60_000); // K budget: 10 minutes (04 §6.1)
    expect(await screen.findByTestId('sunset')).toBeTruthy();
    expect(screen.getByText('Great playing! See you next time!')).toBeTruthy();
    // Nothing was made or built: the goodbye alone, once the log has been read.
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith('ui.winddown.done', undefined));
    expect(screen.queryByTestId('recap')).toBeNull();
    await waitFor(async () => expect(await ended(app)).toHaveLength(1));
    expect((await ended(app))[0]?.payload).toMatchObject({
      reason: 'wind-down',
      activeMs: 10 * 60_000,
    });
    // Okay (or the timer) returns to the picker.
    fireEvent.click(screen.getByRole('button', { name: 'Okay!' }));
    await screen.findByText('picker');
    expect(router.state.location.pathname).toBe('/');
    expect(await ended(app)).toHaveLength(1);
  });

  it('All done ends the session as a child exit', async () => {
    const { app, router } = await renderHome();
    await screen.findByTestId('child-home');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'All done' }));
    });
    await screen.findByText('picker');
    expect(router.state.location.pathname).toBe('/');
    // The session is idle (and the picker back) before its end is written: wait for the write.
    await waitFor(async () => expect(await ended(app)).toHaveLength(1));
    expect((await ended(app))[0]?.payload).toMatchObject({ reason: 'child-exit' });
  });

  it('leaving another way (the back button) also ends the session', async () => {
    const { app, router } = await renderHome();
    await screen.findByTestId('child-home');
    await act(async () => {
      await router.navigate('/');
    });
    await waitFor(async () => expect(await ended(app)).toHaveLength(1));
    expect((await ended(app))[0]?.payload).toMatchObject({ reason: 'child-exit' });
  });
});

describe('the guide (05 §1, §10)', () => {
  /** The child's profile with no guide yet: an existing child, or a new one. */
  const noGuide = async (app: AppServices) => {
    const { guide: _guide, ...rest } = profile(CHILD_K, 'K', 'Mia');
    await app.store.putProfile(rest);
  };
  const stored = async (app: AppServices) =>
    (await app.store.allProfiles()).find((p) => p.id === CHILD_K);

  it('a child with no guide chooses one before the island; the choice is kept and synced by LWW', async () => {
    const { app } = await renderHome({ before: noGuide });
    expect(await screen.findByTestId('guide-chooser')).toBeTruthy();
    expect(screen.queryByTestId('child-home')).toBeNull();
    // At first start there is no way round the choice.
    expect(screen.queryByRole('button', { name: 'Go home' })).toBeNull();
    const go = screen.getByRole('button', { name: "Let's go!" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    const before = (await stored(app))?.updatedAt ?? 0;
    fireEvent.click(screen.getByRole('button', { name: '22, the bunny' }));
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    expect(await screen.findByTestId('child-home')).toBeTruthy();
    const saved = await stored(app);
    expect(saved?.guide).toBe('22');
    expect(saved?.updatedAt).toBeGreaterThan(before);
    const drawn = screen.getByTestId('island-guide').querySelector('svg[data-character="guide"]');
    expect(drawn?.getAttribute('data-guide')).toBe('22');
  });

  it('the session limits hold while the chooser is open: at the budget it ends and the sunset shows', async () => {
    const { app, tick } = await renderHome({ before: noGuide });
    expect(await screen.findByTestId('guide-chooser')).toBeTruthy();
    tick(10 * 60_000); // K budget: 10 minutes (04 §6.1), the chooser left open
    expect(await screen.findByTestId('sunset')).toBeTruthy();
    expect(screen.queryByTestId('guide-chooser')).toBeNull();
    await waitFor(async () => expect(await ended(app)).toHaveLength(1));
    expect((await ended(app))[0]?.payload).toMatchObject({ reason: 'wind-down' });
  });

  it('tapping the guide on the island switches it; Home leaves the chooser without a change', async () => {
    const { app } = await renderHome();
    fireEvent.click(await screen.findByTestId('island-guide'));
    expect(await screen.findByTestId('guide-chooser')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Shelly, the turtle' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Go home' }));
    expect(await screen.findByTestId('child-home')).toBeTruthy();
    expect((await stored(app))?.guide).toBe('shelly');

    fireEvent.click(screen.getByTestId('island-guide'));
    fireEvent.click(await screen.findByRole('button', { name: '22, the bunny' }));
    fireEvent.click(screen.getByRole('button', { name: "Let's go!" }));
    expect(await screen.findByTestId('child-home')).toBeTruthy();
    expect((await stored(app))?.guide).toBe('22');
  });
});

describe('requests on the island (05 §2, 04 §6.3)', () => {
  it('shows the plan as bubbles over residents: a picture of what each makes, the first one recommended', async () => {
    const { app, router } = await renderHome();
    const requests = await bubbles();
    expect(requests.length).toBeGreaterThanOrEqual(2);
    expect(requests.length).toBeLessThanOrEqual(3);
    // Only the first request is the recommended one (06 §2: it pulses).
    expect(requests.map((b) => b.getAttribute('data-recommended'))).toEqual([
      'true',
      ...requests.slice(1).map(() => null),
    ]);
    expect(requests[0]?.querySelector('.ni-bubble[data-recommended="true"]')).toBeTruthy();
    for (const bubble of requests) {
      // The name says who asks, the line, the material and where it is played; the picture shows
      // one per unit, and the place is drawn beside the friend (#34).
      expect(bubble.getAttribute('aria-label')).toMatch(
        /^\S+ Can you help me make some things\? (road stones|light) \S.* (Road Crew|Lantern Grove|Practice Pier)( Another card is the same\.)?$/,
      );
      const place = bubble.querySelector('.ni-place-tag')?.getAttribute('data-place');
      const named = /(Road Crew|Lantern Grove|Practice Pier)( Another card is the same\.)?$/.exec(
        bubble.getAttribute('aria-label') ?? '',
      )?.[1];
      expect(place).toBe(`building/${named?.toLowerCase().replace(' ', '-')}`);
      expect(bubble.querySelectorAll('.ni-bubble svg').length).toBeGreaterThanOrEqual(1);
      // The resident who asks stands under its bubble, and the speaker has its own place.
      expect(bubble.querySelectorAll('svg[data-pebbling]')).toHaveLength(1);
      expect(bubble.querySelectorAll('[data-speaker-place]')).toHaveLength(1);
      // What it has the child do is drawn on the tag before the place (#363).
      expect(bubble.querySelectorAll('.ni-place-tag [data-activity]')).toHaveLength(1);
    }
    // Nothing is written by looking, only the child's starting level (04 §5) before the plan.
    expect(await types(app)).toEqual(['session.started', 'placement.completed']);
    // The tap opens the place the card shows (#34): the card can never name another place.
    const first = requests[0] as HTMLElement;
    const shown = first.querySelector('.ni-place-tag')?.getAttribute('data-place');
    fireEvent.click(first);
    await vi.waitFor(() => expect(router.state.location.pathname).toMatch(/\/workshop\/[a-z-]+$/));
    expect(`building/${router.state.location.pathname.split('/').at(-1)}`).toBe(shown);
  });

  it("a strand's mini-placement planned for a workshop shows and says the pier, where it is played (#34)", async () => {
    // The strand rules pick the first request planned for a workshop other than the pier: the
    // tap opens the placement on the pier's question screen, not that workshop.
    let picked: string | null = null;
    vi.mocked(strandStep).mockImplementation(async (...args) => {
      const step = await strandSpy.actual(...args);
      const strands = {
        findMiniPlacement: (_engine: unknown, input: { requests: readonly PlannedRequest[] }) => {
          const r = input.requests.find((q) => q.workshopId !== 'practice-pier');
          picked = r?.id ?? null;
          return r ? { requestId: r.id, strand: 'ADD', placementId: 'mini-1' } : null;
        },
      } as unknown as StrandRules;
      return { ...step, strands };
    });
    try {
      const { app } = await renderHome();
      const phrases = vi.spyOn(app.audio, 'sayPhrases');
      const all = await bubbles();
      expect(picked).not.toBeNull();
      const card = all.find((b) => b.getAttribute('data-request') === picked) as HTMLElement;
      expect(card).toBeDefined();
      expect(card.querySelector('.ni-place-tag')?.getAttribute('data-place')).toBe(
        'building/practice-pier',
      );
      expect(card.getAttribute('aria-label')).toMatch(/ Practice Pier$/);
      fireEvent.click(
        within(card.closest('li') as HTMLElement).getByRole('button', { name: 'Hear it again' }),
      );
      // It plays the placement's items, not its own: its card names no activity (#363).
      expect(card.querySelector('[data-activity]')).toBeNull();
      expect(phrases.mock.calls.slice(1)).toEqual([[[{ id: 'game.building.practice-pier' }]]]);
    } finally {
      vi.mocked(strandStep).mockImplementation(strandSpy.actual);
    }
  });

  it('the speaker beside a resident says the request, the material, the activity and the place, which a new one replaces', async () => {
    const { app, say } = await renderHome();
    const phrases = vi.spyOn(app.audio, 'sayPhrases');
    const [first, second] = await bubbles();
    // The greeting comes once the island is read: it is over before the speakers are tried.
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith('ui.island.hello', undefined));
    say.mockClear();
    const speaker = (bubble: HTMLElement | undefined) =>
      within(bubble?.closest('li') as HTMLElement).getByRole('button', { name: 'Hear it again' });
    fireEvent.click(speaker(first));
    // Queued one after another at once: speech that comes after (another speaker, the
    // Storehouse's name) replaces all of it, and nothing of it is said later. The activity is a
    // line of its own, so the others keep their recorded clips when it has none (#363).
    const doing = (bubble: HTMLElement | undefined) =>
      `ui.activity.${bubble?.querySelector('[data-activity]')?.getAttribute('data-activity')}`;
    // Last, the place its own card shows (its tag), never a fixed or a neighbour's place (#34).
    const placeSaid = (bubble: HTMLElement | undefined) =>
      `game.building.${bubble?.querySelector('.ni-place-tag')?.getAttribute('data-place')?.replace('building/', '')}`;
    const twin = (bubble: HTMLElement | undefined) =>
      / Another card is the same\.$/.test(bubble?.getAttribute('aria-label') ?? '')
        ? [[[{ id: 'ui.activity.same-card' }]]]
        : [];
    expect(phrases.mock.calls).toEqual([
      [[{ id: 'req.help' }, { id: expect.stringMatching(/^game\.material\.(stone|light)$/) }]],
      [[{ id: doing(first) }]],
      [[{ id: placeSaid(first) }]],
      ...twin(first),
    ]);
    phrases.mockClear();
    // Phrases wait their turn behind speech in progress, so each replay cancels that first.
    const cancel = vi.spyOn(app.audio, 'cancelSpeech');
    fireEvent.click(speaker(second));
    await settle();
    expect(phrases.mock.calls.slice(1)).toEqual([
      [[{ id: doing(second) }]],
      [[{ id: placeSaid(second) }]],
      ...twin(second),
    ]);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(cancel.mock.invocationCallOrder[0]).toBeLessThan(
      phrases.mock.invocationCallOrder[0] as number,
    );
    expect(say).not.toHaveBeenCalled();
  });

  it('the map is not drawn again when the home changes around it, e.g. a sheet opens (#34)', async () => {
    const { say } = await renderHome();
    await bubbles();
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith('ui.island.hello', undefined));
    await settle();
    const drawn = sceneRenders.n;
    expect(drawn).toBeGreaterThan(0);
    // The Storehouse is the home's own state: the hub renders again, the map does not.
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    expect(await screen.findByText(/The Storehouse is empty/)).toBeTruthy();
    await settle();
    expect(sceneRenders.n).toBe(drawn);
  });

  it('Back and then Forward while the request is still being written does not start it again', async () => {
    const { app, router } = await renderHome();
    const [first] = await bubbles();
    fireEvent.click(first as HTMLElement);
    await waitFor(async () => expect(await types(app)).toContain('request.accepted'));
    // The completion is slow to write: the child is back on the island before it lands.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const append = app.store.append.bind(app.store);
    vi.spyOn(app.store, 'append').mockImplementation(async (type, payload, opts) => {
      if (type === 'request.completed') await held;
      return append(type, payload, opts);
    });
    await act(async () => {
      await router.navigate(-1);
    });
    await settle();
    expect(router.state.location.pathname).toBe(`/play/${CHILD_K}`);
    await act(async () => {
      await router.navigate(1);
    });
    // The Forward entry is no way back into a request the child has left: the island stays.
    await waitFor(() => expect(router.state.location.pathname).toBe(`/play/${CHILD_K}`));
    await settle();
    expect(await types(app)).toEqual([
      'session.started',
      'placement.completed',
      'request.accepted',
    ]);
    // While the request is still being written (what it made, a road stone its workshop is
    // laying), nothing can be bought: not a building, not the road's next stone.
    const disabled = (testId: string) => (screen.getByTestId(testId) as HTMLButtonElement).disabled;
    await screen.findByTestId('road-next');
    expect(disabled('build-open')).toBe(true);
    expect(disabled('road-next')).toBe(true);
    // Nor is the Collection Book opened: the result (a stone to count on) is still to come.
    expect(disabled('book-open')).toBe(true);
    fireEvent.pointerUp(document.querySelector('[data-hit="next"]') as Element);
    await settle();
    expect(await types(app)).toEqual([
      'session.started',
      'placement.completed',
      'request.accepted',
    ]);
    release();
    await waitFor(async () => expect(await types(app)).toContain('request.completed'));
    await bubbles();
    await settle();
    expect(await types(app)).toEqual([
      'session.started',
      'placement.completed',
      'request.accepted',
      'request.completed',
    ]);
    expect(disabled('build-open')).toBe(false);
    expect(disabled('road-next')).toBe(false);
    expect(disabled('book-open')).toBe(false);
  });

  it('fetches the workshop ahead, and the first problem is on screen within 10 s of the tap', async () => {
    const loads = new Map(WORKSHOPS.map((w) => [w.id, vi.spyOn(w, 'load')]));
    const { app, router } = await renderHome();
    const [first] = await bubbles();
    await settle();
    // Which workshops were fetched when the bubbles appeared, before any tap.
    const fetched = [...loads].filter(([, load]) => load.mock.calls.length > 0).map(([id]) => id);

    // From here time is the test's: it moves only when a timer on the way has to fire. Real
    // waiting (the local database, the chunk) is not on that clock: how long this machine takes
    // is not what is measured.
    const realTimeout = globalThis.setTimeout;
    const wait = () =>
      act(async () => {
        await new Promise((resolve) => realTimeout(resolve, 5));
      });
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
    });
    const tappedAt = performance.now();
    fireEvent.click(first as HTMLElement);
    // The request's workshop (Road Crew or the Practice Pier) was one of them.
    const workshop = router.state.location.pathname.split('/').pop();
    expect(router.state.location.pathname).toBe(`/play/${CHILD_K}/workshop/${workshop}`);
    expect(fetched).toContain(workshop);
    const before = firstProblem.lastMs();
    for (let quiet = 1; firstProblem.lastMs() === before; quiet += 1) {
      await wait();
      // Measured while waiting (the first widget mounted): the clock must not move after it.
      if (firstProblem.lastMs() !== before) break;
      // Nothing arrived by itself for a while and a timer is pending: time moves to it.
      if (quiet % 100 === 0 && vi.getTimerCount() > 0) {
        await act(async () => {
          await vi.advanceTimersToNextTimerAsync();
        });
      }
      expect(performance.now() - tappedAt).toBeLessThanOrEqual(FIRST_PROBLEM_BUDGET_MS);
    }
    expect(firstProblem.lastMs()).toBeLessThanOrEqual(FIRST_PROBLEM_BUDGET_MS);
    expect(firstProblem.lastMs()).toBe(performance.now() - tappedAt);
    vi.useRealTimers();
    // The request was accepted on the way in, once.
    await waitFor(async () =>
      expect(await types(app)).toEqual([
        'session.started',
        'placement.completed',
        'request.accepted',
      ]),
    );
  });

  it('a request the child leaves is recorded, and the island plans again on return', async () => {
    const { app, router, device } = await renderHome();
    const [first] = await bubbles();
    const firstId = first?.getAttribute('data-request');
    fireEvent.click(first as HTMLElement);
    await waitFor(async () =>
      expect(await types(app)).toEqual([
        'session.started',
        'placement.completed',
        'request.accepted',
      ]),
    );
    // The child leaves with the browser's back button, mid-request.
    device.clock.advance(30_000);
    await act(async () => {
      await router.navigate(-1);
    });
    await waitFor(async () =>
      expect(await types(app)).toEqual([
        'session.started',
        'placement.completed',
        'request.accepted',
        'request.completed',
      ]),
    );
    const completed = (await app.store.events()).at(-1);
    expect(completed?.payload).toMatchObject({ requestId: firstId, endedEarly: true, items: 0 });
    // The request started with the plan's warmup (04 §6.1): one task more than the planned ones.
    const planner = vi.mocked(planIslandRequests);
    const planned = planner.mock.results[0]?.value as IslandPlan;
    expect(planned.warmup).not.toBeNull();
    const accepted = (await app.store.events()).find((e) => e.type === 'request.accepted');
    expect(accepted?.payload).toMatchObject({
      requestId: firstId,
      taskCount: (planned.requests[0]?.tasks.length ?? 0) + 1,
    });
    // Back on the island: nothing was made, so nothing arrives, and the bubbles are a new plan.
    await waitFor(async () => {
      const ids = (await bubbles()).map((b) => b.getAttribute('data-request'));
      expect(ids).not.toContain(firstId);
    });
    expect(screen.queryByTestId('arrived')).toBeNull();
    expect(await ended(app)).toHaveLength(0);
  });

  it('a wind-down that came during a request plays when the child is back on the island', async () => {
    const { app, router, tick } = await renderHome();
    const [first] = await bubbles();
    fireEvent.click(first as HTMLElement);
    await waitFor(async () => expect(await types(app)).toContain('request.accepted'));
    // The budget runs out in the workshop, which lets the current item finish and ends nothing.
    tick(10 * 60_000);
    expect(await ended(app)).toHaveLength(0);
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}`, { replace: true });
    });
    expect(await screen.findByTestId('sunset')).toBeTruthy();
    await waitFor(async () => expect(await ended(app)).toHaveLength(1));
    expect((await ended(app))[0]?.payload).toMatchObject({ reason: 'wind-down' });
  });

  it('a queued remediation stays queued until the child picks its request', async () => {
    remediationQueue.add(CHILD_K, { skillId: 'CNT.03', misconceptionId: 'count-skip' });
    await renderHome();
    const requests = await bubbles();
    const idea = requests.find((b) =>
      /I know a fun new trick/.test(b.getAttribute('aria-label') ?? ''),
    );
    if (!idea) {
      // The plan could not offer it: it is dropped rather than asked for again on every plan.
      expect(remediationQueue.peek(CHILD_K)).toBeUndefined();
      return;
    }
    expect(remediationQueue.peek(CHILD_K)).toBeDefined();
    fireEvent.click(idea);
    expect(remediationQueue.peek(CHILD_K)).toBeUndefined();
  });
});

describe('the Storehouse (05 §3)', () => {
  const produce = (materials: Record<string, number>) => async (app: AppServices) => {
    await app.store.append(
      'material.produced',
      { sessionId: null, requestId: null, workshopId: 'practice-pier', materials },
      { childId: CHILD_K },
    );
  };

  it('kindergarten sees ten-frames: a full one for each ten and one for the rest', async () => {
    await renderHome({ before: produce({ stone: 13, light: 4 }) });
    await bubbles();
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    const piles = await screen.findByTestId('storehouse-piles');
    const stone = piles.querySelector('[data-material="stone"]') as HTMLElement;
    // The pile is tagged with who made some of it (05 §3), as a badge and in its name.
    expect(stone.getAttribute('aria-label')).toBe('road stones: 13 (Mia)');
    expect(stone.querySelectorAll(`[data-testid="makers"] [data-badge="${CHILD_K}"]`)).toHaveLength(
      1,
    );
    expect(
      [...stone.querySelectorAll('[data-pile="ten-frame"]')].map((f) =>
        f.getAttribute('data-filled'),
      ),
    ).toEqual(['10', '3']);
    const light = piles.querySelector('[data-material="light"]') as HTMLElement;
    expect(
      [...light.querySelectorAll('[data-pile="ten-frame"]')].map((f) =>
        f.getAttribute('data-filled'),
      ),
    ).toEqual(['4']);
    // No bare number for K.
    // (the only text is the letter on a maker's avatar badge)
    expect(piles.textContent).toBe('MM');
  });

  it('from grade 1 the piles are base-ten: a bundle per ten, the ones loose, and the numeral', async () => {
    await renderHome({
      child: CHILD_G2,
      grade: '2',
      before: async (app) => {
        await app.store.append(
          'material.produced',
          {
            sessionId: null,
            requestId: null,
            workshopId: 'practice-pier',
            materials: { stone: 23 },
          },
          { childId: CHILD_G2 },
        );
      },
    });
    await bubbles();
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    const piles = await screen.findByTestId('storehouse-piles');
    const stone = piles.querySelector('[data-material="stone"]') as HTMLElement;
    expect(stone.querySelectorAll('[data-pile="ten"]')).toHaveLength(2);
    expect(stone.querySelector('[data-pile="ones"]')?.getAttribute('data-count')).toBe('3');
    expect(stone.querySelector('.font-display')?.textContent).toBe('23');
  });

  it('an empty Storehouse says so, with no piles', async () => {
    await renderHome();
    await bubbles();
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    expect(await screen.findByText(/The Storehouse is empty/)).toBeTruthy();
    expect(screen.queryByTestId('storehouse-piles')).toBeNull();
  });
});

describe('building on the island (05 §6, 06 §2 Build; #22 part 2)', () => {
  const produce = (app: AppServices, materials: Record<string, number>) =>
    app.store.append(
      'material.produced',
      { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier', materials },
      { childId: CHILD_K },
    );
  const clockFor = () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    return clock;
  };
  const openSheet = async () => {
    await bubbles();
    const open = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
    // Enabled once the island and the Storehouse are read.
    await waitFor(() => expect(open.disabled).toBe(false));
    fireEvent.click(open);
    const sheet = await screen.findByTestId('build-sheet');
    // The sheet becomes modal on the frame after it shows (#34).
    await waitFor(() => expect(sheet.closest('dialog')?.open).toBe(true));
    return sheet;
  };
  /** The card of a building, paging forward through the sheet until it shows. Every page is
   *  drawn (one sheet size, #36): `build-sheet` is the page in view. */
  const cardOf = (sheet: HTMLElement, id: string) => {
    const seen: string[] = [];
    for (let p = Number(sheet.getAttribute('data-pages')); p > 0; p -= 1) {
      const shown = screen.getByTestId('build-sheet');
      const card = shown.querySelector<HTMLElement>(`[data-card="${id}"]`);
      if (card) return card;
      for (const c of shown.querySelectorAll('[data-card]'))
        seen.push(`${c.getAttribute('data-card')}:${c.getAttribute('data-state')}`);
      if (p > 1) fireEvent.click(screen.getByTestId('build-next'));
    }
    throw new Error(`no card for ${id} among ${seen.join(', ')}`);
  };

  it('a recipe the family cannot pay shows what is missing as pictures, and cannot be started', async () => {
    const { app } = await renderHome({
      before: async (a) => void (await produce(a, { stone: 3 })),
    });
    const sheet = await openSheet();
    // Two cards a page; the first home is the first thing a new family can work towards.
    expect(sheet.querySelectorAll('[data-card]')).toHaveLength(2);
    const cottage = cardOf(sheet, 'shell-cottage');
    expect(cottage.getAttribute('data-state')).toBe('short');
    const stone = cottage.querySelector('[data-material="stone"]') as HTMLElement;
    expect(stone.getAttribute('aria-label')).toBe('road stones: 3 / 5');
    expect(stone.querySelectorAll('[data-unit="have"]')).toHaveLength(3);
    expect(stone.querySelectorAll('[data-unit="missing"]')).toHaveLength(2);
    // Kindergarten: one ten-frame, no numeral.
    expect(stone.querySelectorAll('[data-pile="ten-frame"]')).toHaveLength(1);
    expect(stone.textContent).toBe('');
    const light = cottage.querySelector('[data-material="light"]') as HTMLElement;
    expect(light.querySelectorAll('[data-unit="missing"]')).toHaveLength(3);
    expect(within(cottage).queryByRole('button', { name: 'Build it' })).toBeNull();
    expect((await types(app)).filter((t) => t === 'building.placed')).toHaveLength(0);
  });

  it('from grade 1 a recipe is base-ten with its numeral', async () => {
    await renderHome({
      child: CHILD_G2,
      grade: '2',
      before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
    });
    const sheet = await openSheet();
    const stone = cardOf(sheet, 'shell-cottage').querySelector(
      '[data-material="stone"]',
    ) as HTMLElement;
    expect(stone.querySelector('[data-pile="ones"]')?.children).toHaveLength(5);
    expect(stone.textContent).toBe('5');
  });

  it('a locked building shows what unlocks it, and the sheet pages instead of scrolling', async () => {
    const { say } = await renderHome();
    const sheet = await openSheet();
    const pages = Number(sheet.getAttribute('data-pages'));
    expect(pages).toBeGreaterThan(1);
    const dock = cardOf(sheet, 'ten-boat-dock');
    expect(dock.getAttribute('data-state')).toBe('locked');
    // The picture of the home that unlocks it, and the line that says so.
    expect(
      within(dock).getByTestId('card-why').querySelector('[data-building="shell-cottage"]'),
    ).toBeTruthy();
    say.mockClear();
    fireEvent.click(within(dock).getByRole('button', { name: 'Hear it again' }));
    expect(say).toHaveBeenCalledWith('ui.build.locked.building', undefined);
    expect(within(dock).queryByRole('button', { name: 'Build it' })).toBeNull();
  });

  it('build: choose the card, tap a highlighted plot, the construction step, then the island again', async () => {
    const clock = clockFor();
    const { app, say } = await renderHome({
      before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
    });
    const sheet = await openSheet();
    const cottage = cardOf(sheet, 'shell-cottage');
    expect(cottage.getAttribute('data-state')).toBe('ready');
    expect(cottage.querySelectorAll('[data-unit="missing"]')).toHaveLength(0);
    fireEvent.click(within(cottage).getByRole('button', { name: 'Build it' }));
    // The sheet closes and the island asks for a plot: the one free plot of the sandbar.
    const targets = await screen.findByTestId('plot-targets');
    expect(screen.queryByTestId('build-sheet')).toBeNull();
    expect(screen.queryByTestId('requests')).toBeNull();
    expect(say).toHaveBeenCalledWith('ui.build.place', undefined);
    const plots = within(targets).getAllByRole('button');
    expect(plots.map((b) => b.getAttribute('data-plot'))).toEqual(['3,4']);
    const home = screen.getByTestId('child-home');
    // The preview stands on it at once, a copy only; no other plot is marked.
    expect(home.querySelector('[data-testid="placing"]')?.getAttribute('data-preview')).toBe('3,4');
    expect(home.querySelectorAll('[data-plot-marker]')).toHaveLength(0);
    expect(home.querySelectorAll('[data-hit="next"]')).toHaveLength(0);
    await act(async () => {
      fireEvent.click(plots[0] as HTMLElement);
    });
    // Written at once: the building, its exact cost, and the resident who moves in.
    const step = await screen.findByTestId('construction');
    expect(step.getAttribute('data-instance')).toBe('shell-cottage');
    expect((await types(app)).slice(-3)).toEqual([
      'building.placed',
      'material.spent',
      'resident.arrived',
    ]);
    expect((await app.store.inventory()).materials).toMatchObject({ stone: 0, light: 0 });
    await waitFor(() =>
      expect(home.querySelector('[data-building="shell-cottage"][data-stage="1"]')).toBeTruthy(),
    );
    expect(screen.queryByTestId('plot-targets')).toBeNull();
    // The step ends on the clock (or with Skip), and the island plans again.
    act(() => clock.advance(CONSTRUCTION_MS - 1));
    expect(screen.queryByTestId('construction')).toBeTruthy();
    act(() => clock.advance(1));
    expect(screen.queryByTestId('construction')).toBeNull();
    // "We did it!" in its turn (inTurn.ts): once nothing else is being said.
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.build.done'));
    expect((await bubbles()).length).toBeGreaterThan(0);
  });

  it('the construction step can be skipped, and choosing a plot can be called off', async () => {
    const clock = clockFor();
    const { app } = await renderHome({
      before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
    });
    let sheet = await openSheet();
    fireEvent.click(
      within(cardOf(sheet, 'shell-cottage')).getByRole('button', { name: 'Build it' }),
    );
    await screen.findByTestId('plot-targets');
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.queryByTestId('plot-targets')).toBeNull();
    expect((await types(app)).filter((t) => t === 'building.placed')).toHaveLength(0);
    sheet = await openSheet();
    fireEvent.click(
      within(cardOf(sheet, 'shell-cottage')).getByRole('button', { name: 'Build it' }),
    );
    await act(async () => {
      fireEvent.click(
        within(await screen.findByTestId('plot-targets')).getAllByRole('button')[0] as HTMLElement,
      );
    });
    await screen.findByTestId('construction');
    fireEvent.click(screen.getByRole('button', { name: 'Go on' }));
    expect(screen.queryByTestId('construction')).toBeNull();
    expect(clock.pending()).toBe(0);
  });

  it('an upgrade is bought from the sheet and the building stands a level higher', async () => {
    clockFor();
    const { app, tick } = await renderHome({
      before: async (a) => {
        await produce(a, { stone: 8, light: 5 });
        await a.store.append(
          'building.placed',
          { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
          { childId: CHILD_K },
        );
      },
    });
    const sheet = await openSheet();
    const cottage = cardOf(sheet, 'shell-cottage');
    tick(1_000);
    expect(cottage.getAttribute('data-level')).toBe('2');
    await act(async () => {
      fireEvent.click(within(cottage).getByRole('button', { name: 'Make it bigger' }));
    });
    await screen.findByTestId('construction');
    expect((await types(app)).slice(-3)).toEqual([
      'building.upgraded',
      'material.spent',
      'resident.arrived',
    ]);
    await waitFor(() =>
      expect(
        screen
          .getByTestId('child-home')
          .querySelector('[data-building="shell-cottage"][data-stage="2"]'),
      ).toBeTruthy(),
    );
  });

  /**
   * What each offered request makes, in the planner's order; the plan is otherwise its own. No card
   * counts as planned for the pier, so none is asked for by another friend (#362).
   */
  const offering = async (...materials: Record<string, number>[]) => {
    const actual = await vi.importActual<typeof import('./planRequests')>('./planRequests');
    vi.mocked(planIslandRequests).mockImplementation((engine, input) => {
      const plan = actual.planIslandRequests(engine, input);
      return {
        ...plan,
        requests: plan.requests.map((r, i) => ({
          ...r,
          reward: { ...r.reward, materials: materials[i] ?? { gem: 1 } },
        })),
        pier: [],
      };
    });
  };
  afterEach(() => {
    vi.mocked(planIslandRequests).mockReset();
    resetHandoverForTests();
  });

  describe('ready, missing and where to go next (#284)', () => {
    const lines = (say: { mock: { calls: unknown[][] } }) => say.mock.calls.map((c) => c[0]);
    const close = () => fireEvent.click(screen.getByRole('button', { name: 'Close this' }));
    const hand = () => screen.queryByTestId('help-hand');
    const buildKey = () => screen.getByRole('button', { name: 'Build' });
    const requestIds = async () => (await bubbles()).map((b) => b.getAttribute('data-request'));
    const stand = (app: AppServices, id: string, plot: [number, number], childId = CHILD_K) =>
      app.store.append('building.placed', { instanceId: id, buildingId: id, plot }, { childId });
    /** The first home stands and the island is large: what costs nothing can go up. */
    const grown = async (app: AppServices) => {
      await stand(app, 'shell-cottage', [3, 4]);
      await app.store.append(
        'resident.arrived',
        { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
        { childId: CHILD_K },
      );
    };

    it('ready with a cost: a tick that says so, and the picture says it after the name', async () => {
      const { app } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
      });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      expect(cottage.getAttribute('data-state')).toBe('ready');
      expect(within(cottage).getByRole('img', { name: 'We have all we need!' })).toBeTruthy();
      // The recipe is still there to be counted, and nothing on the card invites but its key.
      expect(cottage.querySelectorAll('[data-unit="have"]')).toHaveLength(8);
      expect(within(cottage).queryByTestId('build-pointed')).toBeNull();
      const phrases = vi.spyOn(app.audio, 'sayPhrases');
      fireEvent.click(within(cottage).getAllByRole('button')[0] as HTMLElement);
      expect(phrases).toHaveBeenCalledWith([
        { id: 'game.building.shell-cottage' },
        { id: 'ui.build.ready' },
      ]);
    });

    it('from grade 1 a ready card has its speaker beside the key', async () => {
      const { say } = await renderHome({
        child: CHILD_G2,
        grade: '2',
        before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
      });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      say.mockClear();
      fireEvent.click(within(cottage).getByRole('button', { name: 'Hear it again' }));
      expect(lines(say)).toEqual(['ui.build.ready']);
    });

    for (const [child, grade] of [
      [CHILD_K, 'K'],
      [CHILD_G2, '2'],
    ] as const)
      it(`ready with no cost says so where the recipe would be, and aloud (grade ${grade})`, async () => {
        const { say } = await renderHome({ child, grade, before: grown });
        const free = cardOf(await openSheet(), 'practice-pier');
        expect(free.getAttribute('data-state')).toBe('ready');
        expect(free.querySelectorAll('[data-material]')).toHaveLength(0);
        const line = 'You need nothing for this one. We can build it now!';
        expect(within(free).getByRole('img', { name: line })).toBeTruthy();
        // In writing only where names show: kindergarten needs no reading.
        expect(free.querySelector('[data-why]')?.textContent ?? null).toBe(
          grade === 'K' ? null : line,
        );
        say.mockClear();
        const speaker = within(free).getByRole('button', { name: 'Hear it again' });
        fireEvent.click(speaker);
        fireEvent.click(speaker);
        expect(lines(say)).toEqual(['ui.build.ready.free', 'ui.build.ready.free']);
        expect(within(free).getByRole('button', { name: 'Build it' })).toBeTruthy();
      });

    it('a unit that is missing and a level not reached are drawn as different things', async () => {
      await renderHome({ before: async (a) => void (await produce(a, { stone: 3 })) });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      const level = within(cottage).getByRole('img', { name: '1 / 3' });
      // Two empty stars: whole outlines, not faint, not dashed, with nothing in them.
      const empty = Array.from(level.querySelectorAll('[data-level-empty]'));
      expect(empty).toHaveLength(2);
      for (const e of empty) {
        expect(e.getAttribute('fill')).toBe('none');
        expect(e.getAttribute('stroke-dasharray')).toBeNull();
      }
      expect(level.querySelector('[style*="opacity"]')).toBeNull();
      // Five missing units: each its own dashed place, still one by one to count.
      const missing = Array.from(cottage.querySelectorAll<HTMLElement>('[data-unit="missing"]'));
      expect(missing).toHaveLength(5);
      for (const m of missing) expect(m.style.outline).toContain('dashed');
    });

    it('at the last level every star is whole, and a building there has no card', async () => {
      await renderHome({
        before: async (a) => {
          await stand(a, 'shell-cottage', [3, 4]);
          await a.store.append(
            'building.upgraded',
            { instanceId: 'shell-cottage', level: 2 },
            { childId: CHILD_K },
          );
        },
      });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      const level = within(cottage).getByRole('img', { name: '3 / 3' });
      expect(level.querySelectorAll('[data-level-empty]')).toHaveLength(0);
      const app = booted[booted.length - 1] as AppServices;
      await act(async () => {
        await app.store.append(
          'building.upgraded',
          { instanceId: 'shell-cottage', level: 3 },
          { childId: CHILD_K },
        );
      });
      await waitFor(() =>
        expect(document.querySelector('dialog[open] [data-card="shell-cottage"]')).toBeNull(),
      );
    });

    it('short with a friend who makes it: closing points at that request, and touching anything ends it', async () => {
      await offering({ light: 1 }, { stone: 2 });
      const { app, say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      const before = await requestIds();
      const plans = vi.mocked(planIslandRequests).mock.calls.length;
      const log = (await types(app)).length;
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      say.mockClear();
      fireEvent.click(within(cottage).getByRole('button', { name: 'Hear it again' }));
      expect(lines(say)).toEqual(['ui.build.short']);
      close();
      // Stone is what is missing: the second request, not the recommended first one.
      await waitFor(() => expect(hand()?.getAttribute('data-points-at')).toBe(before[1]));
      const home = screen.getByTestId('child-home');
      expect(home.getAttribute('data-pointing')).toBe('true');
      await waitFor(() => expect(lines(say)).toContain('ui.build.point'));
      expect(await screen.findByText('Help a friend to make what we need!')).toBeTruthy();
      // The plan is as it was: nothing asked for, reordered or written; the focus is on Build.
      expect(await requestIds()).toEqual(before);
      expect(vi.mocked(planIslandRequests).mock.calls.length).toBe(plans);
      expect((await types(app)).length).toBe(log);
      expect(hand()?.className).toContain('ni-hand');
      expect(hand()?.getAttribute('aria-hidden')).toBe('true');
      // Its line can be heard again; that touch ends the hand, and any other the line too.
      const again = within(screen.getByTestId('island-line')).getByRole('button', {
        name: 'Hear it again',
      });
      fireEvent.pointerDown(again);
      expect(hand()).toBeNull();
      expect(home.getAttribute('data-pointing')).toBeNull();
      say.mockClear();
      fireEvent.click(again);
      expect(lines(say)).toEqual(['ui.build.point']);
      fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
      expect(screen.queryByText('Help a friend to make what we need!')).toBeNull();
    });

    it('the hand never holds a request back: a tap on any card starts it', async () => {
      await offering({ light: 1 }, { stone: 2 });
      const { router } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      await openSheet();
      close();
      await waitFor(() => expect(hand()).toBeTruthy());
      const first = (await bubbles())[0] as HTMLElement;
      fireEvent.pointerDown(first);
      fireEvent.click(first);
      await waitFor(() => expect(router.state.location.pathname).toContain('/workshop/'));
    });

    it('a key ends the hand as a touch does', async () => {
      await offering({ stone: 1 });
      await renderHome({ before: async (a) => void (await produce(a, { stone: 2, light: 3 })) });
      await openSheet();
      fireEvent.keyDown(screen.getByRole('dialog', { name: 'Build' }), { key: 'Escape' });
      await waitFor(() => expect(hand()).toBeTruthy());
      fireEvent.keyDown(buildKey(), { key: 'Tab' });
      expect(hand()).toBeNull();
    });

    /** A request whose shell filled the jar comes back: its card waits (its chunk is held here). */
    const jarFills = () =>
      act(async () => {
        hubNow.current?.complete({
          requestId: 'r-jar',
          materials: {},
          decor: [],
          moments: Promise.resolve({
            workshopId: 'practice-pier',
            jarFilled: { places: 5, shells: 5 },
          }),
        });
      });
    const POINT = 'Help a friend to make what we need!';

    it('a moment that waits as the sheet closes: no hand, no line about it, nothing to replay', async () => {
      await offering({ stone: 1 });
      const { router, say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      await bubbles();
      await act(async () => router.navigate(`/play/${CHILD_K}/probe`));
      await screen.findByText('probe');
      await jarFills();
      await act(async () => router.navigate(`/play/${CHILD_K}`));
      await bubbles();
      await settle();
      // The jar's card is due and its chunk is still loading: the child looks at Build meanwhile.
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      expect(cottage.getAttribute('data-state')).toBe('short');
      close();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      say.mockClear();
      const line = within(screen.getByTestId('island-line'));
      fireEvent.click(line.getByRole('button', { name: 'Hear it again' }));
      expect(lines(say)).not.toContain('ui.build.point');
    });

    it('a late result whose card still loads as the sheet closes: no hand, no line, no word', async () => {
      await offering({ stone: 1 });
      const { say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      await bubbles();
      expect(cardOf(await openSheet(), 'shell-cottage').getAttribute('data-state')).toBe('short');
      say.mockClear();
      await act(async () =>
        handOver(CHILD_K, {
          requestId: 'r-late',
          materials: {},
          decor: [],
          moments: Promise.resolve({
            workshopId: 'practice-pier',
            jarFilled: { places: 5, shells: 5 },
          }),
        }),
      );
      close();
      expect(screen.queryByText(POINT)).toBeNull();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      const line = within(screen.getByTestId('island-line'));
      fireEvent.click(line.getByRole('button', { name: 'Hear it again' }));
      expect(lines(say)).not.toContain('ui.build.point');
    });

    /** A late result whose moments are not known yet; what it returns makes them known. */
    const comesLate = async (requestId: string, jar = false) => {
      let read = () => {};
      const moments = new Promise<RequestMoments>((resolve) => {
        read = () =>
          resolve({
            workshopId: 'practice-pier',
            ...(jar ? { jarFilled: { places: 5, shells: 5 } } : {}),
          });
      });
      await act(async () =>
        handOver(CHILD_K, { requestId, materials: { light: 1 }, decor: [], moments }),
      );
      return () => act(async () => read());
    };

    it('a late result that brings no card only holds the hint up: then the hand points, and it is said once', async () => {
      await offering({ stone: 1 });
      const { say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      const [first] = await requestIds();
      await openSheet();
      const read = await comesLate('r-late-1');
      close();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      await read();
      await waitFor(() => expect(hand()?.getAttribute('data-points-at')).toBe(first));
      expect(await screen.findByText(POINT)).toBeTruthy();
      await waitFor(() => expect(lines(say)).toContain('ui.build.point'));
      // Another one while the hand points: no hand and no line until it is known. It brings no
      // card either: both are back, and nothing is said again.
      const again = await comesLate('r-late-2');
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      await again();
      await waitFor(() => expect(hand()?.getAttribute('data-points-at')).toBe(first));
      expect(await screen.findByText(POINT)).toBeTruthy();
      await settle();
      expect(lines(say).filter((k) => k === 'ui.build.point')).toHaveLength(1);
      // The next one fills the jar: its card (its chunk is held here) takes over from the hint.
      const jar = await comesLate('r-late-3', true);
      await settle();
      expect(hand()).toBeNull();
      await jar();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      expect(lines(say).filter((k) => k === 'ui.build.point')).toHaveLength(1);
    });

    it('a touch while the hint is held up: it does not come after that', async () => {
      await offering({ stone: 1 });
      const { say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      await bubbles();
      await openSheet();
      const read = await comesLate('r-late');
      close();
      await settle();
      fireEvent.pointerDown(document.body);
      await read();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.queryByText(POINT)).toBeNull();
      expect(lines(say)).not.toContain('ui.build.point');
    });

    it('a moment that comes while the hand points ends the hint, hand and line', async () => {
      await offering({ stone: 1 });
      const { router } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 2, light: 3 })),
      });
      await bubbles();
      await act(async () => router.navigate(`/play/${CHILD_K}/probe`));
      await screen.findByText('probe');
      const hub = hubNow.current;
      await act(async () => router.navigate(`/play/${CHILD_K}`));
      await openSheet();
      close();
      await waitFor(() => expect(hand()).toBeTruthy());
      hubNow.current = hub;
      await jarFills();
      await waitFor(() => expect(hand()).toBeNull());
      expect(screen.queryByText(POINT)).toBeNull();
    });

    it('the last missing stone comes from another tablet: the hint is over, with the request still there', async () => {
      await offering({ stone: 1 });
      const { app } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 4, light: 3 })),
      });
      const before = await requestIds();
      await openSheet();
      close();
      await waitFor(() => expect(hand()).toBeTruthy());
      expect(await screen.findByText(POINT)).toBeTruthy();
      await act(async () => void (await produce(app, { stone: 1 })));
      await waitFor(() => expect(hand()).toBeNull());
      expect(screen.queryByText(POINT)).toBeNull();
      expect(await requestIds()).toEqual(before);
      expect(cardOf(await openSheet(), 'shell-cottage').getAttribute('data-state')).toBe('ready');
    });

    it('short with no friend who makes it: it promises none, and closing points at nothing', async () => {
      await offering();
      const { say } = await renderHome({
        before: async (a) => void (await produce(a, { stone: 3 })),
      });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      expect(cottage.getAttribute('data-state')).toBe('short');
      await settle();
      say.mockClear();
      fireEvent.click(within(cottage).getByRole('button', { name: 'Hear it again' }));
      expect(lines(say)).toEqual(['ui.build.short.wait']);
      close();
      await settle();
      expect(hand()).toBeNull();
      expect(screen.getByTestId('child-home').getAttribute('data-pointing')).toBeNull();
      expect(lines(say)).not.toContain('ui.build.point');
      // The recommended request still glows.
      expect(document.querySelectorAll('[data-recommended="true"]').length).toBeGreaterThan(0);
    });

    it('closing with nothing short in mind (locked cards on the page) points at nothing', async () => {
      await offering({ stone: 1 }, { light: 1 });
      await renderHome();
      const sheet = await openSheet();
      const dock = cardOf(sheet, 'treasure-beach');
      expect(dock.getAttribute('data-state')).toBe('locked');
      expect(
        screen.getByTestId('build-sheet').querySelectorAll('[data-state="short"]'),
      ).toHaveLength(0);
      close();
      await settle();
      expect(hand()).toBeNull();
    });

    it('building from the sheet points at nothing: the island asks for a plot', async () => {
      await offering({ stone: 1 });
      await renderHome({
        before: async (a) => void (await produce(a, { stone: 5, light: 3 })),
      });
      const cottage = cardOf(await openSheet(), 'shell-cottage');
      fireEvent.click(within(cottage).getByRole('button', { name: 'Build it' }));
      await screen.findByTestId('plot-targets');
      expect(hand()).toBeNull();
    });

    it('with spoken labels on, the arrow to the page before and the cross say their own names', async () => {
      const { say } = await renderHome({
        before: async (a) =>
          void (await a.store.putSettings({
            key: settingsKey(CHILD_K),
            value: { ...defaultChildSettings('K'), speakOnTap: true },
          })),
      });
      await openSheet();
      const dialog = within(screen.getByRole('dialog', { name: 'Build' }));
      fireEvent.click(dialog.getByRole('button', { name: 'Next' }));
      say.mockClear();
      fireEvent.click(dialog.getByRole('button', { name: 'The ones before' }));
      expect(lines(say)).toEqual(['ui.sheet.prev']);
      say.mockClear();
      close();
      expect(lines(say)[0]).toBe('ui.sheet.close');
    });

    it('a second page: its arrow and the cross have names of their own, and neither says "back"', async () => {
      await renderHome();
      await openSheet();
      const dialog = within(screen.getByRole('dialog', { name: 'Build' }));
      fireEvent.click(dialog.getByRole('button', { name: 'Next' }));
      expect(screen.getByTestId('build-sheet').getAttribute('data-page')).toBe('1');
      expect(dialog.getByRole('button', { name: 'The ones before' })).toBe(
        screen.getByTestId('build-prev'),
      );
      expect(dialog.getByRole('button', { name: 'Close this' })).toBeTruthy();
      expect(dialog.queryAllByRole('button', { name: /back/i })).toHaveLength(0);
      fireEvent.click(dialog.getByRole('button', { name: 'The ones before' }));
      expect(screen.getByTestId('build-sheet').getAttribute('data-page')).toBe('0');
    });
  });

  describe('a reachable site for every building (#357)', () => {
    /** The issue's first six buildings, the road at 100, and what the Lighthouse and the Garden wait for. */
    const SIX: [string, [number, number]][] = [
      ['shell-cottage', [3, 4]],
      ['ten-boat-dock', [4, 5]],
      ['storehouse', [2, 1]],
      ['lantern-grove', [4, 1]],
      ['builders-yard', [6, 1]],
      ['brick-factory', [8, 1]],
    ];
    const stand = (app: AppServices, id: string, plot: [number, number]) =>
      app.store.append(
        'building.placed',
        { instanceId: id, buildingId: id, plot },
        { childId: CHILD_G2 },
      );
    const island = async (
      app: AppServices,
      more: [string, [number, number]][] = [],
      plank = 60,
    ) => {
      await produce(app, { stone: 60, light: 60, plank, brick: 60, coin: 60 });
      for (const skillId of ['CPS.03', 'MUL.02'])
        await app.store.append(
          'skill.override',
          { skillId, to: 'mastered' },
          { childId: CHILD_G2 },
        );
      const [cottage, ...rest] = SIX;
      await stand(app, ...(cottage as (typeof SIX)[0]));
      await app.store.append(
        'resident.arrived',
        { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
        { childId: CHILD_G2 },
      );
      await app.store.append('road.extended', { to: 100 }, { childId: CHILD_G2 });
      for (const [id, plot] of [...rest, ...more]) await stand(app, id, plot);
      await app.store.append('island.named', { name: 'Stone' }, { childId: CHILD_G2 });
    };
    const home = (more: [string, [number, number]][] = []) =>
      renderHome({ child: CHILD_G2, grade: '2', before: async (a) => island(a, more) });
    const offered = async () =>
      within(await screen.findByTestId('plot-targets'))
        .getAllByRole('button')
        .map((b) => b.getAttribute('data-plot'));
    const placements = async (app: AppServices) =>
      (await types(app)).filter((t) => t === 'building.placed').length;

    it('only plots that leave a place for the rest are offered, and one is a tap away', async () => {
      clockFor();
      const { app } = await home();
      const sheet = await openSheet();
      const tower = cardOf(sheet, 'puzzle-tower');
      expect(tower.getAttribute('data-state')).toBe('ready');
      fireEvent.click(within(tower).getByRole('button', { name: 'Build it' }));
      const plots = await offered();
      expect(plots.length).toBeGreaterThan(0);
      expect(plots).not.toContain('2,3');
      await act(async () => {
        fireEvent.click(
          within(screen.getByTestId('plot-targets')).getAllByRole('button')[0] as HTMLElement,
        );
      });
      await screen.findByTestId('construction');
      expect(await placements(app)).toBe(SIX.length + 1);
    });

    it('a building whose room is kept says so in pictures, in writing and aloud, without a Build key', async () => {
      const { app, say } = await home();
      const phrases = vi.spyOn(app.audio, 'sayPhrases');
      const garden = cardOf(await openSheet(), 'garden-terraces');
      expect(garden.getAttribute('data-state')).toBe('no-room');
      const why = within(garden).getByTestId('card-why');
      // What makes the island bigger next, one step only: the first shared project.
      const pictures = Array.from(why.querySelectorAll('[data-building]'));
      expect(pictures.map((p) => p.getAttribute('data-building'))).toEqual(['lighthouse']);
      const line = 'We need this room for another building. Make the island bigger first!';
      expect(why.querySelector('[data-why]')?.textContent).toBe(line);
      say.mockClear();
      const speaker = within(garden).getByRole('button', { name: 'Hear it again' });
      speaker.focus();
      expect(document.activeElement).toBe(speaker);
      fireEvent.click(speaker);
      fireEvent.click(speaker);
      // The line, then the step itself (#417).
      const said = [
        { id: 'ui.build.held' },
        { id: 'ui.build.locked.building' },
        { id: 'game.building.lighthouse' },
      ];
      expect(phrases.mock.calls.map((c) => c[0])).toEqual([said, said]);
      expect(say).not.toHaveBeenCalled();
      expect(within(garden).queryByRole('button', { name: 'Build it' })).toBeNull();
    });

    describe('nothing fits until the island has grown (#417)', () => {
      const LATER = "There is no room for it now. Let's make the island bigger!";
      /** The first shore (the road at `road`), with no spot of two by two left on it. */
      const SHORE: [string, [number, number]][] = [
        ['shell-cottage', [3, 4]],
        ['road-crew', [1, 2]],
        ['ten-boat-dock', [3, 3]],
        ['treasure-beach', [6, 2]],
        ['driftwood-hut', [2, 4]],
        ['burrow-house', [5, 5]],
        ['practice-pier', [8, 3]],
      ];
      const shore = (child: string, grade: '2' | 'K', road: number) =>
        renderHome({
          child,
          grade,
          before: async (a) => {
            await produce(a, { stone: 60, light: 60, plank: 60, brick: 60, coin: 60 });
            for (const [id, plot] of SHORE) await stand(a, id, plot);
            await a.store.append(
              'resident.arrived',
              { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
              { childId: CHILD_G2 },
            );
            await a.store.append('road.extended', { to: road }, { childId: CHILD_G2 });
            await a.store.append('island.named', { name: 'Stone' }, { childId: CHILD_G2 });
          },
        });
      const hear = (card: HTMLElement) =>
        fireEvent.click(within(card).getByRole('button', { name: 'Hear it again' }));

      it.each([
        ['2', CHILD_G2],
        ['K', CHILD_K],
      ] as const)(
        'grade %s: the card shows and says the stone the road has to reach',
        async (grade, child) => {
          const { app } = await shore(child, grade, 12);
          const phrases = vi.spyOn(app.audio, 'sayPhrases');
          const card = cardOf(await openSheet(), 'lantern-grove');
          expect(card.getAttribute('data-state')).toBe('no-room');
          expect(card.querySelector('[data-stone-chip]')?.textContent).toBe('20');
          // In writing where names show.
          expect(card.querySelector('[data-why]')?.textContent ?? null).toBe(
            grade === 'K' ? null : LATER,
          );
          expect(within(card).queryByRole('button', { name: 'Build it' })).toBeNull();
          expect(within(card).queryByTestId('move-for')).toBeNull();
          phrases.mockClear();
          hear(card);
          expect(phrases.mock.calls.map((c) => c[0])).toEqual([
            [{ id: 'ui.build.later' }, { id: 'ui.build.locked.road' }, { number: 20 }],
          ]);
        },
      );

      it('the road gets there on another tablet: the open card follows', async () => {
        const { app } = await shore(CHILD_G2, '2', 19);
        await openSheet();
        // Ready, it stands on an earlier page; every page is drawn.
        const card = () =>
          screen
            .getByRole('dialog', { name: 'Build' })
            .querySelector('[data-card="lantern-grove"]') as HTMLElement;
        expect(card().querySelector('[data-stone-chip]')?.textContent).toBe('20');
        await act(
          async () =>
            void (await app.store.append('road.extended', { to: 20 }, { childId: CHILD_K })),
        );
        await waitFor(() => expect(card().getAttribute('data-state')).toBe('ready'));
        expect(card().querySelector('[data-stone-chip]')).toBeNull();
      });
    });

    it('on an island that is blocked already the card shows the ground that is missing; the rest is as before', async () => {
      const { app, say } = await home([['puzzle-tower', [2, 3]]]);
      const sheet = await openSheet();
      const lighthouse = cardOf(sheet, 'lighthouse');
      expect(lighthouse.getAttribute('data-state')).toBe('no-room');
      expect(lighthouse.querySelector('[data-footprint="2x2"]')).toBeTruthy();
      expect(lighthouse.querySelector('[data-why]')?.textContent).toBe(
        'The places that are left are too small for it.',
      );
      say.mockClear();
      fireEvent.click(within(lighthouse).getByRole('button', { name: 'Hear it again' }));
      expect(say).toHaveBeenCalledWith('ui.build.blocked', undefined);
      // The Lighthouse stays in the sheet, and the Road Crew can still go up.
      fireEvent.click(screen.getByRole('button', { name: 'Close this' }));
      await waitFor(() => expect(screen.queryByTestId('build-sheet')).toBeNull());
      const crew = cardOf(await openSheet(), 'road-crew');
      fireEvent.click(within(crew).getByRole('button', { name: 'Build it' }));
      expect((await offered()).length).toBeGreaterThan(0);
      expect(await placements(app)).toBe(SIX.length + 1);
    });

    it('the last place goes to another tablet while a hand points: no more gathering for it (#284)', async () => {
      await offering({ plank: 1 }, { plank: 1 }, { plank: 1 });
      const { app } = await renderHome({
        child: CHILD_G2,
        grade: '2',
        before: async (a) => {
          await island(a, [], 1);
          // Everyone who may live here does already: no newcomer's card is due over the hint.
          const { gameData, graph } = a.content.store;
          const profiles = await a.store.allProfiles();
          const learners = familyFacts(
            await import('@number-island/engine'),
            graph,
            await a.store.island(),
            await loadFamilyLearners(a.store, profiles),
            a.store.now(),
          );
          await settleResidents(a.store, CHILD_G2, gameData, learners);
        },
      });
      const asked = (await bubbles()).map((b) => b.getAttribute('data-request'));
      const lighthouse = cardOf(await openSheet(), 'lighthouse');
      expect(lighthouse.getAttribute('data-state')).toBe('short');
      fireEvent.click(within(lighthouse).getByRole('button', { name: 'Hear it again' }));
      fireEvent.click(screen.getByRole('button', { name: 'Close this' }));
      await waitFor(() => expect(screen.getByTestId('help-hand')).toBeTruthy());
      await act(async () => void (await stand(app, 'puzzle-tower', [2, 3])));
      await waitFor(() => expect(screen.queryByTestId('help-hand')).toBeNull());
      expect(screen.queryByText('Help a friend to make what we need!')).toBeNull();
      expect((await bubbles()).map((b) => b.getAttribute('data-request'))).toEqual(asked);
      expect(cardOf(await openSheet(), 'lighthouse').getAttribute('data-state')).toBe('no-room');
    });

    it('a building from another tablet while a plot is chosen: the offers follow, and nothing is spent', async () => {
      const { app } = await home();
      const tower = cardOf(await openSheet(), 'puzzle-tower');
      fireEvent.click(within(tower).getByRole('button', { name: 'Build it' }));
      const before = await offered();
      const [x, y] = (before[0] as string).split(',').map(Number) as [number, number];
      const spent = (await types(app)).filter((t) => t === 'material.spent').length;
      await act(async () => {
        await stand(app, 'driftwood-hut', [x, y]);
      });
      await waitFor(async () => expect(await offered()).not.toContain(`${x},${y}`));
      expect((await types(app)).filter((t) => t === 'material.spent')).toHaveLength(spent);
    });

    it('a tap on a plot that was just lost costs nothing: the guide asks for another, and one still works', async () => {
      clockFor();
      const { app, say } = await home();
      const tower = cardOf(await openSheet(), 'puzzle-tower');
      fireEvent.click(within(tower).getByRole('button', { name: 'Build it' }));
      await offered();
      const first = within(screen.getByTestId('plot-targets')).getAllByRole(
        'button',
      )[0] as HTMLElement;
      const [x, y] = (first.getAttribute('data-plot') as string).split(',').map(Number) as [
        number,
        number,
      ];
      const had = (await app.store.inventory()).materials;
      // The other tablet's building reaches the log, and the child taps before the screen follows.
      const real = app.store.appendBatch.bind(app.store);
      const late = vi.spyOn(app.store, 'appendBatch').mockImplementationOnce(async (...args) => {
        await stand(app, 'driftwood-hut', [x, y]);
        return real(...args);
      });
      await act(async () => {
        fireEvent.click(first);
      });
      await waitFor(() => expect(say).toHaveBeenCalledWith('ui.build.other', undefined));
      late.mockRestore();
      expect((await app.store.inventory()).materials).toEqual(had);
      expect(screen.queryByTestId('construction')).toBeNull();
      // In writing on the guide's line too, where it can be heard again.
      expect(await screen.findByText('Not there! Tap a new place.')).toBeTruthy();
      await waitFor(async () => expect(await offered()).not.toContain(`${x},${y}`));
      await act(async () => {
        fireEvent.click(
          within(screen.getByTestId('plot-targets')).getAllByRole('button')[0] as HTMLElement,
        );
      });
      await screen.findByTestId('construction');
    });
  });
});

describe('the Numbered Road (05 §3; #22 part 2)', () => {
  it('lays the next stone for one stone and counts on to it aloud, a stone at a time', async () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    const { app, say } = await renderHome({
      before: async (a) => {
        await a.store.append(
          'material.produced',
          {
            sessionId: 's0',
            requestId: 'r0',
            workshopId: 'practice-pier',
            materials: { stone: 2 },
          },
          { childId: CHILD_K },
        );
        await a.store.append('road.extended', { to: 2 }, { childId: CHILD_K });
      },
    });
    const phrases = vi.spyOn(app.audio, 'sayPhrases');
    await bubbles();
    const home = screen.getByTestId('child-home');
    const next = await screen.findByRole('button', { name: 'Lay the next stone 3' });
    expect(next.getAttribute('data-stone')).toBe('3');
    expect(next.getAttribute('data-affordable')).toBe('true');
    expect(home.querySelectorAll('[data-hit="next"]')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(next);
    });
    await waitFor(async () => expect((await app.store.island()).roadLength).toBe(3));
    // The stone is paid in a second write after the road's (building/actions.ts): under load the
    // road can be read longer before the payment is in (#35), so the pair is waited for too.
    await waitFor(async () =>
      expect((await types(app)).slice(-2)).toEqual(['road.extended', 'material.spent']),
    );
    // The walk: 1, 2, 3, each said as it is counted, on the build clock.
    const counted = () =>
      phrases.mock.calls.map(([parts]) => (parts[0] as { number?: number }).number);
    await waitFor(() => expect(counted()).toEqual([1]));
    expect(home.querySelector('[data-stone="1"][data-state="counting"]')).toBeTruthy();
    await act(async () => clock.advance(COUNT_STEP_MS));
    expect(counted()).toEqual([1, 2]);
    await act(async () => clock.advance(COUNT_STEP_MS));
    expect(counted()).toEqual([1, 2, 3]);
    expect(home.querySelector('[data-stone="3"][data-state="counting"]')).toBeTruthy();
    await act(async () => clock.advance(COUNT_STEP_MS));
    expect(home.querySelector('[data-state="counting"]')).toBeNull();
    expect(clock.pending()).toBe(0);
    // A tap on the stone itself lays the next one with the last stone the family has.
    await waitFor(() =>
      expect(screen.getByTestId('road-next').getAttribute('data-stone')).toBe('4'),
    );
    await act(async () => {
      fireEvent.pointerUp(home.querySelector('[data-hit="next"]') as Element);
    });
    await waitFor(async () => expect((await app.store.island()).roadLength).toBe(4));
    // No stone left: the next stone says what it needs and nothing is written.
    await waitFor(() =>
      expect(screen.getByTestId('road-next').getAttribute('data-affordable')).toBe('false'),
    );
    const before = await types(app);
    say.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('road-next'));
    });
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.road.short', undefined));
    expect(await types(app)).toEqual(before);
  });

  it('back from Road Crew with the Collection Book opened, the walk waits for the book to close, then counts on', async () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    const { app, router } = await renderHome({
      before: async (a) => {
        await a.store.append('road.extended', { to: 3 }, { childId: CHILD_K });
      },
    });
    await bubbles();
    const phrases = vi.spyOn(app.audio, 'sayPhrases');
    const counted = () =>
      phrases.mock.calls.map(([parts]) => (parts[0] as { number?: number }).number);
    // Road Crew laid stone 3: its result is in when the child comes back to the island.
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await screen.findByText('probe');
    act(() => hubNow.current?.complete({ requestId: 'r-road', materials: {}, decor: [], road: 3 }));
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}`);
    });
    // The book is opened as soon as its button shows, before the walk has started.
    fireEvent.click(await screen.findByTestId('book-open'));
    const close = await screen.findByTestId('book-close');
    await settle();
    await act(async () => clock.advance(COUNT_STEP_MS * 4));
    expect(counted()).toEqual([]);
    expect(screen.getByTestId('child-home').querySelector('[data-state="counting"]')).toBeNull();
    // Closed: the walk still happens, from the first stone.
    fireEvent.click(close);
    await waitFor(() => expect(counted()).toEqual([1]));
    await act(async () => clock.advance(COUNT_STEP_MS));
    await act(async () => clock.advance(COUNT_STEP_MS));
    expect(counted()).toEqual([1, 2, 3]);
  });

  it('a number still being said holds the walk on its stone, however long it takes', async () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    const { app } = await renderHome({
      before: async (a) => {
        await a.store.append(
          'material.produced',
          {
            sessionId: 's0',
            requestId: 'r0',
            workshopId: 'practice-pier',
            materials: { stone: 1 },
          },
          { childId: CHILD_K },
        );
        await a.store.append('road.extended', { to: 1 }, { childId: CHILD_K });
      },
    });
    // Each number's line ends only when the test says so (a long number: "one hundred ten").
    const lines: (() => void)[] = [];
    const phrases = vi
      .spyOn(app.audio, 'sayPhrases')
      .mockImplementation(() => new Promise<void>((resolve) => lines.push(resolve)));
    const cancel = vi.spyOn(app.audio, 'cancelSpeech');
    await bubbles();
    const home = screen.getByTestId('child-home');
    const lay = await screen.findByRole('button', { name: /^Lay the next stone \d+$/ });
    await act(async () => {
      fireEvent.click(lay);
    });
    await waitFor(() => expect(phrases).toHaveBeenCalledTimes(1));
    expect(cancel).toHaveBeenCalledTimes(1);
    // The clock runs far past the step: the first number is still being said, so the walk waits
    // and nothing cuts the line off.
    await act(async () => clock.advance(10 * COUNT_STEP_MS));
    expect(phrases).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(home.querySelector('[data-stone="1"][data-state="counting"]')).toBeTruthy();
    // The line ends: the walk moves on to the new stone, and ends when that one is said.
    await act(async () => lines[0]?.());
    expect(phrases).toHaveBeenCalledTimes(2);
    expect(home.querySelector('[data-stone="2"][data-state="counting"]')).toBeTruthy();
    await act(async () => lines[1]?.());
    expect(home.querySelector('[data-stone="2"][data-state="counting"]')).toBeTruthy();
    await act(async () => clock.advance(COUNT_STEP_MS));
    expect(home.querySelector('[data-state="counting"]')).toBeNull();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('a road stone that brings a resident makes the island plan again, with them', async () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    const { app } = await renderHome({
      before: async (a) => {
        await a.store.append(
          'material.produced',
          {
            sessionId: 's0',
            requestId: 'r0',
            workshopId: 'practice-pier',
            materials: { stone: 1 },
          },
          { childId: CHILD_K },
        );
        // The first shore is open (Hobb lives there) and the road is one stone short of 20.
        await a.store.append(
          'resident.arrived',
          { residentId: 'hobb', homeInstanceId: null, via: 'home' },
          { childId: CHILD_K },
        );
        await a.store.append('road.extended', { to: 19 }, { childId: CHILD_K });
      },
    });
    const planner = vi.mocked(planIslandRequests);
    await bubbles();
    const lay = await screen.findByRole('button', { name: 'Lay the next stone 20' });
    expect(lay.getAttribute('data-stone')).toBe('20');
    const residentsPlanned = () =>
      Object.keys(planner.mock.calls.at(-1)?.[1].island.residents ?? {}).sort();
    expect(residentsPlanned()).toEqual(['hobb']);
    const plans = planner.mock.calls.length;
    // Stone 20 brings Toma: without any other action, the island plans again and Toma is there.
    await act(async () => {
      fireEvent.click(lay);
    });
    await waitFor(async () =>
      expect(Object.keys((await app.store.island()).residents).sort()).toEqual(['hobb', 'toma']),
    );
    await waitFor(() => expect(planner.mock.calls.length).toBeGreaterThan(plans));
    expect(residentsPlanned()).toEqual(['hobb', 'toma']);
    // A stone that brings nobody does not plan again.
    await a11yStone(app);
    const after = planner.mock.calls.length;
    await act(async () => {
      fireEvent.click(screen.getByTestId('road-next'));
    });
    await waitFor(async () => expect((await app.store.island()).roadLength).toBe(21));
    await settle();
    expect(planner.mock.calls.length).toBe(after);
  });
});

describe('the shared island (05 §3, §6; #22 part 3)', () => {
  const OTHER_DEVICE = '019a0000-0000-7000-8000-00000000d0b2';
  const T0 = Date.UTC(2026, 10, 18, 9);
  /** What each child did, each on their own tablet, `at` seconds after T0. */
  const log: { at: number; child: string; type: string; payload: Record<string, unknown> }[] = [
    { at: 0, child: CHILD_K, type: 'material.produced', payload: made({ stone: 9, light: 5 }) },
    { at: 1, child: CHILD_G2, type: 'material.produced', payload: made({ stone: 6, plank: 12 }) },
    {
      at: 10,
      child: CHILD_K,
      type: 'building.placed',
      payload: at('shell-cottage', 'shell-cottage', 3, 4),
    },
    {
      at: 11,
      child: CHILD_K,
      type: 'resident.arrived',
      payload: { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    },
    { at: 12, child: CHILD_K, type: 'road.extended', payload: { to: 3 } },
    {
      at: 13,
      child: CHILD_K,
      type: 'material.spent',
      payload: spent({ stone: 3 }, 'build', 'road'),
    },
    {
      at: 20,
      child: CHILD_G2,
      type: 'building.placed',
      payload: at('ten-boat-dock', 'ten-boat-dock', 1, 2),
    },
    { at: 22, child: CHILD_G2, type: 'road.extended', payload: { to: 5 } },
    {
      at: 23,
      child: CHILD_G2,
      type: 'material.spent',
      payload: spent({ stone: 2 }, 'build', 'road'),
    },
    // Both tablets offline: the grove covers [6,2]–[7,3], the Road Crew [7,3]–[8,3]. The grove
    // was placed first, and reaches this tablet last.
    {
      at: 25,
      child: CHILD_G2,
      type: 'building.placed',
      payload: at('lantern-grove', 'lantern-grove', 6, 2),
    },
    {
      at: 30,
      child: CHILD_K,
      type: 'building.placed',
      payload: at('road-crew', 'road-crew', 7, 3),
    },
    {
      at: 31,
      child: CHILD_K,
      type: 'material.spent',
      payload: spent({ stone: 2 }, 'build', 'road-crew'),
    },
    // A shared project: both children's materials went into it.
    {
      at: 39,
      child: CHILD_K,
      type: 'material.spent',
      payload: spent({ light: 3 }, 'project', 'lighthouse'),
    },
    {
      at: 40,
      child: CHILD_G2,
      type: 'material.spent',
      payload: spent({ plank: 8 }, 'project', 'lighthouse'),
    },
    {
      at: 41,
      child: CHILD_G2,
      type: 'building.placed',
      payload: at('lighthouse', 'lighthouse', 1, 4),
    },
  ];
  function made(materials: Record<string, number>) {
    return { sessionId: 's0', requestId: 'r0', workshopId: 'practice-pier', materials };
  }
  function at(instanceId: string, buildingId: string, x: number, y: number) {
    return { instanceId, buildingId, plot: [x, y] };
  }
  function spent(materials: Record<string, number>, kind: string, ref: string) {
    return { materials, purpose: { kind, ref } };
  }

  /** Mia's events are this tablet's own; Leo's come from the other one, newest first. */
  const seed = async (app: AppServices, device: ReturnType<typeof testDevice>) => {
    await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Leo'), createdAt: 1 });
    const { familyId } = await app.store.device();
    for (const e of log.filter((l) => l.child === CHILD_K)) {
      device.clock.set(T0 + e.at * 1000);
      await app.store.append(e.type as 'road.extended', e.payload as { to: number }, {
        childId: CHILD_K,
      });
    }
    device.clock.set(T0 + 3_600_000);
    const theirs = log
      .filter((l) => l.child === CHILD_G2)
      .map((e, i) => ({
        id: `019b0000-00d2-7000-8000-${(i + 1).toString(16).padStart(12, '0')}`,
        familyId,
        childId: CHILD_G2,
        deviceId: OTHER_DEVICE,
        ts: T0 + e.at * 1000,
        type: e.type,
        v: 1,
        payload: e.payload,
        contentVersion: 'test',
      }));
    const result = await app.store.ingest(theirs.reverse(), { source: 'server' });
    expect(result).toMatchObject({ invalid: 0, dropped: 0 });
    expect(result.added).toHaveLength(theirs.length);
    // A named island: an unnamed one shows its sign where the family's row stands (#25).
    await app.store.append('island.named', { name: 'Stone' }, { childId: CHILD_K });
  };

  it("two children's events from two tablets render on one island: the map, the road and the Storehouse", async () => {
    const { app, say } = await renderHome({ before: seed });
    const home = await screen.findByTestId('child-home');
    await bubbles();
    const scene = home.querySelector('[data-scene="island"]') as Element;
    // The map: what both children built, and of the two on the same plots only the first.
    const standing = () =>
      [...scene.querySelectorAll('[data-building]')].map((b) => b.getAttribute('data-building'));
    await waitFor(() =>
      expect(standing().sort()).toEqual([
        'lantern-grove',
        'lighthouse',
        'shell-cottage',
        'ten-boat-dock',
      ]),
    );
    expect(Object.keys((await app.store.island()).buildings).sort()).toEqual([
      'lantern-grove',
      'lighthouse',
      'shell-cottage',
      'ten-boat-dock',
    ]);
    // The road is the longer of the two (5 stones), and the next one waits.
    const laid = [...scene.querySelectorAll('[data-stone][data-state="laid"]')].map((s) =>
      Number(s.getAttribute('data-stone')),
    );
    expect([...new Set(laid)].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(screen.getByTestId('road-next').getAttribute('data-stone')).toBe('6');

    // Who built what: a badge on each building, and both children's on the shared project.
    const badges = screen.getByTestId('building-badges');
    const builtBy = (instance: string) =>
      badges.querySelector(`[data-built-by="${instance}"]`)?.getAttribute('data-children');
    expect(builtBy('shell-cottage')).toBe(CHILD_K);
    expect(builtBy('ten-boat-dock')).toBe(CHILD_G2);
    expect(builtBy('lantern-grove')).toBe(CHILD_G2);
    expect(builtBy('lighthouse')).toBe(`${CHILD_K} ${CHILD_G2}`);
    expect(badges.querySelector('[data-built-by="lighthouse"]')?.getAttribute('aria-label')).toBe(
      'Mia, Leo',
    );
    expect(badges.querySelector('[data-built-by="road-crew"]')).toBeNull();
    // Both children stand on the island, the one who is playing marked.
    const family = screen.getByTestId('island-family');
    const avatars = [...family.querySelectorAll('[data-island-avatar]')].map((a) => [
      a.getAttribute('data-island-avatar'),
      a.getAttribute('aria-label'),
      a.getAttribute('data-playing'),
    ]);
    expect(avatars).toEqual([
      [CHILD_K, 'Mia', 'true'],
      [CHILD_G2, 'Leo', null],
    ]);
    // Nothing of it is a number or a score.
    expect(`${badges.textContent}${family.textContent}`).not.toMatch(/\d/);

    // The Storehouse is the family's: 15 stones made, 7 spent; each pile tagged by its makers.
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    const piles = await screen.findByTestId('storehouse-piles');
    const pile = (id: string) => piles.querySelector(`[data-material="${id}"]`) as HTMLElement;
    const makers = (id: string) =>
      [...pile(id).querySelectorAll('[data-badge]')].map((b) => b.getAttribute('data-badge'));
    expect(pile('stone').getAttribute('data-count')).toBe('8');
    expect(makers('stone')).toEqual([CHILD_K, CHILD_G2]);
    expect(pile('light').getAttribute('data-count')).toBe('2');
    expect(makers('light')).toEqual([CHILD_K]);
    expect(pile('plank').getAttribute('data-count')).toBe('4');
    expect(makers('plank')).toEqual([CHILD_G2]);
    expect(pile('plank').getAttribute('aria-label')).toBe('planks: 4 (Leo)');

    // Mia's Road Crew lost its plots to Leo's earlier grove: she is told, once.
    expect(say).toHaveBeenCalledWith('ui.island.displaced', undefined);
    expect(say.mock.calls.filter(([key]) => key === 'ui.island.hello')).toHaveLength(0);
    expect(screen.getByText('Someone was here first. Pick a new place to build!')).toBeTruthy();
    const island = await app.store.island();
    expect(displacedFor(island, CHILD_K)).toEqual([]);
    expect(displacedFor(island, CHILD_G2)).toEqual([]);
    localStorage.clear();
    expect(displacedFor(island, CHILD_K)).toEqual([`road-crew@${T0 + 30_000}`]);

    // The other tablet, which got the same events in another order, shows the same island.
    const other = await testEnv().open();
    await other.ingest([...(await app.store.events())].reverse(), { source: 'server' });
    expect(await other.island()).toEqual(await app.store.island());
    expect(await other.inventory()).toEqual(await app.store.inventory());
    other.close();
  });

  it('the child whose placement stood is greeted as ever, and a child alone has no sibling on the map', async () => {
    const { say } = await renderHome({
      // Named, so the family's row stands in the corner (an unnamed island shows its sign, #25).
      // and welcomed to it before, so this visit's greeting is the usual one.
      before: async (a) => {
        await a.store.append('island.named', { name: 'Stone' }, { childId: CHILD_K });
        markWelcomed(CHILD_K as never, { name: 'Stone' } as IslandNameChoice);
      },
    });
    const family = await screen.findByTestId('island-family');
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith('ui.island.hello', undefined));
    expect(family.querySelectorAll('[data-island-avatar]')).toHaveLength(1);
    expect(screen.getByTestId('building-badges').querySelectorAll('[data-built-by]')).toHaveLength(
      0,
    );
  });

  it('opening the island on a home whose resident never arrived brings them, and the island plans again with them', async () => {
    // The arrival is held until the island has planned once, so the plan that follows it is
    // a second one whatever order the island's own work runs in.
    let arrive = () => {};
    const held = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const { app } = await renderHome({
      before: async (a) => {
        // A build that was interrupted after its placement: the home stands, nobody moved in.
        await a.store.append(
          'building.placed',
          { instanceId: 'cot-a', buildingId: 'shell-cottage', plot: [3, 4] },
          { childId: CHILD_K },
        );
        const append = a.store.append.bind(a.store);
        vi.spyOn(a.store, 'append').mockImplementation((async (
          ...args: Parameters<typeof append>
        ) => {
          if (args[0] === 'resident.arrived') await held;
          return append(...args);
        }) as typeof append);
      },
    });
    const planner = vi.mocked(planIslandRequests);
    const residentsPlanned = () =>
      Object.keys(planner.mock.calls.at(-1)?.[1].island.residents ?? {}).sort();
    await bubbles();
    expect(residentsPlanned()).toEqual([]);
    const plans = planner.mock.calls.length;
    arrive();
    await waitFor(async () =>
      expect(Object.keys((await app.store.island()).residents)).toEqual(['hobb']),
    );
    await waitFor(() => expect(planner.mock.calls.length).toBeGreaterThan(plans));
    expect(residentsPlanned()).toEqual(['hobb']);
  });
});

describe('decorate mode and its caps (05 §6, §8; 06 §2; #22 part 4)', () => {
  const clockFor = () => {
    const clock = manualClock();
    const real = buildClock.current;
    buildClock.current = clock;
    const prev = restore;
    restore = () => {
      buildClock.current = real;
      prev();
    };
    return clock;
  };
  /** Into the recommended request, `ms` of the session there, and back to the island. */
  async function playFor(
    { app, router, tick }: Awaited<ReturnType<typeof renderHome>>,
    ms: number,
  ) {
    const [first] = await bubbles();
    fireEvent.click(first as HTMLElement);
    await waitFor(async () => expect(await types(app)).toContain('request.accepted'));
    tick(ms);
    await act(async () => {
      await router.navigate(-1);
    });
    await waitFor(async () => expect(await types(app)).toContain('request.completed'));
    await bubbles();
  }
  const decorEvents = async (app: AppServices) =>
    (await app.store.events())
      .filter((e) => e.type.startsWith('decor.'))
      .map((e) => [e.type, e.payload]);

  it('is closed until a request has been played: the island says when it opens', async () => {
    const { app, say } = await renderHome();
    await bubbles();
    const open = screen.getByRole('button', { name: 'Decorate' });
    expect(open.getAttribute('data-capped')).toBe('false');
    fireEvent.click(open);
    expect(say).toHaveBeenCalledWith('ui.decor.closed', undefined);
    expect(screen.getByText('Decorating is open after you help a friend!')).toBeTruthy();
    expect(open.getAttribute('data-capped')).toBe('true');
    // Nothing opened: the requests stay, the recommended one first.
    expect(screen.queryByTestId('decor-tray')).toBeNull();
    expect((await bubbles())[0]?.getAttribute('data-recommended')).toBe('true');
    expect(await decorEvents(app)).toEqual([]);
  });

  it('after a request: pick a piece, tap a plot, put it away, and the time cap ends the mode', async () => {
    const clock = clockFor();
    const home = await renderHome();
    const { app, say, tick } = home;
    // Six minutes in the workshop earn two minutes on the island (a quarter of the session).
    await playFor(home, 6 * 60_000);
    fireEvent.click(screen.getByRole('button', { name: 'Decorate' }));
    const tray = await screen.findByTestId('decor-tray');
    expect(say).toHaveBeenCalledWith('ui.decor.pick', undefined);
    expect(screen.queryByTestId('requests')).toBeNull();
    // Every starter piece, each a button with a picture; none on the island yet.
    const pieces = within(tray).getAllByRole('button', { name: /^Thing \d+$/ });
    expect(pieces).toHaveLength(Number(tray.getAttribute('data-pieces')));
    expect(tray.getAttribute('data-spare')).toBe(tray.getAttribute('data-pieces'));
    expect(pieces[0]?.getAttribute('data-decor-item')).toBe('shell-bench-1');
    expect(pieces[0]?.querySelector('svg')).toBeTruthy();
    expect(screen.queryByTestId('plot-targets')).toBeNull();

    // In hand: the island offers the sandbar's one free plot.
    fireEvent.click(pieces[0] as HTMLElement);
    expect(say).toHaveBeenCalledWith('ui.decor.place', undefined);
    expect(pieces[0]?.getAttribute('aria-pressed')).toBe('true');
    const plots = within(await screen.findByTestId('plot-targets')).getAllByRole('button');
    expect(plots.map((b) => b.getAttribute('data-plot'))).toEqual(['3,4']);
    await act(async () => {
      fireEvent.click(plots[0] as HTMLElement);
    });
    await waitFor(async () =>
      expect(await decorEvents(app)).toEqual([
        ['decor.placed', { instanceId: 'shell-bench-1', decorId: 'shell-bench', pos: [3, 4] }],
      ]),
    );
    // It stands on the map, is marked in the tray, and is no longer in hand.
    const scene = screen.getByTestId('child-home').querySelector('[data-scene="island"]');
    await waitFor(() =>
      expect(scene?.querySelector('[data-decor-instance="shell-bench-1"]')).toBeTruthy(),
    );
    expect(scene?.querySelector('[data-decor="shell-bench"]')).toBeTruthy();
    await waitFor(() => expect(pieces[0]?.getAttribute('data-state')).toBe('placed'));
    expect(screen.queryByTestId('plot-targets')).toBeNull();
    // The plot is taken: the next piece has nowhere to go on the sandbar.
    fireEvent.click(pieces[1] as HTMLElement);
    expect(screen.queryByTestId('plot-targets')?.querySelectorAll('button')).toHaveLength(0);
    const away = screen.getByRole('button', { name: 'Put it away' }) as HTMLButtonElement;
    expect(away.disabled).toBe(true);

    // The piece on the island is put away again.
    fireEvent.click(pieces[0] as HTMLElement);
    expect(away.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(away);
    });
    await waitFor(async () =>
      expect((await decorEvents(app)).at(-1)).toEqual([
        'decor.removed',
        { instanceId: 'shell-bench-1' },
      ]),
    );
    await waitFor(() => expect(pieces[0]?.getAttribute('data-state')).toBe('spare'));

    // The cap: two minutes on the island are allowed. A second before, the mode is still open.
    tick(2 * 60_000 - 1000);
    act(() => clock.advance(2 * 60_000));
    expect(screen.queryByTestId('decor-tray')).toBeTruthy();
    say.mockClear();
    tick(1000);
    act(() => clock.advance(1000));
    expect(screen.queryByTestId('decor-tray')).toBeNull();
    expect(say).toHaveBeenCalledWith('ui.decor.closed', undefined);
    expect(screen.getByText('Decorating is open after you help a friend!')).toBeTruthy();
    expect((await bubbles())[0]?.getAttribute('data-recommended')).toBe('true');
    // Closed until the next request: another tap says so again and opens nothing.
    fireEvent.click(screen.getByRole('button', { name: 'Decorate' }));
    expect(screen.queryByTestId('decor-tray')).toBeNull();
    expect(clock.pending()).toBe(0);
  });

  it('Decorate tapped before the pieces are read: the line waits for them, never "all on the island" (#35)', async () => {
    clockFor();
    const home = await renderHome();
    const { app, router, say, tick } = home;
    const [first] = await bubbles();
    fireEvent.click(first as HTMLElement);
    await waitFor(async () => expect(await types(app)).toContain('request.accepted'));
    tick(6 * 60_000);
    // The island opens again; its pieces are not read yet (a slow device, a fast tap).
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const read = app.store.collection.bind(app.store);
    const held = vi.spyOn(app.store, 'collection').mockImplementation(async () => {
      await gate;
      return read();
    });
    await act(async () => {
      await router.navigate(-1);
    });
    await waitFor(async () => expect(await types(app)).toContain('request.completed'));
    await bubbles();
    say.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Decorate' }));
    expect(say).not.toHaveBeenCalledWith('ui.decor.all', undefined);
    expect(screen.queryByText('All your things are on the island!')).toBeNull();
    await act(async () => {
      release();
      await gate;
    });
    const tray = await screen.findByTestId('decor-tray');
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.decor.pick', undefined));
    expect(say).not.toHaveBeenCalledWith('ui.decor.all', undefined);
    await waitFor(() =>
      expect(within(tray).getAllByRole('button', { name: /^Thing \d+$/ }).length).toBeGreaterThan(
        0,
      ),
    );
    held.mockRestore();
  });

  it('owed badges wait while decorate mode, opened before the plan, hides the requests (#23)', async () => {
    clockFor();
    const home = await renderHome();
    const { app, router, tick } = home;
    // A request played: decorating is open for this session.
    await playFor(home, 6 * 60_000);
    await settle();
    // Then a parent's mark (synced from another device) owes a badge.
    await app.store.append(
      'skill.override',
      { skillId: 'CNT.04', to: 'mastered' },
      { childId: CHILD_K },
    );
    const badges = async () =>
      (await app.store.events()).filter((e) => e.type === 'collection.unlocked').length;
    const owedBefore = await badges();
    // The island opens again and its plan is slow to come (the learner state is read late).
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const read = app.store.skillStates.bind(app.store);
    const held = vi.spyOn(app.store, 'skillStates').mockImplementation(async (id) => {
      await gate;
      return read(id);
    });
    const planner = vi.mocked(planIslandRequests);
    const plans = planner.mock.calls.length;
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await act(async () => {
      await router.navigate(-1);
    });
    fireEvent.click(await screen.findByTestId('decor-open'));
    await screen.findByTestId('decor-tray');
    await act(async () => {
      release();
      await gate;
    });
    await waitFor(() => expect(planner.mock.calls.length).toBeGreaterThan(plans));
    await settle();
    await settle();
    // The plan is in, but the requests stepped aside: nothing is written yet.
    expect(screen.queryByTestId('requests')).toBeNull();
    expect(await badges()).toBe(owedBefore);
    fireEvent.click(
      within(screen.getByTestId('decor-tray')).getByRole('button', { name: 'Okay!' }),
    );
    expect((await bubbles()).length).toBeGreaterThan(0);
    await waitFor(async () => expect(await badges()).toBe(owedBefore + 1));
    held.mockRestore();
  });

  it('"Okay" leaves the mode, and the requests come back', async () => {
    clockFor();
    const home = await renderHome();
    await playFor(home, 6 * 60_000);
    fireEvent.click(screen.getByRole('button', { name: 'Decorate' }));
    const tray = await screen.findByTestId('decor-tray');
    fireEvent.click(within(tray).getByRole('button', { name: 'Okay!' }));
    expect(screen.queryByTestId('decor-tray')).toBeNull();
    expect((await bubbles()).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Decorate' }).getAttribute('data-capped')).toBe(
      'false',
    );
  });
});

describe("the island's name (05 §10 step 3; #22 part 4)", () => {
  it('the first child picks one of the spoken names in the game data: island.named, and the island says welcome', async () => {
    const { app, say } = await renderHome();
    await bubbles();
    expect(screen.queryByTestId('island-name')).toBeNull();
    // The sign shows once the island is read: it has no name yet.
    fireEvent.click(await screen.findByRole('button', { name: 'Name the island' }));
    const sheet = await screen.findByTestId('name-sheet');
    const names = Array.from(sheet.querySelectorAll('[data-island-name]'));
    // The game data's names (game/island.yaml), each shown as it is said.
    expect(names.map((b) => b.textContent)).toEqual([
      'Shell Island',
      'Lantern Island',
      'Stone Island',
      'Garden Island',
      'Lighthouse Island',
      'Boat Island',
    ]);
    // The sheet is a dialog: its controls are there once it has opened.
    const okay = (await within(sheet).findByRole('button', { name: 'Okay!' })) as HTMLButtonElement;
    expect(okay.disabled).toBe(true);
    fireEvent.click(names[2] as HTMLElement);
    expect(say).toHaveBeenCalledWith('game.island.name.stone', undefined);
    expect(names[2]?.getAttribute('aria-pressed')).toBe('true');
    await act(async () => {
      fireEvent.click(okay);
    });
    await waitFor(async () => expect((await app.store.island()).name).toBe('Stone'));
    expect((await app.store.events()).at(-1)).toMatchObject({
      type: 'island.named',
      childId: CHILD_K,
      payload: { name: 'Stone' },
    });
    await vi.waitFor(() =>
      expect(say).toHaveBeenCalledWith('game.island.welcome.stone', undefined),
    );
    // The name shows beside the child's, and the sign is gone: the island is named once.
    expect((await screen.findByTestId('island-name')).textContent).toBe('Stone Island');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Name the island' })).toBeNull(),
    );
  });

  it('a sibling is welcomed to the island by name, once on a device', async () => {
    const named = async (a: AppServices) => {
      await a.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
      await a.store.append('island.named', { name: 'Garden' }, { childId: CHILD_G2 });
    };
    const first = await renderHome({ before: named });
    await vi.waitFor(() =>
      expect(first.say).toHaveBeenCalledWith('game.island.welcome.garden', undefined),
    );
    expect(screen.getByText('Welcome to Garden Island!')).toBeTruthy();
    expect(first.say).not.toHaveBeenCalledWith('ui.island.hello', undefined);
    expect(screen.getByTestId('island-name').textContent).toBe('Garden Island');
    expect(screen.queryByRole('button', { name: 'Name the island' })).toBeNull();
    cleanup();
    // The next visit on this device: the usual greeting.
    const again = await renderHome({ before: named });
    await vi.waitFor(() => expect(again.say).toHaveBeenCalledWith('ui.island.hello', undefined));
    expect(again.say).not.toHaveBeenCalledWith('game.island.welcome.garden', undefined);
  });
});

describe('the wind-down recap (06 §2; #22 part 4)', () => {
  it('shows and says what the child made and built in the session, then the goodbye', async () => {
    const { app, tick } = await renderHome();
    await bubbles();
    const phrases = vi.spyOn(app.audio, 'sayPhrases');
    const started = (await app.store.events()).find((e) => e.type === 'session.started');
    if (!started) throw new Error('no session was started');
    const sessionId = (started.payload as { sessionId: string }).sessionId;
    await act(async () => {
      await app.store.append(
        'material.produced',
        { sessionId, requestId: 'r1', workshopId: 'practice-pier', materials: { stone: 12 } },
        { childId: CHILD_K },
      );
      await app.store.append(
        'building.placed',
        { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
        { childId: CHILD_K },
      );
      await app.store.append('road.extended', { to: 1 }, { childId: CHILD_K });
    });
    tick(10 * 60_000);
    expect(await screen.findByTestId('sunset')).toBeTruthy();
    const recap = await screen.findByTestId('recap');
    // Made: the Storehouse's piles (kindergarten: a full ten-frame and one with two).
    const pile = within(recap).getByTestId('recap-made').querySelector('li[data-material="stone"]');
    expect(pile?.getAttribute('data-count')).toBe('12');
    expect(pile?.querySelectorAll('[data-pile="ten-frame"]')).toHaveLength(2);
    // Built: the home's picture and the stone laid.
    const built = within(recap).getByTestId('recap-built');
    expect(within(built).getByRole('img', { name: 'Shell Cottage' })).toBeTruthy();
    expect(built.querySelector('[data-built="road"]')?.getAttribute('data-stones')).toBe('1');
    expect(phrases).toHaveBeenCalledWith([
      { id: 'ui.winddown.made' },
      { number: 12 },
      { id: 'game.material.stone' },
      { id: 'ui.winddown.built' },
      { id: 'game.building.shell-cottage' },
      { number: 1 },
      { id: 'game.material.stone' },
      { id: 'ui.winddown.done' },
    ]);
    expect(screen.getByText('Great playing! See you next time!')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Okay!' })).toBeTruthy();
  });
});

/** One more stone in the Storehouse, and the road button showing it can be paid. */
async function a11yStone(app: AppServices) {
  await act(async () => {
    await app.store.append(
      'material.produced',
      { sessionId: 's0', requestId: 'r1', workshopId: 'practice-pier', materials: { stone: 1 } },
      { childId: CHILD_K },
    );
  });
  await waitFor(() =>
    expect(screen.getByTestId('road-next').getAttribute('data-affordable')).toBe('true'),
  );
}

describe('the first run (05 §10; Refs #26 slice 26b)', () => {
  it('a name synced from another tablet while the character is made: the boxes come next, no name sheet', async () => {
    const newcomer = async (app: AppServices) => {
      const { skipPlacement: _skip, ...rest } = profile(CHILD_K, 'K', 'Mia');
      await app.store.putProfile({ ...rest, avatarMade: undefined } as never);
    };
    const { app } = await renderHome({ before: newcomer });
    expect(await screen.findByTestId('creator')).toBeTruthy();
    // The sibling names the island on the other tablet; it syncs in while Mia dresses up.
    await app.store.ingest(
      [
        {
          id: '019c0000-0000-7000-8000-0000000026d1',
          familyId: (await app.store.allProfiles())[0]?.familyId,
          childId: CHILD_G2,
          deviceId: '019c0000-0000-7000-8000-0000000026d2',
          ts: app.store.now() - 1000,
          type: 'island.named',
          v: 1,
          payload: { name: 'Shell' },
          contentVersion: 'sync',
        },
      ],
      { source: 'backup' },
    );
    fireEvent.click(within(screen.getByTestId('creator')).getByRole('button', { name: 'Done!' }));
    expect(await screen.findByTestId('placement-invite', {}, { timeout: 10_000 })).toBeTruthy();
    expect(screen.queryByTestId('name-sheet')).toBeNull();
  });
});

describe('the home moments (#25)', () => {
  it('owed badges wait while a returning request’s card holds the requests (#23)', async () => {
    const { app, router } = await renderHome();
    await bubbles();
    await settle();
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await screen.findByText('probe');
    // Meanwhile a parent's mark (synced from another device) owes a badge.
    await app.store.append(
      'skill.override',
      { skillId: 'CNT.04', to: 'mastered' },
      { childId: CHILD_K },
    );
    // A request comes back with a moment: its card (its chunk held in this file) stands over the
    // island as it opens again and plans.
    act(() =>
      hubNow.current?.complete({
        requestId: 'r-jar',
        materials: {},
        decor: [],
        moments: Promise.resolve({
          workshopId: 'practice-pier',
          jarFilled: { places: 5, shells: 5 },
        }),
      }),
    );
    const planner = vi.mocked(planIslandRequests);
    const plans = planner.mock.calls.length;
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}`);
    });
    await waitFor(() => expect(planner.mock.calls.length).toBeGreaterThan(plans));
    await settle();
    await settle();
    const badges = (await app.store.events()).filter((e) => e.type === 'collection.unlocked');
    expect(badges).toHaveLength(0);
  });

  it('a card whose chunk is still loading waits while the child has the Storehouse open', async () => {
    const { router } = await renderHome();
    await bubbles();
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await screen.findByText('probe');
    // A request whose shell filled the jar comes back to the island.
    act(() =>
      hubNow.current?.complete({
        requestId: 'r-jar',
        materials: {},
        decor: [],
        moments: Promise.resolve({
          workshopId: 'practice-pier',
          jarFilled: { places: 5, shells: 5 },
        }),
      }),
    );
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}`);
    });
    await bubbles();
    // The card's chunk is slow; the child opens the Storehouse meanwhile.
    fireEvent.click(screen.getByRole('button', { name: 'Storehouse' }));
    const back = await screen.findByRole('button', { name: 'Close this' });
    await act(async () => {
      cardsChunk.release();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await settle();
    expect(screen.queryByTestId('jar-full-moment')).toBeNull();
    // The Storehouse closes: now the card shows.
    fireEvent.click(back);
    expect(await screen.findByTestId('jar-full-moment')).toBeTruthy();
  });
});

describe('the badge back-fill (badges.ts) waits for the requests to be on screen', () => {
  it('a sheet open when the first plan arrives holds the back-fill until it closes', async () => {
    badgeSpy.settleBadges.mockClear();
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await renderHome({
      before: async (app) => {
        const real = app.store.skillStates.bind(app.store);
        vi.spyOn(app.store, 'skillStates').mockImplementation(async (id) => {
          await gate;
          return real(id);
        });
      },
    });
    // The child opens the Storehouse before the island has planned.
    fireEvent.click(await screen.findByRole('button', { name: 'Storehouse' }));
    const back = await screen.findByRole('button', { name: 'Close this' });
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await bubbles();
    await settle();
    expect(badgeSpy.settleBadges).not.toHaveBeenCalled();
    fireEvent.click(back);
    await waitFor(() => expect(badgeSpy.settleBadges).toHaveBeenCalledTimes(1));
  });
});

describe('a look from a photo waiting for the child (#24)', () => {
  const LOOK = {
    skinTone: 's04',
    hairStyle: 'curly',
    hairColor: 'auburn',
    eyeColor: 'green',
    eyebrows: 'arched',
    glasses: 'round',
    freckles: true,
  } as const;
  const SID = '019c0000-0000-7000-8000-000000002401';
  const offer = async (app: AppServices) => {
    await app.store.append(
      'avatar.suggestion',
      { suggestionId: SID, action: 'offered', look: LOOK },
      { childId: CHILD_K },
    );
  };
  const closings = async (app: AppServices) =>
    (await app.store.eventsOfType(['avatar.suggestion']))
      .map((e) => e.payload as { action: string })
      .filter((p) => p.action !== 'offered')
      .map((p) => p.action);

  it('opens the creator on it at arrival; Done saves it as photo-suggestion and marks it used', async () => {
    const { app } = await renderHome({ before: offer });
    const creator = await screen.findByTestId('creator');
    const doll = JSON.parse(
      within(creator).getByTestId('creator-doll').getAttribute('data-look') ?? '{}',
    );
    expect(doll).toMatchObject(LOOK);
    fireEvent.click(within(creator).getByRole('button', { name: 'Done!' }));
    await waitFor(async () => expect(await closings(app)).toEqual(['used']));
    const updates = (await app.store.eventsOfType(['avatar.updated'])).map((e) => e.payload);
    expect(updates).toEqual([expect.objectContaining({ source: 'photo-suggestion' })]);
    expect((await app.store.allProfiles())[0]?.avatar).toMatchObject(LOOK);
  });

  it('leaving by Home saves nothing and marks it kept, so it does not open again', async () => {
    const { app } = await renderHome({ before: offer });
    const creator = await screen.findByTestId('creator');
    fireEvent.click(within(creator).getByRole('button', { name: 'Go home' }));
    await waitFor(async () => expect(await closings(app)).toEqual(['kept']));
    expect(await app.store.eventsOfType(['avatar.updated'])).toEqual([]);
    expect((await app.store.allProfiles())[0]?.avatar.hairStyle).toBe('short');
    expect(await screen.findByTestId('requests')).toBeTruthy();
  });

  it('a look that syncs in while the child is on the island waits for the next arrival', async () => {
    const { app } = await renderHome();
    await bubbles();
    await act(async () => {
      await offer(app);
    });
    await settle();
    await settle();
    expect(screen.queryByTestId('creator')).toBeNull();
    expect(await closings(app)).toEqual([]);
  });

  it('a look that syncs in while the child is in a workshop does not open on the way home', async () => {
    const { app, router } = await renderHome();
    await bubbles();
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await screen.findByText('probe');
    await act(async () => {
      await offer(app);
    });
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}`);
    });
    await bubbles();
    await settle();
    await settle();
    expect(screen.queryByTestId('creator')).toBeNull();
    expect(await closings(app)).toEqual([]);
  });
});
