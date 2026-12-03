import type { AnswerSpec, NumberLinePlaceConfig, StimulusSpec } from '@number-island/shared';
/** 03 §5.5 number-line-place features (K01: emitted by the generators until the format has a model). */
export declare const NUMBER_LINE_PLACE_FEATURES: Record<string, {
    weight: number;
    doc: string;
}>;
/** The features a number-reading item on a line picture carries (numeral-pick, number-pad). */
export declare const LINE_READING_FEATURES: readonly ["range", "ticks.hidden", "target.offLabel", "target.nearMiddle"];
export interface LineSpec {
    min: number;
    max: number;
    ticksEvery: number | null;
    labelsEvery: number | null;
}
/** Whether `v` carries a label: the two ends always do, and every `labelsEvery` from `min`. */
export declare function labelled(line: LineSpec, v: number): boolean;
/** Whether `v` sits on a tick. */
export declare function onTick(line: LineSpec, v: number): boolean;
/** Line features of a target on a line (03 §5.5); a function of the line and target only. */
export declare function lineFeatures(line: LineSpec, target: number): Record<string, number>;
/** Every 03 §5.5 number-line-place feature of a built config. */
export declare function numberLinePlaceFeatures(c: NumberLinePlaceConfig): Record<string, number>;
/** 'tick' when the target sits on a tick (the child must hit it), else 'none' (estimation). */
export declare function snapFor(line: LineSpec, target: number): 'tick' | 'none';
/**
 * The placement answer (03 §5.5): half a tick when snapping to ticks, else
 * max(1, 5% of the range).
 */
export declare function placementAnswer(c: NumberLinePlaceConfig): AnswerSpec;
/** A tick every 1 up to 20, every 10 up to 200, every 100 up to 2000. */
export declare function niceTick(range: number): number;
/**
 * The picture's `labelsEvery`. The line always labels its two ends, but a number-line stimulus
 * (StimulusView → NumberLineView) labels only multiples of `labelsEvery` and nothing for null, so a
 * line with no labels between the ends gets `max − min`: exactly its two ends when `min` is a
 * multiple of the range (0–100, 0–200, 10–20). Lines whose ends that cannot label keep null
 * (numberline.place rejects them for its picture formats).
 */
export declare function pictureLabelsEvery(line: LineSpec): number | null;
/** A number-line picture with arrows (and labels) at the given values; its ends are labelled. */
export declare function linePicture(line: LineSpec, marks: {
    at: number;
    label?: boolean;
}[]): Extract<StimulusSpec, {
    kind: 'number-line';
}>;
//# sourceMappingURL=line.d.ts.map