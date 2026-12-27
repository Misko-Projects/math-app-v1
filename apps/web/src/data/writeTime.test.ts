// @vitest-environment node
// Building events on several tablets, whatever their clocks say (02 §4.3 "Moving a building",
// 08 §4): the time the app gives them (`writeTimes`), the time the server stores (`storedTime`)
// and the folds, together. The random tests model the app's writes and do not run them: a placement
// and its cost are one write; an upgrade, a road stone and their costs are two, and the clock goes
// on between them. That the app writes so is tested on its own store (`building/moves.test.ts`).

import {
  applyCollectionEvent,
  applyIslandEvent,
  compareEvents,
  displacedPlacements,
  foldCollection,
  foldInventory,
  foldIsland,
  initCollection,
  initIsland,
  sortEvents,
} from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type EventPayloads,
  type EventType,
  isBuildingType,
  type Plot,
  storedTime,
} from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHILD_K, FAMILY, fixtureContent } from './store.test-support';
import { FOLLOWED, followsBuildings, writeTimes } from './writeTime';

const { gameData } = fixtureContent();
const [MINUTE, HOUR] = [60_000, 3_600_000];
const NOW = Date.UTC(2026, 11, 20, 15);

/** A home, whose upgrades name themselves, and a project, whose costs all look alike. */
const KINDS = {
  'shell-cottage': { build: 'build', upgrade: 'upgrade' },
  lighthouse: { build: 'project', upgrade: 'project' },
  'road-crew': { build: 'build', upgrade: 'upgrade' },
} as const;
type Id = keyof typeof KINDS;
const IDS = Object.keys(KINDS) as Id[];
const PLOTS: Plot[] = [
  [1, 1],
  [2, 1],
  [3, 1],
  [5, 1],
  [7, 1],
  [1, 4],
  [4, 4],
];
const START = 1_000_000;

const step = fc.record({
  by: fc.nat({ max: 2 }),
  what: fc.constantFrom('build', 'build', 'move', 'move', 'upgrade', 'sync', 'sync', 'clock'),
  id: fc.constantFrom(...IDS),
  to: fc.constantFrom(...PLOTS),
  cost: fc.integer({ min: 1, max: 9 }),
  passed: fc.integer({ min: 0, max: 90 }),
  most: fc.integer({ min: 1, max: 6 }),
  clock: fc.integer({ min: -48, max: 72 }),
});
const clocks = fc.array(fc.integer({ min: -48, max: 72 }), { minLength: 3, maxLength: 3 });

const plotsOf = (id: string, plot: readonly number[]) => {
  const [w, h] = gameData.buildings.find((b) => b.id === id)?.footprint ?? [1, 1];
  const [x = 0, y = 0] = plot;
  return Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`);
};

describe('building events of several tablets', () => {
  it('end as one island and one stock, exact to the unit, each after all its tablet had seen', () => {
    const met = { bounded: 0, ties: 0, displaced: 0, spared: 0 };
    fc.assert(
      fc.property(clocks, fc.array(step, { minLength: 5, maxLength: 40 }), (ahead, steps) => {
        let at = NOW;
        let batch = 0xffffff;
        const server = new Map<string, AnyEventEnvelope>();
        const tablets = ahead.map((hours, i) => ({
          device: `019a0000-0000-7000-8000-00000000d00${i}`,
          clock: hours * HOUR,
          log: new Map<string, AnyEventEnvelope>(),
          unsynced: new Set<string>(),
        }));
        type Tablet = (typeof tablets)[number];
        /** What each building event had seen: what it must come after, everywhere and for good. */
        const seen = new Map<string, string[]>();
        const costs = new Map<string, { id: Id; what: 'build' | 'upgrade'; cost: number }>();
        const levels: Record<string, number> = {};

        const write = (
          t: Tablet,
          ...events: { [T in EventType]: { type: T; payload: EventPayloads[T] } }[EventType][]
        ) => {
          const known = [...t.log.values()].filter((e) => FOLLOWED.some((f) => f === e.type));
          const times = writeTimes(at + t.clock, known);
          // Ids that fall from one write to the next: a clock put back does that.
          batch -= 1;
          return events.map(({ type, payload }, i) => {
            const id = `019a0000-0000-7000-8000-${batch.toString(16).padStart(8, '0')}000${i}`;
            const childId = type === 'building.moved' ? null : CHILD_K;
            const ts = times(type);
            t.log.set(id, {
              ...{ id, familyId: FAMILY, childId, deviceId: t.device, ts, type, v: 1, payload },
              contentVersion: 'test',
            } as AnyEventEnvelope);
            t.unsynced.add(id);
            if (isBuildingType(type))
              seen.set(
                id,
                known.map((e) => e.id),
              );
            else expect(ts, 'a cost keeps the clock’s time').toBe(at + t.clock);
            return id;
          });
        };
        const sync = (t: Tablet, most = Number.POSITIVE_INFINITY) => {
          at += 1; // a request takes time
          const mine = sortEvents([...t.log.values()].filter((e) => t.unsynced.has(e.id)));
          for (const e of mine.slice(0, most)) {
            const ts = storedTime(e, at);
            if (ts !== e.ts) met.bounded += 1;
            server.set(e.id, ts === e.ts ? e : { ...e, ts, clientTs: e.ts });
            t.unsynced.delete(e.id);
          }
          for (const e of server.values()) t.log.set(e.id, e);
        };

        for (const { by, what, id, to, cost, passed, most, clock } of steps) {
          at += passed * MINUTE;
          const t = tablets[by] as Tablet;
          const { buildings } = foldIsland([...t.log.values()], gameData);
          const b = buildings[id];
          const taken = new Set(
            Object.entries(buildings).flatMap(([other, o]) =>
              other === id ? [] : plotsOf(o.buildingId, o.plot),
            ),
          );
          const free = !plotsOf(id, to).some((p) => taken.has(p));
          const pay = (kind: 'build' | 'upgrade') => ({
            type: 'material.spent' as const,
            payload: { materials: { stone: cost }, purpose: { kind: KINDS[id][kind], ref: id } },
          });
          const after = () => foldIsland([...t.log.values()], gameData).buildings[id];
          if (what === 'sync') sync(t, most);
          else if (what === 'clock') t.clock = clock * HOUR;
          else if (what === 'build' && !b && free) {
            const payload = { instanceId: id, buildingId: id, plot: to };
            const ids = write(t, { type: 'building.placed', payload }, pay('build'));
            costs.set(ids[1] as string, { id, what, cost });
            expect(after()?.plot).toEqual(to);
          } else if (what === 'move' && b && free) {
            const moves = [{ instanceId: id, from: [...b.plot] as Plot, to }];
            write(t, { type: 'building.moved', payload: { moves } });
            expect(after()?.plot).toEqual(to);
          } else if (what === 'upgrade' && b && b.level < 3) {
            const level = (b.level + 1) as 2 | 3;
            const payload = { instanceId: id, level };
            write(t, { type: 'building.upgraded', payload });
            at += most - 1; // two writes: the clock goes on
            costs.set(write(t, pay('upgrade'))[0] as string, { id, what, cost });
            levels[id] = Math.max(levels[id] ?? 1, level);
            expect(after()).toMatchObject({ level, plot: b.plot });
          }
        }
        for (const t of [...tablets, ...tablets]) sync(t);

        const log = sortEvents([...server.values()]);
        const place = new Map(log.map((e, i) => [e.id, i]));
        for (const [id, earlier] of seen)
          for (const e of earlier)
            expect(place.get(e) as number).toBeLessThan(place.get(id) as number);
        log.forEach((e, i) => {
          if (i > 0 && log[i - 1]?.ts === e.ts) met.ties += 1;
        });

        const island = foldIsland(log, gameData);
        const stock = {
          ...(log[0] as AnyEventEnvelope),
          ...{ id: FAMILY, ts: 1, type: 'material.produced', childId: CHILD_K },
          payload: {
            ...{ sessionId: 's', requestId: 'r', workshopId: 'road-crew' },
            materials: { stone: START },
          },
        } as AnyEventEnvelope;
        const inventory = foldInventory([stock, ...log]);
        for (const t of tablets) {
          const own = [...t.log.values()];
          expect(foldIsland(own, gameData)).toEqual(island);
          expect(foldInventory([stock, ...own])).toEqual(inventory);
        }
        const standing = Object.entries(island.buildings);
        const all = standing.flatMap(([, b]) => plotsOf(b.buildingId, b.plot));
        expect(new Set(all).size).toBe(all.length);
        for (const [id, b] of standing) expect(b.level, id).toBe(levels[id] ?? 1);
        // Every building that was placed stands, or waits for plots.
        const lost = displacedPlacements(island).map((d) => d.instanceId);
        met.displaced += lost.length;
        const placed = log.flatMap((e) =>
          e.type === 'building.placed' ? [(e.payload as { instanceId: string }).instanceId] : [],
        );
        expect([...standing.map(([id]) => id), ...lost].sort()).toEqual(
          [...new Set(placed)].sort(),
        );

        // Every cost is charged, but a home's or a workshop's second price after the first move
        // (02 §4.3 "One price").
        const firstMove = log.findIndex((e) => e.type === 'building.moved');
        const paid = new Set<string>();
        let due = 0;
        log.forEach((e, i) => {
          const c = costs.get(e.id);
          if (!c) return;
          const second = c.what === 'build' && KINDS[c.id].build === 'build' && paid.has(c.id);
          if (second && firstMove >= 0 && firstMove < i) met.spared += 1;
          else due += c.cost;
          if (c.what === 'build') paid.add(c.id);
        });
        expect(inventory.materials.stone ?? START).toBe(log.length > 0 ? START - due : START);
        expect(log.every((e, i) => i === 0 || compareEvents(log[i - 1] ?? e, e) < 0)).toBe(true);
      }),
      { numRuns: 1_500 },
    );
    // The cases this is about did come up (each more than 100 times, as a rule).
    for (const [what, n] of Object.entries(met)) expect(n, what).toBeGreaterThan(40);
  });
});

describe('a family that never moves a building', () => {
  /** What `main` did before #358: the clock's time, the receive time past 24 h, `ts` then id. */
  const storedBefore = (e: AnyEventEnvelope, receivedAt: number) =>
    e.ts > receivedAt + 24 * HOUR ? receivedAt : e.ts;
  const sortedBefore = (log: Iterable<AnyEventEnvelope>) =>
    [...log].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  /** Every cost charged as far as there is stock. */
  const stockBefore = (log: Iterable<AnyEventEnvelope>) => {
    const met = { floored: false };
    let left: number | undefined;
    for (const e of sortedBefore(log)) {
      if (e.type !== 'material.produced' && e.type !== 'material.spent') continue;
      const { stone = 0 } = (e.payload as { materials: { stone?: number } }).materials;
      const next = (left ?? 0) + (e.type === 'material.produced' ? stone : -stone);
      if (next < 0) met.floored = true;
      left = Math.max(0, next);
    }
    return { left, ...met };
  };
  /** What the app reads, but the times of what is built, which are what #358 changes. */
  const timeless = (value: object): unknown =>
    JSON.parse(
      JSON.stringify(value, (k, v) =>
        k === 'ts' || k === 'arrivedTs' || k.startsWith('_') ? undefined : v,
      ),
    );

  const ID = fc.constantFrom(...IDS);
  const act = fc.record({
    by: fc.nat({ max: 2 }),
    what: fc.constantFrom(
      ...(['gain', 'gain', 'build', 'build', 'upgrade', 'road', 'decor', 'sync', 'sync'] as const),
      'clock' as const,
    ),
    id: ID,
    n: fc.integer({ min: 1, max: 9 }),
    /** One time in four on a plot that another building uses too. */
    shared: fc.integer({ min: 0, max: 3 }).map((n) => n === 0),
    /** Often nothing, so what tablets with nearly the same time write can fall between two writes. */
    passed: fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, fc.integer({ min: 0, max: 90 })),
    /** What a write takes, ms: the clock's step from an upgrade or a stone to its cost. */
    took: fc.integer({ min: 0, max: 4 }),
    clock: fc.integer({ min: 0, max: 8 }),
  });
  /** Behind, right, 1 to 3 ms and a little ahead, just inside the server's 24 hours, and outside. */
  const HOURS = [-30, 0, 1 / HOUR, 2 / HOUR, 3 / HOUR, 0.1, 23, 25, 60];
  const OWN: Record<Id, Plot> = {
    'shell-cottage': [1, 1],
    lighthouse: [3, 1],
    'road-crew': [7, 1],
  };

  /** The same acts written and stored by both rules; one request takes all a tablet has. */
  const play = (
    ahead: readonly number[],
    acts: readonly (typeof act extends fc.Arbitrary<infer A> ? A : never)[],
    check: (now: AnyEventEnvelope[], before: AnyEventEnvelope[]) => void,
  ) => {
    let [at, n] = [NOW, 0];
    const worlds = ['now', 'before'] as const;
    const world = <T>(make: () => T) => ({ now: make(), before: make() });
    const server = world(() => new Map<string, AnyEventEnvelope>());
    const tablets = ahead.map((i, d) => ({
      device: `019a0000-0000-7000-8000-00000000d00${d}`,
      clock: (HOURS[i] as number) * HOUR,
      log: world(() => new Map<string, AnyEventEnvelope>()),
      unsynced: new Set<string>(),
    }));
    const write = (
      t: (typeof tablets)[number],
      ...events: { [T in EventType]: { type: T; payload: EventPayloads[T] } }[EventType][]
    ) => {
      const clock = at + t.clock;
      const known = [...t.log.now.values()].filter((e) => FOLLOWED.some((f) => f === e.type));
      const times = writeTimes(clock, known);
      for (const { type, payload } of events) {
        n += 1;
        const time = clock.toString(16).padStart(12, '0');
        const id = `${time.slice(0, 8)}-${time.slice(8)}-7000-8000-${`${n}`.padStart(12, '0')}`;
        const e = {
          ...{ id, familyId: FAMILY, childId: CHILD_K, deviceId: t.device, type, v: 1, payload },
          contentVersion: 'test',
        };
        t.log.now.set(id, { ...e, ts: times(type) } as AnyEventEnvelope);
        t.log.before.set(id, { ...e, ts: clock } as AnyEventEnvelope);
        t.unsynced.add(id);
      }
    };
    const sync = (t: (typeof tablets)[number]) => {
      at += 1;
      for (const w of worlds) {
        const store = w === 'now' ? storedTime : storedBefore;
        for (const id of t.unsynced) {
          const e = t.log[w].get(id) as AnyEventEnvelope;
          const ts = store(e, at);
          server[w].set(id, ts === e.ts ? e : { ...e, ts, clientTs: e.ts });
        }
        for (const e of server[w].values()) t.log[w].set(e.id, e);
      }
      t.unsynced.clear();
      check([...t.log.now.values()], [...t.log.before.values()]);
    };
    for (const { by, what, id, n: stone, shared, passed, took, clock } of acts) {
      at += passed * MINUTE;
      const t = tablets[by] as (typeof tablets)[number];
      const cost = (kind: 'build' | 'upgrade' | 'project' | 'decor', ref: string) => ({
        type: 'material.spent' as const,
        payload: { materials: { stone }, purpose: { kind, ref } },
      });
      const island = foldIsland([...t.log.now.values()], gameData);
      const b = island.buildings[id];
      if (what === 'sync') sync(t);
      else if (what === 'clock') t.clock = (HOURS[clock] as number) * HOUR;
      else if (what === 'gain') {
        const made = { sessionId: 's', requestId: `r${n}`, workshopId: 'road-crew' as const };
        write(t, { type: 'material.produced', payload: { ...made, materials: { stone } } });
      } else if (what === 'road') {
        write(t, { type: 'road.extended', payload: { to: island.roadLength + 1 } });
        at += took;
        write(t, cost('build', 'road'));
      } else if (what === 'decor') write(t, cost('decor', 'bench'));
      else if (what === 'build' && !b) {
        const payload = {
          instanceId: id,
          buildingId: id,
          plot: shared ? ([1, 4] as Plot) : OWN[id],
        };
        write(t, { type: 'building.placed', payload }, cost(KINDS[id].build, id));
        const home = { residentId: `of-${id}`, homeInstanceId: id, via: 'home' as const };
        write(t, { type: 'resident.arrived', payload: home });
      } else if (what === 'upgrade' && b && b.level < 3) {
        const payload = { instanceId: id, level: (b.level + 1) as 2 | 3 };
        write(t, { type: 'building.upgraded', payload });
        at += took;
        write(t, cost(KINDS[id].upgrade, id));
      }
      check([...t.log.now.values()], [...t.log.before.values()]);
    }
    for (const t of [...tablets, ...tablets]) sync(t);
  };

  const acts = fc.array(act, { minLength: 5, maxLength: 40 });
  const ahead = fc.array(fc.nat({ max: HOURS.length - 1 }), { minLength: 3, maxLength: 3 });

  it('has the stock it had before, on every tablet at every step, whatever the clocks', () => {
    const met = { floored: 0, bounded: 0, between: 0, checks: 0 };
    fc.assert(
      fc.property(ahead, acts, (clocks, steps) => {
        play(clocks, steps, (now, before) => {
          const was = stockBefore(before);
          expect(foldInventory(now).materials.stone).toBe(was.left);
          met.checks += 1;
          if (was.floored) met.floored += 1;
          // A gain that falls between an upgrade or a stone and its cost.
          const types = sortedBefore(before).map((e) => e.type);
          if (
            types.some(
              (type, i) =>
                (type === 'building.upgraded' || type === 'road.extended') &&
                types[i + 1] === 'material.produced' &&
                types[i + 2] === 'material.spent',
            )
          )
            met.between += 1;
          if (now.some((e) => e.clientTs !== undefined)) met.bounded += 1;
        });
      }),
      { numRuns: 1_000 },
    );
    const { between, ...often } = met;
    for (const [what, n] of Object.entries(often)) expect(n, what).toBeGreaterThan(1_000);
    expect(between).toBeGreaterThan(20); // about 100
  });

  it('has the island it had before, but for times, and which of two placements in conflict came first', () => {
    const met = { same: 0, other: 0 };
    fc.assert(
      fc.property(ahead, acts, (clocks, steps) => {
        play(clocks, steps, (now, before) => {
          const log = sortedBefore(before);
          const [island, was] = [
            foldIsland(now, gameData),
            log.reduce((s, e) => applyIslandEvent(s, e, gameData), initIsland(gameData)),
          ];
          const [mine, theirs] = [
            foldCollection(now, gameData),
            log.reduce((s, e) => applyCollectionEvent(s, e, gameData), initCollection(gameData)),
          ];
          // Who came first may differ: the order is not the clock's any more.
          const unordered = (c: typeof mine) =>
            timeless({ ...c, residents: [...c.residents].sort() });
          expect(unordered(mine)).toEqual(unordered(theirs));
          const known = (s: typeof island) =>
            [
              ...Object.keys(s.buildings),
              ...displacedPlacements(s).map((d) => d.instanceId),
            ].sort();
          expect(known(island)).toEqual(known(was));
          for (const k of ['roadLength', 'projects', 'decor'] as const)
            expect(island[k], k).toEqual(was[k]);
          // In conflict: on one plot, or two tablets that built the same building.
          const placed = log.filter((e) => e.type === 'building.placed');
          const once = placed.length === known(was).length;
          if (once && [island, was].every((s) => displacedPlacements(s).length === 0)) {
            expect(timeless(island)).toEqual(timeless(was));
            met.same += 1;
          } else if (JSON.stringify(timeless(island)) !== JSON.stringify(timeless(was)))
            met.other += 1;
        });
      }),
      { numRuns: 500 },
    );
    expect(met.same).toBeGreaterThan(1_000);
    expect(met.other).toBeGreaterThan(0);
  });
});
