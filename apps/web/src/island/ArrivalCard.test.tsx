import type { IslandState } from '@number-island/shared';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useArrivals } from './ArrivalCard';

// When a newcomer gets an arrival card (#25): whoever lives here when the island opens is not news;
// a Pebbling this tablet's own build brought waits for the home to be free, then shows; one that
// came another way (sync, the island opening) shows only if the home is free at that instant;
// two arrivals at once are one card.

type Residents = IslandState['residents'];
const island = (...ids: string[]): Pick<IslandState, 'residents'> => ({
  residents: Object.fromEntries(
    ids.map((id) => [id, { arrivedTs: 1, homeInstanceId: null }]),
  ) as Residents,
});

function setup(builtHere: boolean, free: boolean) {
  const built = () => builtHere;
  return renderHook(({ isl, f }) => useArrivals(isl, built, f), {
    initialProps: { isl: island('hobb'), f: free },
  });
}

describe('useArrivals', () => {
  it('shows nobody who already lived here when the island opened', () => {
    const { result } = setup(false, true);
    expect(result.current.ids).toBeNull();
  });

  it('holds a newcomer this tablet built until the home is free, then shows it once', () => {
    const { result, rerender } = setup(true, false);
    rerender({ isl: island('hobb', 'lark'), f: false });
    expect(result.current.ids).toBeNull();
    rerender({ isl: island('hobb', 'lark'), f: true });
    expect(result.current.ids).toEqual(['lark']);
    act(() => result.current.close());
    expect(result.current.ids).toBeNull();
    rerender({ isl: island('hobb', 'lark'), f: true });
    expect(result.current.ids).toBeNull();
  });

  it('shows two newcomers at once as one card', () => {
    const { result, rerender } = setup(true, true);
    rerender({ isl: island('hobb', 'lark', 'halvie'), f: true });
    expect(result.current.ids).toEqual(['lark', 'halvie']);
  });

  it('gives a newcomer from elsewhere a card only if the home is free at that instant', () => {
    const busy = setup(false, false);
    busy.rerender({ isl: island('hobb', 'tenley'), f: false });
    busy.rerender({ isl: island('hobb', 'tenley'), f: true });
    expect(busy.result.current.ids).toBeNull();

    const idle = setup(false, true);
    idle.rerender({ isl: island('hobb', 'tenley'), f: true });
    expect(idle.result.current.ids).toEqual(['tenley']);
  });
});
