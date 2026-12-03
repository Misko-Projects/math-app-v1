import type { StateCheckerId } from '@number-island/shared';
export interface StateChecker {
    id: StateCheckerId;
    check(target: Readonly<Record<string, unknown>>, value: Readonly<Record<string, unknown>>): boolean;
    /**
     * Near-miss exemption (03 §9.4 step 5): true when a mutated end state is a legitimate alternative
     * that the checker rightly accepts (for example, moving one counter from one part to the other
     * in a free split). The property test skips those mutations instead of expecting a rejection.
     */
    exempt?(target: Readonly<Record<string, unknown>>, original: Readonly<Record<string, unknown>>, mutated: Readonly<Record<string, unknown>>): boolean;
}
export declare const num: (v: unknown) => number | undefined;
export declare const nums: (v: unknown) => number[] | undefined;
export declare const grid: (v: unknown) => number[][] | undefined;
/** Ten-frame cells: every entry is 0 (empty), 1 (colour a) or 2 (colour b). */
export declare const cellGrid: (v: unknown) => number[][] | undefined;
/**
 * A mutation that only moves pieces between the parts of a state (same total, nothing negative,
 * the entered value unchanged). Checkers that accept any distribution use this as their near-miss
 * exemption (03 §9.4 step 5).
 */
export declare function isMoveOnly(original: Readonly<Record<string, unknown>>, mutated: Readonly<Record<string, unknown>>): boolean;
/** `value` must equal `target.value` when the target asks for one (thenAsk). */
export declare function askedValueOk(target: Readonly<Record<string, unknown>>, value: Readonly<Record<string, unknown>>): boolean;
/**
 * The two parts a state shows, whatever the format: explicit `parts` (make-set, number-bond),
 * ten-frame `cells` (with two frames, the counters in each frame; with one frame, the colour-a
 * and colour-b counts), or rekenrek `rows`.
 */
export declare function partsOf(value: Readonly<Record<string, unknown>>): number[] | undefined;
//# sourceMappingURL=types.d.ts.map