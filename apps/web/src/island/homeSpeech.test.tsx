// The island home does not interrupt itself (06 §5; Refs #36): what it starts saying by itself on
// arrival (the guide's line, a moment card's lines, the home treats, a finished build, a newcomer's
// hello) is said to its end, one after the other; the child's own tap still cuts; a line whose
// reason has gone is dropped, never said later. The real home and the real audio manager, its
// voice a fake whose lines last as long as their clips do; the test owns the clock.

import './island.test-support';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FESTIVAL_ITEMS } from '@number-island/engine/shell';
import { createAudioManager } from '@number-island/ui';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import type { SessionTimers } from '@/app/session/SessionController';
import { CHILD_K, profile } from '@/data/store.test-support';
import { buildClock, CONSTRUCTION_MS, manualClock } from './building/clock';
import { ChildHomePage } from './ChildHomePage';
import { type Hub, useHub } from './hub';
import { PlayLayout } from './PlayLayout';

vi.setConfig({ testTimeout: 60_000 });

/** How long each line lasts: its recorded clip's length, or 1.5 s for a line with none. */
const clips = (
  JSON.parse(readFileSync(resolve(__dirname, '../../public/audio/manifest.json'), 'utf8')) as {
    clips: Record<string, { durationMs: number }>;
  }
).clips;
const lengthOf = (key: string | undefined) => clips[`${key}#0`]?.durationMs ?? 1500;

// The home's lazy chunks load on real time, which the tests' clock does not wait for.
beforeAll(async () => {
  await Promise.all([
    import('./moments/MomentCards'),
    import('./treats/HomeTreats'),
    import('@/festival/FestivalLead'),
  ]);
});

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

const hubNow: { current: Hub | null } = { current: null };
function HubProbe() {
  hubNow.current = useHub();
  return <p>probe</p>;
}

interface Said {
  key: string;
  end: 'done' | 'cancelled' | null;
}

/** The running test's spoken lines, for a failure's message. */
let saidNow: () => string[] = () => [];
/** Real (unfaked) macrotask: the local database and lazy chunks run on it. */
const realTick = () => new Promise((resolve) => setImmediate(resolve));
/** Moves the test's clock by `ms`, letting the database and chunks run along the way. */
async function run(ms: number) {
  for (let t = 0; t < ms; t += 20) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
      await realTick();
    });
  }
}
/** Moves the clock until `ok()` holds (at most `ms`). */
async function until(ok: () => boolean, ms = 20_000) {
  for (let t = 0; t < ms && !ok(); t += 20) await run(20);
  const shown = [...document.querySelectorAll('[data-testid]')].map((e) =>
    e.getAttribute('data-testid'),
  );
  expect(ok(), `said so far: ${saidNow().join(', ')}; shown: ${shown.join(' ')}`).toBe(true);
}

async function arrive(before: (app: AppServices) => Promise<void> = async () => {}) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const log: Said[] = [];
  const byId = new Map<number, Said>();
  let starting: string | undefined;
  const device = testDevice();
  restore = device.enableLiveQueries();
  const timers: SessionTimers = { setInterval: () => 0, clearInterval: () => {} };
  const app = await device.boot({
    session: { timers, visibility: { visible: () => true, subscribe: () => () => {} } },
    createAudio: (content) => {
      const manager = createAudioManager({
        narration: content.narration,
        manifest: null,
        createContext: () => null,
        warn: () => {},
        speech: {
          available: true,
          speak: () => {
            let end = () => {};
            const done = new Promise<void>((r) => {
              end = r;
            });
            const t = setTimeout(end, lengthOf(starting));
            return {
              done,
              cancel: () => {
                clearTimeout(t);
                end();
              },
            };
          },
          cancel: () => {},
          prime: () => {},
        },
      });
      manager.subscribe((e) => {
        if (e.type === 'line-start') {
          starting = e.key ?? e.text;
          const s: Said = { key: starting, end: null };
          log.push(s);
          byId.set(e.lineId, s);
        } else if (e.type === 'line-end') {
          const s = byId.get(e.lineId);
          if (s) s.end = e.reason;
        }
      });
      return manager;
    },
  });
  booted.push(app);
  await app.audio.unlock();
  await app.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await before(app);
  await app.session.start(CHILD_K);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'probe', Component: HubProbe },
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
  /** Every line said so far, in the order it started, with how it ended. */
  const said = () => log.map((s) => `${s.key}:${s.end ?? 'saying'}`);
  saidNow = said;
  const quiet = () => log.length > 0 && log.every((s) => s.end !== null);
  return { app, router, log, said, quiet };
}

/** The island, planned and quiet (the guide's line said). */
const planned = () => screen.queryByTestId('requests') !== null;

/** Leaves for a request and comes back with `moments` (what the request brought). */
async function backFromRequest(
  router: Awaited<ReturnType<typeof arrive>>['router'],
  moments: Record<string, unknown>,
) {
  await act(async () => {
    await router.navigate(`/play/${CHILD_K}/probe`);
  });
  await until(() => screen.queryByText('probe') !== null);
  act(() =>
    hubNow.current?.complete({
      requestId: `r-${Math.random()}`,
      materials: {},
      decor: [],
      moments: Promise.resolve({ workshopId: 'practice-pier', ...moments }),
    }),
  );
  await act(async () => {
    await router.navigate(`/play/${CHILD_K}`);
  });
}

const festivalDone = async (app: AppServices) => {
  const first = app.content.store.gameData.festivals[0];
  if (!first) throw new Error('the game data has festivals');
  const festivalId = first.id;
  await app.store.append(
    'festival.started',
    { festivalId, kind: first.kind, occurrence: 1 },
    { childId: CHILD_K },
  );
  for (let k = 0; k < FESTIVAL_ITEMS; k++)
    await app.store.append(
      'festival.item',
      { festivalId, occurrence: 1, itemId: `here:${k}` },
      { childId: CHILD_K },
    );
  await app.store.append(
    'festival.completed',
    { festivalId, rewardDecor: [], occurrence: 1 },
    { childId: CHILD_K },
  );
};

describe('the island home says what it starts by itself to its end, one line after another', () => {
  it('a welcome to the island named meanwhile, and a mastery card: every line to its end', async () => {
    const { app, router, said, log } = await arrive();
    await until(planned);
    await run(4000);
    const before = log.length;
    // Named on another tablet while this child was in a request: welcomed to it on coming back.
    await app.store.append('island.named', { name: 'Shell' }, { childId: CHILD_K });
    await backFromRequest(router, { mastered: ['CNT.04'] });
    await until(() => log.slice(before).length >= 3 && log.every((s) => s.end), 30_000);
    await run(2000);
    expect(said().slice(before)).toEqual([
      'ui.mastery.got:done',
      'ui.mastery.badge:done',
      'game.island.welcome.shell:done',
    ]);
  });

  it('a card that goes by itself stays until its own lines are said (5.3 s here), then goes', async () => {
    const { router, said, log } = await arrive();
    await until(planned);
    await run(4000);
    const before = log.length;
    await backFromRequest(router, { mastered: ['CNT.04'] });
    await until(() => said().includes('ui.mastery.got:saying'));
    // Past its 4 s, its second line still being said: the card is still there.
    await run(4500);
    expect(said().slice(before)).toEqual(['ui.mastery.got:done', 'ui.mastery.badge:saying']);
    expect(screen.queryByTestId('mastery-moment')).not.toBeNull();
    await until(() => said().includes('ui.mastery.badge:done'));
    await until(() => screen.queryByTestId('mastery-moment') === null, 1000);
  });

  it.each([
    ['the full jar', { jarFilled: { places: 5, shells: 5 } }, ['ui.jar.full']],
    ['a mastery badge', { mastered: ['CNT.04'] }, ['ui.mastery.got', 'ui.mastery.badge']],
  ])(
    'back from a request with %s: the card’s lines to their end, then the guide’s greeting',
    async (_, moments, card) => {
      const { router, said, log } = await arrive();
      await until(planned);
      await run(4000);
      const before = log.length;
      await backFromRequest(router, moments);
      await until(() => log.slice(before).length >= 1 + card.length && log.every((s) => s.end));
      await run(1000);
      expect(said().slice(before)).toEqual([
        ...card.map((k) => `${k}:done`),
        'ui.island.hello:done',
      ]);
    },
  );

  it('two cards after one request: each card’s lines to their end, one card after the other', async () => {
    const { router, said, log } = await arrive();
    await until(planned);
    await run(4000);
    const before = log.length;
    await backFromRequest(router, {
      mastered: ['CNT.04'],
      jarFilled: { places: 5, shells: 5 },
    });
    await until(() => log.slice(before).length >= 4 && log.every((s) => s.end), 30_000);
    await run(1000);
    expect(said().slice(before)).toEqual([
      'ui.mastery.got:done',
      'ui.mastery.badge:done',
      'ui.jar.full:done',
      'ui.island.hello:done',
    ]);
  });

  it('the end of the weekly event (shown once) and a waiting gift: the card’s lines, then the greeting and the gift’s', async () => {
    const { said, log } = await arrive(async (app) => {
      await festivalDone(app);
      await app.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: CHILD_K, decorId: null, message: null },
        { childId: null },
      );
    });
    await until(() => log.length >= 4 && log.every((s) => s.end), 30_000);
    await run(4000);
    const [done, reward, ...then] = said();
    expect([done, reward]).toEqual(['ui.festival.done:done', 'ui.festival.reward:done']);
    // Then the guide's greeting and the gift's line, one after the other, each to its end.
    expect(then.sort()).toEqual(['ui.gift.here:done', 'ui.island.hello:done']);
  });

  it('a finished build, then the newcomer it brought: “We did it!” to its end, then the hello', async () => {
    const { log, said, finishBuild } = await building();
    const before = log.length;
    finishBuild();
    await until(() => screen.queryByTestId('arrival') !== null);
    await until(() => log.slice(before).length >= 2 && log.every((s) => s.end));
    await run(1000);
    const after = said().slice(before);
    expect(after).toHaveLength(2);
    expect(after[0]).toBe('ui.build.done:done');
    expect(after[1]).toMatch(/^res\..*\.hello:done$/);
  });
});

/** A cottage built from the sheet, its construction step under way on a clock the test moves. */
async function building() {
  const clock = manualClock();
  const real = buildClock.current;
  buildClock.current = clock;
  const home = await arrive(async (app) => {
    await app.store.append(
      'material.produced',
      {
        sessionId: 's0',
        requestId: 'r0',
        workshopId: 'practice-pier',
        materials: { stone: 5, light: 3 },
      },
      { childId: CHILD_K },
    );
  });
  // After `arrive`, which sets its own restore: the real clock comes back after the test.
  const prev = restore;
  restore = () => {
    buildClock.current = real;
    prev();
  };
  await until(planned);
  await run(4000);
  const open = screen.getByRole('button', { name: 'Build' }) as HTMLButtonElement;
  await until(() => !open.disabled);
  fireEvent.click(open);
  await until(() => screen.queryByTestId('build-sheet')?.closest('dialog')?.open === true);
  const sheet = screen.getByTestId('build-sheet');
  let card = sheet.querySelector<HTMLElement>('[data-card="shell-cottage"]');
  while (!card) {
    fireEvent.click(screen.getByTestId('build-next'));
    card = sheet.querySelector<HTMLElement>('[data-card="shell-cottage"]');
  }
  fireEvent.click(within(card).getByRole('button', { name: 'Build it' }));
  await until(() => screen.queryByTestId('plot-targets') !== null);
  const [plot] = within(screen.getByTestId('plot-targets')).getAllByRole('button');
  fireEvent.click(plot as HTMLElement);
  await until(() => screen.queryByTestId('construction') !== null);
  await run(3000);
  return { ...home, finishBuild: () => act(() => clock.advance(CONSTRUCTION_MS)) };
}

describe('the child’s own tap still cuts; a line whose reason has gone is never said', () => {
  it('a tap on the card closes it and stops its line; the rest of it is never said', async () => {
    const { router, said, log } = await arrive();
    await until(planned);
    await run(4000);
    const before = log.length;
    await backFromRequest(router, { mastered: ['CNT.04'] });
    await until(() => said().includes('ui.mastery.got:saying'));
    fireEvent.click(screen.getByTestId('mastery-moment'));
    await run(8000);
    // The greeting owed to this visit follows; the badge line never comes.
    expect(said().slice(before)).toEqual(['ui.mastery.got:cancelled', 'ui.island.hello:done']);
  });

  it('a card closed by a tap before its turn came says nothing, later or ever', async () => {
    const { log, said, finishBuild } = await building();
    const before = log.length;
    finishBuild();
    await until(() => said().includes('ui.build.done:saying'));
    // "We did it!" is being said: the newcomer's card shows, its hello waits. The child closes it.
    expect(screen.queryByTestId('arrival')).not.toBeNull();
    expect(said().slice(before)).toEqual(['ui.build.done:saying']);
    fireEvent.click(screen.getByTestId('arrival'));
    await run(8000);
    expect(said().slice(before)).toEqual(['ui.build.done:done']);
  });

  it('closed by a tap during its tuck, as “We did it!” ends: the hello never starts', async () => {
    const { log, said, finishBuild } = await building();
    // With motion the card tucks away for 450 ms before it goes (jsdom has no animate). Set after
    // `building()`, whose `arrive()` replaces the restore chain.
    const proto = HTMLElement.prototype as { animate?: unknown };
    const animate = vi.fn(() => ({}));
    proto.animate = animate;
    const prev = restore;
    restore = () => {
      delete proto.animate;
      prev();
    };
    const before = log.length;
    finishBuild();
    await until(() => said().includes('ui.build.done:saying'));
    // "We did it!" (0.9 s) ends while the card is still tucking away.
    await run(700);
    fireEvent.click(screen.getByTestId('arrival'));
    expect(animate).toHaveBeenCalled();
    await run(8000);
    expect(said().slice(before)).toEqual(['ui.build.done:done']);
  });

  it('a gift opened while the guide speaks: the guide ends, then the gift’s line', async () => {
    const { router, said, log } = await arrive(async (app) => {
      await app.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: CHILD_K, decorId: null, message: null },
        { childId: null },
      );
    });
    await until(planned);
    await run(6000);
    const before = log.length;
    await backFromRequest(router, { mastered: ['CNT.04'] });
    // The mastery card's lines, then the guide's greeting: the child opens the gift at once.
    await until(() => said().includes('ui.island.hello:saying'), 30_000);
    fireEvent.click(screen.getByTestId('gift-parcel'));
    await until(() => said().includes('ui.gift.from-home:done'), 20_000);
    const after = said().slice(before);
    expect(after.filter((l) => !l.endsWith(':done'))).toEqual([]);
    expect(after.indexOf('ui.island.hello:done')).toBeLessThan(
      after.indexOf('ui.gift.from-home:done'),
    );
  });

  it('a gift’s message replayed while it waits for its turn is said once, then the decoration line', async () => {
    const { router, said, log } = await arrive(async (app) => {
      await app.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: CHILD_K, decorId: 'star-balloon', message: 'Proud of you!' },
        { childId: null },
      );
    });
    await until(planned);
    await run(6000);
    const before = log.length;
    await backFromRequest(router, { mastered: ['CNT.04'] });
    await until(() => said().includes('ui.island.hello:saying'), 30_000);
    fireEvent.click(screen.getByTestId('gift-parcel'));
    // Opened while the guide still speaks: the message waits; the child taps it to hear it now.
    await until(() => screen.queryByTestId('gift-message-text') !== null, 5000);
    expect(said().at(-1)).toBe('ui.island.hello:saying');
    fireEvent.click(within(screen.getByTestId('gift-message-text')).getByRole('button'));
    await until(() => said().some((l) => /^ui\.gift\.placed/.test(l) && l.endsWith(':done')));
    const after = said().slice(before);
    expect(after.filter((l) => l.startsWith('Proud of you!'))).toEqual(['Proud of you!:done']);
    expect(after.slice(-2)).toEqual([
      'Proud of you!:done',
      expect.stringMatching(/^ui\.gift\.placed(-later)?:done$/),
    ]);
  });

  it('“We did it!” waiting for its turn is not said once the child has left the island', async () => {
    const { router, log, said, finishBuild } = await building();
    // The child hears the guide again (a tap): the build's line will wait for it.
    fireEvent.click(
      within(screen.getByTestId('child-home')).getAllByRole('button', {
        name: /again/i,
      })[0] as HTMLElement,
    );
    await until(() => said().at(-1)?.endsWith(':saying') === true);
    const before = log.length;
    finishBuild();
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await run(8000);
    expect(
      said()
        .slice(before)
        .filter((l) => l.startsWith('ui.build.done')),
    ).toEqual([]);
  });

  it('leaving the island while a card speaks: its line stops, and nothing waiting follows', async () => {
    const { router, said, log } = await arrive();
    await until(planned);
    await run(4000);
    const before = log.length;
    await backFromRequest(router, { jarFilled: { places: 5, shells: 5 } });
    await until(() => said().includes('ui.jar.full:saying'));
    await act(async () => {
      await router.navigate(`/play/${CHILD_K}/probe`);
    });
    await run(8000);
    expect(said().slice(before)).toEqual(['ui.jar.full:cancelled']);
  });

  it('a speaker the child taps cuts what is being said, at once', async () => {
    const { said, log } = await arrive();
    await until(() => log.length > 0);
    fireEvent.click(
      within(screen.getByTestId('child-home')).getAllByRole('button', {
        name: /again/i,
      })[0] as HTMLElement,
    );
    await run(4000);
    expect(said().slice(0, 2)).toEqual(['ui.island.hello:cancelled', 'ui.island.hello:done']);
  });
});
