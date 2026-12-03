import type { ParamValues } from '@number-island/shared';
import type { StoryFamily } from './contexts';
export declare const STORY_SITUATIONS: readonly ["add-to/result", "add-to/change", "add-to/start", "take-from/result", "take-from/change", "take-from/start", "put-together/total", "put-together/addend", "put-together/both", "compare/difference-more", "compare/difference-fewer", "compare/bigger-more", "compare/bigger-fewer", "compare/smaller-fewer", "compare/smaller-more"];
export type StorySituation = (typeof STORY_SITUATIONS)[number];
/** 03 §5.5 story-problem situation weights (the `situation` feature's value). */
export declare const SITUATION_WEIGHT: Record<StorySituation, number>;
export declare const asSituation: (v: unknown) => StorySituation;
export declare const familyOf: (s: StorySituation) => StoryFamily;
export interface Story {
    situation: StorySituation;
    family: StoryFamily;
    a: number;
    /** The second number told (0 for put-together/both, which tells only the whole). */
    b: number;
    c: number;
    op: '+' | '-';
    /** The asked number (put-together/both: the whole, which any split must make). */
    result: number;
    inconsistent: boolean;
}
/** The story an item's params describe (see addsub.ts for the answer of each situation). */
export declare function story(p: ParamValues): Story;
//# sourceMappingURL=model.d.ts.map