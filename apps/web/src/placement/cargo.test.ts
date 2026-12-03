// The boxes become materials (05 §10 step 5; Refs #26 slice 26b): `placementCargo` and its
// payment, from one tablet and from two whose logs merge.

import type { AnyEventEnvelope, ChildId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_K, testEnv } from '@/data/store.test-support';
import { adventurePlacementId } from './adventure';
import {
  type CargoRule,
  cargoOwed,
  cargoPaid,
  cargoRule,
  dealOrder,
  payCargo,
  placementCargo,
} from './cargo';

const COTTAGE = { stone: 5, light: 3 };
const PID = adventurePlacementId(CHILD_K);
const NEWCOMER: CargoRule = cargoRule(COTTAGE, COTTAGE);
const EXISTING: CargoRule = cargoRule(COTTAGE, null);

let n = 0;
const probe = (seed: number, how: 'right' | 'wrong' | 'skip' = 'right', placementId = PID) =>
  ({
    id: `019a0000-0000-7000-8000-${(n++).toString(16).padStart(12, '0')}`,
    childId: CHILD_K,
    ts: 1000 + n,
    type: 'placement.probe',
    payload: {
      placementId,
      seed,
      correct: how === 'right',
      skipped: how === 'skip',
    },
  }) as unknown as AnyEventEnvelope;
const boxes = (count: number, how: 'right' | 'wrong' | 'skip' = 'right') =>
  Array.from({ length: count }, (_, i) => probe(i + 1, how));

describe('placementCargo', () => {
  it('deals the first home in turns', () => {
    expect(dealOrder(COTTAGE)).toEqual([
      'stone',
      'light',
      'stone',
      'light',
      'stone',
      'light',
      'stone',
      'stone',
    ]);
  });

  it('deals the same order whatever order the recipe lists its materials in', () => {
    expect(dealOrder({ light: 3, stone: 5 })).toEqual(dealOrder({ stone: 5, light: 3 }));
  });

  it('one unit a box, never less than the first build for a newcomer', () => {
    expect(placementCargo([], PID, NEWCOMER)).toEqual({});
    expect(placementCargo(boxes(1), PID, NEWCOMER)).toEqual({ stone: 5, light: 3 });
    expect(placementCargo(boxes(12), PID, NEWCOMER)).toEqual({ stone: 7, light: 5 });
    // A sibling's first build (the cottage's level 2): 13 units are exactly its recipe.
    const sibling = cargoRule(COTTAGE, { stone: 8, light: 5 });
    expect(placementCargo(boxes(12), PID, sibling)).toEqual({ stone: 8, light: 5 });
    expect(placementCargo(boxes(3), PID, EXISTING)).toEqual({ stone: 2, light: 1 });
  });

  it('never tells how the child did: right, wrong and "not yet" give the same cargo', () => {
    for (const count of [1, 5, 12, 20]) {
      const right = placementCargo(boxes(count, 'right'), PID, NEWCOMER);
      expect(placementCargo(boxes(count, 'wrong'), PID, NEWCOMER)).toEqual(right);
      expect(placementCargo(boxes(count, 'skip'), PID, NEWCOMER)).toEqual(right);
      const mixed = boxes(count).map((e, i) =>
        probe((e.payload as { seed: number }).seed, (['right', 'wrong', 'skip'] as const)[i % 3]),
      );
      expect(placementCargo(mixed, PID, NEWCOMER)).toEqual(right);
    }
  });

  it('counts a box answered on two tablets once, and only this placement', () => {
    const events = [...boxes(4), probe(2), probe(3), probe(9, 'right', 'adventure:someone-else')];
    expect(placementCargo(events, PID, EXISTING)).toEqual({ stone: 2, light: 2 });
  });
});

async function sortOn(store: DataStore, seeds: number[]) {
  for (const seed of seeds)
    await store.append(
      'placement.probe',
      {
        placementId: PID,
        strand: null,
        skillId: 'CPS.01',
        templateId: 'CPS.01.t1',
        seed,
        correct: seed % 2 === 0,
        skipped: seed % 3 === 0,
        latencyMs: 1000,
        posterior: 0.5,
      },
      { childId: CHILD_K as ChildId },
    );
}

describe('payCargo', () => {
  it('pays what is owed once; asked again it pays nothing', async () => {
    const env = testEnv();
    const store = await env.open();
    await sortOn(store, [1, 2, 3]);
    expect(await payCargo(store, CHILD_K, PID, NEWCOMER, 's1')).toEqual({ stone: 5, light: 3 });
    expect(await payCargo(store, CHILD_K, PID, NEWCOMER, 's1')).toEqual({});
    await sortOn(store, [4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(await payCargo(store, CHILD_K, PID, NEWCOMER, 's1')).toEqual({ stone: 2, light: 2 });
    const events = await store.events();
    expect(cargoPaid(events, PID)).toEqual({ stone: 7, light: 5 });
    expect((await store.inventory()).materials).toMatchObject({ stone: 7, light: 5 });
  });

  it('a round synced from another tablet arrives with its payment, in either order', async () => {
    for (const order of ['payment-last', 'payment-first'] as const) {
      const env = testEnv();
      const a = await env.open('a');
      const b = await env.open('b');
      await sortOn(a, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      await payCargo(a, CHILD_K, PID, NEWCOMER, 's1');
      const fromA = await a.events();
      const merged = order === 'payment-first' ? [...fromA].reverse() : fromA;
      await b.ingest(merged, { source: 'backup' });
      expect(cargoOwed(await b.events(), PID, NEWCOMER)).toEqual({});
      expect(await payCargo(b, CHILD_K, PID, NEWCOMER, 's2')).toEqual({});
      expect((await b.inventory()).materials).toMatchObject({ stone: 7, light: 5 });
    }
  });

  it('half a round on each tablet, synced between: the whole round paid once', async () => {
    const env = testEnv();
    const a = await env.open('a');
    const b = await env.open('b');
    await sortOn(a, [1, 2, 3, 4, 5, 6]);
    await payCargo(a, CHILD_K, PID, NEWCOMER, 's1');
    await b.ingest(await a.events(), { source: 'backup' });
    await sortOn(b, [7, 8, 9, 10, 11, 12]);
    await payCargo(b, CHILD_K, PID, NEWCOMER, 's2');
    await a.ingest(await b.events(), { source: 'backup' });
    for (const s of [a, b]) {
      expect(cargoPaid(await s.events(), PID)).toEqual({ stone: 7, light: 5 });
      expect(cargoOwed(await s.events(), PID, NEWCOMER)).toEqual({});
    }
  });

  it('a payment that landed between the read and the write is not paid again', async () => {
    const env = testEnv();
    const store = await env.open();
    await sortOn(store, [1, 2, 3]);
    const stale = await store.events();
    await payCargo(store, CHILD_K, PID, NEWCOMER, 's1');
    // A reader that still sees the log from before the payment: the guard inside the
    // transaction reads it again and writes nothing.
    const behind = { ...store, events: async () => stale } as DataStore;
    expect(await payCargo(behind, CHILD_K, PID, NEWCOMER, 's1')).toEqual({});
    expect(cargoPaid(await store.events(), PID)).toEqual({ stone: 5, light: 3 });
  });
});
