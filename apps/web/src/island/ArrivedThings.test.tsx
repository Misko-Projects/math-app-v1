// What a request brought back, on the island (#364): each kind of thing in its own group, named for
// where it is. A stone on the road is never among the stored ones, and nothing is invented.

import type { DecorId, GameData } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ArrivedThings, arrivedLines } from './ArrivedThings';

afterEach(cleanup);

const gameData = {
  materials: [
    { id: 'stone', name: 'game.material.stone', art: 'material/stone' },
    { id: 'plank', name: 'game.material.plank', art: 'material/plank' },
  ],
  decor: [
    { id: 'telescope', art: 'decor/telescope' },
    { id: 'moon-lamp', art: 'decor/moon-lamp' },
  ],
} as unknown as GameData;

const show = (over: { stored?: string[]; laid?: number; decor?: string[]; hidden?: boolean }) =>
  render(
    <UiProvider
      ageMode="k"
      reducedMotion
      narrationText={(key, vars) => (vars ? `${key} ${Object.values(vars).join(' ')}` : key)}
    >
      <ArrivedThings
        stored={over.stored ?? []}
        laid={over.laid}
        decor={(over.decor ?? []) as DecorId[]}
        gameData={gameData}
        hidden={over.hidden ?? false}
      />
    </UiProvider>,
  );
/** The accessible name of each group, in order. */
const named = () =>
  screen.queryAllByRole('img').flatMap((el) => el.getAttribute('aria-label') ?? []);

describe('what arrived, by where it is', () => {
  it('nothing made: nothing is shown', () => {
    show({});
    expect(screen.queryByTestId('arrived')).toBeNull();
  });

  it('goods stand beside the Storehouse, counted by product', () => {
    show({ stored: ['plank', 'plank', 'stone'] });
    expect(named()).toEqual(['ui.island.made game.material.plank: 2, game.material.stone: 1']);
    const line = document.querySelector('[data-arrived="stored"]');
    expect(line?.querySelector('[data-part="storehouse"]')).toBeTruthy();
    // The Storehouse and one picture per unit.
    expect(line?.querySelectorAll('svg')).toHaveLength(4);
  });

  it('a stone laid on the road has its own group and is not counted as stored', () => {
    show({ stored: ['stone', 'stone'], laid: 7 });
    expect(screen.getByTestId('arrived').getAttribute('data-count')).toBe('2');
    expect(named()).toEqual(['ui.island.made game.material.stone: 2', 'ui.roadcrew.laid 7']);
  });

  it('only a laid stone: the road, and no word of the Storehouse', () => {
    show({ laid: 1 });
    expect(named()).toEqual(['ui.roadcrew.laid 1']);
    expect(document.querySelector('[data-part="storehouse"]')).toBeNull();
  });

  it('decor is drawn as itself and is not said to be in the Storehouse', () => {
    show({ decor: ['telescope'] });
    expect(named()).toEqual(['ui.puzzle.card']);
    expect(document.querySelectorAll('[data-arrived="decor"] svg')).toHaveLength(1);
    expect(document.querySelector('[data-part="storehouse"]')).toBeNull();
  });

  it('two pieces of decor are heard as two', () => {
    show({ decor: ['telescope', 'moon-lamp'] });
    expect(named()).toEqual(['ui.puzzle.card', 'ui.puzzle.card']);
  });

  it('hidden while the home is busy, its room kept', () => {
    show({ stored: ['plank'], hidden: true });
    expect(screen.getByTestId('arrived').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByTestId('arrived').getAttribute('data-room')).toBe('bottom');
  });
});

describe('what the guide says of it', () => {
  it.each([
    [0, 0, []],
    [3, 0, ['ui.island.made']],
    [0, 1, ['ui.puzzle.card']],
    [3, 1, ['ui.island.made', 'ui.puzzle.card']],
  ])('%i stored, %i decor', (stored, decor, lines) => {
    expect(arrivedLines(stored, decor)).toEqual(lines);
  });

  it('what the goods help with comes after them and before the decor (#369)', () => {
    const helps = 'ui.project.lighthouse.more' as Parameters<typeof arrivedLines>[2];
    expect(arrivedLines(3, 1, helps)).toEqual(['ui.island.made', helps, 'ui.puzzle.card']);
  });
});
