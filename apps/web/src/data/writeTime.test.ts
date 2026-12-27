// @vitest-environment node
// Building events on several tablets, whatever their clocks say (02 §4.3 "Moving a building",
// 08 §4): the time the app gives them (`writeTime`), the time the server stores (`storedTime`)
// and the folds, together.

import {
  compareEvents,
  displacedPlacements,
  foldInventory,
  foldIsland,
  sortEvents,
} from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type EventPayloads,
  type EventType,
  type Plot,
  storedTime,
} from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHILD_K, FAMILY, fixtureContent } from './store.test-support';
import { FOLLOWED, followsBuildings, writeTime } from './writeTime';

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
  it('end as one island and one stock, each after all its tablet had seen', () => {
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
        /** What each write had seen: the events it must come after, everywhere and for good. */
        const seen = new Map<string, string[]>();
        const costs = new Map<string, { id: Id; what: 'build' | 'upgrade'; cost: number }>();
        const levels: Record<string, number> = {};

        const write = (
          t: Tablet,
          ...events: { [T in EventType]: { type: T; payload: EventPayloads[T] } }[EventType][]
        ) => {
          const known = [...t.log.values()].filter((e) => FOLLOWED.some((f) => f === e.type));
          expect(followsBuildings(events.map((e) => e.type))).toBe(true);
          const ts = writeTime(at + t.clock, known);
          // Ids that fall from one write to the next: a clock put back does that.
          batch -= 1;
          return events.map(({ type, payload }, i) => {
            const id = `019a0000-0000-7000-8000-${batch.toString(16).padStart(8, '0')}000${i}`;
            const childId = type === 'building.moved' ? null : CHILD_K;
            t.log.set(id, {
              ...{ id, familyId: FAMILY, childId, deviceId: t.device, ts, type, v: 1, payload },
              contentVersion: 'test',
            } as AnyEventEnvelope);
            t.unsynced.add(id);
            seen.set(
              id,
              known.map((e) => e.id),
            );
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
            const ids = write(t, { type: 'building.upgraded', payload }, pay('upgrade'));
            costs.set(ids[1] as string, { id, what, cost });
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
    // The cases this is about did come up.
    for (const [what, n] of Object.entries(met)) expect(n, what).toBeGreaterThan(100);
  });
});
