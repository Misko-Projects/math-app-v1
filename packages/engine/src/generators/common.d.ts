import type { AnswerSpec, ItemTemplate, ParamSpec, ParamValue, ParamValues, StimulusSpec, WidgetAction, WidgetConfig } from '@number-island/shared';
import type { Rng } from '../rng';
import type { BuildContext, GeneratorDef, GeneratorOutput } from './types';
/** Every value an `int` spec allows, in ascending order (capped for safety). */
export declare function intDomain(s: Extract<ParamSpec, {
    kind: 'int';
}>, cap?: number): number[];
/** The finite value set of a spec (int, choice, bool, const). */
export declare function specDomain(s: ParamSpec): ParamValue[];
/** True when `v` lies in the spec's domain (03 §9.4 step 2). */
export declare function inDomain(s: ParamSpec, v: ParamValue): boolean;
export declare function sampleSpec(s: ParamSpec, rng: Rng): ParamValue;
/** Draw every param of a merged spec, in sorted key order so the stream is stable. */
export declare function sampleAll(spec: Record<string, ParamSpec>, rng: Rng): ParamValues;
export declare const asNum: (v: ParamValue | undefined, fallback?: number) => number;
export declare const asStr: (v: ParamValue | undefined, fallback?: string) => string;
export declare const DEFAULT_SPRITES: readonly ["shell", "fish", "starfish", "crab", "leaf"];
export declare function layoutSeed(rng: Rng): number;
/** Numbers the template's diagnostic distractor rules predict for this item (03 §7.1). */
export declare function diagnosticNumbers(t: ItemTemplate, params: ParamValues, value: number): number[];
export interface NumberOptions {
    options: {
        id: string;
        label: string;
    }[];
    diagnostic: number;
}
/**
 * Three to five distinct numeric options (≥ 4 when the template lists distractors): the answer,
 * diagnostic distractors first, then near misses (±1, ±10, digit reversal), shuffled with the
 * item's layout stream.
 */
export declare function numberOptions(t: ItemTemplate, params: ParamValues, value: number, rng: Rng, min?: number, max?: number): NumberOptions;
/**
 * Prompt and hint vars: only the values the template's lines actually use, so answer-valued
 * names never reach the UI unless a line needs them. Without bound narration, every value is kept.
 */
export declare function pickVars(t: ItemTemplate, pool: Record<string, string | number>): Record<string, string | number>;
export interface PartialOutput {
    params: ParamValues;
    vars: Record<string, string | number>;
    widget: WidgetConfig;
    answer: AnswerSpec;
    /** Math feature values (raw). Format features are added automatically; generator values win. */
    math: Record<string, number>;
    overlay?: StimulusSpec;
    nudge?: WidgetAction[];
    highlight?: WidgetAction[];
}
/** Adds format features and the hint ladder (built from the generator's own solution). */
export declare function finish(g: GeneratorDef, ctx: BuildContext, p: PartialOutput): GeneratorOutput;
/** A ten-frame picture of a quantity (hint overlays). */
export declare function tenFrameOverlay(n: number, split?: [number, number]): StimulusSpec;
/** A generic exampleCorrect for single-number answers and choices. */
export declare function correctFromAnswer(answer: AnswerSpec): import('@number-island/shared').ResponseValue;
//# sourceMappingURL=common.d.ts.map