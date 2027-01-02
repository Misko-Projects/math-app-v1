// Moving buildings (02 §4.3 "Moving a building"; #358): the fold's rules one by one, the price of
// a building once buildings move, and a log shared with a tablet that does not know moves.

import type {
  AnyEventEnvelope,
  BuildingId,
  BuildingMove,
  EventPayloads,
  EventType,
  GameData,
  Plot,
  Recipe,
} from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureGameData } from '../../test/fixture';
import { foldInventory } from './inventory';
import { applyIslandEvent, displacedPlacements, foldIsland, initIsland } from './island';
import { covered, unappliedMoves } from './moves';
import { compareEvents, sortEvents } from './order';

const C1 = '019a0000-0000-7000-8000-00000000c001';
const C2 = '019a0000-0000-7000-8000-00000000c002';
const FAMILY = '019a0000-0000-7000-8000-00000000f001';
/** Tablets. */
const T1 = '019a0000-0000-7000-8000-00000000d001';
const T2 = '019a0000-0000-7000-8000-00000000d002';
const OLD = '019a0000-0000-7000-8000-00000000d003';
const T0 = Date.UTC(2026, 11, 1, 16);

const def = (id: BuildingId, footprint: [number, number]) => ({
  id,
  kind: 'home' as const,
  art: id,
  footprint,
  unlock: { start: true as const },
  levels: [{ level: 1 as const, recipe: { stone: 5 }, unlocks: [] }],
});
const game: GameData = {
  ...fixtureGameData(),
  buildings: [def('a', [1, 1]), def('b', [1, 1]), def('c', [1, 1]), def('wide', [2, 1])],
};

let counter = 0;
interface Where {
  by?: string;
  child?: string | null;
}
function ev<T extends EventType>(
  type: T,
  payload: EventPayloads[T],
  ts: number,
  { by = T1, child = C1 }: Where = {},
): AnyEventEnvelope {
  counter += 1;
  return {
    id: `019a0000-0000-7000-8000-${counter.toString(16).padStart(12, '0')}`,
    familyId: FAMILY,
    childId: child,
    deviceId: by,
    ts: T0 + ts,
    type,
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
}
const place = (id: BuildingId, plot: Plot, ts: number, where?: Where) =>
  ev('building.placed', { instanceId: id, buildingId: id, plot }, ts, where);
const move = (ts: number, by: string, ...moves: [string, Plot, Plot][]) =>
  ev(
    'building.moved',
    { moves: moves.map(([instanceId, from, to]): BuildingMove => ({ instanceId, from, to })) },
    ts,
    { by, child: null },
  );
const spend = (
  kind: 'build' | 'upgrade' | 'project' | 'decor',
  ref: string,
  ts: number,
  where?: Where,
  materials: Recipe = { stone: 5 },
) => ev('material.spent', { materials, purpose: { kind, ref } }, ts, where);
const upgrade = (id: string, level: 2 | 3, ts: number, where?: Where) =>
  ev('building.upgraded', { instanceId: id, level }, ts, where);

/** The full fold, checked against every event one by one and against another order of arrival. */
function fold(log: readonly AnyEventEnvelope[]) {
  const full = foldIsland(log, game);
  expect(foldIsland([...log].reverse(), game)).toEqual(full);
  expect(sortEvents(log).reduce((s, e) => applyIslandEvent(s, e, game), initIsland(game))).toEqual(
    full,
  );
  return full;
}
type Island = ReturnType<typeof fold>;
/** Where everything stands. */
const plots = (s: Island) =>
  Object.fromEntries(Object.entries(s.buildings).map(([id, b]) => [id, b.plot]));
const displaced = (s: Island) => displacedPlacements(s).map((d) => d.instanceId);
const notes = (s: Island) =>
  unappliedMoves(s).map((m) => `${m.instanceId} ${m.deviceId === T1 ? 'T1' : 'T2'} ${m.why}`);
/** What a tablet that does not know moves makes of the same log. */
const seenByOld = (log: readonly AnyEventEnvelope[]) =>
  fold(log.filter((e) => e.type !== 'building.moved'));

describe('building.moved', () => {
  it('moves a building and keeps all that belongs to it', () => {
    const before = [
      place('a', [2, 2], 0),
      upgrade('a', 2, 1),
      ev('resident.arrived', { residentId: 'tuck', homeInstanceId: 'a', via: 'home' }, 2),
      spend('project', 'a', 3),
    ];
    const was = fold(before);
    const now = fold([...before, move(4, T2, ['a', [2, 2], [5, 5]])]);
    expect(now.buildings.a).toEqual({ ...was.buildings.a, plot: [5, 5] });
    expect(now.buildings.a).toMatchObject({ level: 2, placedBy: C1, ts: T0 });
    expect(now.residents).toEqual(was.residents);
    expect(now.projects).toEqual(was.projects);
    expect(unappliedMoves(now)).toEqual([]);
  });

  it('may overlap its own old plots, and stays when another building has the new ones', () => {
    const log = [place('wide', [2, 2], 0), place('a', [5, 2], 1)];
    expect(plots(fold([...log, move(2, T1, ['wide', [2, 2], [3, 2]])])).wide).toEqual([3, 2]);
    const s = fold([...log, move(2, T1, ['wide', [2, 2], [4, 2]])]);
    expect(plots(s)).toEqual({ wide: [2, 2], a: [5, 2] });
    expect(notes(s)).toEqual(['wide T1 taken']);
  });

  it('a later upgrade and a later move hold wherever it stands', () => {
    const s = fold([
      place('a', [2, 2], 0),
      move(1, T1, ['a', [2, 2], [3, 3]]),
      upgrade('a', 2, 2),
      move(3, T1, ['a', [3, 3], [4, 4]]),
    ]);
    expect(s.buildings.a).toMatchObject({ plot: [4, 4], level: 2 });
  });

  it('a move back to the first plot leaves a building that stands there by its placement', () => {
    const s = fold([
      place('a', [2, 2], 0),
      move(1, T1, ['a', [2, 2], [3, 3]]),
      move(2, T1, ['a', [3, 3], [2, 2]]),
      place('b', [2, 2], 3),
    ]);
    expect(plots(s)).toEqual({ a: [2, 2] });
    expect(displaced(s)).toEqual(['b']);
  });

  it('the same building moved on two tablets: the later move wins, the other tablet is told', () => {
    const s = fold([
      place('a', [2, 2], 0),
      move(1, T1, ['a', [2, 2], [3, 3]]),
      move(2, T2, ['a', [2, 2], [4, 4]]),
    ]);
    expect(plots(s).a).toEqual([4, 4]);
    expect(notes(s)).toEqual(['a T1 moved']);
    // A tablet that saw the first move and moved the building on tells nobody.
    const known = fold([
      place('a', [2, 2], 0),
      move(1, T1, ['a', [2, 2], [3, 3]]),
      move(2, T2, ['a', [3, 3], [4, 4]]),
    ]);
    expect(notes(known)).toEqual([]);
  });

  it('two buildings moved to one plot: the first move stands, and the other tablet is told', () => {
    const log = [
      place('a', [2, 2], 0),
      place('b', [4, 2], 1),
      move(2, T1, ['a', [2, 2], [3, 3]]),
      move(3, T2, ['b', [4, 2], [3, 3]]),
    ];
    const s = fold(log);
    expect(plots(s)).toEqual({ a: [3, 3], b: [4, 2] });
    expect(notes(s)).toEqual(['b T2 taken']);
    // The note goes once that tablet moves the building somewhere else.
    expect(notes(fold([...log, move(4, T2, ['b', [4, 2], [5, 5]])]))).toEqual([]);
  });

  it('a building nobody placed, or a list that names one twice, changes nothing', () => {
    const log = [place('a', [2, 2], 0)];
    const s = fold([...log, move(1, T1, ['b', [1, 1], [3, 3]])]);
    expect(s).toEqual(fold(log));
    const twice = move(1, T1, ['a', [2, 2], [3, 3]], ['a', [2, 2], [4, 4]]);
    expect(plots(fold([...log, twice])).a).toEqual([2, 2]);
  });

  it('a stored event of the type that is no move changes nothing (02 §4.2: once taken as unknown)', () => {
    const log = [place('a', [2, 2], 0), spend('build', 'a', 0)];
    const good = move(1, T1, ['a', [2, 2], [3, 3]]);
    const bad = [
      { ...good, payload: {} },
      { ...good, payload: { moves: 'a' } },
      { ...good, payload: { moves: [{ instanceId: 'a', to: [3] }] } },
      { ...good, childId: C1 },
    ] as AnyEventEnvelope[];
    for (const e of bad) {
      expect(fold([...log, e])).toEqual(fold(log));
      expect(foldInventory([...log, e])).toEqual(foldInventory(log));
    }
  });

  it('any id will do, `__proto__` too', () => {
    const odd = ev(
      'building.placed',
      { instanceId: '__proto__', buildingId: 'a', plot: [2, 2] },
      0,
    );
    const log = [
      odd,
      move(1, T1, ['__proto__', [2, 2], [3, 3]]),
      move(2, T1, ['__proto__', [3, 3], [4, 4]]),
    ];
    expect(Object.entries(fold(log).buildings)[0]?.[1].plot).toEqual([4, 4]);
    const s = fold([...log, place('b', [4, 4], 3), place('c', [3, 3], 4)]);
    expect(Object.entries(s.buildings).map(([id, b]) => [id, b.plot])).toEqual([
      ['__proto__', [2, 2]],
      ['b', [4, 4]],
      ['c', [3, 3]],
    ]);
  });
});

describe('several buildings in one move', () => {
  const three = [place('a', [1, 1], 0), place('b', [2, 1], 1), place('c', [3, 1], 2)];

  it('two swap, three go round, and one takes the plots its neighbour leaves', () => {
    const swap = move(3, T1, ['a', [1, 1], [2, 1]], ['b', [2, 1], [1, 1]]);
    expect(plots(fold([...three, swap]))).toEqual({ a: [2, 1], b: [1, 1], c: [3, 1] });
    const round = move(3, T1, ['a', [1, 1], [2, 1]], ['b', [2, 1], [3, 1]], ['c', [3, 1], [1, 1]]);
    expect(plots(fold([...three, round]))).toEqual({ a: [2, 1], b: [3, 1], c: [1, 1] });
    const follow = move(3, T1, ['a', [1, 1], [2, 1]], ['b', [2, 1], [6, 6]]);
    expect(plots(fold([...three, follow]))).toEqual({ a: [2, 1], b: [6, 6], c: [3, 1] });
  });

  it('all of them or none', () => {
    const s = fold([...three, move(3, T1, ['a', [1, 1], [6, 6]], ['b', [2, 1], [3, 1]])]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [2, 1], c: [3, 1] });
    expect(notes(s)).toEqual(['a T1 taken', 'b T1 taken']);
    // Two of them on one plot.
    const both = fold([...three, move(3, T1, ['a', [1, 1], [6, 6]], ['b', [2, 1], [6, 6]])]);
    expect(plots(both)).toEqual({ a: [1, 1], b: [2, 1], c: [3, 1] });
  });

  it('a placement on one of them sends only that one back', () => {
    const list = move(2, T1, ['a', [1, 1], [6, 6]], ['b', [2, 1], [7, 7]]);
    const s = fold([...three.slice(0, 2), list, place('c', [6, 6], 3, { by: T2 })]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [7, 7], c: [6, 6] });
    expect(notes(s)).toEqual(['a T1 taken']);
  });

  it('... and is displaced itself when that one has no plot to go back to', () => {
    const swap = move(2, T1, ['a', [1, 1], [2, 1]], ['b', [2, 1], [1, 1]]);
    const s = fold([...three.slice(0, 2), swap, place('c', [2, 1], 3, { by: T2 })]);
    expect(plots(s)).toEqual({ a: [2, 1], b: [1, 1] });
    expect(displaced(s)).toEqual(['c']);
    expect(notes(s)).toEqual([]);
  });

  it('a purged building is left out, wherever the tombstone sorts; a displaced one stops them', () => {
    const list = move(3, T1, ['a', [1, 1], [6, 6]], ['b', [2, 1], [7, 7]]);
    for (const at of [2, 4]) {
      // The child who placed `b` was removed: devices and the server purge their events (08 §4).
      const tomb = ev('child.deleted', { childId: C2 }, at, { child: null });
      const s = fold([place('a', [1, 1], 0), tomb, list]);
      expect(plots(s), `tombstone at ${at}`).toEqual({ a: [6, 6] });
      expect(notes(s)).toEqual([]);
      // A log that is not purged yet: `b` still stands, and moves too.
      const kept = fold([place('a', [1, 1], 0), place('b', [2, 1], 1, { child: C2 }), tomb, list]);
      expect(plots(kept)).toEqual({ a: [6, 6], b: [7, 7] });
      expect(kept.buildings.b?.placedBy).toBeNull();
    }
    const lost = fold([place('a', [1, 1], 0), place('b', [1, 1], 1, { by: T2 }), list]);
    expect(plots(lost)).toEqual({ a: [1, 1] });
    expect(displaced(lost)).toEqual(['b']);
    expect(notes(lost)).toEqual(['a T1 taken', 'b T1 taken']);
  });

  it('a move applies to the building, whichever placement it stands on: the later action wins', () => {
    // A tablet is offline. On another one a child is removed, their events go, and a sibling
    // builds the same building again. Then the first tablet moves it, and syncs.
    const tomb = ev('child.deleted', { childId: C2 }, 1, { child: null });
    const again = [place('a', [6, 1], 3, { by: T2 }), spend('build', 'a', 3, { by: T2 })];
    for (const [at, plot] of [
      [5, [4, 4]],
      [2, [6, 1]],
    ] as const) {
      const log = [tomb, ...again, move(at, T1, ['a', [1, 1], [4, 4]])];
      const s = fold(log);
      expect(plots(s), `moved at ${at}`).toEqual({ a: plot });
      expect(displaced(s)).toEqual([]);
      expect(notes(s)).toEqual([]);
      const made = { sessionId: 's', requestId: 'r', workshopId: 'road-crew' };
      const stone = ev('material.produced', { ...made, materials: { stone: 100 } }, 0);
      expect(foldInventory([stone, ...log]).materials.stone, 'one price').toBe(95);
    }
  });
});

describe('a placement where a moved building stands', () => {
  it('sends it back to the plot it left last, else to the one it was placed on', () => {
    const twice = [
      place('a', [1, 1], 0),
      move(1, T1, ['a', [1, 1], [2, 2]]),
      move(2, T1, ['a', [2, 2], [3, 3]]),
    ];
    const last = fold([...twice, place('b', [3, 3], 3, { by: T2 })]);
    expect(plots(last)).toEqual({ a: [2, 2], b: [3, 3] });
    // It stands there by a move still: the next placement sends it to its first plot.
    const first = fold([
      ...twice,
      place('b', [3, 3], 3, { by: T2 }),
      place('c', [2, 2], 4, { by: T2 }),
    ]);
    expect(plots(first)).toEqual({ a: [1, 1], b: [3, 3], c: [2, 2] });
    const taken = fold([
      ...twice,
      place('c', [2, 2], 3, { by: T2 }),
      place('b', [3, 3], 4, { by: T2 }),
    ]);
    expect(plots(taken)).toEqual({ a: [1, 1], b: [3, 3], c: [2, 2] });
  });

  it('sends back all that stand there, or is displaced by the one that cannot', () => {
    const log = [
      place('a', [1, 1], 0),
      place('b', [2, 1], 1),
      move(2, T1, ['a', [1, 1], [5, 5]]),
      move(3, T1, ['b', [2, 1], [6, 5]]),
    ];
    const s = fold([...log, place('wide', [5, 5], 4, { by: T2 })]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [2, 1], wide: [5, 5] });
    // `c` was placed there: it stands, and so does the building that was moved beside it.
    const mixed = [place('a', [1, 1], 0), place('c', [6, 5], 1), log[2] as AnyEventEnvelope];
    const kept = fold([...mixed, place('wide', [5, 5], 4, { by: T2 })]);
    expect(plots(kept)).toEqual({ a: [5, 5], c: [6, 5] });
    expect(displaced(kept)).toEqual(['wide']);
  });
});

it('a building sent back to its first plot is as if it was never moved', () => {
  const log = [
    place('a', [1, 1], 0),
    move(1, T1, ['a', [1, 1], [3, 3]]),
    place('b', [3, 3], 2, { by: T2 }),
  ];
  // `T2` moves it on, as it last saw it: `T1` hears of the placement, not of that move.
  const s = fold([...log, move(3, T2, ['a', [3, 3], [6, 6]])]);
  expect(plots(s)).toEqual({ a: [6, 6], b: [3, 3] });
  expect(notes(s)).toEqual(['a T1 taken']);
});

describe('several go back at once', () => {
  it('one takes its first plot when its last one is all another has', () => {
    const s = fold([
      place('a', [1, 1], 0),
      place('b', [2, 1], 1),
      move(2, T1, ['b', [2, 1], [6, 5]]),
      move(3, T1, ['a', [1, 1], [2, 1]]),
      move(4, T1, ['a', [2, 1], [5, 5]]),
      place('wide', [5, 5], 5, { by: T2 }),
    ]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [2, 1], wide: [5, 5] });
    expect(displaced(s)).toEqual([]);
  });

  it('each to plots of its own, and never onto those of the newcomer', () => {
    // `b` moved through the plot `a` left: `a` goes back there, so `b` goes to its first plot.
    const s = fold([
      place('a', [1, 1], 0),
      place('b', [3, 3], 1),
      move(2, T1, ['a', [1, 1], [5, 5]]),
      move(3, T1, ['b', [3, 3], [1, 1]]),
      move(4, T1, ['b', [1, 1], [6, 5]]),
      place('wide', [5, 5], 5, { by: T2 }),
    ]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [3, 3], wide: [5, 5] });
    // Moved by one plot: where it stood is partly what the newcomer wants.
    const near = fold([
      place('wide', [2, 2], 0),
      move(1, T1, ['wide', [2, 2], [3, 2]]),
      place('a', [3, 2], 2, { by: T2 }),
    ]);
    expect(plots(near)).toEqual({ wide: [3, 2] });
    expect(displaced(near)).toEqual(['a']);
  });
});

describe('the price of a building once buildings move', () => {
  const stock = (log: readonly AnyEventEnvelope[]) => {
    const full = foldInventory(log);
    expect(foldInventory([...log].reverse())).toEqual(full);
    return full.materials.stone;
  };
  const make = (stone: number, ts: number, where?: Where) =>
    ev(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone } },
      ts,
      where,
    );
  const made = make(100, 0);
  const old = { by: OLD, child: C2 };
  const anywhere = move(1, T1, ['c', [0, 0], [0, 1]]);
  const twice = (kind: 'build' | 'project') => [
    place('a', [1, 1], 2),
    spend(kind, 'a', 2),
    place('a', [4, 4], 5, old),
    spend(kind, 'a', 5, old),
  ];

  it('is charged once from the first move on, and as it always was without one', () => {
    expect(stock([made, ...twice('build')])).toBe(90);
    expect(stock([made, anywhere, ...twice('build')])).toBe(95);
    // A move that comes in late, but sorts before prices already charged.
    expect(stock([made, ...twice('build'), move(3, T1, ['a', [1, 1], [2, 2]])])).toBe(95);
    // One that sorts after both prices gives none back.
    expect(stock([made, ...twice('build'), move(9, T1, ['a', [1, 1], [2, 2]])])).toBe(90);
  });

  it('every cost of a shared project is charged: an upgrade’s looks the same as the price', () => {
    expect(stock([made, ...twice('project')])).toBe(90);
    expect(stock([made, anywhere, ...twice('project')])).toBe(90);
    const upgraded = [upgrade('a', 2, 6, old), spend('project', 'a', 6, old, { stone: 7 })];
    expect(stock([made, anywhere, ...twice('project'), ...upgraded])).toBe(83);
    // Written at the time of a placement whose own price is missing, before its mark.
    const [first, price] = twice('project') as [AnyEventEnvelope, AnyEventEnvelope];
    const next = [place('a', [4, 4], 5, old), spend('project', 'a', 5, old, { stone: 7 })];
    expect(stock([made, anywhere, first, price, ...next, upgrade('a', 2, 9, old)])).toBe(88);
  });

  it('the second price is left out whatever it is, and whenever it was written', () => {
    const paid = [place('a', [1, 1], 2), spend('build', 'a', 2)];
    // The clock was set between the placement and its price: back, or an hour on.
    for (const at of [4, 5 + 3_600_000]) {
      const again = [place('a', [4, 4], 5, old), spend('build', 'a', at, old)];
      expect(stock([made, anywhere, ...paid, ...again]), `${at}`).toBe(95);
    }
    // The recipe changed between two versions of the app.
    const dearer = [place('a', [4, 4], 5, old), spend('build', 'a', 5, old, { stone: 7 })];
    expect(stock([made, anywhere, ...paid, ...dearer])).toBe(95);
    // The app was closed before the first price was written: the next one is the price.
    expect(stock([made, anywhere, place('a', [1, 1], 2), ...dearer])).toBe(93);
    // Two tablets pay for two buildings: two prices.
    const two = [place('b', [4, 4], 2, old), spend('build', 'b', 2, old)];
    expect(stock([made, anywhere, ...paid, ...two])).toBe(90);
  });

  it('only a second `build` of one building is free: all else is charged each time', () => {
    const kinds = { build: ['a', 'road'], upgrade: ['a'], project: ['a'], decor: ['a'] } as const;
    for (const [kind, refs] of Object.entries(kinds))
      for (const ref of refs) {
        const costs = [3, 4, 5].map((at) => spend(kind as keyof typeof kinds, ref, at));
        const home = kind === 'build' && ref === 'a';
        expect(stock([made, anywhere, ...costs]), `${kind} ${ref}`).toBe(home ? 95 : 85);
        expect(stock([made, ...costs]), `${kind} ${ref}, no move`).toBe(85);
      }
    // Of two buildings, each its own.
    expect(stock([made, anywhere, spend('build', 'a', 3), spend('build', 'b', 4)])).toBe(90);
  });

  it('a price that sorts before its placement is the price', () => {
    // A version before #357 wrote the two apart, and its clock was set back in between.
    const log = [spend('build', 'a', 1), place('a', [1, 1], 2)];
    const again = [place('a', [4, 4], 5, old), spend('build', 'a', 5, old)];
    expect(stock([made, ...log, anywhere, ...again])).toBe(95);
    // Both of them do.
    expect(stock([made, anywhere, spend('build', 'a', 2), ...again.reverse()])).toBe(95);
  });

  it('an upgrade and a decoration are no price', () => {
    const paid = [place('a', [1, 1], 2), spend('build', 'a', 2), place('a', [4, 4], 5)];
    for (const kind of ['decor', 'upgrade'] as const)
      expect(stock([made, anywhere, ...paid, spend(kind, 'a', 5)])).toBe(90);
    // The app was closed before the home's price was written, and the home was upgraded.
    const log = [place('a', [1, 1], 2), upgrade('a', 2, 3), spend('upgrade', 'a', 3)];
    const again = [place('a', [4, 4], 5, old), spend('build', 'a', 5, old)];
    expect(stock([made, anywhere, ...log, ...again])).toBe(90);
  });

  it('every road stone is charged, though it is a `build` too', () => {
    const stone = (ts: number, where?: Where) => spend('build', 'road', ts, where, { stone: 1 });
    const log = [place('a', [1, 1], 2), spend('build', 'a', 2), stone(3), stone(4, old), stone(5)];
    expect(stock([made, anywhere, stone(1), ...log])).toBe(91);
  });

  it('a second price that is left out never touches the stock, so nobody else builds for free', () => {
    const log = [make(12, 0), anywhere, ...twice('build')];
    // 7 are left, not 2: a sibling's building of 5 is paid in full.
    expect(stock([...log, place('b', [6, 6], 7), spend('build', 'b', 7)])).toBe(2);
  });

  /** What the log leaves when every cost is charged, by `ts` and then id: the rule without moves. */
  const asBefore = (log: readonly AnyEventEnvelope[]) => {
    let left: number | undefined;
    for (const e of [...log].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) {
      const { materials } = e.payload as { materials?: Recipe };
      if (e.type === 'material.produced') left = (left ?? 0) + (materials?.stone ?? 0);
      if (e.type === 'material.spent') left = Math.max(0, (left ?? 0) - (materials?.stone ?? 0));
    }
    return left;
  };

  it('a log without a move leaves what it always did, whatever an older server stored at one time', () => {
    // Before #358 the server stored everything more than 24 h ahead at the time it came in.
    const together = (...log: AnyEventEnvelope[]) =>
      log.map((e) => ({ ...e, ts: T0 + 50, clientTs: e.ts }));
    const gain = (ts: number) => make(10, ts);
    const cost = (ts: number) => spend('decor', 'x', ts, undefined, { stone: 10 });
    const first = [gain(0), cost(1)];
    for (const [name, pair, left] of [
      ['cost, gain', [cost(101), gain(102)], 10],
      ['gain, cost', [gain(101), cost(102)], 0],
      ['gain, gain', [gain(101), gain(102)], 20],
      ['cost, cost', [cost(101), cost(102)], 0],
    ] as const) {
      const log = [...first, ...together(...pair)];
      expect(stock(log), name).toBe(left);
      expect(asBefore(log), name).toBe(left);
    }
    // Any log of several tablets.
    const what = fc.constantFrom('gain', 'gain', 'build', 'project', 'upgrade', 'decor', 'road');
    const step = fc.record({
      what,
      by: fc.constantFrom(T1, T2, OLD),
      n: fc.integer({ min: 1, max: 9 }),
    });
    let met = 0;
    fc.assert(
      fc.property(
        fc.array(step, { minLength: 2, maxLength: 14 }),
        fc.subarray([T1, T2, OLD]),
        fc.integer({ min: 1, max: 16 }),
        (steps, ahead, received) => {
          const log = steps.flatMap(({ what, by, n }, i) => {
            const at = i + 1;
            const pay = (kind: Parameters<typeof spend>[0], ref: string) =>
              spend(kind, ref, at, { by }, { stone: n });
            const events =
              what === 'gain'
                ? [make(n, at, { by })]
                : what === 'build' || what === 'project'
                  ? [place('a', [1, 1], at, { by }), pay(what, 'a')]
                  : what === 'upgrade'
                    ? [upgrade('a', 2, at, { by }), pay('project', 'a')]
                    : [what === 'road' ? pay('build', 'road') : pay('decor', 'x')];
            const fast = ahead.includes(by);
            if (fast) met += events.length;
            return fast
              ? events.map((e) => ({ ...e, ts: T0 + received, clientTs: e.ts + 100 }))
              : events;
          });
          expect(stock(log)).toBe(asBefore(log));
        },
      ),
      { numRuns: 3_000 },
    );
    expect(met).toBeGreaterThan(3_000);
  });

  it('whatever the clocks say, a home is paid once and everything else each time', () => {
    const DAY = 86_400_000;
    const action = fc.record({
      by: fc.constantFrom(T1, T2, OLD),
      what: fc.constantFrom('place', 'place', 'upgrade', 'stone'),
      building: fc.constantFrom('a' as const, 'b' as const),
      slot: fc.integer({ min: 1, max: 60 }),
      gap: fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, fc.integer({ min: 1, max: 9 })),
      cost: fc.constantFrom(1, 5, 7),
    });
    let spared = 0;
    fc.assert(
      fc.property(
        fc.uniqueArray(action, {
          minLength: 1,
          maxLength: 9,
          selector: (a) => `${a.by} ${a.slot}`,
        }),
        (actions) => {
          const log = [made, anywhere];
          let due = 0;
          const prices: AnyEventEnvelope[] = [];
          for (const { by, what, building, slot, gap, cost } of actions.sort(
            (a, b) => a.slot - b.slot,
          )) {
            const [at, where] = [slot * 10, { by }];
            // One tablet is two days ahead: the server stores all it wrote at one time.
            const stored = (e: AnyEventEnvelope): AnyEventEnvelope =>
              by === T2 ? { ...e, ts: T0 + 305, clientTs: e.ts + 2 * DAY } : e;
            if (what === 'stone') {
              log.push(stored(spend('build', 'road', at, where, { stone: cost })));
              due += cost;
              continue;
            }
            log.push(
              stored(
                what === 'place'
                  ? place(building, [1, 1], at, where)
                  : upgrade(building, 2, at, where),
              ),
            );
            // `a` is a shared project and `b` a home, whose upgrades name themselves.
            const kind = building === 'a' ? 'project' : what === 'place' ? 'build' : 'upgrade';
            const paid = stored(spend(kind, building, at + gap, where, { stone: cost }));
            log.push(paid);
            if (kind === 'build') prices.push(paid);
            else due += cost;
          }
          const [first, ...others] = prices.sort(compareEvents);
          spared += others.length;
          const { materials } = (first?.payload ?? { materials: {} }) as { materials: Recipe };
          expect(100 - (stock(log) ?? 0)).toBe(due + (materials.stone ?? 0));
        },
      ),
      { numRuns: 3_000 },
    );
    // About 1,610 in a run, give or take 48: far enough below for no run to miss it by chance.
    expect(spared).toBeGreaterThan(1_000);
  });
});

describe('a tablet that does not know moves (02 §4.3)', () => {
  it('builds where a moved building stands: that one goes back, before or after the move', () => {
    for (const at of [1, 3]) {
      const log = [
        place('a', [1, 1], 0),
        move(2, T1, ['a', [1, 1], [4, 4]]),
        place('b', [4, 4], at, { by: OLD }),
      ];
      expect(plots(fold(log)), `placed at ${at}`).toEqual({ a: [1, 1], b: [4, 4] });
      expect(plots(seenByOld(log))).toEqual({ a: [1, 1], b: [4, 4] });
      expect(notes(fold(log))).toEqual(['a T1 taken']);
    }
  });

  it('its own log, once it is updated, ends with one price and one building', () => {
    const produced = ev(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone: 100 } },
      0,
    );
    const log = [
      produced,
      place('a', [1, 1], 1),
      spend('build', 'a', 1),
      move(2, T1, ['a', [1, 1], [4, 4]]),
      // T1 builds on the plot `a` left. The old tablet still sees `a` there.
      place('b', [1, 1], 3),
      spend('build', 'b', 3),
    ];
    expect(plots(seenByOld(log))).toEqual({ a: [1, 1] });
    expect(displaced(seenByOld(log))).toEqual(['b']);
    // So its child builds `b` once more, and pays again.
    log.push(place('b', [6, 6], 4, { by: OLD }), spend('build', 'b', 4, { by: OLD }));
    const old = log.filter((e) => e.type !== 'building.moved');
    expect(plots(seenByOld(log))).toEqual({ a: [1, 1], b: [6, 6] });
    expect(foldInventory(old).materials.stone).toBe(85);
    // The same log on the updated tablet.
    const now = fold(log);
    expect(plots(now)).toEqual({ a: [4, 4], b: [1, 1] });
    expect(displaced(now)).toEqual([]);
    expect(foldInventory(log).materials.stone).toBe(90);
  });
});
