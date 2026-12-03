import type { AnyEventEnvelope, BuildingId, CollectionState, DecorId, GameData } from '@number-island/shared';
/** Private bookkeeping (02 §5.8 allows `_`-prefixed fields). */
export type EngineCollectionState = CollectionState & {
    /** gift id → its decor, from `gift.left`; and the gifts already opened. */
    _gifts?: Record<string, DecorId | null>;
    _giftsOpened?: string[];
    /** building instance → building id and the highest level whose unlocks were granted. */
    _instances?: Record<string, {
        buildingId: BuildingId;
        level: number;
    }>;
    _pendingUpgrades?: Record<string, number>;
    _roadLength?: number;
    /** Lower-case ids of tombstoned children (08 §4). */
    _deleted?: string[];
};
export declare function initCollection(gameData: GameData): EngineCollectionState;
export declare function applyCollectionEvent(state: EngineCollectionState, e: AnyEventEnvelope, gameData: GameData): EngineCollectionState;
export declare function foldCollection(events: readonly AnyEventEnvelope[], gameData: GameData): EngineCollectionState;
//# sourceMappingURL=collection.d.ts.map