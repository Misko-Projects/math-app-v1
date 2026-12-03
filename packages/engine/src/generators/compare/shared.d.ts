import type { LessonStep, StimulusSpec } from '@number-island/shared';
/**
 * The side drawn to look like more on a compare.sets conflict item (03 §7.2 MC.perceptual-size):
 * the side whose objects are drawn bigger and spread out (`sizeVaries`). Null when no side is.
 */
export declare function bigLookingSide(w: {
    left: StimulusSpec;
    right: StimulusSpec;
}): 'left' | 'right' | null;
/** 03 §5.5 compare features (K01: emitted by the generators until the format has a model). */
export declare const COMPARE_FEATURES: Record<string, {
    weight: number;
    doc: string;
}>;
/** 03 §5.5 balance features the comparison generators can produce (K01, as above). */
export declare const BALANCE_FEATURES: Record<string, {
    weight: number;
    doc: string;
}>;
type FeatureDecls = Record<string, {
    weight: number;
    doc: string;
}>;
/** The named entries of a feature table (a generator declares only the features it emits). */
export declare function featureSubset(src: FeatureDecls, names: readonly string[]): FeatureDecls;
export type Side = 'left' | 'right' | 'same';
export type Ask = 'more' | 'fewer';
/** Which side answers "which has more / fewer?" (`same` when equal). */
export declare function sideAnswer(left: number, right: number, ask: Ask): Side;
/** The relation symbol between left and right. */
export declare function relation(left: number, right: number): '<' | '>' | '=';
/** Smaller ÷ larger, in hundredths (1 when equal, 0 when one side is empty). */
export declare function closeness(x: number, y: number): number;
export declare const digits: (n: number) => number;
export declare const say: (key: string, vars: Record<string, string | number>, action?: LessonStep["action"]) => LessonStep;
export {};
//# sourceMappingURL=shared.d.ts.map