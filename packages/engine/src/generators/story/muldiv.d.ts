import type { ParamValues, StimulusSpec } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const MULDIV_SITUATIONS: readonly ["area/side", "measure/size", "measure/product"];
export type MulDivSituation = (typeof MULDIV_SITUATIONS)[number];
/** Each factor of a measurement or area story is 2 to this. */
export declare const MULDIV_FACTOR_MAX = 10;
/** The product a story tells or asks is at most this. */
export declare const MULDIV_PRODUCT_MAX = 100;
/** A measurement bar shows at most this many equal parts. */
export declare const MULDIV_PARTS_MAX = 6;
export interface MulDivStory {
    situation: MulDivSituation;
    a: number;
    b: number;
    product: number;
    /** The two numbers the story tells, in telling order. */
    told: [number, number];
    result: number;
    unit: 'ft' | 'm' | 'cm';
}
export declare function mulDivStory(p: ParamValues): MulDivStory;
/** The picture beside a number-pad story, by the template's representation. */
export declare function mulDivPicture(s: MulDivStory, rep: string): StimulusSpec;
type Line = {
    key: string;
    vars: Record<string, string | number>;
};
/** The story in lines: what is told, then the question. */
export declare function mulDivLines(s: MulDivStory): Line[];
/** The answer box's digits, the same for every draw (never the answer's length). */
export declare const MULDIV_BOX_DIGITS = 3;
export declare const storyMuldiv: GeneratorDef;
export {};
//# sourceMappingURL=muldiv.d.ts.map