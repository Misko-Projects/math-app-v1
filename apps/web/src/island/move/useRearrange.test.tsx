// Which island the Move screen gets when moving one building is enough after all (#359): the live
// one, and what a refused write read only while the live one has not changed since.

import type { BuildingId, IslandState, Plot } from '@number-island/shared';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Found } from './room';
import { useRearrange } from './useRearrange';

const app = vi.hoisted(() => ({
  found: null as ((answer: unknown) => void) | null,
  read: null as ((island: unknown) => void) | null,
}));
vi.mock('@/app/AppServices', () => {
  const services = {
    store: {
      island: () =>
        new Promise((resolve) => {
          app.read = resolve;
        }),
    },
    content: { store: { gameData: {} } },
  };
  return { useAppServices: () => services };
});
vi.mock('./useGuideLines', () => ({
  useGuideLines: () => ({ saying: null, speak: () => {}, hush: () => {} }),
}));
vi.mock('./actions', () => ({ rearrangeBuildings: async () => ({ ok: false, reason: 'stale' }) }));
vi.mock('./room', () => ({ findWay: () => null }));
vi.mock('./survey', async (original) => ({
  ...(await original<typeof import('./survey')>()),
  inTurns: (_steps: unknown, done: (answer: unknown) => void) => {
    app.found = done;
    return () => {};
  },
}));
beforeEach(() => {
  app.found = null;
  app.read = null;
});

const LIGHTHOUSE = 'lighthouse' as BuildingId;
/** The Dock on this column. */
const islandOf = (col: number) =>
  ({
    ringsUnlocked: 4,
    roadLength: 100,
    residents: {},
    decor: {},
    buildings: { dock: { buildingId: 'ten-boat-dock', plot: [col, 0], level: 1 } },
  }) as unknown as IslandState;
const PLAN: Found = {
  kind: 'plan',
  moves: [{ instanceId: 'dock', from: [5, 0] as Plot, to: [6, 0] as Plot }],
} as Found;
const ONE: Found = { kind: 'one' } as Found;

function opened(first: IslandState) {
  const one = vi.fn();
  const { result, rerender } = renderHook(
    ({ island }) => useRearrange(island, {} as never, LIGHTHOUSE, { one, close: () => {} }),
    { initialProps: { island: first } },
  );
  return { one, result, live: (island: IslandState) => rerender({ island }) };
}

it('a sync in the same moment as the answer: the Move screen opens on the newer island', () => {
  const [a, b] = [islandOf(5), islandOf(6)];
  const { one, live } = opened(a);
  act(() => {
    app.found?.(ONE);
    live(b);
  });
  expect(one).toHaveBeenCalledTimes(1);
  expect(one.mock.calls[0]?.[1]).toBe(b);
});

it('after a refused write: what it read, until the live island changes', async () => {
  for (const sync of ['none', 'after the read', 'during the read'] as const) {
    const [a, read, b] = [islandOf(5), islandOf(6), islandOf(7)];
    const { one, result, live } = opened(a);
    act(() => app.found?.(PLAN));
    await act(async () => result.current.rearrange());
    if (sync === 'during the read') live(b);
    await act(async () => app.read?.(read));
    if (sync === 'during the read') expect(result.current.state.island, sync).toBe(b);
    act(() => {
      app.found?.(ONE);
      if (sync === 'after the read') live(b);
    });
    expect(one, sync).toHaveBeenCalledTimes(1);
    expect(one.mock.calls[0]?.[1], sync).toBe(sync === 'none' ? read : b);
  }
});
