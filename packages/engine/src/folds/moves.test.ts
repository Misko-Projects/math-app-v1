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
import { unappliedMoves } from './moves';
import { sortEvents } from './order';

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
  const made = ev(
    'material.produced',
    { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone: 100 } },
    0,
  );
  const old = { by: OLD, child: C2 };
  const anywhere = move(1, T1, ['c', [0, 0], [0, 1]]);
  const twice = (kind: 'build' | 'project') => [
    place('a', [1, 1], 2),
    spend(kind, 'a', 2),
    place('a', [4, 4], 5, old),
    spend(kind, 'a', 5, old),
  ];

  it('is charged once from the first move on, and as it always was without one', () => {
    for (const kind of ['build', 'project'] as const) {
      expect(stock([made, ...twice(kind)])).toBe(90);
      expect(stock([made, anywhere, ...twice(kind)])).toBe(95);
    }
    // A move that comes in late, but sorts before prices already charged.
    expect(stock([made, ...twice('build'), move(3, T1, ['a', [1, 1], [2, 2]])])).toBe(95);
    // One that sorts after both prices gives none back.
    expect(stock([made, ...twice('build'), move(9, T1, ['a', [1, 1], [2, 2]])])).toBe(90);
  });

  it('never leaves out an upgrade, even one that costs what the building did', () => {
    const project = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    // Straight after the placement, by the same tablet.
    const next = [upgrade('a', 2, 3), spend('project', 'a', 3)];
    expect(stock([made, anywhere, ...project, ...next])).toBe(90);
    // By another tablet, with the first price between the upgrade and its cost.
    const other = [upgrade('a', 2, 1, old), spend('project', 'a', 3, old)];
    expect(stock([made, anywhere, ...project, ...other])).toBe(90);
    // By the tablet that paid a second time, straight after it.
    const again = [
      place('a', [4, 4], 5, old),
      spend('project', 'a', 5, old),
      upgrade('a', 2, 6, old),
      spend('project', 'a', 6, old),
    ];
    expect(stock([made, anywhere, ...project, ...again])).toBe(90);
    // After a building that was placed again for nothing.
    const free = [place('a', [4, 4], 5), upgrade('a', 2, 6), spend('project', 'a', 6)];
    expect(stock([made, anywhere, ...project, ...free])).toBe(90);
    // By another tablet, while one that placed it again for nothing owes no price.
    const elsewhere = [
      upgrade('a', 2, 4, old),
      place('a', [4, 4], 5),
      spend('project', 'a', 6, old),
    ];
    expect(stock([made, anywhere, ...project, ...elsewhere])).toBe(90);
    // Upgrades that name themselves are charged wherever they come.
    const named = [place('a', [4, 4], 5, old), spend('upgrade', 'a', 5, old)];
    expect(stock([made, anywhere, ...project, ...named])).toBe(90);
  });

  it('an upgrade whose clock put it around the placement is charged too', () => {
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    const bought = (price: number, mark: number, placed: number, cost: number) =>
      stock([
        made,
        anywhere,
        ...paid,
        spend('project', 'a', price, old),
        upgrade('a', 2, mark, old),
        place('a', [4, 4], placed, old),
        spend('project', 'a', cost, old),
      ]);
    // Two prices and an upgrade, in any order one tablet's changing clock can give them: the
    // upgrade is always charged, and the second price at most once.
    for (const order of [
      [4, 5, 6, 7],
      [5, 4, 6, 7],
      [4, 7, 6, 5],
      [6, 4, 5, 7],
      [7, 4, 5, 6],
      [6, 7, 5, 4],
      [4, 7, 5, 6],
    ] as [number, number, number, number][])
      expect([85, 90], order.join()).toContain(bought(...order));
    // One price and one upgrade are charged, and the third cost is left out.
    expect(bought(4, 5, 6, 7)).toBe(90);
    expect(bought(4, 7, 5, 6)).toBe(90);
    // An upgrade on a tablet whose clock is behind the placement: its cost is not the price.
    const behind = [upgrade('a', 2, 1, old), spend('project', 'a', 1, old, { stone: 7 })];
    const second = [place('a', [4, 4], 5, old), spend('project', 'a', 5, old)];
    expect(stock([made, anywhere, ...behind, ...paid, ...second])).toBe(88);
    // Around a placement for nothing, which leaves no price to come once it is upgraded.
    const early = [upgrade('a', 2, 4), place('a', [4, 4], 5), spend('project', 'a', 6)];
    expect(stock([made, anywhere, ...paid, ...early])).toBe(90);
    const next = [
      place('a', [4, 4], 5),
      upgrade('a', 2, 6),
      spend('project', 'a', 6),
      spend('project', 'a', 8),
      upgrade('a', 3, 9),
    ];
    expect(stock([made, anywhere, ...paid, ...next])).toBe(85);
    const other = [place('a', [4, 4], 5), spend('project', 'a', 6, old), upgrade('a', 2, 7, old)];
    expect(stock([made, anywhere, ...paid, ...other])).toBe(90);
    // A placement whose price was never written (the app was closed between the two), and an
    // upgrade whose mark comes after its cost: only the mark shows what the cost was for.
    const unpaid = [place('a', [4, 4], 5, old), spend('project', 'a', 6, old)];
    expect(stock([made, anywhere, ...paid, ...unpaid])).toBe(95);
    expect(stock([made, anywhere, ...paid, ...unpaid, upgrade('a', 3, 7, old)])).toBe(90);
    // The next upgrade's cost comes before its mark as well: both are charged in the end.
    const more = [upgrade('a', 2, 7, old), spend('project', 'a', 8, old)];
    expect(stock([made, anywhere, ...paid, ...unpaid, ...more])).toBe(90);
    expect(stock([made, anywhere, ...paid, ...unpaid, ...more, upgrade('a', 3, 9, old)])).toBe(85);
    // A cost that is for something else.
    const decor = [place('a', [4, 4], 5), spend('decor', 'a', 6)];
    expect(stock([made, anywhere, ...paid, ...decor])).toBe(90);
  });

  it('in any order a clock can give, no upgrade is free and no price but a second one is left out', () => {
    const cost = fc.constantFrom(5, 7);
    const time = fc.integer({ min: 2, max: 30 });
    // Placed again: at a time, and paid at another unless the app was closed before that.
    const retry = fc.record({ at: time, paid: fc.option(time), price: cost });
    const bought = fc.record({ mark: time, paid: time, price: cost });
    let spared = 0;
    fc.assert(
      fc.property(
        fc.array(retry, { maxLength: 3 }),
        fc.array(bought, { maxLength: 2 }),
        (retries, upgrades) => {
          const log = [made, anywhere, place('a', [1, 1], 2), spend('project', 'a', 2)];
          let seconds = 0;
          for (const { at, paid, price } of retries) {
            log.push(place('a', [4, 4], at, old));
            if (paid === null) continue;
            log.push(spend('project', 'a', paid, old, { stone: price }));
            seconds += price;
          }
          let due = 5;
          upgrades.forEach(({ mark, paid, price }, i) => {
            log.push(upgrade('a', i === 0 ? 2 : 3, mark, old));
            log.push(spend('project', 'a', paid, old, { stone: price }));
            due += price;
          });
          const charged = 100 - (stock(log) ?? 0);
          expect(charged).toBeGreaterThanOrEqual(due);
          expect(charged).toBeLessThanOrEqual(due + seconds);
          if (charged < due + seconds) spared += 1;
        },
      ),
      { numRuns: 3_000 },
    );
    expect(spared).toBeGreaterThan(300);
  });

  it('what is charged and given back never makes materials', () => {
    // 7 stone: the price leaves 2, and the second price is left out. The upgrade's mark charges
    // the 2 there are, and its cost gives them back before it takes them.
    const few = ev(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone: 7 } },
      0,
    );
    const log = [
      few,
      anywhere,
      place('a', [1, 1], 2),
      spend('project', 'a', 2),
      place('a', [4, 4], 5, old),
      spend('project', 'a', 5, old),
    ];
    expect(stock(log)).toBe(2);
    expect(stock([...log, upgrade('a', 2, 6, old)])).toBe(0);
    const cost = spend('project', 'a', 7, old, { stone: 1 });
    expect(stock([...log, upgrade('a', 2, 6, old), cost])).toBe(1);
  });

  it('charges what it cannot be sure of', () => {
    const paid = [place('a', [1, 1], 2), spend('build', 'a', 2)];
    // A second price that sorts before its placement (a clock set back between the two).
    const early = [spend('build', 'a', 4, old), place('a', [4, 4], 5, old)];
    expect(stock([made, anywhere, ...paid, ...early])).toBe(90);
    // A second price of another amount (the recipe changed between two versions of the app).
    const dearer = [place('a', [4, 4], 5, old), spend('build', 'a', 5, old, { stone: 7 })];
    expect(stock([made, anywhere, ...paid, ...dearer])).toBe(88);
    // Two tablets pay for two buildings: two prices.
    const two = [place('b', [4, 4], 2, old), spend('build', 'b', 2, old)];
    expect(stock([made, anywhere, ...paid, ...two])).toBe(90);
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
