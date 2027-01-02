// The Lighthouse pilot on the island itself (#369): why a card asks, what came back did, and the
// lamp as it is built. Its code is there, late, or cannot be loaded: the island is the same one.
import type { UnlockFacts } from '@number-island/engine/shell';
import type { PlannedRequest, Recipe } from '@number-island/shared';
import { act, configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHILD_G2, CHILD_K, fixtureContent } from '@/data/store.test-support';
import { CONSTRUCTION_MS, COUNT_STEP_MS } from '../building/clock';
import { planIslandRequests } from '../planRequests';
import { createLamp } from '.';
import {
  box,
  cards,
  clock,
  deliver,
  hubNow,
  plan,
  produce,
  renderIsland,
  settle,
  spend,
} from './island.test-support';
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

afterEach(() => {
  vi.mocked(planIslandRequests).mockReset();
  vi.mocked(createLamp).mockReset();
});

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

const stages = () =>
  [...(plan()?.querySelectorAll('[data-stage]:not([data-building])') ?? [])].map((p) =>
    p.getAttribute('data-stage'),
  );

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

  it.each([
    ['a sibling', CHILD_G2],
    ['the same child, in another request', CHILD_K],
  ])(
    'a sibling spends it all and %s makes as much again, in one sync: nothing is claimed',
    async (_who, maker) => {
      await actualLamp();
      await planMakes({ light: 4 });
      const home = await renderIsland({});
      await deliver(home, { light: 4 });
      expect(stages()).toEqual(['waiting', 'begun', 'waiting']);
      await act(async () => {
        await Promise.all([spend(home.app, { light: 4 }), produce(home.app, { light: 4 }, maker)]);
      });
      await settle();
      expect(plan()).toBeNull();
      expect(box()).not.toBeNull();
    },
  );

  it('beside a stone that was laid: it is said once the walk is over, and nobody has to press', async () => {
    await actualLamp();
    await planMakes({ stone: 4 });
    const home = await renderIsland({ light: 2 });
    await act(
      async () =>
        void (await home.app.store.append('road.extended', { to: 1 }, { childId: CHILD_K })),
    );
    await settle();
    home.said.length = 0;
    expect(await deliver(home, { stone: 4 }, { road: 1 })).toEqual(['with the plan']);
    const lines = () => home.said.filter((k) => k.startsWith('ui.'));
    expect(lines()).toEqual([]);
    await act(async () => clock.current.advance(COUNT_STEP_MS));
    await settle();
    expect(lines()).toEqual([MADE, MORE]);
    await act(async () => clock.current.advance(COUNT_STEP_MS * 4));
    await settle();
    expect(lines()).toEqual([MADE, MORE]);
  });

  it('a sibling spends while the goods are named: what follows says how it is now', async () => {
    await actualLamp();
    await planMakes({ stone: 4 });
    const home = await renderIsland({ stone: 6, light: 10, plank: 10 });
    await act(
      async () =>
        void (await home.app.store.append('road.extended', { to: 1 }, { childId: CHILD_K })),
    );
    await settle();
    await deliver(home, { stone: 4 }, { road: 1 });
    expect(stages()).toEqual(['here', 'here', 'here']);
    // The goods' line is held open.
    home.said.length = 0;
    let end = () => {};
    vi.mocked(home.app.audio.say).mockImplementation((key) => {
      home.said.push(key);
      return key === MADE
        ? new Promise<void>((done) => {
            end = done;
          })
        : Promise.resolve();
    });
    await act(async () => clock.current.advance(COUNT_STEP_MS));
    await settle();
    const lines = () => home.said.filter((k) => k.startsWith('ui.'));
    expect(lines()).toEqual([MADE]);
    await act(async () => void (await spend(home.app, { light: 2 })));
    await settle();
    expect(stages()).toEqual(['here', 'begun', 'here']);
    await act(async () => end());
    await settle();
    expect(lines()).toEqual([MADE, MORE]);
  });

  it('ready only once the island is gone: the next one has the plan at once, and says it', async () => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland({ stone: 10 });
    await settle();
    await act(async () => {
      await home.router.navigate(`/play/${CHILD_K}/probe`);
    });
    await screen.findByText('probe');
    const hub = hubNow.current;
    await act(async () => void (await home.router.navigate('/')));
    await act(async () => void (await produce(home.app, { light: 4 }, CHILD_K, 'gone')));
    const lighthouse = await hub?.lamp.current?.delivered('gone', { light: 4 });
    act(() => hub?.complete({ requestId: 'gone', materials: { light: 4 }, decor: [], lighthouse }));
    home.said.length = 0;
    const seen: string[] = [];
    const look = new MutationObserver(() => {
      const now = box() ? (plan() ? 'with the plan' : 'without') : null;
      if (now && seen.at(-1) !== now) seen.push(now);
    });
    look.observe(document.body, { childList: true, subtree: true, attributes: true });
    await home.app.session.start(CHILD_K);
    await act(async () => void (await home.router.navigate(`/play/${CHILD_K}`)));
    await screen.findByTestId('requests');
    await settle();
    look.disconnect();
    expect(seen).toEqual(['with the plan']);
    expect(home.said.filter((k) => [MADE, MORE].includes(k))).toEqual([MADE, MORE]);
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

  it('a request ends all the same when the island or the Storehouse cannot be read', async () => {
    const actual = await vi.importActual<typeof import('.')>('.');
    const closed = () => Promise.reject(new Error('closed'));
    const facts = { skillAtLeast: () => true } as unknown as UnlockFacts;
    const { gameData } = fixtureContent();
    const store = { island: closed, inventory: closed };
    const lamp = actual.createLamp(store, gameData, async () => facts);
    expect(await lamp.delivered('r1', { light: 4 })).toBeNull();
  });

  it('the menu shows all the same when the children cannot be read', async () => {
    const actual = await vi.importActual<typeof import('.')>('.');
    vi.mocked(createLamp).mockImplementation((store, gameData) =>
      actual.createLamp(store, gameData, () => Promise.reject(new Error('closed'))),
    );
    await planMakes({ light: 4 });
    await renderIsland({ stone: 10 });
    for (const words of cards()) expect(words).toContain('Can you help me make some things?');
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
  type Home = Awaited<ReturnType<typeof renderIsland>>;
  const build = async (home: Home) => {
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
    act(() => clock.current.advance(HAMMER_MS + CONSTRUCTION_MS));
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
    act(() => clock.current.advance(HAMMER_MS));
    expect(
      [...(lamp()?.querySelectorAll('[data-badge]') ?? [])].map((b) =>
        b.getAttribute('data-badge'),
      ),
    ).toEqual([CHILD_G2]);
    await settle();
    act(() => clock.current.advance(CONSTRUCTION_MS));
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
    act(() => clock.current.advance(HAMMER_MS));
    expect(lamp()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Go on' }));
    expect(lamp()).toBeNull();
    act(() => clock.current.advance(CONSTRUCTION_MS));
    await settle();
    expect(lamp()).toBeNull();
    expect(home.said.filter((k) => k === UP).length).toBeLessThanOrEqual(1);
    expect(home.said).toContain('ui.build.done');
  });

  it.each([
    ['skipped', () => void fireEvent.click(screen.getByRole('button', { name: 'Go on' }))],
    ['left', (home: Home) => home.router.navigate('/')],
  ])('%s in the last moment of the step: its words end with the picture', async (_how, go) => {
    await actualLamp();
    await planMakes({ light: 4 });
    const home = await renderIsland(everything);
    await build(home);
    // A line that is still being said when the step is about to end.
    vi.mocked(home.app.audio.say).mockImplementation((key) => {
      home.said.push(key);
      return key === UP ? new Promise<void>(() => {}) : Promise.resolve();
    });
    act(() => clock.current.advance(HAMMER_MS));
    await settle();
    expect(home.said).toContain(UP);
    act(() => clock.current.advance(CONSTRUCTION_MS - HAMMER_MS - 50));
    expect(lamp()).not.toBeNull();
    const cancel = vi.spyOn(home.app.audio, 'cancelSpeech');
    await act(async () => void (await go(home)));
    expect(lamp()).toBeNull();
    expect(cancel).toHaveBeenCalled();
  });

  it('without its code the step is the one before the pilot', async () => {
    vi.mocked(createLamp).mockImplementation(() => {
      throw new Error('no such chunk');
    });
    await planMakes({ light: 4 });
    const home = await renderIsland(everything);
    await build(home);
    act(() => clock.current.advance(HAMMER_MS));
    expect(screen.queryByTestId('construction')).not.toBeNull();
    expect(lamp()).toBeNull();
    act(() => clock.current.advance(CONSTRUCTION_MS));
    await settle();
    expect(home.said).not.toContain(UP);
    expect(home.said).toContain('ui.build.done');
  });
});
