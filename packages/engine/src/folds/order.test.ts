// The one order of the folds (02 §4.3, 08 §4): ts, then for building events the time their tablet
// wrote them, then id.

import { type AnyEventEnvelope, EVENT_TYPES, isBuildingType } from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compareEvents, sortEvents } from './order';

const id = (n: number) => `019a0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const event = (type: string, ts: number, clientTs: number | undefined, n: number) =>
  ({
    ...{ id: id(n), familyId: id(1), childId: null, deviceId: id(2), type, v: 1, payload: {}, ts },
    ...(clientTs === undefined ? {} : { clientTs }),
    contentVersion: 'test',
  }) as unknown as AnyEventEnvelope;

/** Few times and ids, so most events tie in one or both. */
const few = fc.integer({ min: 1, max: 4 });
const any = fc
  .tuple(
    fc.constantFrom(
      'building.placed',
      'material.produced',
      'material.spent',
      'attempt',
      'later.type',
    ),
    few,
    fc.option(few, { nil: undefined }),
    few,
  )
  .map((args) => event(...args));
const sign = (a: AnyEventEnvelope, b: AnyEventEnvelope) => Math.sign(compareEvents(a, b)) + 0;

describe('compareEvents', () => {
  it('is one total order, whatever types and server times meet in it', () => {
    fc.assert(
      fc.property(any, any, any, (a, b, c) => {
        expect(sign(a, b) + sign(b, a)).toBe(0);
        expect(sign(a, a)).toBe(0);
        if (sign(a, b) <= 0 && sign(b, c) <= 0) expect(sign(a, c)).toBeLessThanOrEqual(0);
        if (a.id !== b.id) expect(sign(a, b)).not.toBe(0);
      }),
      { numRuns: 20_000 },
    );
  });

  it('keeps building events of one time as they were written; every other type goes by id', () => {
    for (const type of [...EVENT_TYPES, 'later.type']) {
      const [first, then] = [event(type, 5, 90, 2), event(type, 5, 91, 1)];
      expect(sortEvents([then, first]), type).toEqual(
        isBuildingType(type) ? [first, then] : [then, first],
      );
    }
    expect(EVENT_TYPES.filter(isBuildingType).sort()).toEqual([
      'building.moved',
      'building.placed',
      'building.upgraded',
      'resident.arrived',
    ]);
  });

  it('a tablet’s own time never beats the server’s', () => {
    const [early, late] = [event('building.placed', 4, 99, 2), event('building.placed', 5, 1, 1)];
    expect(sortEvents([late, early])).toEqual([early, late]);
  });

  it('of two copies of one event the server’s is kept, else one of them whatever the input order', () => {
    const [own, stored] = [
      event('building.placed', 90, undefined, 1),
      event('building.placed', 5, 90, 1),
    ];
    for (const log of [
      [own, stored],
      [stored, own],
    ])
      expect(sortEvents(log)).toEqual([stored]);
    const other = event('building.placed', 5, 91, 1);
    for (const log of [
      [other, stored],
      [stored, other],
    ])
      expect(sortEvents(log)).toEqual([stored]);
  });
});
