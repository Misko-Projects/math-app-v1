import type { ChildId } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_K, profile } from '@/data/store.test-support';
import { type HomeMoment, useHomeMoments } from '../homeMoments';
import HomeTreats, { readingMs } from './HomeTreats';

// The parcel and the chest on the home (#25 slice 4): opening writes `gift.opened` before the card
// can close, the message is said once with the device voice, the card closes by the X, Escape or a
// tap outside, and a reached milestone opens its chest once.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
});

let session = 0;
const nextSession = () => {
  session += 1;
  return `s${session}`;
};
function Harness({ app }: { app: AppServices }) {
  const [island, setIsland] = useState<Awaited<ReturnType<AppServices['store']['island']>> | null>(
    null,
  );
  const moments = useHomeMoments(true, null, () => true);
  const [sessionId] = useState(nextSession);
  const [, force] = useState(0);
  if (!island) void app.store.island().then(setIsland);
  (globalThis as { __refresh?: () => void }).__refresh = () => {
    void app.store.island().then((i) => {
      setIsland(i);
      force((n) => n + 1);
    });
  };
  if (!island) return null;
  return (
    <>
      <button type="button" data-testid="decor-open">
        decorate
      </button>
      <HomeTreats
        childId={CHILD_K as ChildId}
        guide={undefined}
        sessionId={sessionId}
        island={island}
        free
        current={moments.current as HomeMoment | null}
        addMoment={moments.add}
        closeMoment={moments.close}
        settleKey="open"
        canDecorate={() => decorating.open}
      />
    </>
  );
}

/** What the Decorate button's check answers in these tests (`Decorate.canOpen`). */
const decorating = { open: true };

async function renderHome(seed: (app: AppServices) => Promise<unknown>) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Ada'), createdAt: 1 });
  await seed(app);
  render(
    <AppProviders services={app}>
      <Harness app={app} />
    </AppProviders>,
  );
  return app;
}

const refresh = () =>
  act(async () => {
    (globalThis as { __refresh?: () => void }).__refresh?.();
  });

describe('<HomeTreats> the parcel', () => {
  it('opens once: the write comes first, the message is said once, Escape closes, focus goes home', async () => {
    const app = await renderHome((a) =>
      a.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: null, decorId: 'star-balloon', message: 'Proud of you!' },
        { childId: null },
      ),
    );
    const sayText = vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const parcel = await screen.findByTestId('gift-parcel');
    fireEvent.click(parcel);
    fireEvent.click(parcel);
    const card = await screen.findByTestId('gift-card');
    await waitFor(() => expect(card.dataset.saved).toBe('true'));
    await waitFor(() => expect(card.dataset.open).toBe('true'));
    await waitFor(() => expect(sayText).toHaveBeenCalledWith('Proud of you!'));
    expect(screen.getByTestId('gift-message-text').textContent).toContain('Proud of you!');
    expect(await app.store.eventsOfType(['gift.opened'])).toHaveLength(1);
    expect((await app.store.collection()).decorOwned['star-balloon']).toBe(1);
    fireEvent(card, new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByTestId('gift-card')).toBeNull());
    expect(sayText).toHaveBeenCalledTimes(1);
    await refresh();
    await waitFor(() => expect(screen.queryByTestId('gift-parcel')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-testid')).toBe('decor-open'),
    );
  });

  it('a card gone while it unwraps leaves no timer behind (#236)', async () => {
    const app = await renderHome((a) =>
      a.store.append(
        'gift.left',
        { giftId: 'g9', toChildId: CHILD_K, decorId: null, message: null },
        { childId: null },
      ),
    );
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    const set = vi.spyOn(window, 'setTimeout');
    const clear = vi.spyOn(window, 'clearTimeout');
    try {
      fireEvent.click(await screen.findByTestId('gift-parcel'));
      await screen.findByTestId('gift-card');
      // The unwrapping's timer (700 ms, motion not reduced here).
      const at = set.mock.calls.findIndex(([, ms]) => ms === 700);
      expect(at).toBeGreaterThanOrEqual(0);
      const unwrap = set.mock.results[at]?.value;
      cleanup();
      expect(clear).toHaveBeenCalledWith(unwrap);
    } finally {
      set.mockRestore();
      clear.mockRestore();
    }
  });

  it('the X and a tap outside close it only once it is saved', async () => {
    const app = await renderHome((a) =>
      a.store.append(
        'gift.left',
        { giftId: 'g2', toChildId: CHILD_K, decorId: null, message: null },
        { childId: null },
      ),
    );
    const say = vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    fireEvent.click(await screen.findByTestId('gift-parcel'));
    const card = await screen.findByTestId('gift-card');
    await waitFor(() => expect(card.dataset.saved).toBe('true'));
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.gift.from-home'));
    fireEvent.click(card);
    await waitFor(() => expect(screen.queryByTestId('gift-card')).toBeNull());
    expect(await app.store.eventsOfType(['gift.opened'])).toHaveLength(1);
  });

  it.each([
    [true, 'ui.gift.placed', 'ui.gift.placed-later'],
    [false, 'ui.gift.placed-later', 'ui.gift.placed'],
  ])(
    'a gift with a piece: decorating open %s says %s, never %s (#25 slice 5)',
    async (open, said, never) => {
      decorating.open = open;
      try {
        const app = await renderHome((a) =>
          a.store.append(
            'gift.left',
            { giftId: `gp-${open}`, toChildId: CHILD_K, decorId: 'star-balloon', message: null },
            { childId: null },
          ),
        );
        const say = vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
        fireEvent.click(await screen.findByTestId('gift-parcel'));
        await waitFor(() => expect(say).toHaveBeenCalledWith(said));
        expect(say).not.toHaveBeenCalledWith(never);
      } finally {
        decorating.open = true;
      }
    },
  );
});

describe('<HomeTreats> the guide’s lines', () => {
  it('the parcel’s line once per visit, and the chest’s line never while a card shows', async () => {
    const app = await renderHome(async (a) => {
      await a.store.append(
        'gift.left',
        { giftId: 'g3', toChildId: null, decorId: null, message: 'Hello!' },
        { childId: null },
      );
      await a.store.append(
        'milestone.defined',
        { milestoneId: 'm9', label: 'Zoo', trigger: { building: 'lighthouse' } },
        { childId: null },
      );
    });
    const say = vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.gift.here'));
    fireEvent.click(await screen.findByTestId('gift-parcel'));
    const card = await screen.findByTestId('gift-card');
    await waitFor(() => expect(card.dataset.open).toBe('true'));
    await refresh();
    expect(say).not.toHaveBeenCalledWith('ui.milestone.closed');
    fireEvent.click(screen.getByTestId('gift-card-close'));
    await waitFor(() => expect(screen.queryByTestId('gift-card')).toBeNull());
    await waitFor(() => expect(say).toHaveBeenCalledWith('ui.milestone.closed'));
    expect(say.mock.calls.filter(([k]) => k === 'ui.gift.here')).toHaveLength(1);
  });
});

describe('<HomeTreats> the chest', () => {
  it('a tap tells when it opens and the treat; once reached, its card shows once', async () => {
    const app = await renderHome(async (a) => {
      await a.store.append(
        'milestone.defined',
        { milestoneId: 'm1', label: 'Pancake breakfast', trigger: { building: 'shell-cottage' } },
        { childId: null },
      );
    });
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    const sayText = vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    fireEvent.click(await screen.findByTestId('milestone-chest'));
    const words = await screen.findByTestId('milestone-words');
    expect(words.textContent).toContain('Pancake breakfast');
    await waitFor(() => expect(sayText).toHaveBeenCalledWith('Pancake breakfast'));

    await app.store.append('milestone.reached', { milestoneId: 'm1' }, { childId: null });
    await refresh();
    const card = await screen.findByTestId('milestone-card');
    expect(screen.getByTestId('milestone-card-words').textContent).toContain('Pancake breakfast');
    expect(screen.queryByTestId('milestone-chest')).toBeNull();
    fireEvent.click(screen.getByTestId('milestone-card-close'));
    await waitFor(() => expect(screen.queryByTestId('milestone-card')).toBeNull());
    expect(card.isConnected).toBe(false);
    expect(JSON.parse(localStorage.getItem(`ni.milestoneSeen.${CHILD_K}`) ?? '[]')).toEqual(['m1']);
  });
});

describe('<HomeTreats> round 1 review fixes', () => {
  it('the chest says the building by the same name it shows', async () => {
    const app = await renderHome((a) =>
      a.store.append(
        'milestone.defined',
        { milestoneId: 'm1', label: 'Picnic', trigger: { building: 'shell-cottage' } },
        { childId: null },
      ),
    );
    const say = vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    fireEvent.click(await screen.findByTestId('milestone-chest'));
    const words = (await screen.findByTestId('milestone-words')).textContent ?? '';
    await waitFor(() =>
      expect(say).toHaveBeenCalledWith('ui.milestone.when-built', expect.anything()),
    );
    const vars = say.mock.calls.find(([k]) => k === 'ui.milestone.when-built')?.[1] as {
      building: string;
    };
    expect(vars.building).not.toBe('shell-cottage');
    // The name alone, not the whole sentence said again inside itself.
    expect(vars.building).not.toMatch(/opens/i);
    expect(words).toContain(vars.building);
  });

  it('a milestone synced in while the home stays open opens when its building already stands', async () => {
    const app = await renderHome(async (a) => {
      await a.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: null, decorId: null, message: 'Hi' },
        { childId: null },
      );
      await a.store.append(
        'building.placed',
        { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
        { childId: CHILD_K as ChildId },
      );
    });
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    await screen.findByTestId('gift-parcel');
    // The definition arrives by sync: the settle key ("open") does not change.
    await app.store.append(
      'milestone.defined',
      { milestoneId: 'm1', label: 'Picnic', trigger: { building: 'shell-cottage' } },
      { childId: null },
    );
    await refresh();
    await waitFor(async () =>
      expect(await app.store.eventsOfType(['milestone.reached'])).toHaveLength(1),
    );
  });

  it('a sync page that brings a sibling’s learning settles a skill milestone before the run ends', async () => {
    const app = await renderHome(async (a) => {
      await a.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: null, decorId: null, message: 'Hi' },
        { childId: null },
      );
      await a.store.append(
        'milestone.defined',
        { milestoneId: 'm1', label: 'Zoo', trigger: { skill: 'ADD.02', atLeast: 'mastered' } },
        { childId: null },
      );
    });
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    await screen.findByTestId('gift-parcel');
    // A page applies the learning and moves the cursor; the run is cut off before lastSyncAt.
    await app.store.append('skill.override', { skillId: 'ADD.02', to: 'mastered' } as never, {
      childId: CHILD_K as ChildId,
    });
    await refresh();
    expect(await app.store.eventsOfType(['milestone.reached'])).toHaveLength(0);
    await act(async () => {
      await app.store.updateSyncState({ cursor: 'page-1' });
    });
    await waitFor(async () =>
      expect(await app.store.eventsOfType(['milestone.reached'])).toHaveLength(1),
    );
  });

  it('a parcel whose opening failed can be tapped again', async () => {
    const app = await renderHome((a) =>
      a.store.append(
        'gift.left',
        { giftId: 'g1', toChildId: null, decorId: null, message: 'Hi' },
        { childId: null },
      ),
    );
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const batch = vi.spyOn(app.store, 'appendBatch').mockRejectedValueOnce(new Error('disk full'));
    fireEvent.click(await screen.findByTestId('gift-parcel'));
    await waitFor(() => expect(screen.getByTestId('gift-card').dataset.saved).toBe('true'));
    fireEvent.click(screen.getByTestId('gift-card-close'));
    await waitFor(() => expect(screen.queryByTestId('gift-card')).toBeNull());
    fireEvent.click(await screen.findByTestId('gift-parcel'));
    await screen.findByTestId('gift-card');
    await waitFor(() => expect(batch).toHaveBeenCalledTimes(2));
  });

  it('a chest card removed while speaking says no more and closes nothing later', async () => {
    const app = await renderHome(async (a) => {
      await a.store.append(
        'milestone.defined',
        { milestoneId: 'm1', label: 'Pancakes', trigger: { building: 'shell-cottage' } },
        { childId: null },
      );
      await a.store.append('milestone.reached', { milestoneId: 'm1' }, { childId: null });
    });
    let opened = () => {};
    vi.spyOn(app.audio, 'say').mockImplementation(((key: string) =>
      key === 'ui.milestone.open'
        ? new Promise<void>((r) => {
            opened = r;
          })
        : Promise.resolve()) as never);
    const sayText = vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const stop = vi.spyOn(app.audio, 'stop');
    await screen.findByTestId('milestone-card');
    await app.store.append('milestone.removed', { milestoneId: 'm1' }, { childId: null });
    await refresh();
    await waitFor(() => expect(screen.queryByTestId('milestone-card')).toBeNull());
    expect(stop).toHaveBeenCalled();
    await act(async () => opened());
    expect(sayText).not.toHaveBeenCalledWith('Pancakes');
  });
});

describe('<HomeTreats> look fixes before merge', () => {
  const chestSeed = (a: AppServices) =>
    a.store.append(
      'milestone.defined',
      { milestoneId: 'm1', label: 'Picnic', trigger: { building: 'shell-cottage' } },
      { childId: null },
    );

  // Only the component's own timers and clock are faked, from the tap on: the store's stay real.
  const fakeClock = () =>
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  afterEach(() => vi.useRealTimers());
  const flush = () => act(async () => {});
  const advance = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

  it('reading time is 8 s, or 400 ms a word if longer, at most 20 s', () => {
    expect(readingMs('Picnic.')).toBe(8_000);
    expect(readingMs(Array(30).fill('word').join(' '))).toBe(12_000);
    expect(readingMs(Array(80).fill('word').join(' '))).toBe(20_000);
  });

  it('with no usable voice (the lines end at once) the chest’s words stay their reading time', async () => {
    const app = await renderHome(chestSeed);
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const chest = await screen.findByTestId('milestone-chest');
    fakeClock();
    fireEvent.click(chest);
    const shown = (await screen.findByTestId('milestone-words')).textContent ?? '';
    await flush();
    await flush();
    // The speech has resolved: the words are still there.
    expect(screen.getByTestId('milestone-words')).toBeTruthy();
    await advance(readingMs(shown) - 50);
    expect(screen.getByTestId('milestone-words')).toBeTruthy();
    await advance(100);
    expect(screen.queryByTestId('milestone-words')).toBeNull();
  });

  it('with no usable voice a tap anywhere still ends the words at once', async () => {
    const app = await renderHome(chestSeed);
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const chest = await screen.findByTestId('milestone-chest');
    fakeClock();
    fireEvent.click(chest);
    await screen.findByTestId('milestone-words');
    await flush();
    fireEvent.pointerDown(screen.getByTestId('decor-open'));
    await flush();
    expect(screen.queryByTestId('milestone-words')).toBeNull();
  });

  it('a tap after the chest’s lines are said ends its words but never stops a reached card’s voice', async () => {
    const app = await renderHome(chestSeed);
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    const sayText = vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const stop = vi.spyOn(app.audio, 'stop');
    const chest = await screen.findByTestId('milestone-chest');
    fakeClock();
    fireEvent.click(chest);
    await screen.findByTestId('milestone-words');
    await flush();
    await flush();
    // The chest's lines are said; its words still show their reading time. Then a milestone is
    // reached and its card reads the treat (still speaking).
    sayText.mockImplementation((() => new Promise<void>(() => {})) as never);
    await app.store.append('milestone.reached', { milestoneId: 'm1' }, { childId: null });
    await refresh();
    const card = await screen.findByTestId('milestone-card');
    await waitFor(() => expect(sayText).toHaveBeenCalledWith('Picnic'));
    stop.mockClear();
    fireEvent.pointerDown(card.querySelector('svg') ?? card);
    await flush();
    expect(stop).not.toHaveBeenCalled();
    expect(screen.queryByTestId('milestone-words')).toBeNull();
    expect(screen.getByTestId('milestone-card')).toBe(card);
  });

  it('with a voice longer than the reading time the chest’s words go when the voice ends', async () => {
    const app = await renderHome(chestSeed);
    let done = () => {};
    vi.spyOn(app.audio, 'say').mockImplementation(
      (() =>
        new Promise<void>((r) => {
          done = r;
        })) as never,
    );
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const chest = await screen.findByTestId('milestone-chest');
    fakeClock();
    fireEvent.click(chest);
    await screen.findByTestId('milestone-words');
    // Past the longest reading time, the voice still speaking: the words stay.
    await advance(21_000);
    expect(screen.getByTestId('milestone-words')).toBeTruthy();
    // Each line in turn ends; the words go with the last.
    for (let i = 0; i < 4 && screen.queryByTestId('milestone-words'); i += 1) {
      await act(async () => done());
    }
    await waitFor(() => expect(screen.queryByTestId('milestone-words')).toBeNull());
  });

  it('the chest card’s closing waits for its words’ reading time when the voice ends at once', async () => {
    const app = await renderHome(chestSeed);
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    await screen.findByTestId('milestone-chest');
    fakeClock();
    await app.store.append('milestone.reached', { milestoneId: 'm1' }, { childId: null });
    await refresh();
    await screen.findByTestId('milestone-card');
    await flush();
    await flush();
    // Not 4 s after a voice that ended at once: the reading time, then 4 s.
    await advance(4_500);
    expect(screen.getByTestId('milestone-card')).toBeTruthy();
    await advance(readingMs('Picnic') + 4_000 - 4_500 - 600);
    expect(screen.getByTestId('milestone-card')).toBeTruthy();
    await advance(1_200);
    await waitFor(() => expect(screen.queryByTestId('milestone-card')).toBeNull());
  });

  it('a tap anywhere ends the chest’s words at once, and still reaches what it was aimed at', async () => {
    const app = await renderHome(chestSeed);
    vi.spyOn(app.audio, 'say').mockImplementation((() => new Promise<void>(() => {})) as never);
    const stop = vi.spyOn(app.audio, 'stop');
    fireEvent.click(await screen.findByTestId('milestone-chest'));
    await screen.findByTestId('milestone-words');
    const other = screen.getByTestId('decor-open');
    const clicked = vi.fn();
    other.addEventListener('click', clicked);
    stop.mockClear();
    fireEvent.pointerDown(other);
    fireEvent.click(other);
    await waitFor(() => expect(screen.queryByTestId('milestone-words')).toBeNull());
    expect(stop).toHaveBeenCalled();
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('the chest card says the treat again from its replay button, and then waits to be closed', async () => {
    const app = await renderHome(async (a) => {
      await chestSeed(a);
      await a.store.append('milestone.reached', { milestoneId: 'm1' }, { childId: null });
    });
    vi.spyOn(app.audio, 'say').mockResolvedValue(undefined as never);
    const sayText = vi.spyOn(app.audio, 'sayText').mockResolvedValue(undefined as never);
    const card = await screen.findByTestId('milestone-card');
    await waitFor(() => expect(sayText).toHaveBeenCalledWith('Picnic'));
    sayText.mockClear();
    // The replay button: the card's one button besides the words and the close (its label comes
    // from the narration table, which this harness does not load).
    const replay = [...card.querySelectorAll('button')].find(
      (b) =>
        b.getAttribute('aria-label') !== 'Picnic' && b.getAttribute('aria-label') !== 'Go back',
    );
    expect(replay).toBeTruthy();
    fireEvent.click(replay as HTMLButtonElement);
    expect(sayText).toHaveBeenCalledWith('Picnic');
    expect(screen.getByTestId('milestone-card')).toBe(card);
  });
});
