import type { AnyEventEnvelope, InventoryState } from '@number-island/shared';
/** Private bookkeeping: the lower-case ids of tombstoned children (08 §4). */
export type EngineInventoryState = InventoryState & {
    _deleted?: string[];
};
export declare function initInventory(): EngineInventoryState;
export declare function applyInventoryEvent(state: EngineInventoryState, e: AnyEventEnvelope): EngineInventoryState;
export declare function foldInventory(events: readonly AnyEventEnvelope[]): EngineInventoryState;
//# sourceMappingURL=inventory.d.ts.map