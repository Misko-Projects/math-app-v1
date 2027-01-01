// Test support: one family building on the live game data's island, event by event through the
// real fold (02 §4.3). Residents settle and the road grows as the app does it; what the family
// can build is what its unlock rules say.

import type {
  AnyEventEnvelope,
  BuildingDef,
  BuildingId,
  BuildingMove,
  EventPayloads,
  EventType,
  GameData,
  Plot,
} from '@number-island/shared';
import {
  applyIslandEvent,
  type EngineIslandState,
  initIsland,
  islandFacts,
} from '../../src/folds/island';
import { evaluateUnlock, type UnlockFacts } from '../../src/folds/unlock';
import { CHILD_1, envelope } from './events';

const T0 = Date.UTC(2026, 11, 1, 16);

/**
 * A made-up world of one open ring that the survey's steps do not settle: its first building stands
 * in the middle, where the largest one to come has no place, or in a corner, where nobody knows.
 */
export function puzzleWorld(game: GameData, first: BuildingId): GameData {
  const [def] = game.buildings;
  if (!def) throw new Error('no buildings');
  const row = [3, 2] as const;
  const rest = [[8, 5], row, [2, 2], [1, 5], [2, 3], [2, 3], [1, 4], row, row, [1, 4]] as const;
  const plots = Array.from({ length: 96 }, (_, i): Plot => [i % 12, Math.floor(i / 12)]);
  return {
    ...game,
    island: { ...game.island, rings: [{ unlock: { start: true }, plots }], road: [] },
    buildings: [[3, 3] as const, ...rest].map((footprint, i) => ({
      ...def,
      id: i === 0 ? first : `to-come-${i}`,
      footprint: footprint as unknown as BuildingDef['footprint'],
      unlock: { start: true as const },
    })),
  };
}

/** Learner facts of a family that has reached every skill. */
export const LEARNED: Partial<UnlockFacts> = {
  skillAtLeast: () => true,
  skillKindAtLeast: () => true,
  maxGrade: '3',
  maxMasteredCount: 99,
};

export class Family {
  readonly events: AnyEventEnvelope[] = [];
  island: EngineIslandState;

  constructor(readonly game: GameData) {
    this.island = initIsland(game);
  }

  write<T extends EventType>(
    type: T,
    payload: EventPayloads[T],
    childId: typeof CHILD_1 | null = CHILD_1,
  ) {
    const n = this.events.length + 1;
    const e = envelope(n, type, payload, T0 + n, childId) as AnyEventEnvelope;
    this.events.push(e);
    this.island = applyIslandEvent(this.island, e, this.game);
  }

  /** The road's stones up to `to`, as far as the open land goes; residents move in on the way. */
  road(to: number) {
    for (const stone of this.game.island.road) {
      if (stone.n <= this.island.roadLength) continue;
      if (stone.n > to) return;
      const open = this.game.island.rings
        .slice(0, this.island.ringsUnlocked)
        .some((r) => r.plots.some((p) => p[0] === stone.plot[0] && p[1] === stone.plot[1]));
      if (!open) return;
      this.write('road.extended', { to: stone.n });
      this.settle();
    }
  }

  build(id: BuildingId, plot: Plot) {
    this.write('building.placed', { instanceId: id, buildingId: id, plot: [plot[0], plot[1]] });
    this.settle();
  }

  /** One `building.moved` with every entry: the family's, not a child's. */
  move(...moves: BuildingMove[]) {
    this.write('building.moved', { moves }, null);
  }

  /** Everyone whose arrival rule holds over the island moves in. */
  private settle() {
    const facts = islandFacts(this.island);
    for (const r of this.game.residents) {
      if (r.arrival.via === 'start' || r.id in this.island.residents) continue;
      if (evaluateUnlock(r.arrival.unlock, facts))
        this.write('resident.arrived', {
          residentId: r.id,
          homeInstanceId: r.arrival.home ?? null,
          via: r.arrival.via,
        });
    }
  }

  stands(id: BuildingId) {
    return id in this.island.buildings;
  }

  /** The buildings not built yet whose rule holds, for a family with these learner facts. */
  unlocked(learned: Partial<UnlockFacts> = LEARNED): BuildingDef[] {
    const facts = { ...learned, ...islandFacts(this.island) };
    return this.game.buildings.filter((b) => !this.stands(b.id) && evaluateUnlock(b.unlock, facts));
  }
}

/** The issue's layout (#357): legal plots all, and no 2 × 2 site left for the Lighthouse. */
export const SEVEN: readonly (readonly [BuildingId, Plot])[] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
];

/**
 * The dense layout (#359), at road 100: legal plots all, the Lighthouse has no site, and no single
 * move gives it one.
 */
export const DENSE: readonly (readonly [BuildingId, Plot])[] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [5, 0]],
  ['bakery', [7, 3]],
  ['builders-yard', [4, 1]],
  ['practice-pier', [2, 5]],
  ['rhythm-orchard', [7, 1]],
  ['weigh-station', [0, 0]],
  ['brick-factory', [2, 0]],
  ['lantern-grove', [2, 2]],
  ['burrow-house', [4, 5]],
  ['clock-tower', [1, 3]],
  ['puzzle-tower', [9, 1]],
];
