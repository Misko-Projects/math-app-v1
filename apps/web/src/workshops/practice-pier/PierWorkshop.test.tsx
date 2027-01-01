// The Practice Pier's end of a request (#364) on the shared workshop screen: the goods and the
// decor drawn are the ones the request's end wrote, the speaker says the line shown, and Okay
// never waits for a sound. The amounts themselves are checked against the log in `delivery.test`.

import { UiProvider } from '@number-island/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RequestPlay } from '../play/RequestPlay';
import type { AppWorkshopProps } from '../types';
import PierWorkshop from './PierWorkshop';

const services = vi.hoisted(() => ({
  said: [] as string[],
  /** A line that is still being said (never ends), or one that ends at once (muted). */
  speaks: false,
  raise: (e: unknown) => {
    throw e;
  },
  app: null as unknown,
}));
services.app = {
  audio: {
    say: (key: string) => {
      services.said.push(key);
      return services.speaks ? new Promise(() => {}) : Promise.resolve();
    },
    sfx: () => {},
    stop: () => {},
  },
  content: {
    store: {
      gameData: {
        residents: [
          { id: 'nib', name: 'Nib', species: 'hermit-crab', number: 1, palette: 'coral' },
        ],
        materials: [
          { id: 'glass', name: 'game.material.glass', art: 'material/glass' },
          { id: 'beam', name: 'game.material.beam', art: 'material/beam' },
        ],
        decor: [{ id: 'telescope', art: 'decor/telescope' }],
      },
    },
  },
};
vi.mock('@/app/AppServices', async (orig) => ({
  ...(await orig<object>()),
  useAppServices: () => services.app,
}));
vi.mock('@/runner/useRequestRunner', async (orig) => ({
  ...(await orig<object>()),
  // One function, as the app's is: a new one each render would restart the request's effect.
  useRaise: () => services.raise,
}));

afterEach(() => {
  cleanup();
  services.said = [];
  services.speaks = false;
});

interface End {
  reason?: string;
  materials?: Record<string, number>;
  /** The decor the request offered. */
  decor?: string[];
  done?: number;
}

/** A request over its last question, ended as `end` says, whose card promised 5 of each. */
function finished({ reason = 'complete', materials = {}, decor, done = 6 }: End) {
  const onExit = vi.fn();
  const runner = {
    current: () => null,
    progress: () => ({ done, total: 6, materialEarned: 0 }),
    finish: vi.fn(() => Promise.resolve({ reason, items: done, materials })),
  };
  const props = {
    request: {
      id: 'r1',
      residentId: 'nib',
      reward: { materials: { glass: 5, beam: 5 }, ...(decor ? { decor } : {}) },
    },
    runner,
    onExit,
    childId: 'c1',
  } as unknown as AppWorkshopProps;
  return { props, onExit, runner };
}
const inUi = (children: React.ReactNode, reducedMotion = true) => (
  <UiProvider ageMode="k" reducedMotion={reducedMotion} narrationText={(k) => k}>
    {children}
  </UiProvider>
);
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });

async function summaryOf(end: End, reducedMotion = true) {
  const game = finished(end);
  render(inUi(<PierWorkshop {...game.props} />, reducedMotion));
  await settle();
  const summary = screen.getByTestId('pier-summary');
  const drawn = Object.fromEntries(
    ['glass', 'beam'].map((id) => [id, summary.querySelectorAll(`[data-piece="${id}"]`).length]),
  );
  return {
    ...game,
    summary,
    drawn,
    // The summary's own line, on the mat: the friend's thanks are above it (thanks.test.tsx).
    shown: summary.querySelector('main .ni-bubble__text')?.textContent,
    decor: summary.querySelectorAll('[data-decor-piece]').length,
    storehouse: summary.querySelector('[data-part="storehouse"]') !== null,
    beads: summary.querySelector('[data-testid="pier-progress"]') !== null,
  };
}

describe('the summary shows what was written, not what the card promised', () => {
  it('partial, two products: each drawn as made, on the way to the Storehouse', async () => {
    const end = await summaryOf({ materials: { glass: 2, beam: 1 } });
    expect(end.drawn).toEqual({ glass: 2, beam: 1 });
    expect(end).toMatchObject({ storehouse: true, decor: 0, beads: false });
    expect(screen.getByTestId('pier-parade-goods').getAttribute('aria-label')).toBe(
      'game.material.glass: 2, game.material.beam: 1',
    );
    expect(end.shown).toBe('ui.pier.stored');
  });

  it('nothing made: the friend and the finished questions, no Storehouse, no promise', async () => {
    const end = await summaryOf({ decor: undefined });
    expect(end.drawn).toEqual({ glass: 0, beam: 0 });
    expect(end).toMatchObject({ storehouse: false, decor: 0, beads: true, shown: 'ui.pier.done' });
    expect(screen.getByTestId('pier-friend').getAttribute('data-resident')).toBe('nib');
  });

  it('goods and decor: two places, and the line names both', async () => {
    const end = await summaryOf({ materials: { glass: 3 }, decor: ['telescope'] });
    expect(end).toMatchObject({ storehouse: true, decor: 1, shown: 'ui.pier.both' });
    // The piece of decor is not among the things that go to the Storehouse.
    expect(screen.getByTestId('pier-stored').querySelector('[data-decor-piece]')).toBeNull();
  });

  it('decor alone: no Storehouse', async () => {
    const end = await summaryOf({ decor: ['telescope'] });
    expect(end).toMatchObject({ storehouse: false, decor: 1, shown: 'ui.puzzle.done' });
  });

  it('ended early by the day: the goods made, and no decor (none was granted)', async () => {
    const end = await summaryOf({
      reason: 'wind-down',
      materials: { beam: 1 },
      decor: ['telescope'],
      done: 2,
    });
    expect(end.drawn).toEqual({ glass: 0, beam: 1 });
    expect(end).toMatchObject({ decor: 0, shown: 'ui.pier.stored-one' });
  });
});

describe('sound, motion and going on', () => {
  it('the speaker says the line that is shown', async () => {
    const { shown } = await summaryOf({ materials: { glass: 2 } });
    fireEvent.click(screen.getByRole('button', { name: /replay|again|hear/i }));
    expect(services.said).toEqual([shown]);
  });

  it.each([
    ['while the line is still being said', true, false],
    ['muted, with reduced motion', false, true],
  ])('Okay goes on at once %s', async (_, speaks, reduced) => {
    services.speaks = speaks;
    const { onExit } = await summaryOf({ materials: { glass: 2 } }, reduced);
    fireEvent.click(screen.getByRole('button', { name: 'ui.btn.okay' }));
    await settle();
    expect(onExit).toHaveBeenCalledExactlyOnceWith('completed');
  });

  it('reduced motion: nothing is set to move, and the same things are there', async () => {
    const moving = await summaryOf({ materials: { glass: 2 }, decor: ['telescope'] }, false);
    expect(moving.summary.querySelectorAll('.ni-pier-deliver')).toHaveLength(2);
    cleanup();
    const still = await summaryOf({ materials: { glass: 2 }, decor: ['telescope'] }, true);
    expect(still.summary.querySelectorAll('.ni-pier-deliver')).toHaveLength(0);
    expect(still.drawn).toEqual(moving.drawn);
  });
});

it("the weekly event's turn makes nothing: the plain line and beads, no friend, no Storehouse", async () => {
  const { props } = finished({ done: 5 });
  render(inUi(<RequestPlay runner={props.runner} onLeave={() => {}} />));
  await settle();
  const summary = screen.getByTestId('pier-summary');
  expect(summary.querySelector('.ni-bubble__text')?.textContent).toBe('ui.pier.done');
  expect(summary.querySelector('[data-testid="pier-progress"]')).toBeTruthy();
  expect(summary.querySelector('[data-testid="pier-parade"]')).toBeNull();
});
