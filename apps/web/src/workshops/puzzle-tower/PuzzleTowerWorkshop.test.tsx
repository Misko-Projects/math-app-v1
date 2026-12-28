// The Puzzle Tower's summary (#33 W13) on the shared workshop screen: the new-thing line and the
// piece only when the request ended complete and so its decor was granted; otherwise the pier's
// plain line and the star as far as it was stitched. The line spoken (again, on the speaker) is
// the line shown.

import { UiProvider } from '@number-island/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppWorkshopProps } from '../types';
import PuzzleTowerWorkshop from './PuzzleTowerWorkshop';

const services = vi.hoisted(() => ({
  said: [] as string[],
  raise: (e: unknown) => {
    throw e;
  },
  app: {
    audio: {
      say: (key: string) => {
        services.said.push(key);
        return Promise.resolve();
      },
      sfx: () => {},
      stop: () => {},
    },
    content: {
      store: {
        gameData: {
          residents: [],
          decor: [{ id: 'moon-lamp', art: 'decor/moon-lamp', footprint: [1, 1], source: 'puzzle' }],
        },
      },
    },
  },
}));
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
});

/** A request with nothing left to play, which ends for `reason` with `done` of `total` finished. */
function play(reason: string, decor: string[] | undefined, done = 6, total = 6) {
  const runner = {
    current: () => null,
    progress: () => ({ done, total, materialEarned: 0 }),
    finish: () => Promise.resolve({ reason, items: total }),
  };
  return render(
    <UiProvider ageMode="k" reducedMotion narrationText={(k) => k}>
      <PuzzleTowerWorkshop
        {...({
          request: { id: 'r1', reward: { materials: {}, ...(decor ? { decor } : {}) } },
          runner,
          onExit: () => {},
          childId: 'c1',
        } as unknown as AppWorkshopProps)}
      />
    </UiProvider>,
  );
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });

/** The line the summary shows, and the line its speaker says. */
async function lines(view: ReturnType<typeof play>) {
  await settle();
  const shown = view.getByTestId('pier-summary').querySelector('.ni-bubble__text')?.textContent;
  fireEvent.click(screen.getByRole('button', { name: /replay|again|hear/i }));
  await settle();
  return { shown, said: services.said.at(-1) };
}

describe('the summary promises the piece only when it was granted', () => {
  it('complete, with the piece: the new-thing line, and the piece', async () => {
    const view = play('complete', ['moon-lamp']);
    expect(await lines(view)).toEqual({ shown: 'ui.puzzle.done', said: 'ui.puzzle.done' });
    const parade = view.getByTestId('tower-parade');
    expect(parade.getAttribute('data-piece')).toBe('decor/moon-lamp');
  });

  it.each([
    ['wind-down', ['moon-lamp']],
    ['child-exit', ['moon-lamp']],
    ['complete', undefined],
  ] as const)(
    '%s (decor %s): the plain line, no piece, the star as stitched',
    async (reason, decor) => {
      const view = play(reason, decor ? [...decor] : undefined, 3, 7);
      expect(await lines(view)).toEqual({ shown: 'ui.pier.done', said: 'ui.pier.done' });
      expect(services.said).not.toContain('ui.puzzle.done');
      expect(view.getByTestId('tower-parade').getAttribute('data-piece')).toBe('none');
      const star = view.getByTestId('tower-parade-made').querySelector('[data-runs]');
      expect(star?.getAttribute('data-runs')).toBe('3');
      expect(star?.getAttribute('data-closed')).toBe('false');
    },
  );
});
