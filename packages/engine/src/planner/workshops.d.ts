import type { IslandState, ItemFormat, ItemTemplate, MaterialId, Recipe, ResidentId, WorkshopCapability, WorkshopId } from '@number-island/shared';
/** The generic fallback host that hosts every format (05 §4, 04 §6.3). */
export declare const PRACTICE_PIER: WorkshopId;
/** W12, the fluency workshop (04 §6.5). */
export declare const RHYTHM_ORCHARD: WorkshopId;
/** W13: produces no material; its requests reward decor only (04 §6.3). */
export declare const PUZZLE_TOWER: WorkshopId;
/**
 * The last-resort resident when no workshop and no island lists one (E03 reading): the guide is the
 * Practice Pier's host in 05 §4.
 */
export declare const FALLBACK_RESIDENT: ResidentId;
/** Whether a workshop hosts a format. The Practice Pier hosts every format. */
export declare function hosts(cap: WorkshopCapability, format: ItemFormat): boolean;
/** Templates ordered concrete → abstract, then by id (CPA order for new practice). */
export declare function byTier(a: ItemTemplate, b: ItemTemplate): number;
/**
 * The themed workshops a plan may use: available ones other than the Practice Pier, one per id
 * (the first listed wins), sorted by id. Availability is family-wide (04 §6.3).
 */
export declare function themedWorkshops(caps: readonly WorkshopCapability[]): WorkshopCapability[];
/**
 * The Practice Pier capability: the input's entry when present (its residents and products are
 * kept), else a synthesised one. Either way it hosts every format and is treated as available,
 * because it is unlocked at the start (05 §4) (E03 reading).
 */
export declare function practicePier(caps: readonly WorkshopCapability[]): WorkshopCapability;
/**
 * The residents a request in `cap` can be voiced by, sorted: the workshop's own; for the Practice
 * Pier or a workshop without residents, those of every available workshop, else the island's,
 * else those of any capability, else the guide.
 */
export declare function residentPool(cap: WorkshopCapability, caps: readonly WorkshopCapability[], island: IslandState): ResidentId[];
/**
 * The materials a request in `cap` produces, one per item in turn (04 §6.3). A themed workshop
 * produces its own products (alternating when it has two or more; [] for Puzzle Tower). The
 * Practice Pier produces the material the resident asked for: the first product of an available
 * workshop that lists the resident, else of any available workshop (by id), else nothing.
 */
export declare function requestProducts(cap: WorkshopCapability, residentId: ResidentId, caps: readonly WorkshopCapability[]): MaterialId[];
/** One unit per item, cycling through `products`; {} when there are none. */
export declare function materialsFor(products: readonly MaterialId[], items: number): Recipe;
//# sourceMappingURL=workshops.d.ts.map