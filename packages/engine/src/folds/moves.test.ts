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

  /** 100 of each material, less what the log takes. */
  const left = (log: readonly AnyEventEnvelope[]) => {
    const all = { stone: 100, light: 100, plank: 100 };
    const produced = ev(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: all },
      0,
    );
    stock([produced, anywhere, ...log]);
    return foldInventory([produced, anywhere, ...log]).materials;
  };

  it('an upgrade whose mark sorts before the first placement is not taken for the price', () => {
    const first = { stone: 10, light: 10, plank: 10 };
    const second = { light: 10, plank: 10 };
    const log = [
      upgrade('a', 2, 2, old),
      place('a', [1, 1], 100),
      spend('project', 'a', 100, undefined, first),
      spend('project', 'a', 102, old, second),
      place('a', [4, 4], 200, old),
      spend('project', 'a', 200, old, first),
      upgrade('a', 2, 300),
      spend('project', 'a', 301, undefined, second),
    ];
    expect(left(log)).toEqual({ stone: 90, light: 70, plank: 70 });
  });

  it('an upgrade next to a placement whose price was never written is charged', () => {
    // An older version was closed between the two writes, and its clock was put right after that.
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    const bought = [upgrade('a', 2, 4, old), spend('project', 'a', 6, old)];
    expect(left([...paid, place('a', [4, 4], 5, old), ...bought]).stone).toBe(90);
  });

  it('a batch the server took in two parts still counts as one', () => {
    // The placement ends one sync and is clamped. Its price comes with the next, just inside the
    // 24 hours, and an upgrade after it is clamped again.
    const at = (e: AnyEventEnvelope, stored: number, written: number) =>
      ({ ...e, ts: T0 + stored, clientTs: T0 + written }) as AnyEventEnvelope;
    const split = [
      at(place('a', [4, 4], 0, old), 100, 86_401_000),
      spend('project', 'a', 86_401_000, old),
      at(upgrade('a', 2, 0, old), 2_000, 86_402_500),
      at(spend('project', 'a', 0, old), 2_000, 86_402_501),
    ];
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    expect(left([...paid, ...split]).stone).toBe(90);
    // The first placement of a building: its price is due, though the upgrade was paid before it.
    expect(left(split).stone).toBe(90);
  });

  it('of two prices, the one that sorts last is left out, the first placement’s too', () => {
    // The first placement ends one sync and is clamped; its price comes with the next. Another
    // tablet's whole batch sorts between the two.
    const split = [
      { ...place('a', [1, 1], 100), clientTs: T0 + 86_401_000 },
      spend('project', 'a', 86_401_000),
    ];
    const between = [place('a', [4, 4], 500, old), spend('project', 'a', 500, old)];
    expect(left([...split, ...between]).stone).toBe(95);
    // Whatever else was charged in the meantime.
    const other = spend('project', 'a', 900, old);
    expect(left([...split, ...between, other]).stone).toBe(90);
    // An upgrade in between whose mark sorts after its cost leaves the first price due.
    const upgraded = [spend('project', 'a', 500, old), upgrade('a', 2, 900, old)];
    expect(left([...split, ...upgraded]).stone).toBe(90);
  });

  it('an upgrade of a home is no price of it', () => {
    // The app was closed before the home's price was written, and the home was upgraded.
    const log = [place('a', [1, 1], 2), upgrade('a', 2, 3), spend('upgrade', 'a', 3)];
    const again = [place('a', [4, 4], 5, old), spend('build', 'a', 5, old)];
    expect(left([...log, ...again]).stone).toBe(90);
    expect(left([...log, ...again, ...again.map((e) => ({ ...e, id: `${e.id}x` }))]).stone).toBe(
      90,
    );
  });

  it('an upgrade that repeats the time of a placement that was never paid is charged', () => {
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    const unpaid = place('a', [4, 4], 9, old);
    for (const mark of [4, 9])
      expect(
        left([...paid, unpaid, upgrade('a', 2, mark, old), spend('project', 'a', 9, old)]).stone,
        `marked at ${mark}`,
      ).toBe(90);
    // Two upgrades, two costs.
    const marks = [upgrade('a', 2, 6, old), upgrade('a', 3, 7, old)];
    const costs = [spend('project', 'a', 8, old), spend('project', 'a', 9, old)];
    expect(left([...paid, unpaid, ...marks, ...costs]).stone).toBe(85);
  });

  it('a building an older version paid for in a second write is not paid for again', () => {
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 4)];
    const again = [place('a', [4, 4], 9, old), spend('project', 'a', 9, old)];
    expect(left([...paid, ...again]).stone).toBe(95);
    // Neither is an upgrade, when the first price was never written.
    const bought = [upgrade('a', 2, 3), spend('project', 'a', 4)];
    expect(left([place('a', [1, 1], 2), ...bought, ...again]).stone).toBe(90);
    // An upgrade that sorts before the first placement is no price for it.
    const early = [upgrade('a', 2, 1, old), spend('project', 'a', 1, old)];
    expect(left([...early, place('a', [1, 1], 2), spend('project', 'a', 2)]).stone).toBe(90);
  });

  it('every road stone is charged, though it is a `build` too', () => {
    const stone = (ts: number, where?: Where) => spend('build', 'road', ts, where, { stone: 1 });
    const log = [place('a', [1, 1], 2), spend('build', 'a', 2), stone(3), stone(4, old), stone(5)];
    expect(left([stone(1), ...log]).stone).toBe(91);
  });

  it('a second price that is left out never touches the stock, so nobody else builds for free', () => {
    const few = ev(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone: 12 } },
      0,
    );
    const first = [few, anywhere, place('a', [1, 1], 2), spend('project', 'a', 2)];
    const again = [place('a', [4, 4], 5, old), spend('project', 'a', 5, old)];
    // A sibling's building between the upgrade's mark and its cost.
    const rest = [
      upgrade('a', 2, 6, old),
      place('b', [6, 6], 7),
      spend('build', 'b', 7),
      spend('project', 'a', 8, old, { stone: 1 }),
    ];
    expect(stock([...first, ...again, ...rest])).toBe(1);
    expect(stock([...first, ...rest])).toBe(1);
  });

  it('a clamped batch is known by the time its tablet wrote it', () => {
    // All of it is stored at the time it was received (08 §4).
    const far = (e: AnyEventEnvelope, written: number) => ({ ...e, clientTs: e.ts + written });
    const log = [
      ...[place('a', [1, 1], 2), spend('project', 'a', 2)],
      ...[far(place('a', [4, 4], 50, old), 1), far(spend('project', 'a', 50, old), 1)],
      ...[far(upgrade('a', 2, 50, old), 20_000), far(spend('project', 'a', 50, old), 20_003)],
    ];
    expect(left(log).stone).toBe(90);
  });

  it('whatever the clocks say, the first price and every upgrade are charged, and nothing else', () => {
    const DAY = 86_400_000;
    const KIND = { a: 'project', b: 'build' } as const;
    type Price = { ts: number; id: string; cost: number };
    // What a tablet does: it writes the mark, then the cost. A version before #357 wrote a price
    // some milliseconds after the placement.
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
          const prices = { a: [] as Price[], b: [] as Price[] };
          let unsure = 0;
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
            // `a` is a shared project and `b` a home, whose upgrades name themselves.
            const kind = what === 'upgrade' && building === 'b' ? 'upgrade' : KIND[building];
            log.push(
              stored(
                what === 'place'
                  ? place(building, [1, 1], at, where)
                  : upgrade(building, 2, at, where),
              ),
            );
            const paid = stored(spend(kind, building, at + gap, where, { stone: cost }));
            log.push(paid);
            if (what === 'place') {
              prices[building].push({ ts: paid.ts, id: paid.id, cost });
              if (building === 'a' && gap > 0) unsure += 1;
            } else due += cost;
          }
          for (const all of [prices.a, prices.b]) {
            const [first, ...others] = all.sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
            due += first?.cost ?? 0;
            spared += others.length;
          }
          const charged = 100 - (stock(log) ?? 0);
          if (unsure === 0) expect(charged).toBe(due);
          else expect(charged).toBeGreaterThanOrEqual(due - (prices.a[0]?.cost ?? 0) + 1);
        },
      ),
      { numRuns: 3_000 },
    );
    expect(spared).toBeGreaterThan(3_000);
  });

  it('one placement explains one project cost, and none that was written before it', () => {
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    const again = [place('a', [4, 4], 5, old), spend('project', 'a', 5, old)];
    // An upgrade right after it, whose mark got a later time than its cost.
    const next = [spend('project', 'a', 6, old), upgrade('a', 2, 9, old)];
    expect(stock([made, anywhere, ...paid, ...again, ...next])).toBe(90);
    // A placement of a tablet two days ahead, never paid; then its clock was put right.
    const ahead = { ...place('a', [4, 4], 5, old), clientTs: T0 + 2 * 86_400_000 };
    expect(stock([made, anywhere, ...paid, ahead, ...next])).toBe(90);
  });

  it('a placement explains one cost of its own tablet, even in the same millisecond', () => {
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2)];
    const again = place('a', [4, 4], 5, old);
    const upgraded = (where: Where) => [upgrade('a', 2, 5, where), spend('project', 'a', 5, where)];
    expect(left([...paid, again, spend('project', 'a', 5, old), ...upgraded(old)]).stone).toBe(90);
    expect(left([...paid, again, ...upgraded({ by: T2 })]).stone).toBe(90);
  });

  it('charges a project cost it cannot be sure of, never a building’s twice', () => {
    for (const kind of ['build', 'project'] as const) {
      const paid = [place('a', [1, 1], 2), spend(kind, 'a', 2)];
      // The clock was set between the placement and its price: back, or an hour on.
      for (const at of [4, 5 + 3_600_000]) {
        const again = [place('a', [4, 4], 5, old), spend(kind, 'a', at, old)];
        expect(stock([made, anywhere, ...paid, ...again]), `${kind} ${at}`).toBe(
          kind === 'build' ? 95 : 90,
        );
      }
      // Another price (the recipe changed between two versions of the app).
      const dearer = [place('a', [4, 4], 5, old), spend(kind, 'a', 5, old, { stone: 7 })];
      expect(stock([made, anywhere, ...paid, ...dearer])).toBe(95);
      // The app was closed before the first price was written: the next one is the price.
      expect(stock([made, anywhere, place('a', [1, 1], 2), ...dearer])).toBe(93);
      // Two tablets pay for two buildings: two prices.
      const two = [place('b', [4, 4], 2, old), spend(kind, 'b', 2, old)];
      expect(stock([made, anywhere, ...paid, ...two])).toBe(90);
    }
    // What is for something else is charged, by whatever name.
    const paid = [place('a', [1, 1], 2), spend('project', 'a', 2), place('a', [4, 4], 5)];
    for (const kind of ['decor', 'upgrade'] as const)
      expect(stock([made, anywhere, ...paid, spend(kind, 'a', 5)])).toBe(90);
  });
});

describe('a move the server put before the placement (08 §4: a clock more than a day ahead)', () => {
  const HOUR = 3_600_000;
  /** Written by T2, `written` after T0, and stored at the time it was received. */
  const far = (e: AnyEventEnvelope, written: number, at: number): AnyEventEnvelope => ({
    ...e,
    ts: T0 + at,
    clientTs: T0 + written,
  });
  const placed = place('a', [1, 1], 23 * HOUR);
  const moved = (at: number, from: Plot, to: Plot) =>
    far(move(0, T2, ['a', from, to]), 25 * HOUR + at, at);

  it('waits for the building, which then stands where it was moved', () => {
    const newcomer = far(place('b', [1, 1], 0, { by: T2 }), 25 * HOUR + 2, 2);
    const log = [placed, moved(1, [1, 1], [4, 4]), newcomer];
    const s = fold(log);
    expect(plots(s)).toEqual({ a: [4, 4], b: [1, 1] });
    expect([displaced(s), notes(s)]).toEqual([[], []]);
    expect(s._waiting).toEqual([]);
    // The last of two, and a later move from another tablet.
    const twice = [placed, moved(1, [1, 1], [4, 4]), moved(2, [4, 4], [6, 6])];
    expect(plots(fold(twice))).toEqual({ a: [6, 6] });
    expect(plots(fold([...twice, move(24 * HOUR, T1, ['a', [6, 6], [2, 2]])]))).toEqual({
      a: [2, 2],
    });
    // It stands there by a move, so a placement on it sends it back to the plot it left last.
    const back = fold([...twice, place('c', [6, 6], 24 * HOUR)]);
    expect(plots(back)).toEqual({ a: [4, 4], c: [6, 6] });
    expect(notes(back)).toEqual(['a T2 taken']);
  });

  it('is told when another building has the plots, and the building stands where it was placed', () => {
    const s = fold([placed, moved(1, [1, 1], [4, 4]), place('b', [4, 4], 5)]);
    expect(plots(s)).toEqual({ a: [1, 1], b: [4, 4] });
    expect(notes(s)).toEqual(['a T2 taken']);
  });

  it('is told too when the building has no plots at all, and is not tried again', () => {
    const log = [
      ...[placed, moved(1, [1, 1], [4, 4])],
      ...[place('b', [4, 4], 5), place('c', [1, 1], 6)],
    ];
    const s = fold(log);
    expect([displaced(s), notes(s)]).toEqual([['a'], ['a T2 taken']]);
    expect(plots(fold([...log, place('a', [6, 6], 24 * HOUR)]))).toMatchObject({ a: [6, 6] });
  });

  it('does not wait once a child was removed, nor for a move the server kept', () => {
    const early = moved(1, [1, 1], [4, 4]);
    const gone = (at: number) => ev('child.deleted', { childId: C1 }, at, { child: null });
    // The first `a` was the removed child's, and the log was purged. A sibling builds it anew.
    const theirs = place('a', [6, 6], 5, { child: C2 });
    for (const at of [0, 3])
      expect(plots(fold([early, gone(at), theirs])), `removed at ${at}`).toEqual({ a: [6, 6] });
    expect(plots(fold([move(1, T2, ['a', [1, 1], [4, 4]]), placed]))).toEqual({ a: [1, 1] });
  });

  it('a move onto taken plots leaves an earlier one that holds', () => {
    const other = { ...moved(2, [1, 1], [6, 6]), deviceId: T1 };
    const s = fold([placed, place('b', [6, 6], 0), moved(1, [1, 1], [4, 4]), other]);
    expect(plots(s)).toEqual({ a: [4, 4], b: [6, 6] });
    expect(notes(s)).toEqual(['a T1 taken']);
  });

  it('any id will do, `__proto__` too', () => {
    const id = '__proto__';
    const far1 = far(move(0, T2, [id, [1, 1], [4, 4]]), 25 * HOUR, 1);
    const late = ev(
      'building.placed',
      { instanceId: id, buildingId: 'a', plot: [1, 1] },
      23 * HOUR,
    );
    expect(Object.entries(fold([far1, late]).buildings).map(([k, b]) => [k, b.plot])).toEqual([
      [id, [4, 4]],
    ]);
  });

  it('in any order, every building stands once or waits for plots, and no two share one', () => {
    const plot = fc.constantFrom<Plot>([1, 1], [2, 1], [3, 1], [4, 1]);
    const id = fc.constantFrom<BuildingId>('a', 'b', 'c', 'wide');
    const time = fc.integer({ min: 1, max: 40 });
    const list = fc.uniqueArray(fc.tuple(id, plot, plot), {
      minLength: 1,
      maxLength: 3,
      selector: ([i]) => i,
    });
    const deleted = fc.option(time, { freq: 4 });
    let waited = 0;
    fc.assert(
      fc.property(
        fc.array(fc.tuple(id, plot, time), { minLength: 1, maxLength: 6 }),
        fc.array(fc.tuple(list, time, fc.boolean()), { minLength: 1, maxLength: 6 }),
        deleted,
        (placements, lists, gone) => {
          const log = placements.map(([i, p, at]) => place(i, p, at, { child: C2 }));
          for (const [moves, at, kept] of lists) {
            const e = move(at, kept ? T1 : T2, ...moves);
            log.push(kept ? e : { ...e, clientTs: e.ts + 25 * HOUR });
          }
          if (gone !== null) log.push(ev('child.deleted', { childId: C1 }, gone, { child: null }));
          const s = fold(log);
          if (gone !== null) expect(s._waiting ?? []).toEqual([]);
          else waited += s._waiting ? 1 : 0;
          const standing = Object.entries(s.buildings);
          const all = standing.flatMap(([, b]) => covered(game, b.buildingId, b.plot));
          expect(new Set(all).size).toBe(all.length);
          expect([...standing.map(([i]) => i), ...displaced(s)].sort()).toEqual(
            [...new Set(placements.map(([i]) => i))].sort(),
          );
          for (const w of s._waiting ?? [])
            expect(w.moves.some((m) => !placements.some(([i]) => i === m.instanceId))).toBe(true);
        },
      ),
      { numRuns: 2_000 },
    );
    expect(waited).toBeGreaterThan(300);
  });

  describe('of several buildings', () => {
    const list = (at = 1) =>
      far(move(0, T2, ['a', [1, 1], [4, 4]], ['b', [2, 2], [3, 3]]), 25 * HOUR, at);
    const b = place('b', [2, 2], 0);

    it('moves all of them when the last one is placed, or none', () => {
      expect(plots(fold([b, list()]))).toEqual({ b: [2, 2] });
      expect(plots(fold([b, list(), placed]))).toEqual({ a: [4, 4], b: [3, 3] });
      const s = fold([b, place('c', [3, 3], 0), list(), placed]);
      expect(plots(s)).toEqual({ a: [1, 1], b: [2, 2], c: [3, 3] });
      expect(notes(s)).toEqual(['a T2 taken', 'b T2 taken']);
    });

    it('does not undo a later move of one of them', () => {
      const s = fold([b, list(), move(5, T1, ['b', [2, 2], [6, 6]]), placed]);
      expect(plots(s)).toEqual({ a: [1, 1], b: [6, 6] });
      expect(notes(s)).toEqual(['a T2 moved', 'b T2 moved']);
    });

    it('moves the others when a child was removed and one never comes', () => {
      const gone = ev('child.deleted', { childId: C2 }, 9, { child: null });
      expect(plots(fold([b, list(), gone]))).toEqual({ b: [3, 3] });
      expect(plots(fold([b, { ...gone, ts: T0 }, list()]))).toEqual({ b: [3, 3] });
    });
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
