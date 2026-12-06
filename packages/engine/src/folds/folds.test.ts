// 02 §4.3 projections, table-driven: inventory, island, collection, weekly goals and unlock rules.

import type {
  AnyEventEnvelope,
  ChildId,
  EventPayloads,
  EventType,
  GameData,
  UnlockRule,
} from '@number-island/shared';
import { collectionStateSchema } from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { foldCollection } from './collection';
import { FESTIVAL_ITEMS } from './festival';
import { applyGoalsEvent, foldGoals, initGoals } from './goals';
import { applyInventoryEvent, foldInventory, initInventory } from './inventory';
import {
  applyIslandEvent,
  displacedPlacements,
  foldIsland,
  initIsland,
  islandFacts,
} from './island';
import { sortEvents } from './order';
import { countedGiftOpenings } from './tombstones';
import { evaluateUnlock, type UnlockFacts } from './unlock';

const C1 = '019a0000-0000-7000-8000-00000000c001';
const C2 = '019a0000-0000-7000-8000-00000000c002';
const T0 = Date.UTC(2026, 10, 2, 16);
const H = 3_600_000;

let counter = 0;
function ev<T extends EventType>(
  type: T,
  payload: EventPayloads[T],
  ts: number,
  childId: string | null = C1,
): AnyEventEnvelope {
  counter += 1;
  return {
    id: `019a0000-0000-7000-8000-${counter.toString(16).padStart(12, '0')}`,
    familyId: '019a0000-0000-7000-8000-00000000f001',
    childId,
    deviceId: '019a0000-0000-7000-8000-00000000d001',
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
}

const game: GameData = {
  materials: [
    { id: 'stone', name: 'game.material.stone', art: 'material/stone' },
    { id: 'light', name: 'game.material.light', art: 'material/light' },
  ],
  buildings: [
    {
      id: 'road-crew',
      kind: 'workshop',
      workshopId: 'road-crew',
      art: 'b/rc',
      footprint: [2, 1],
      unlock: { start: true },
      levels: [
        { level: 1, recipe: {}, unlocks: [] },
        { level: 2, recipe: { stone: 10 }, unlocks: ['decor:shell-bench'] },
        { level: 3, recipe: { stone: 20 }, unlocks: ['outfit:hat-sailor', 'decor:flag'] },
      ],
    },
    {
      id: 'lighthouse',
      kind: 'project',
      art: 'b/lh',
      footprint: [2, 2],
      unlock: { start: true },
      shared: true,
      levels: [
        { level: 1, recipe: { stone: 20 }, unlocks: ['decor:lantern-string', 'resident:tuck'] },
      ],
    },
  ],
  residents: [],
  decor: [
    { id: 'shell-bench', art: 'd/sb', footprint: [1, 1], source: 'starter' },
    { id: 'lantern-string', art: 'd/ls', footprint: [2, 1], source: 'festival' },
    { id: 'flag', art: 'd/f', footprint: [1, 1], source: 'project' },
    { id: 'rose', art: 'd/r', footprint: [1, 1], source: 'gift' },
  ],
  outfits: [
    { option: 'hat-captain', unlock: { masteredCount: 2 } },
    { option: 'scarf', unlock: { roadLength: 30 } },
  ],
  island: {
    grid: [12, 8],
    rings: [
      { plots: [[5, 3]], unlock: { start: true } },
      { plots: [[3, 2]], unlock: { roadLength: 20 } },
      {
        plots: [[1, 1]],
        unlock: { all: [{ building: 'road-crew', level: 2 }, { residentCount: 2 }] },
      },
      { plots: [[0, 0]], unlock: { skill: 'CPS.03', atLeast: 'practiced' } },
    ],
    road: [{ n: 1, plot: [0, 7] }],
  },
  festivals: [
    { id: 'lantern-night', kind: 'festival', everyDaysOfPlay: 7, rewardDecor: ['lantern-string'] },
  ],
};

describe('foldInventory', () => {
  it.each<
    [string, AnyEventEnvelope[], Record<string, number>, Record<string, Record<string, number>>]
  >([
    ['empty', [], {}, {}],
    [
      'produce adds, by child',
      [
        ev(
          'material.produced',
          { sessionId: 's', requestId: 'r', workshopId: 'road-crew', materials: { stone: 3 } },
          T0,
        ),
      ],
      { stone: 3 },
      { [C1]: { stone: 3 } },
    ],
    [
      'family-level production has no child tag',
      [
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { light: 2 } },
          T0,
          null,
        ),
      ],
      { light: 2 },
      {},
    ],
    [
      'spend subtracts',
      [
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 5 } },
          T0,
        ),
        ev(
          'material.spent',
          { materials: { stone: 2 }, purpose: { kind: 'build', ref: 'x' } },
          T0 + 1,
        ),
      ],
      { stone: 3 },
      { [C1]: { stone: 5 } },
    ],
    [
      'a concurrent spend clamps at 0',
      [
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 5 } },
          T0,
        ),
        ev(
          'material.spent',
          { materials: { stone: 4 }, purpose: { kind: 'build', ref: 'a' } },
          T0 + 1,
          C1,
        ),
        ev(
          'material.spent',
          { materials: { stone: 4 }, purpose: { kind: 'build', ref: 'b' } },
          T0 + 1,
          C2,
        ),
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 2 } },
          T0 + 2,
        ),
      ],
      { stone: 2 },
      { [C1]: { stone: 7 } },
    ],
    [
      'spending an unknown material stays at 0',
      [ev('material.spent', { materials: { gem: 3 }, purpose: { kind: 'decor', ref: 'x' } }, T0)],
      { gem: 0 },
      {},
    ],
    [
      'zero amounts are ignored',
      [
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 0 } },
          T0,
        ),
      ],
      {},
      {},
    ],
    [
      'a tombstone keeps shared materials, drops the tag, and ignores the child afterwards (any casing)',
      [
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 5 } },
          T0,
          C2,
        ),
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { stone: 1 } },
          T0 + 5,
          C2.toUpperCase(),
        ),
        ev(
          'material.produced',
          { sessionId: null, requestId: null, workshopId: null, materials: { light: 2 } },
          T0,
          C1,
        ),
        ev('child.deleted', { childId: C2 }, T0 + 1, null),
      ],
      { stone: 5, light: 2 },
      { [C1]: { light: 2 } },
    ],
  ])('%s', (_n, events, materials, producedByChild) => {
    const s = foldInventory(events);
    expect({ materials: s.materials, producedByChild: s.producedByChild }).toEqual({
      materials,
      producedByChild,
    });
  });

  it('incrementally, a tombstone drops the attribution and ignores the child from then on', () => {
    const produced = (ts: number, childId: string) =>
      ev(
        'material.produced',
        { sessionId: null, requestId: null, workshopId: null, materials: { stone: 2 } },
        ts,
        childId,
      );
    const events = [produced(T0, C2), ev('child.deleted', { childId: C2 }, T0 + 1, null)];
    const s = [...events, produced(T0 + 2, C2.toUpperCase())].reduce(
      applyInventoryEvent,
      initInventory(),
    );
    expect(s.materials).toEqual({ stone: 2 });
    expect(s.producedByChild).toEqual({});
  });
});

describe('foldIsland', () => {
  const placed = (
    id: string,
    buildingId: string,
    ts: number,
    childId: string | null = C1,
    plot: [number, number] = [5, 3],
  ) => ev('building.placed', { instanceId: id, buildingId, plot }, ts, childId);

  it('starts with the start rings unlocked and nothing built', () => {
    const s = foldIsland([], game);
    expect(s).toMatchObject({
      name: null,
      ringsUnlocked: 1,
      roadLength: 0,
      buildings: {},
      giftsPending: [],
    });
  });

  it.each<[string, AnyEventEnvelope[], string | null]>([
    [
      'the latest name wins',
      [ev('island.named', { name: 'Shell' }, T0), ev('island.named', { name: 'Coral' }, T0 + 1)],
      'Coral',
    ],
    [
      'ts ties break by id',
      [ev('island.named', { name: 'First' }, T0), ev('island.named', { name: 'Second' }, T0)],
      'Second',
    ],
  ])('island.named: %s', (_n, events, name) => {
    expect(foldIsland(events, game).name).toBe(name);
  });

  it('the road keeps its maximum and unlocks rings that never re-lock', () => {
    const s = foldIsland(
      [ev('road.extended', { to: 25 }, T0), ev('road.extended', { to: 12 }, T0 + 1)],
      game,
    );
    expect(s.roadLength).toBe(25);
    expect(s.ringsUnlocked).toBe(2);
  });

  it('rings unlock as a prefix; skill rules need learner facts and stay locked', () => {
    const s = foldIsland(
      [
        ev('road.extended', { to: 20 }, T0),
        placed('i1', 'road-crew', T0 + 1),
        ev('building.upgraded', { instanceId: 'i1', level: 2 }, T0 + 2),
        ev('resident.arrived', { residentId: 'nib', homeInstanceId: null, via: 'start' }, T0 + 3),
        ev('resident.arrived', { residentId: 'tuck', homeInstanceId: 'i1', via: 'home' }, T0 + 4),
      ],
      game,
    );
    expect(s.ringsUnlocked).toBe(3);
  });

  it('buildings: placed once, upgrades only raise the level, a standing one is never un-built', () => {
    const s = foldIsland(
      [
        placed('i1', 'road-crew', T0),
        placed('i1', 'lighthouse', T0 + 5, C2),
        ev('building.upgraded', { instanceId: 'i1', level: 3 }, T0 + 1),
        ev('building.upgraded', { instanceId: 'i1', level: 2 }, T0 + 2),
        ev('building.upgraded', { instanceId: 'nope', level: 2 }, T0 + 3),
      ],
      game,
    );
    expect(s.buildings).toEqual({
      i1: { buildingId: 'road-crew', plot: [5, 3], level: 3, placedBy: C1, ts: T0 },
    });
  });

  describe('two placements on the same plots (two devices offline)', () => {
    // road-crew covers [5,3] and its footprint; the lighthouse placed on [5,3] overlaps it.
    const first = placed('a', 'road-crew', T0, C1);
    const second = placed('b', 'lighthouse', T0 + 5, C2);

    it('the first by ts stands, in either arrival order; the other is displaced, not built', () => {
      for (const events of [
        [first, second],
        [second, first],
      ]) {
        const s = foldIsland(events, game);
        expect(Object.keys(s.buildings)).toEqual(['a']);
        expect(s.buildings.a).toMatchObject({ buildingId: 'road-crew', placedBy: C1 });
        expect(displacedPlacements(s)).toEqual([
          { instanceId: 'b', buildingId: 'lighthouse', plot: [5, 3], placedBy: C2, ts: T0 + 5 },
        ]);
        expect(islandFacts(s).buildings).toEqual({ 'road-crew': 1 });
      }
    });

    it('at the same ts the smaller event id stands', () => {
      const tie = placed('b', 'lighthouse', T0, C2);
      const s = foldIsland([tie, first], game);
      expect(Object.keys(s.buildings)).toEqual([first.id < tie.id ? 'a' : 'b']);
      expect(displacedPlacements(s)).toHaveLength(1);
    });

    it('a partial overlap of footprints displaces too; a clear plot does not', () => {
      const [w] = game.buildings.find((b) => b.id === 'road-crew')?.footprint ?? [1, 1];
      const edge = placed('edge', 'lighthouse', T0 + 1, C2, [5 + w - 1, 3]);
      const clear = placed('clear', 'lighthouse', T0 + 2, C2, [5 + w, 3]);
      const s = foldIsland([first, edge, clear], game);
      expect(Object.keys(s.buildings).sort()).toEqual(['a', 'clear']);
      expect(displacedPlacements(s).map((d) => d.instanceId)).toEqual(['edge']);
    });

    it('an upgrade never revives the lost one; placed again on free plots, the same instance stands', () => {
      const lost = [
        first,
        second,
        ev('building.upgraded', { instanceId: 'b', level: 2 }, T0 + 6, C2),
      ];
      expect(Object.keys(foldIsland(lost, game).buildings)).toEqual(['a']);
      // Still on built plots: displaced again, at the newer place.
      const again = foldIsland([...lost, placed('b', 'lighthouse', T0 + 7, C2, [5, 3])], game);
      expect(displacedPlacements(again)).toMatchObject([{ instanceId: 'b', ts: T0 + 7 }]);
      // The app places it again under the same instance id (the building's), on free plots.
      const events = [...lost, placed('b', 'lighthouse', T0 + 8, C2, [9, 6])];
      for (const order of [events, [...events].reverse()]) {
        const s = foldIsland(order, game);
        expect(Object.keys(s.buildings).sort()).toEqual(['a', 'b']);
        expect(s.buildings.b).toMatchObject({ plot: [9, 6], level: 2, placedBy: C2, ts: T0 + 8 });
        expect(displacedPlacements(s)).toEqual([]);
      }
    });

    it('nobody moves into a displaced home; they arrive once it is built again', () => {
      const arrival = (ts: number) =>
        ev('resident.arrived', { residentId: 'tuck', homeInstanceId: 'b', via: 'home' }, ts, C2);
      const lost = [first, second, arrival(T0 + 6)];
      for (const order of [lost, [...lost].reverse()]) {
        const s = foldIsland(order, game);
        expect(s.residents).toEqual({});
        expect(islandFacts(s).residentCount).toBe(0);
      }
      const rebuilt = foldIsland(
        [...lost, placed('b', 'lighthouse', T0 + 8, C2, [9, 6]), arrival(T0 + 9)],
        game,
      );
      expect(rebuilt.residents).toEqual({ tuck: { arrivedTs: T0 + 9, homeInstanceId: 'b' } });
      // An arrival written by a device whose clock is behind sorts before the home's placement:
      // when that placement is displaced, the resident leaves with it.
      const early = [first, arrival(T0 + 1), second];
      for (const order of [early, [...early].reverse()]) {
        const s = foldIsland(order, game);
        expect(Object.keys(s.buildings)).toEqual(['a']);
        expect(s.residents).toEqual({});
      }
      const back = foldIsland(
        [...early, placed('b', 'lighthouse', T0 + 8, C2, [9, 6]), arrival(T0 + 9)],
        game,
      );
      expect(back.residents).toEqual({ tuck: { arrivedTs: T0 + 9, homeInstanceId: 'b' } });
    });

    it("a tombstone drops the deleted child's displaced placements", () => {
      const s = foldIsland(
        [first, second, ev('child.deleted', { childId: C2 }, T0 + 9, null)],
        game,
      );
      expect(displacedPlacements(s)).toEqual([]);
      expect(Object.keys(s.buildings)).toEqual(['a']);
    });
  });

  it('an upgrade whose clock ran ahead of its placement still applies', () => {
    const s = foldIsland(
      [
        ev('building.upgraded', { instanceId: 'i1', level: 2 }, T0),
        placed('i1', 'road-crew', T0 + 1),
      ],
      game,
    );
    expect(s.buildings.i1?.level).toBe(2);
    expect(islandFacts(s).buildings).toEqual({ 'road-crew': 2 });
  });

  it('decor: place, move (LWW by ts then id), remove; moves after removal are ignored', () => {
    const s = foldIsland(
      [
        ev('decor.placed', { instanceId: 'd1', decorId: 'rose', pos: [1, 1] }, T0),
        ev('decor.moved', { instanceId: 'd1', pos: [2, 2] }, T0 + 2),
        ev('decor.moved', { instanceId: 'd1', pos: [3, 3] }, T0 + 1),
        ev('decor.placed', { instanceId: 'd2', decorId: 'flag', pos: [4, 4] }, T0),
        ev('decor.removed', { instanceId: 'd2' }, T0 + 1),
        ev('decor.moved', { instanceId: 'd2', pos: [5, 5] }, T0 + 2),
      ],
      game,
    );
    expect(s.decor).toEqual({ d1: { decorId: 'rose', pos: [2, 2], placedBy: C1, ts: T0 + 2 } });
  });

  it('residents keep their first arrival', () => {
    const s = foldIsland(
      [
        ev('resident.arrived', { residentId: 'nib', homeInstanceId: null, via: 'start' }, T0 + 5),
        ev('resident.arrived', { residentId: 'nib', homeInstanceId: 'h', via: 'home' }, T0 + 9),
      ],
      game,
    );
    expect(s.residents).toEqual({ nib: { arrivedTs: T0 + 5, homeInstanceId: null } });
  });

  it('projects record contributions and per-child badges counts', () => {
    const spend = (childId: string, stone: number, ts: number) =>
      ev(
        'material.spent',
        { materials: { stone }, purpose: { kind: 'project', ref: 'lighthouse' } },
        ts,
        childId,
      );
    const s = foldIsland(
      [
        spend(C1, 5, T0),
        spend(C2, 3, T0 + 1),
        spend(C1, 2, T0 + 2),
        ev('material.spent', { materials: { stone: 9 }, purpose: { kind: 'build', ref: 'x' } }, T0),
      ],
      game,
    );
    expect(s.projects).toEqual({
      lighthouse: { contributed: { stone: 10 }, byChild: { [C1]: 7, [C2]: 3 } },
    });
  });

  it('festivals: days of play count distinct UTC days with a session and reset on completion', () => {
    const session = (ts: number, childId = C1) =>
      ev(
        'session.started',
        { sessionId: `s${ts}`, budgetMinutes: 10, trigger: 'child' },
        ts,
        childId,
      );
    const s1 = foldIsland(
      [session(T0), session(T0 + H, C2), session(T0 + 24 * H), session(T0 + 48 * H)],
      game,
    );
    expect(s1.festival).toEqual({ active: null, completed: 0, daysOfPlaySinceLast: 3 });
    const s2 = foldIsland(
      [
        session(T0),
        session(T0 + 24 * H),
        ev(
          'festival.started',
          { festivalId: 'lantern-night', kind: 'festival' },
          T0 + 25 * H,
          null,
        ),
        ev(
          'festival.completed',
          { festivalId: 'lantern-night', rewardDecor: ['lantern-string'] },
          T0 + 26 * H,
          null,
        ),
        session(T0 + 27 * H),
        session(T0 + 48 * H),
      ],
      game,
    );
    // The session after the completion, on the same UTC day, is the first day of play since.
    expect(s2.festival).toEqual({ active: null, completed: 1, daysOfPlaySinceLast: 2 });
    const s3 = foldIsland(
      [ev('festival.started', { festivalId: 'f', kind: 'storm-watch' }, T0, null)],
      game,
    );
    expect(s3.festival.active).toEqual({ festivalId: 'f', startedTs: T0, occurrence: 1, done: [] });
  });

  it('gifts: pending until opened, also when opened before left arrives', () => {
    const left = (id: string, ts: number) =>
      ev('gift.left', { giftId: id, toChildId: C1, decorId: 'rose', message: null }, ts, null);
    const s = foldIsland(
      [
        left('g1', T0),
        left('g2', T0 + 1),
        ev('gift.opened', { giftId: 'g1' }, T0 + 2),
        ev('gift.opened', { giftId: 'g3' }, T0 + 3),
        left('g3', T0 + 4),
      ],
      game,
    );
    expect(s.giftsPending).toEqual(['g2']);
  });

  it('milestones: defined (LWW) and reached once, in either order', () => {
    const trigger: UnlockRule = { building: 'lighthouse' };
    const s = foldIsland(
      [
        ev('milestone.defined', { milestoneId: 'm1', label: 'Pancakes', trigger }, T0, null),
        ev('milestone.reached', { milestoneId: 'm1' }, T0 + 5),
        ev('milestone.reached', { milestoneId: 'm1' }, T0 + 6),
        ev(
          'milestone.defined',
          { milestoneId: 'm1', label: 'Pancake breakfast', trigger },
          T0 + 7,
          null,
        ),
        ev('milestone.reached', { milestoneId: 'm2' }, T0 + 1),
        ev('milestone.defined', { milestoneId: 'm2', label: 'Zoo', trigger }, T0 + 2, null),
      ],
      game,
    );
    expect(s.milestones).toEqual({
      m1: { label: 'Pancake breakfast', trigger, reachedTs: T0 + 5 },
      m2: { label: 'Zoo', trigger, reachedTs: T0 + 1 },
    });
  });

  it('incrementally, a tombstone keeps the island but drops the child’s attributions', () => {
    const events = [
      placed('i1', 'road-crew', T0, C2),
      ev('decor.placed', { instanceId: 'd1', decorId: 'rose', pos: [1, 1] }, T0, C2),
      ev(
        'material.spent',
        { materials: { stone: 2 }, purpose: { kind: 'project', ref: 'lighthouse' } },
        T0,
        C2,
      ),
      ev('child.deleted', { childId: C2.toUpperCase() }, T0 + 1, null),
      placed('i2', 'road-crew', T0 + 2, C2),
    ];
    let s = initIsland(game);
    for (const e of events) s = applyIslandEvent(s, e, game);
    expect(s.buildings.i1?.placedBy).toBeNull();
    expect(s.buildings.i2).toBeUndefined();
    expect(s.decor.d1?.placedBy).toBeNull();
    expect(s.projects.lighthouse).toEqual({ contributed: { stone: 2 }, byChild: {} });
  });

  it('the full fold equals the incremental one: the island stays, attributions go', () => {
    const s = foldIsland(
      [
        placed('i1', 'road-crew', T0, C2),
        ev('decor.placed', { instanceId: 'd1', decorId: 'rose', pos: [1, 1] }, T0, C2),
        ev(
          'material.spent',
          { materials: { stone: 2 }, purpose: { kind: 'project', ref: 'lighthouse' } },
          T0,
          C2,
        ),
        ev('child.deleted', { childId: C2 }, T0 + 1, null),
        placed('i2', 'road-crew', T0 + 2, C2.toUpperCase()),
      ],
      game,
    );
    expect(Object.keys(s.buildings)).toEqual(['i1']);
    expect(s.buildings.i1?.placedBy).toBeNull();
    expect(s.decor.d1?.placedBy).toBeNull();
    expect(s.projects).toEqual({ lighthouse: { contributed: { stone: 2 }, byChild: {} } });
  });

  it('instance ids that name Object.prototype members are ordinary ids', () => {
    const s = foldIsland(
      [
        placed('constructor', 'road-crew', T0),
        ev('building.upgraded', { instanceId: 'toString', level: 2 }, T0 + 1),
        placed('toString', 'road-crew', T0 + 2, C1, [9, 6]),
        ev('decor.placed', { instanceId: 'hasOwnProperty', decorId: 'rose', pos: [1, 1] }, T0),
        ev('milestone.reached', { milestoneId: 'valueOf' }, T0),
      ],
      game,
    );
    expect(Object.hasOwn(s.buildings, 'constructor')).toBe(true);
    expect(s.buildings.constructor).toMatchObject({ buildingId: 'road-crew', level: 1 });
    expect(s.buildings.toString).toMatchObject({ level: 2 });
    expect(Object.hasOwn(s.decor, 'hasOwnProperty')).toBe(true);
    expect(islandFacts(s).buildings).toEqual({ 'road-crew': 2 });
  });
});

describe('foldCollection', () => {
  it('starter decor is owned from the start', () => {
    expect(foldCollection([], game)).toMatchObject({
      residents: [],
      decorOwned: { 'shell-bench': 1 },
      outfitsUnlocked: [],
      badges: {},
    });
  });

  it.each<[string, AnyEventEnvelope[], Partial<ReturnType<typeof foldCollection>>]>([
    [
      'residents: arrivals and resident unlocks, once each, in arrival order',
      [
        ev('resident.arrived', { residentId: 'tuck', homeInstanceId: null, via: 'home' }, T0 + 1),
        ev('resident.arrived', { residentId: 'nib', homeInstanceId: null, via: 'start' }, T0),
        ev('collection.unlocked', { kind: 'resident', id: 'tuck' }, T0 + 2),
        ev('collection.unlocked', { kind: 'resident', id: 'marlo' }, T0 + 3),
      ],
      { residents: ['nib', 'tuck', 'marlo'] },
    ],
    [
      'building level unlocks grant decor and outfits once per level',
      [
        ev('building.placed', { instanceId: 'i1', buildingId: 'road-crew', plot: [1, 1] }, T0),
        ev('building.upgraded', { instanceId: 'i1', level: 2 }, T0 + 1),
        ev('building.upgraded', { instanceId: 'i1', level: 2 }, T0 + 2),
        ev('building.upgraded', { instanceId: 'i1', level: 3 }, T0 + 3),
        ev('building.placed', { instanceId: 'i2', buildingId: 'lighthouse', plot: [2, 2] }, T0 + 4),
      ],
      {
        decorOwned: { 'shell-bench': 2, flag: 1, 'lantern-string': 1 },
        outfitsUnlocked: ['hat-sailor'],
      },
    ],
    [
      'an upgrade to level 3 before placement grants levels 2 and 3 on placement',
      [
        ev('building.upgraded', { instanceId: 'i1', level: 3 }, T0),
        ev('building.placed', { instanceId: 'i1', buildingId: 'road-crew', plot: [1, 1] }, T0 + 1),
      ],
      { decorOwned: { 'shell-bench': 2, flag: 1 }, outfitsUnlocked: ['hat-sailor'] },
    ],
    [
      'festival rewards and decor unlocks add up (one reward per event, a bare repeat adds none)',
      [
        ev('festival.started', { festivalId: 'lantern-night', kind: 'festival' }, T0 - 2, null),
        ev(
          'festival.completed',
          { festivalId: 'lantern-night', rewardDecor: ['lantern-string'] },
          T0,
          null,
        ),
        ev(
          'festival.completed',
          { festivalId: 'lantern-night', rewardDecor: ['lantern-string'] },
          T0 + 1,
          null,
        ),
        ev('festival.started', { festivalId: 'lantern-night', kind: 'festival' }, T0 + 3, null),
        ev(
          'festival.completed',
          { festivalId: 'lantern-night', rewardDecor: ['lantern-string'] },
          T0 + 4,
          null,
        ),
        ev('collection.unlocked', { kind: 'decor', id: 'rose' }, T0 + 2),
      ],
      { decorOwned: { 'shell-bench': 1, 'lantern-string': 2, rose: 1 } },
    ],
    [
      'an opened gift grants its decor once, also when opened before left arrives',
      [
        ev('gift.left', { giftId: 'g1', toChildId: C1, decorId: 'rose', message: null }, T0, null),
        ev('gift.opened', { giftId: 'g1' }, T0 + 1),
        ev('gift.opened', { giftId: 'g1' }, T0 + 2),
        ev('gift.opened', { giftId: 'g2' }, T0 + 3),
        ev(
          'gift.left',
          { giftId: 'g2', toChildId: null, decorId: 'rose', message: 'hi' },
          T0 + 4,
          null,
        ),
        ev(
          'gift.left',
          { giftId: 'g3', toChildId: null, decorId: null, message: 'hi' },
          T0 + 5,
          null,
        ),
        ev('gift.opened', { giftId: 'g3' }, T0 + 6),
      ],
      { decorOwned: { 'shell-bench': 1, rose: 2 } },
    ],
    [
      'badges: first per skill per child; masteredCount unlocks an outfit; null child ignored',
      [
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.01' }, T0),
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.01' }, T0 + 1),
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.02' }, T0 + 2, C2),
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.03' }, T0 + 3, null),
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.02' }, T0 + 4),
      ],
      {
        badges: {
          [C1]: [
            { skillId: 'CNT.01', ts: T0 },
            { skillId: 'CNT.02', ts: T0 + 4 },
          ],
          [C2]: [{ skillId: 'CNT.02', ts: T0 + 2 }],
        },
        outfitsUnlocked: ['hat-captain'],
      },
    ],
    [
      'outfits: explicit unlocks and road-length rules, once each',
      [
        ev('collection.unlocked', { kind: 'outfit', id: 'boots' }, T0),
        ev('collection.unlocked', { kind: 'outfit', id: 'boots' }, T0 + 1),
        ev('road.extended', { to: 30 }, T0 + 2),
      ],
      { outfitsUnlocked: ['boots', 'scarf'] },
    ],
    [
      'a tombstone removes the child’s badges',
      [
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.01' }, T0, C2),
        ev('child.deleted', { childId: C2 }, T0 + 1, null),
      ],
      { badges: {} },
    ],
  ])('%s', (_n, events, expected) => {
    expect(foldCollection(events, game)).toMatchObject(expected);
  });
});

describe('foldGoals', () => {
  const progress = (weekStart: string, ts: number, childId: string | null = C1) =>
    ev('goal.progress', { weekStart, delta: 1, requestId: `r${ts}` }, ts, childId);

  it.each<
    [string, AnyEventEnvelope[], Record<string, { weeklyGoal: number }>, Record<string, unknown>]
  >([
    ['empty', [], {}, {}],
    [
      'accumulates within the week toward the child’s target',
      [progress('2026-11-02', T0), progress('2026-11-02', T0 + 1)],
      { [C1]: { weeklyGoal: 5 } },
      { [C1]: { weekStart: '2026-11-02', target: 5, progress: 2, met: false, weeksCompleted: 0 } },
    ],
    [
      'a new week starts from 0 and completed weeks are kept',
      [
        ...Array.from({ length: 5 }, (_, i) => progress('2026-11-02', T0 + i)),
        progress('2026-11-09', T0 + 7 * 24 * H),
      ],
      { [C1]: { weeklyGoal: 5 } },
      { [C1]: { weekStart: '2026-11-09', target: 5, progress: 1, met: false, weeksCompleted: 1 } },
    ],
    [
      'a late event for an earlier week does not change the current week',
      [progress('2026-11-09', T0 + 7 * 24 * H), progress('2026-11-02', T0 + 7 * 24 * H + 1)],
      {},
      { [C1]: { weekStart: '2026-11-09', target: 6, progress: 1, met: false, weeksCompleted: 0 } },
    ],
    [
      'children are independent; default target 6; family-level events ignored',
      [
        progress('2026-11-02', T0),
        progress('2026-11-02', T0, C2),
        progress('2026-11-02', T0, null),
      ],
      { [C2]: { weeklyGoal: 1 } },
      {
        [C1]: { weekStart: '2026-11-02', target: 6, progress: 1, met: false, weeksCompleted: 0 },
        [C2]: { weekStart: '2026-11-02', target: 1, progress: 1, met: true, weeksCompleted: 1 },
      },
    ],
    [
      'a tombstone removes the child',
      [progress('2026-11-02', T0, C2), ev('child.deleted', { childId: C2 }, T0 + 1, null)],
      {},
      {},
    ],
  ])('%s', (_n, events, settings, byChild) => {
    expect(foldGoals(events, settings).byChild).toEqual(byChild);
  });

  describe('one shell per (child, request), whatever order the tablets sync in (#25)', () => {
    const shell = (weekStart: string, ts: number, requestId = 'strand:c1:FRA') =>
      ev('goal.progress', { weekStart, delta: 1, requestId }, ts);
    // Applied one at a time in arrival order, as the projection cache does after a sync.
    const arrive = (events: AnyEventEnvelope[]) =>
      events.reduce((s, e) => applyGoalsEvent(s, e, {}), initGoals()).byChild;
    const one = {
      [C1]: { weekStart: '2026-11-02', target: 6, progress: 1, met: false, weeksCompleted: 0 },
    };

    it('two writes of one request count once, in either order', () => {
      const a = shell('2026-11-02', T0);
      const b = shell('2026-11-02', T0 + 5 * 60_000);
      expect(arrive([a, b])).toEqual(one);
      expect(arrive([b, a])).toEqual(one);
      expect(foldGoals([b, a], {}).byChild).toEqual(one);
    });

    // Copies either side of Monday count once in each week (accepted: moving the request to one
    // week would lower the other, and it needs two tablets writing it across midnight).
    const both = {
      [C1]: { weekStart: '2026-11-09', target: 6, progress: 1, met: false, weeksCompleted: 0 },
    };

    it('in different weeks it counts once in each week, in either order', () => {
      const early = shell('2026-11-02', T0);
      const late = shell('2026-11-09', T0 + 7 * 24 * H);
      for (const order of [
        [early, late],
        [late, early],
      ]) {
        const s = order.reduce((st, e) => applyGoalsEvent(st, e, {}), initGoals());
        expect(s.byChild).toEqual(both);
        expect(s._weeks?.[C1 as ChildId]).toEqual({ '2026-11-02': 1, '2026-11-09': 1 });
      }
    });

    it('a tie on ts gives the same weeks on every tablet', () => {
      const a = shell('2026-11-02', T0);
      const b = shell('2026-11-09', T0);
      expect(arrive([b, a])).toEqual(both);
      expect(arrive([a, b])).toEqual(both);
    });

    it('a week is judged by the goals its shells were earned under, in either arrival order (#23)', () => {
      const withTarget = (weekStart: string, ts: number, requestId: string, target?: number) =>
        ev(
          'goal.progress',
          { weekStart, delta: 1, requestId, ...(target !== undefined ? { target } : {}) },
          ts,
        );
      // Two tablets: the first shell was earned under a goal of 5, the second under 2 (a parent
      // lowered it in between). The second brought the week to 2: met.
      const a = withTarget('2026-11-02', T0, 'r-a', 5);
      const b = withTarget('2026-11-02', T0 + H, 'r-b', 2);
      for (const order of [
        [a, b],
        [b, a],
      ])
        expect(arrive(order)[C1 as ChildId]).toMatchObject({ met: true, weeksCompleted: 1 });
      // The other way round (2, then 5) the first shell alone did not reach 2: not met.
      const c = withTarget('2026-11-09', T0 + 7 * 24 * H, 'r-c', 2);
      const d = withTarget('2026-11-09', T0 + 7 * 24 * H + 1, 'r-d', 5);
      for (const order of [
        [c, d],
        [d, c],
      ])
        expect(arrive(order)[C1 as ChildId]).toMatchObject({ met: false, weeksCompleted: 0 });
      // A past week met stays met when today's goal is raised; a shell without a target uses it.
      const old = Array.from({ length: 5 }, (_, i) =>
        withTarget('2026-10-26', T0 - 7 * 24 * H + i, `old-${i}`, 5),
      );
      const s = foldGoals([...old, a, b], { [C1]: { weeklyGoal: 10 } });
      expect(s.byChild[C1 as ChildId]).toMatchObject({ met: true, weeksCompleted: 2 });
      const bare = Array.from({ length: 5 }, (_, i) =>
        shell('2026-10-26', T0 - 7 * 24 * H + i, `b-${i}`),
      );
      expect(foldGoals(bare, { [C1]: { weeklyGoal: 10 } }).byChild[C1 as ChildId]).toMatchObject({
        met: false,
        weeksCompleted: 0,
      });
    });

    it('two honest requests still give two shells', () => {
      const both = [shell('2026-11-02', T0, 'r-1'), shell('2026-11-02', T0 + 1, 'r-2')];
      expect(arrive(both)[C1 as ChildId]?.progress).toBe(2);
      expect(arrive([...both].reverse())[C1 as ChildId]?.progress).toBe(2);
    });
  });
});

describe('review round 2 regressions (PR #54)', () => {
  it('case-variant settings for one child resolve the same way in any record order', () => {
    const events = [
      ev('goal.progress', { weekStart: '2026-11-02', delta: 1, requestId: 'r1' }, T0, C1),
    ];
    const upperFirst = { [C1.toUpperCase()]: { weeklyGoal: 6 }, [C1]: { weeklyGoal: 1 } };
    const lowerFirst = { [C1]: { weeklyGoal: 1 }, [C1.toUpperCase()]: { weeklyGoal: 6 } };
    const a = foldGoals(events, upperFirst).byChild[C1];
    const b = foldGoals(events, lowerFirst).byChild[C1];
    expect(a).toEqual(b);
    expect(a).toMatchObject({ target: 1, weeksCompleted: 1 }); // the canonical lower-case key wins
    // Two genuinely different non-canonical spellings and no canonical key: the smallest key
    // ('019A…' sorts before '019a…') wins in either record order.
    const allUpper = C1.toUpperCase(); // 019A0000-…-00000000C001
    const mixed = C1.replace('c001', 'C001'); // 019a0000-…-00000000C001
    expect(new Set([C1, allUpper, mixed]).size).toBe(3);
    const upperThenMixed = { [allUpper]: { weeklyGoal: 3 }, [mixed]: { weeklyGoal: 4 } };
    const mixedThenUpper = { [mixed]: { weeklyGoal: 4 }, [allUpper]: { weeklyGoal: 3 } };
    expect(foldGoals(events, upperThenMixed).byChild[C1]?.target).toBe(3);
    expect(foldGoals(events, mixedThenUpper).byChild[C1]?.target).toBe(3);
  });

  it('building-level grants with an empty or invalid id never reach the collection', () => {
    const g: GameData = {
      ...game,
      buildings: [
        ...game.buildings,
        {
          id: 'odd-hut',
          kind: 'home',
          art: 'b/oh',
          footprint: [1, 1],
          unlock: { start: true },
          levels: [
            { level: 1, recipe: {}, unlocks: ['outfit:', 'decor:', 'decor:Bad Id', 'decor:rose'] },
          ],
        },
      ],
    };
    const s = foldCollection(
      [ev('building.placed', { instanceId: 'h1', buildingId: 'odd-hut', plot: [1, 1] }, T0)],
      g,
    );
    expect(collectionStateSchema.safeParse(s).success).toBe(true);
    expect(s.outfitsUnlocked).toEqual([]);
    expect(s.decorOwned).toEqual({ 'shell-bench': 1, rose: 1 });
  });
});

describe('review round 1 regressions (PR #54)', () => {
  it('weekly targets match settings whatever the casing of child ids', () => {
    const settings = { [C1.toUpperCase()]: { weeklyGoal: 1 } };
    const s = foldGoals(
      [
        ev(
          'goal.progress',
          { weekStart: '2026-11-02', delta: 1, requestId: 'r1' },
          T0,
          C1.toUpperCase(),
        ),
        ev(
          'goal.progress',
          { weekStart: '2026-11-09', delta: 1, requestId: 'r2' },
          T0 + 7 * 24 * H,
          C1,
        ),
      ],
      settings,
    );
    expect(s.byChild[C1]).toEqual({
      weekStart: '2026-11-09',
      target: 1,
      progress: 1,
      met: true,
      weeksCompleted: 2,
    });
  });

  it.each<[string, 'badge' | 'resident' | 'decor', string]>([
    ['a badge id that is not a skill id', 'badge', 'unknown-badge'],
    ['a resident id that is not kebab-case', 'resident', 'Not_A_Resident'],
    ['a decor id that is not kebab-case', 'decor', 'Bad Decor'],
  ])('collection.unlocked with %s is ignored', (_n, kind, id) => {
    const s = foldCollection(
      [
        ev('collection.unlocked', { kind, id }, T0),
        ev('collection.unlocked', { kind: 'badge', id: 'CNT.01' }, T0 + 1),
      ],
      game,
    );
    expect(collectionStateSchema.safeParse(s).success).toBe(true);
    expect(s.badges[C1]).toEqual([{ skillId: 'CNT.01', ts: T0 + 1 }]);
    expect(s.residents).toEqual([]);
    expect(s.decorOwned).toEqual({ 'shell-bench': 1 });
    expect(s.outfitsUnlocked).toEqual([]);
  });

  it('collection instance ids that name Object.prototype members still grant their levels', () => {
    const s = foldCollection(
      [
        ev('building.placed', { instanceId: 'i1', buildingId: 'road-crew', plot: [1, 1] }, T0),
        ev(
          'building.placed',
          { instanceId: 'constructor', buildingId: 'road-crew', plot: [2, 2] },
          T0 + 1,
        ),
        ev('building.upgraded', { instanceId: 'constructor', level: 2 }, T0 + 2),
      ],
      game,
    );
    expect(s.decorOwned).toEqual({ 'shell-bench': 2 });
  });
});

describe('evaluateUnlock', () => {
  const facts: UnlockFacts = { buildings: { 'road-crew': 2 }, roadLength: 20, residentCount: 3 };
  const learner: UnlockFacts = {
    ...facts,
    skillAtLeast: (s, at) => s === 'CPS.03' && at !== 'mastered',
    skillKindAtLeast: (k) => k === 'fact-fluency',
    maxGrade: '1',
    maxMasteredCount: 4,
  };
  it.each<[string, UnlockRule, UnlockFacts, boolean]>([
    ['start', { start: true }, facts, true],
    ['building at level 1 by default', { building: 'road-crew' }, facts, true],
    ['building level 3 not reached', { building: 'road-crew', level: 3 }, facts, false],
    ['unbuilt building', { building: 'lighthouse' }, facts, false],
    ['road length reached', { roadLength: 20 }, facts, true],
    ['road length not reached', { roadLength: 21 }, facts, false],
    ['resident count', { residentCount: 3 }, facts, true],
    ['all', { all: [{ start: true }, { roadLength: 21 }] }, facts, false],
    ['any', { any: [{ roadLength: 21 }, { residentCount: 1 }] }, facts, true],
    [
      'skill without learner facts is false',
      { skill: 'CPS.03', atLeast: 'practiced' },
      facts,
      false,
    ],
    ['skill with learner facts', { skill: 'CPS.03', atLeast: 'practiced' }, learner, true],
    ['skill mastered not reached', { skill: 'CPS.03', atLeast: 'mastered' }, learner, false],
    ['skill kind', { skillKind: 'fact-fluency', atLeast: 'practiced' }, learner, true],
    ['min grade met', { minGrade: '1' }, learner, true],
    ['min grade not met', { minGrade: '2' }, learner, false],
    ['min grade without facts', { minGrade: 'K' }, facts, false],
    ['mastered count', { masteredCount: 4 }, learner, true],
    ['mastered count not reached', { masteredCount: 5 }, learner, false],
  ])('%s', (_n, rule, f, expected) => {
    expect(evaluateUnlock(rule, f)).toBe(expected);
  });
});

describe('weekly event: exactly once across two tablets (05 §7, 02 §4.3)', () => {
  const started = (ts: number, occurrence?: number, childId: string | null = null) =>
    ev(
      'festival.started',
      occurrence === undefined
        ? { festivalId: 'lantern-night', kind: 'festival' }
        : { festivalId: 'lantern-night', kind: 'festival', occurrence },
      ts,
      childId,
    );
  const item = (ts: number, itemId: string, childId: string, occurrence = 1) =>
    ev('festival.item', { festivalId: 'lantern-night', occurrence, itemId }, ts, childId);
  const completed = (ts: number, occurrence?: number) =>
    ev(
      'festival.completed',
      occurrence === undefined
        ? { festivalId: 'lantern-night', rewardDecor: ['lantern-string'] }
        : { festivalId: 'lantern-night', rewardDecor: ['lantern-string'], occurrence },
      ts,
      null,
    );
  const lanterns = (events: AnyEventEnvelope[]) =>
    foldCollection(events, game).decorOwned['lantern-string'] ?? 0;
  const noEvent = lanterns([]);

  /** One tablet: starts, adds `n` items and completes when it alone saw ten. */
  const tablet = (child: string, t0: number, n: number, tag: string) => {
    const out = [started(t0, 1, child)];
    for (let k = 0; k < n; k++) out.push(item(t0 + 1 + k, `${tag}:${k}`, child));
    if (n >= FESTIVAL_ITEMS) out.push(completed(t0 + 1 + n, 1));
    return out;
  };

  it('a tablet weeks behind: every later event keeps all its early items', () => {
    const early = [1, 2, 3, 4, 5].flatMap((occ) =>
      Array.from({ length: 9 }, (_, k) => item(T0 + occ * 10 + k, `slow${occ}:${k}`, C2, occ)),
    );
    const log = [...early];
    let t = T0 + 1000;
    for (const occ of [1, 2, 3, 4]) {
      log.push(started(t, occ, C1), item(t + 1, `fast${occ}`, C1, occ), completed(t + 2, occ));
      t += 100;
    }
    log.push(started(t, 5, C1));
    const s = foldIsland(log, game);
    expect(s.festival).toMatchObject({ completed: 4, active: { occurrence: 5 } });
    expect(s.festival.active?.done).toEqual(Array(9).fill(C2));
  });

  it('items of a later event that sort before the earlier one even started still count', () => {
    const slow = [0, 1, 2, 3, 4].map((k) => item(T0 + k, `late:${k}`, C2, 2));
    const log = [
      ...slow,
      started(T0 + 100, 1, C1),
      ...Array.from({ length: FESTIVAL_ITEMS }, (_, k) => item(T0 + 101 + k, `one:${k}`, C1)),
      completed(T0 + 200, 1),
      started(T0 + 300, 2, C1),
    ];
    const s = foldIsland(log, game);
    expect(s.festival.active).toMatchObject({ occurrence: 2, done: Array(5).fill(C2) });
    let inc = initIsland(game);
    for (const e of log) inc = applyIslandEvent(inc, e, game);
    expect(inc.festival).toEqual(s.festival);
  });

  it('items that sort before their start (a clock behind) count when it arrives, once each', () => {
    const log = [
      item(T0, 'slow:0', C2),
      item(T0 + 1, 'slow:1', C2),
      item(T0 + 2, 'slow:1', C2), // the same item twice
      item(T0 + 3, 'next:0', C2, 2), // a later occurrence: waits for its own start
      started(T0 + 600, 1, C1),
      item(T0 + 601, 'fast:0', C1),
    ];
    const s = foldIsland(log, game);
    expect(s.festival.active?.done).toEqual([C2, C2, C1]);
    // Incremental folding, one event at a time, agrees with the full fold.
    let inc = initIsland(game);
    for (const e of log) inc = applyIslandEvent(inc, e, game);
    expect(inc.festival).toEqual(s.festival);
    // A completion drops early items of the occurrence it ends; a later one's wait on.
    const ended = foldIsland([...log, completed(T0 + 700, 1)], game);
    expect(ended.festival.active).toBeNull();
    expect((ended._festivalEarly ?? []).map((x) => x.itemId)).toEqual(['next:0']);
  });

  it.each([
    ['A first', 0, 5],
    ['B first', 5, 0],
  ])('both start, both add, both complete (%s): one completion, decor once', (_n, a, b) => {
    const log = [...tablet(C1, T0 + a, 10, 'a'), ...tablet(C2, T0 + b, 10, 'b')];
    const s = foldIsland(log, game);
    expect(s.festival).toEqual({ active: null, completed: 1, daysOfPlaySinceLast: 0 });
    expect(lanterns(log)).toBe(noEvent + 1);
  });

  it('both add the same instant: each item counts once, by whoever did it, capped at ten', () => {
    const log = [...tablet(C1, T0, 6, 'a'), ...tablet(C2, T0, 6, 'b')];
    const s = foldIsland(log, game);
    expect(s.festival.active?.occurrence).toBe(1);
    expect(s.festival.active?.done).toHaveLength(FESTIVAL_ITEMS);
    expect(new Set(s.festival.active?.done)).toEqual(new Set([C1, C2]));
    // A re-delivered item (the same item id) never counts twice.
    const again = foldIsland([...log, item(T0 + 50, 'a:0', C1)], game);
    expect(again.festival.active?.done).toEqual(s.festival.active?.done);
  });

  it('one completes while the other is mid-turn: its later items and completion are ignored', () => {
    const log = [
      ...tablet(C1, T0, 10, 'a'),
      started(T0 + 1, 1, C2),
      item(T0 + 2, 'b:0', C2),
      item(T0 + 30, 'b:1', C2),
      completed(T0 + 31, 1),
    ];
    const s = foldIsland(log, game);
    expect(s.festival).toEqual({ active: null, completed: 1, daysOfPlaySinceLast: 0 });
    expect(lanterns(log)).toBe(noEvent + 1);
  });

  it('a start of the next occurrence that sorts before this one ends waits for it', () => {
    const log = [started(T0, 1), started(T0 + 1, 2), completed(T0 + 2, 1)];
    const s = foldIsland(log, game);
    expect(s.festival.completed).toBe(1);
    expect(s.festival.active).toMatchObject({ occurrence: 2, startedTs: T0 + 1, done: [] });
    expect(foldIsland([started(T0, 3)], game).festival.active).toBeNull();
  });

  it('events without an occurrence (old logs, an older build): a completion ends only what is on', () => {
    const log = [started(T0), completed(T0 + 1), completed(T0 + 2)];
    expect(foldIsland(log, game).festival.completed).toBe(1);
    expect(lanterns(log)).toBe(noEvent + 1);
    const two = [started(T0), completed(T0 + 1), started(T0 + 2), completed(T0 + 3)];
    expect(foldIsland(two, game).festival.completed).toBe(2);
    expect(lanterns(two)).toBe(noEvent + 2);
  });

  it('a deleted child leaves the family its items, as plain badges', () => {
    const log = [
      ...tablet(C1, T0, 2, 'a'),
      ...tablet(C2, T0 + 10, 1, 'b'),
      ev('child.deleted', { childId: C2 }, T0 + 20, null),
    ];
    expect(foldIsland(log, game).festival.active?.done).toEqual([C1, C1, null]);
  });

  it('property: a two-tablet log folds the same in every arrival order and completes at most once', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: -20, max: 20 }),
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 0, max: 2 ** 30 }),
        (na, nb, skew, settleA, settleB, seed) => {
          const log = [...tablet(C1, T0, na, 'a'), ...tablet(C2, T0 + skew, nb, 'b')];
          // After a sync, each tablet's settle writes the completion when the fold shows ten.
          if (foldIsland(log, game).festival.active?.done.length === FESTIVAL_ITEMS) {
            if (settleA) log.push(completed(T0 + 100, 1));
            if (settleB || !settleA) log.push(completed(T0 + 101, 1));
          }
          const shuffled = [...log];
          let r = seed;
          for (let i = shuffled.length - 1; i > 0; i--) {
            r = (r * 1103515245 + 12345) % 2 ** 31;
            const j = r % (i + 1);
            const x = shuffled[i] as AnyEventEnvelope;
            shuffled[i] = shuffled[j] as AnyEventEnvelope;
            shuffled[j] = x;
          }
          const s = foldIsland(shuffled, game);
          expect(s).toEqual(foldIsland(log, game));
          let inc = initIsland(game);
          for (const e of sortEvents(log)) inc = applyIslandEvent(inc, e, game);
          expect(inc.festival).toEqual(s.festival);
          const finished = na + nb >= FESTIVAL_ITEMS;
          expect(s.festival.completed).toBe(finished ? 1 : 0);
          expect(lanterns(shuffled)).toBe(noEvent + (finished ? 1 : 0));
          if (!finished) expect(s.festival.active?.done).toHaveLength(na + nb);
        },
      ),
    );
  });
});

describe('gifts and milestones in any arrival order (#25)', () => {
  const trigger: UnlockRule = { building: 'lighthouse' };
  const left = (id: string, ts: number, to: string | null = null) =>
    ev('gift.left', { giftId: id, toChildId: to, decorId: 'rose', message: 'Hi' }, ts, null);
  const defined = (id: string, ts: number, label = 'Pancakes') =>
    ev('milestone.defined', { milestoneId: id, label, trigger }, ts, null);
  const reached = (id: string, ts: number, childId: string | null = C1) =>
    ev('milestone.reached', { milestoneId: id }, ts, childId);
  const removed = (id: string, ts: number) =>
    ev('milestone.removed', { milestoneId: id }, ts, null);
  const rose = (events: AnyEventEnvelope[]) => foldCollection(events, game).decorOwned.rose ?? 0;
  const incremental = (events: AnyEventEnvelope[]) =>
    events.reduce((s, e) => applyIslandEvent(s, e, game), initIsland(game));

  it('a gift for everyone opened on two tablets gives one decor, in both orders and on a tie', () => {
    const gift = left('g', T0);
    const a = ev('gift.opened', { giftId: 'g' }, T0 + 5, C1);
    const b = ev('gift.opened', { giftId: 'g' }, T0 + 5, C2);
    for (const order of [
      [gift, a, b],
      [gift, b, a],
      [a, b, gift],
      [b, gift, a],
    ]) {
      expect(rose(order)).toBe(1);
      expect(foldIsland(order, game).giftsPending).toEqual([]);
      expect(incremental(order).giftsPending).toEqual([]);
    }
  });

  it('a gift opened before it was left still grants its decor once', () => {
    const opened = ev('gift.opened', { giftId: 'g' }, T0, C1);
    expect(rose([opened, left('g', T0 + 1, C1)])).toBe(1);
    expect(rose([left('g', T0 + 1, C1)])).toBe(0);
  });

  it('two reaches keep the earliest, whatever order they arrive in', () => {
    const r1 = reached('m', T0 + 5, C1);
    const r2 = reached('m', T0 + 9, C2);
    for (const order of [
      [defined('m', T0), r1, r2],
      [defined('m', T0), r2, r1],
      [r2, defined('m', T0), r1],
    ]) {
      expect(foldIsland(order, game).milestones.m?.reachedTs).toBe(T0 + 5);
      expect(incremental(order).milestones.m?.reachedTs).toBe(T0 + 5);
    }
  });

  it('a reach that arrives before its definition is kept; a redefinition keeps reached', () => {
    const events = [reached('m', T0 + 1), defined('m', T0 + 2), defined('m', T0 + 3, 'Zoo day')];
    expect(incremental(events).milestones.m).toEqual({
      label: 'Zoo day',
      trigger,
      reachedTs: T0 + 1,
    });
  });

  it('a reach that names its definition keeps that treat, whatever edit arrives, in any order', () => {
    const d = defined('m', T0);
    // The child earned "Pancakes" on one tablet; the parent's tablet, offline, changed it later.
    const r = ev(
      'milestone.reached',
      { milestoneId: 'm', label: 'Pancakes', trigger },
      T0 + 5,
      null,
    );
    const edit = ev(
      'milestone.defined',
      { milestoneId: 'm', label: 'Ice cream', trigger: { building: 'shell-cottage' } },
      T0 + 9,
      null,
    );
    const later = ev(
      'milestone.reached',
      { milestoneId: 'm', label: 'Ice cream', trigger: { building: 'shell-cottage' } },
      T0 + 12,
      null,
    );
    const want = { label: 'Pancakes', trigger, reachedTs: T0 + 5 };
    for (const order of [
      [d, r, edit, later],
      [d, edit, r, later],
      [edit, later, r, d],
      [r, edit, d, later],
      [later, edit, d, r],
    ]) {
      expect(foldIsland(order, game).milestones.m).toEqual(want);
      expect(incremental(order).milestones.m).toEqual(want);
    }
  });

  it('a family gift opened after its opener was removed stays waiting; before, it stays opened', () => {
    const gift = left('g', T0);
    const gone = ev('child.deleted', { childId: C1 }, T0 + 5, null);
    const after = ev('gift.opened', { giftId: 'g', openedBy: C1 }, T0 + 9, null);
    const before = ev('gift.opened', { giftId: 'g', openedBy: C1 }, T0 + 2, null);
    for (const order of [
      [gift, gone, after],
      [gift, after, gone],
      [after, gone, gift],
    ]) {
      expect(foldIsland(order, game).giftsPending).toEqual(['g']);
      expect(rose(order)).toBe(0);
      expect(countedGiftOpenings(order)).toEqual([]);
    }
    for (const order of [
      [gift, before, gone],
      [gone, before, gift],
    ]) {
      expect(foldIsland(order, game).giftsPending).toEqual([]);
      expect(rose(order)).toBe(1);
      expect(countedGiftOpenings(order)).toEqual([before]);
    }
    // A surviving child can still open it.
    const ben = ev('gift.opened', { giftId: 'g', openedBy: C2 }, T0 + 20, null);
    expect(foldIsland([gift, gone, after, ben], game).giftsPending).toEqual([]);
    expect(rose([ben, after, gone, gift])).toBe(1);
  });

  it('a removed milestone never comes back, in any order, reached or not', () => {
    const d = defined('m', T0);
    const r = reached('m', T0 + 2);
    const x = removed('m', T0 + 3);
    const d2 = defined('m', T0 + 4, 'Again');
    const orders = [
      [d, r, x, d2],
      [x, d, r, d2],
      [d2, r, x, d],
      [r, x, d2, d],
    ];
    for (const order of orders) {
      expect(foldIsland(order, game).milestones).toEqual({});
      expect(incremental(order).milestones).toEqual({});
    }
    // Removing one leaves the others alone.
    const other = foldIsland([d, defined('n', T0 + 1, 'Park'), x], game).milestones;
    expect(Object.keys(other)).toEqual(['n']);
  });

  it('a gift left for a child who was removed waits for no one, in either order', () => {
    const named = left('g', T0, C2);
    const all = left('h', T0 + 1);
    const gone = ev('child.deleted', { childId: C2 }, T0 + 2, null);
    const late = left('k', T0 + 3, C2);
    for (const order of [
      [named, all, gone, late],
      [gone, late, all, named],
      [late, named, gone, all],
    ]) {
      expect(foldIsland(order, game).giftsPending).toEqual(['h']);
      expect(foldIsland(order, game)).not.toHaveProperty('_giftTo');
      expect([...incremental(order).giftsPending].sort()).toEqual(['h']);
    }
  });

  it('an old log without gifts or milestones folds as before', () => {
    const events = [ev('festival.started', { festivalId: 'f', kind: 'storm-watch' }, T0, null)];
    const s = foldIsland(events, game);
    expect(s.giftsPending).toEqual([]);
    expect(s.milestones).toEqual({});
    expect(rose(events)).toBe(0);
  });
});

describe('weekly goals never go down (property)', () => {
  const weeks = ['2026-11-02', '2026-11-09', '2026-11-16'];
  const settings = { [C1]: { weeklyGoal: 3 }, [C2]: { weeklyGoal: 5 } };
  const arbEvent = fc.record({
    ts: fc.integer({ min: 0, max: 30 * 24 * H }),
    child: fc.constantFrom(C1, C2),
    request: fc.integer({ min: 0, max: 12 }),
    target: fc.integer({ min: 2, max: 7 }),
  });
  type Raw = { ts: number; child: string; request: number; target: number };

  // Any mix: new requests and copies of earlier ones (two tablets), any week, with or without a
  // target, and targets that change mid-week (a grown-up changed the goal).
  const mk = (r: Raw): AnyEventEnvelope =>
    ev(
      'goal.progress',
      {
        weekStart: weeks[(r.request + (r.ts % 2)) % weeks.length] as string,
        delta: 1,
        requestId: `q${r.request}`,
        ...(r.target % 3 ? { target: r.target } : {}),
      },
      T0 + r.ts,
      r.child,
    );

  it('appending any events to any log never lowers a week’s progress nor unsets met', () => {
    fc.assert(
      fc.property(
        fc.array(arbEvent, { maxLength: 30 }),
        fc.array(arbEvent, { minLength: 1, maxLength: 6 }),
        (raw, extra) => {
          const log = raw.map(mk);
          const more = extra.map(mk);
          const before = foldGoals(log, settings);
          const after = more.reduce((s, e) => applyGoalsEvent(s, e, settings), before);
          // The incremental path and a full fold agree.
          expect(after.byChild).toEqual(foldGoals([...log, ...more], settings).byChild);
          for (const child of [C1, C2]) {
            const b = before.byChild[child];
            const a = after.byChild[child];
            if (!b) continue;
            expect(a).toBeDefined();
            if (!a) continue;
            expect(a.weeksCompleted).toBeGreaterThanOrEqual(b.weeksCompleted);
            for (const [w, n] of Object.entries(before._weeks?.[child as ChildId] ?? {}))
              expect(after._weeks?.[child as ChildId]?.[w] ?? 0).toBeGreaterThanOrEqual(n);
            for (const w of before._met?.[child as ChildId] ?? [])
              expect(after._met?.[child as ChildId]).toContain(w);
            if (a.weekStart === b.weekStart) {
              expect(a.progress).toBeGreaterThanOrEqual(b.progress);
              if (b.met) expect(a.met).toBe(true);
            }
          }
        },
      ),
    );
  });

  it('the same events give the same weeks in any arrival order', () => {
    fc.assert(
      fc.property(
        fc.array(arbEvent, { maxLength: 25 }),
        fc.integer({ min: 0, max: 1000 }),
        (raw, seed) => {
          const log = raw.map(mk);
          const shuffled = [...log].sort(
            (a, b) => ((a.ts * 31 + seed) % 97) - ((b.ts * 31 + seed) % 97),
          );
          const inOrder = foldGoals(log, settings);
          const arrived = shuffled.reduce((s, e) => applyGoalsEvent(s, e, settings), initGoals());
          // The whole state, its kept copies too, not only what readers see.
          expect(arrived).toEqual(inOrder);
        },
      ),
    );
  });

  it('a mixed-target week met at q0 stays met when an earlier copy of q0 arrives later', () => {
    // The counterexample of the earlier rule: q6@0 (goal 3), q3@1 (target 6), q0@1 (goal 3) is
    // met at q0; q0@0, written by a second tablet, arrives later and made q3 the third shell,
    // against 6, so the week turned not met.
    const week = '2026-11-02';
    const shell = (req: string, ts: number, target: number) =>
      ev('goal.progress', { weekStart: week, delta: 1, requestId: req, target }, T0 + ts, C1);
    const q6 = shell('q6', 0, 3);
    const q3 = shell('q3', 1, 6);
    const q0late = shell('q0', 1, 3);
    const q0early = shell('q0', 0, 3);
    const s3 = { [C1]: { weeklyGoal: 3 } };
    const met = foldGoals([q6, q3, q0late], s3);
    expect(met.byChild[C1]?.met).toBe(true);
    const after = applyGoalsEvent(met, q0early, s3);
    expect(after.byChild[C1]).toMatchObject({ met: true, progress: 3, weeksCompleted: 1 });
    expect(foldGoals([q0early, q6, q3, q0late], s3).byChild[C1]).toEqual(after.byChild[C1]);
  });
});
