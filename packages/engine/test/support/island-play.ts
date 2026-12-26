// Test support: one family building on the live game data's island, event by event through the
// real fold (02 §4.3). Residents settle and the road grows as the app does it; what the family
// can build is what its unlock rules say.

import type {
  AnyEventEnvelope,
  BuildingDef,
  BuildingId,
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

  write<T extends EventType>(type: T, payload: EventPayloads[T]) {
    const n = this.events.length + 1;
    const e = envelope(n, type, payload, T0 + n, CHILD_1) as AnyEventEnvelope;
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
