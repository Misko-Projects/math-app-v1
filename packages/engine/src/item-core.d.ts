import type { ItemTemplate } from '@number-island/shared';
export interface ItemCore {
    /**
     * The item-core registries this build loaded, by chunk marker (`items/install.ts`). The markers
     * are how `pnpm bundle-size` proves that no registry is in the initial JS.
     */
    readonly parts: readonly string[];
    /** d_item of a logged attempt (04 §2.2), rebuilt through the template's generator. */
    attemptDifficulty(t: ItemTemplate, params: Readonly<Record<string, number | string | boolean>>, seed: number): number;
    /** Whether a template's items take a constructed (non-choice) answer (04 §7a). */
    isConstructedTemplate(t: ItemTemplate): boolean;
}
/** The learner model was used before the item core was loaded. */
export declare class ItemCoreNotLoadedError extends Error {
    constructor();
}
/** Called once by the full entry (`items/install.ts`). Installing again replaces the port. */
export declare function installItemCore(core: ItemCore): void;
/** Whether the full entry has been loaded. */
export declare function itemCoreLoaded(): boolean;
/** The item core, or `ItemCoreNotLoadedError` when the full entry has not been loaded yet. */
export declare function itemCore(): ItemCore;
//# sourceMappingURL=item-core.d.ts.map