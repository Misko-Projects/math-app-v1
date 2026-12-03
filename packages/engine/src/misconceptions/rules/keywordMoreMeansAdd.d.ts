import type { GeneratedItem } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
/** A story whose words compare, or point to the other operation: the rule is about these only. */
export declare function keywordStory(item: GeneratedItem): boolean;
/** The correct answer and the added one, or null when the rule does not apply. */
export declare function keywordAnswer(item: GeneratedItem): {
    v: number;
    r: number;
} | null;
export declare const keywordMoreMeansAdd: MisconceptionRule;
//# sourceMappingURL=keywordMoreMeansAdd.d.ts.map