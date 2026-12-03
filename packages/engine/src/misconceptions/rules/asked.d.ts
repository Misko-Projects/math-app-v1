import type { GeneratedItem, ResponseValue } from '@number-island/shared';
/**
 * The numbers an item asks the child to give: a number answer, an `opt-<n>` pick, a typed list
 * (missing numbers on a number pad or hundred chart, in answer order), or the typed landing of a
 * one-hop jump (`goal: next`). A land-on target is given in the prompt, not asked, so it is null,
 * like every other answer shape. K01 (pv.number, CPS.04, CPS.07): the typed total after filling
 * frames or sliding beads (thenAsk), the value of a base-ten build, and the number place-value
 * cards make (expanded-form build) are asked too; a build with no typed value (show 14 on the
 * frames) gives the number in the prompt, so it stays null.
 */
export declare function askedNumbers(item: GeneratedItem): number[] | null;
/** The numbers a response gives, in the shape `askedNumbers` reads. */
export declare function givenNumbers(item: GeneratedItem, r: ResponseValue): number[] | null;
/**
 * A response of the item's answer kind that gives `values` instead of the asked numbers. Null when
 * nothing changed (the item cannot discriminate) or a pick does not show the rewritten number.
 */
export declare function responseWith(item: GeneratedItem, values: number[]): ResponseValue | null;
/**
 * Whether a response gives the asked numbers with at least one rewritten as `isSlip(asked, given)`
 * allows, and every other number right.
 */
export declare function rewritesAsked(item: GeneratedItem, r: ResponseValue, isSlip: (asked: number, given: number) => boolean): boolean;
//# sourceMappingURL=asked.d.ts.map