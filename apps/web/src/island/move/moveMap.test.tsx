// What the map of a rearrangement draws, and in which order (#359): the old place of every building
// that moves can be seen wherever no building will stand, and the road neither cuts an arrow nor loses a stone to it.

import type { BuildingId, IslandState, Plot } from '@number-island/shared';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import '../island.test-support';
import { MoveMap } from './MoveMap';

const { gameData } = fixtureContent();
afterEach(cleanup);

type Moves = readonly (readonly [BuildingId, Plot, Plot])[];
const PLANS: Record<string, Moves> = {
  // The new place of the Builder's Yard lies on the old one of the dock.
  two: [
    ['ten-boat-dock', [5, 0], [6, 0]],
    ['builders-yard', [4, 1], [4, 0]],
  ],
  // They change places: each old place lies under the other one's new place.
  swap: [
    ['bakery', [7, 3], [7, 1]],
    ['rhythm-orchard', [7, 1], [7, 3]],
  ],
  four: [
    ['garden-terraces', [8, 1], [8, 0]],
    ['clock-tower', [4, 1], [3, 1]],
    ['weigh-station', [4, 3], [2, 3]],
    ['practice-pier', [8, 3], [8, 7]],
  ],
};

function drawn(moves: Moves) {
  const island = {
    ringsUnlocked: 4,
    roadLength: 400,
    decor: {},
    residents: {},
    buildings: Object.fromEntries(
      moves.map(([id, plot]) => [id, { buildingId: id, plot, level: 1, placedBy: null, ts: 0 }]),
    ),
  } as unknown as IslandState;
  const { container } = render(
    <MoveMap
      gameData={gameData}
      island={island}
      decor={[]}
      terrain={new Map()}
      crop={{ x: 0, y: 0, w: 1600, h: 1000 }}
      horizon={undefined}
      roadTo={400}
      moving={moves.map(([instanceId, plot, to]) => ({ instanceId, plot, to }))}
      title="map"
    />,
  );
  const every = [...container.querySelectorAll('*')];
  /** Where an element comes in the order things are drawn in. */
  const at = (sel: string) => {
    const el = container.querySelector(sel);
    if (!el) throw new Error(`${sel} is not drawn`);
    return every.indexOf(el);
  };
  const last = (sel: string) =>
    Math.max(...[...container.querySelectorAll(sel)].map((el) => every.indexOf(el)));
  const first = (sel: string) =>
    Math.min(...[...container.querySelectorAll(sel)].map((el) => every.indexOf(el)));
  return { container, at, first, last };
}

describe('the map of a rearrangement', () => {
  it.each(Object.entries(PLANS))('plan of %s: every old place is there', (_, moves) => {
    const { container, at, first, last } = drawn(moves);
    const old = container.querySelectorAll('[data-move-plot="from"]');
    expect(old).toHaveLength(moves.length);
    for (const [id] of moves) {
      const copy = container.querySelector(`[data-move-building="${id}"]`);
      expect(copy?.getAttribute('opacity'), id).toBe('0.4');
    }
    // No filling of a new place lies on an old one's edge or on its picture.
    expect(container.querySelectorAll('[data-move-fill]')).toHaveLength(moves.length);
    const filled = last('[data-move-fill]');
    expect(filled).toBeLessThan(first('[data-move-plot="from"]'));
    for (const [id] of moves) expect(at(`[data-move-building="${id}"]`)).toBeGreaterThan(filled);
  });

  it('a faint copy lies under the building that will stand there', () => {
    const { at } = drawn(PLANS.two as Moves);
    expect(at('[data-move-building="ten-boat-dock"]')).toBeLessThan(
      at('[data-move-building="builders-yard:to"]'),
    );
    const swap = drawn(PLANS.swap as Moves);
    expect(swap.at('[data-move-building="bakery"]')).toBeLessThan(
      swap.at('[data-move-building="rhythm-orchard:to"]'),
    );
    expect(swap.at('[data-move-building="rhythm-orchard"]')).toBeLessThan(
      swap.at('[data-move-building="bakery:to"]'),
    );
  });

  it('the arrows lie on the road, under its stones and numbers', () => {
    const { first, last } = drawn(PLANS.four as Moves);
    expect(first('[data-move-arrow]')).toBeGreaterThan(first('[data-part="road-strip"]'));
    expect(last('[data-move-arrow]')).toBeLessThan(first('[data-sign]'));
    expect(last('[data-move-arrow]')).toBeLessThan(first('[data-stone]'));
  });
});
