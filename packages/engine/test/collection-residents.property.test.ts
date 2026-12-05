// "Collection grows from building and helping, never from random draws" (05 §5, §7; #25), at the
// fold: over random family logs (builds, upgrades, stones, requests, attempts, gifts, festivals,
// decor, arrivals), the Pebblings the collection and the island list come ONLY from
// `resident.arrived` (and a resident `collection.unlocked`) events in the log, each once, in the
// order they first came. Every other event leaves them as they were.

import type { AnyEventEnvelope } from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { foldCollection } from '../src/folds/collection';
import { foldIsland } from '../src/folds/island';
import { sortEvents } from '../src/folds/order';
import { createRng } from '../src/rng';
import { fixtureGameData } from './fixture';
import { randomIslandEvent } from './support/island-events';

const game = fixtureGameData();
const T0 = Date.UTC(2026, 10, 2, 16);
const residentIds = new Set(game.residents.map((r) => r.id));

const logArb = fc
  .record({ seed: fc.integer({ min: 1, max: 1_000_000 }), size: fc.integer({ min: 0, max: 150 }) })
  .map(({ seed, size }) => {
    const rng = createRng(seed);
    return Array.from({ length: size }, (_, i) =>
      randomIslandEvent(game, rng, seed * 1_000 + i, T0 + rng.int(0, 60) * 3_600_000),
    );
  });

/** The residents a log brings, by its own arrival events only, first arrival first. */
function arrivalsIn(events: readonly AnyEventEnvelope[]): string[] {
  const out: string[] = [];
  for (const e of sortEvents(events)) {
    const p = e.payload as { residentId?: string; kind?: string; id?: string };
    const id =
      e.type === 'resident.arrived'
        ? p.residentId
        : e.type === 'collection.unlocked' && p.kind === 'resident'
          ? p.id
          : undefined;
    if (id && residentIds.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

const isArrival = (e: AnyEventEnvelope) =>
  e.type === 'resident.arrived' ||
  (e.type === 'collection.unlocked' && (e.payload as { kind?: string }).kind === 'resident');

describe('the collection grows only from arrivals (building and helping)', () => {
  it('lists exactly the log’s arrivals, once each, in the order they came', () => {
    fc.assert(
      fc.property(logArb, (events) => {
        expect(foldCollection(events, game).residents).toEqual(arrivalsIn(events));
      }),
      { numRuns: 300 },
    );
  });

  it('no other event adds a Pebbling to the collection or the island', () => {
    fc.assert(
      fc.property(logArb, (events) => {
        const rest = events.filter((e) => !isArrival(e));
        expect(foldCollection(rest, game).residents).toEqual([]);
        expect(Object.keys(foldIsland(rest, game).residents)).toEqual([]);
      }),
      { numRuns: 300 },
    );
  });

  it('the island lists no one the log did not bring', () => {
    fc.assert(
      fc.property(logArb, (events) => {
        const brought = new Set(arrivalsIn(events));
        for (const id of Object.keys(foldIsland(events, game).residents))
          expect(brought.has(id)).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});
