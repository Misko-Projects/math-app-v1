// What must hold in every benchmark run. A run that breaks one stops with the scenario, the seed and
// the reason: a report made from a run that looped or lost materials would be worse than none.

import { isEvent } from '@number-island/engine';
import type {
  AnyEventEnvelope,
  GameData,
  InventoryState,
  IslandState,
  MaterialId,
} from '@number-island/shared';

export class BenchmarkError extends Error {
  override name = 'BenchmarkError';
}

/** Far beyond what a session, a request or a visit to the island can hold. */
export const LIMITS = { requestsPerSession: 60, stepsPerRequest: 400, buildsPerVisit: 60 } as const;

/**
 * Counts the turns of a loop that must end by itself, and stops the run at the limit, or as soon as
 * two turns in a row leave the clock where it was.
 */
export function progressGuard(what: string, limit: number, now: () => number) {
  let turns = 0;
  let last: number | null = null;
  let still = 0;
  return () => {
    turns += 1;
    if (turns > limit) throw new BenchmarkError(`${what}: no end after ${limit} turns`);
    const t = now();
    still = last !== null && t <= last ? still + 1 : 0;
    if (still >= 2) throw new BenchmarkError(`${what}: no progress, the clock stands still`);
    last = t;
  };
}

/** The Storehouse worked out from the log alone: everything produced less everything spent. */
export function storehouseOf(events: readonly AnyEventEnvelope[]): Map<MaterialId, number> {
  const out = new Map<MaterialId, number>();
  const add = (materials: object, sign: 1 | -1) => {
    for (const [m, n] of Object.entries(materials)) out.set(m, (out.get(m) ?? 0) + sign * n);
  };
  for (const e of events) {
    if (isEvent(e, 'material.produced')) add(e.payload.materials, 1);
    else if (isEvent(e, 'material.spent')) {
      add(e.payload.materials, -1);
      for (const m of Object.keys(e.payload.materials))
        if ((out.get(m) ?? 0) < 0)
          throw new BenchmarkError(`the family spent more ${m} than it had (event ${e.id})`);
    }
  }
  return out;
}

const sum = (r: object) => Object.values(r).reduce((n: number, v) => n + v, 0);

/** Checks a finished run's log against what the app's projections say. */
export function checkRun(
  events: readonly AnyEventEnvelope[],
  inventory: Pick<InventoryState, 'materials'>,
  island: IslandState,
  gameData: GameData,
): void {
  // Nothing is spent that is not there, and the projection is exactly the difference.
  const stock = storehouseOf(events);
  for (const m of new Set([...stock.keys(), ...Object.keys(inventory.materials)]))
    if ((stock.get(m) ?? 0) !== (inventory.materials[m] ?? 0))
      throw new BenchmarkError(
        `the Storehouse shows ${inventory.materials[m] ?? 0} ${m}, the log ${stock.get(m) ?? 0}`,
      );
  // A request pays at most one unit per item answered right, and only once.
  const right = new Map<string, number>();
  const paid = new Set<string>();
  let open: string | null = null;
  for (const e of events) {
    if (isEvent(e, 'request.accepted')) {
      open = e.payload.requestId;
      right.set(open, 0);
    } else if (isEvent(e, 'attempt') && e.payload.correct && open !== null)
      right.set(open, (right.get(open) ?? 0) + 1);
    else if (isEvent(e, 'material.produced') && e.payload.workshopId !== null) {
      const id = e.payload.requestId as string;
      if (paid.has(id)) throw new BenchmarkError(`request ${id} paid twice`);
      paid.add(id);
      if (sum(e.payload.materials) > (right.get(id) ?? 0))
        throw new BenchmarkError(`request ${id} paid more than its right answers`);
    } else if (isEvent(e, 'request.completed')) open = null;
  }
  // Every building stands at the level its events say, on plots of its own.
  const plots = new Set<string>();
  for (const b of Object.values(island.buildings)) {
    const [w, h] = gameData.buildings.find((d) => d.id === b.buildingId)?.footprint ?? [1, 1];
    for (let x = 0; x < w; x += 1)
      for (let y = 0; y < h; y += 1) {
        const plot = `${b.plot[0] + x},${b.plot[1] + y}`;
        if (plots.has(plot)) throw new BenchmarkError(`two buildings on plot ${plot}`);
        plots.add(plot);
      }
  }
  const placed = new Set(
    events.flatMap((e) => (isEvent(e, 'building.placed') ? [e.payload.instanceId] : [])),
  );
  if (placed.size !== Object.keys(island.buildings).length)
    throw new BenchmarkError('a building was placed that does not stand');
}
