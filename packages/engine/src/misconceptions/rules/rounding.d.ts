import type { GeneratedItem } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
/** The buggy answer of rounding down by habit, or null when n rounds down anyway. */
export declare function roundedDown(item: GeneratedItem): number | null;
/** n rounded to the next smaller place, or null when that is the answer or there is none. */
export declare function roundedWrongPlace(item: GeneratedItem): number | null;
export declare const roundDownAlways: MisconceptionRule;
export declare const roundWrongPlace: MisconceptionRule;
//# sourceMappingURL=rounding.d.ts.map