import type { ExpressionToken } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** The farthest a skip-count line goes (to 100 by tens). */
export declare const MUL_LINE_MAX = 100;
/** perGroup, 2 × perGroup, … up to the total: "4, 8, 12". */
export declare const skipCounts: (groups: number, perGroup: number) => string;
/** The number sentence of an item: `signs` gives × or ÷, otherwise a sum of equal addends. */
export declare function mulExpression(groups: number, perGroup: number, unknown: string, signs: boolean): ExpressionToken[] | null;
export declare const mulGroups: GeneratorDef;
//# sourceMappingURL=groups.d.ts.map