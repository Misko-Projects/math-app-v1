import type { AnyEventEnvelope, BuildingId, ChildId, GameData, IslandState } from '@number-island/shared';
import { type UnlockFacts } from './unlock';
/** Private bookkeeping (02 §5.8 allows `_`-prefixed fields): events that arrived before their target. */
export type EngineIslandState = IslandState & {
    _upgrades?: Record<string, 2 | 3>;
    _giftsOpened?: string[];
    _reached?: Record<string, number>;
    _lastPlayDay?: string | null;
    /** Lower-case ids of tombstoned children (08 §4). */
    _deleted?: string[];
    /** Placements that lost their plots to an earlier one, by instance id. */
    _displaced?: Record<string, DisplacedPlacement>;
};
/** A `building.placed` that did not apply because its plots were already built on. */
export interface DisplacedPlacement {
    buildingId: BuildingId;
    plot: [number, number];
    placedBy: ChildId | null;
    ts: number;
}
/** The placements that lost their plots, oldest first (ts, then instance id). */
export declare function displacedPlacements(state: EngineIslandState): (DisplacedPlacement & {
    instanceId: string;
})[];
export declare function initIsland(gameData: GameData): EngineIslandState;
/** The island facts unlock rules read (02 §5.8 UnlockRule), from an island state. */
export declare function islandFacts(state: IslandState): UnlockFacts;
export declare function applyIslandEvent(state: EngineIslandState, e: AnyEventEnvelope, gameData: GameData): EngineIslandState;
export declare function foldIsland(events: readonly AnyEventEnvelope[], gameData: GameData): EngineIslandState;
//# sourceMappingURL=island.d.ts.map