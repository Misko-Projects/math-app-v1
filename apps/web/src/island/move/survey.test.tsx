// What the Build sheet's cards are told of a way to make room (`useWays`; #358, #359): one move first,
// a plan only for the page the child looks at, nothing before it is known, and nothing after the
// sheet has closed or its page was turned.

import { rearrange } from '@number-island/engine';
import type { BuildingId, IslandState, Plot } from '@number-island/shared';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { allMoved } from './rules';
import { inTurns, TURN_MS, useWays } from './survey';

vi.mock('@number-island/engine', async (original) => {
  const actual = await original<typeof import('@number-island/engine')>();
  return { ...actual, rearrange: vi.fn(actual.rearrange) };
});

const { gameData } = fixtureContent();
type Layout = readonly (readonly [BuildingId, Plot])[];
const islandOf = (layout: Layout) =>
  ({
    ringsUnlocked: 4,
    roadLength: 100,
    buildings: Object.fromEntries(
      layout.map(([id, plot]) => [id, { buildingId: id, plot, level: 1, placedBy: null, ts: 0 }]),
    ),
    residents: Object.fromEntries(
      ['hobb', 'toma', 'nuno', 'fenno'].map((id) => [id, { homeInstanceId: null, arrivedTs: 0 }]),
    ),
  }) as unknown as IslandState;
/** One move is enough (#357). */
const seven = islandOf([
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
]);
/** It takes two (#359). */
const dense = islandOf([
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [5, 0]],
  ['bakery', [7, 3]],
  ['builders-yard', [4, 1]],
  ['practice-pier', [2, 5]],
  ['rhythm-orchard', [7, 1]],
  ['weigh-station', [0, 0]],
  ['brick-factory', [2, 0]],
  ['lantern-grove', [2, 2]],
  ['burrow-house', [4, 5]],
  ['clock-tower', [1, 3]],
  ['puzzle-tower', [9, 1]],
]);
const repaired = allMoved(dense, [
  { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 0] },
  { instanceId: 'builders-yard', from: [4, 1], to: [4, 0] },
]);

interface Shown {
  island: IslandState;
  on?: boolean;
  page?: readonly BuildingId[];
}
/** Every answer for the Lighthouse, in the order the card had them, without repeats. */
function cards(first: Shown) {
  const answers: (string | null)[] = [];
  const hook = renderHook(
    ({ island, on = true, page = ['lighthouse'] }: Shown) => {
      const way = useWays(gameData, island, on, page)('lighthouse');
      if (answers.length === 0 || answers.at(-1) !== way) answers.push(way);
      return way;
    },
    { initialProps: first },
  );
  return { ...hook, answers };
}
/** Longer than any search here takes. */
const wait = () => act(() => new Promise<void>((done) => setTimeout(done, 600)));

describe('useWays', () => {
  it('nothing until it is known; then the one move, or the plan, told once', async () => {
    const one = cards({ island: seven });
    await waitFor(() => expect(one.result.current).toBe('one'));
    expect(one.answers).toEqual([null, 'one']);
    const all = cards({ island: dense });
    await waitFor(() => expect(all.result.current).toBe('all'));
    await wait();
    expect(all.answers).toEqual([null, 'all']);
  });

  it('a page without a blocked card asks for no plan; the page that has one does', async () => {
    const { result, rerender } = cards({ island: dense, page: [] });
    await wait();
    expect(result.current).toBeNull();
    rerender({ island: dense });
    await waitFor(() => expect(result.current).toBe('all'));
    // Known for this island: turning the page back and forth asks nothing again.
    rerender({ island: dense, page: [] });
    rerender({ island: dense });
    expect(result.current).toBe('all');
  });

  it.each<[string, Partial<Shown>]>([
    ['turning the page', { page: [] }],
    ['closing the sheet', { on: false }],
  ])('%s lets a search that is running go', async (_, next) => {
    const steps = vi.fn();
    let found = false;
    vi.mocked(rearrange).mockImplementationOnce(function* () {
      while (!found) yield steps();
      return { kind: 'plan', moves: [] };
    });
    const { answers, rerender } = cards({ island: dense });
    await waitFor(() => expect(steps).toHaveBeenCalled());
    rerender({ island: dense, ...next });
    const taken = steps.mock.calls.length;
    found = true;
    await wait();
    expect(steps).toHaveBeenCalledTimes(taken);
    expect(answers).toEqual([null]);
  });

  it('an answer holds for its island alone: on a changed one there is none until it is known', async () => {
    const { result, rerender, answers } = cards({ island: dense });
    await waitFor(() => expect(result.current).toBe('all'));
    rerender({ island: seven });
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe('one'));
    rerender({ island: dense });
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe('all'));
    // Nothing the search reads has changed: the answer stays.
    rerender({ island: { ...dense } });
    expect(result.current).toBe('all');
    rerender({ island: repaired });
    expect(result.current).toBeNull();
    await wait();
    expect(answers).toEqual([null, 'all', null, 'one', null, 'all', null]);
  });
});

describe('inTurns', () => {
  it('ends a turn after its time, goes on in the next one, and tells nothing once cancelled', async () => {
    function* slow(): Generator<number, string, void> {
      for (let i = 0; i < 6; i++) {
        const until = performance.now() + TURN_MS;
        while (performance.now() < until);
        yield i;
      }
      return 'over';
    }
    const [done, step] = [vi.fn(), vi.fn()];
    inTurns(slow(), done, step);
    expect(step).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r));
    // Other work of the page came in between.
    expect(step.mock.calls.length).toBeLessThan(6);
    await waitFor(() => expect(done).toHaveBeenCalledWith('over'));
    expect(step.mock.calls.map(([i]) => i)).toEqual([0, 1, 2, 3, 4, 5]);
    done.mockClear();
    inTurns(slow(), done)();
    await new Promise((r) => setTimeout(r, 10 * TURN_MS));
    expect(done).not.toHaveBeenCalled();
  });
});
