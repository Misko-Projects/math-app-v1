import type { GeneratedItem } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
/** The right answer and the buggy one, or null when the rule does not apply to the item. */
export declare function columnBug(id: string, item: GeneratedItem): {
    v: number;
    r: number;
} | null;
export declare const forgotToRegroupAdd: MisconceptionRule;
export declare const smallerFromLarger: MisconceptionRule;
export declare const borrowNoDecrement: MisconceptionRule;
export declare const borrowAcrossZero: MisconceptionRule;
//# sourceMappingURL=columnBugs.d.ts.map