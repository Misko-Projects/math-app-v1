import type { AnswerSpec, ItemFormat, ResponseValue, WidgetAction, WidgetConfigOf } from '@number-island/shared';
import type { z } from 'zod';
/** Raised by `apply` for an op the format does not support (03 §6.3: dev throws, prod skips). */
export declare class UnsupportedOpError extends Error {
    readonly format: ItemFormat;
    readonly op: string;
    constructor(format: ItemFormat, op: string);
}
export interface FormatState<F extends ItemFormat> {
    readonly config: WidgetConfigOf<F>;
}
export interface FormatModel<F extends ItemFormat, S extends FormatState<F>> {
    format: F;
    /**
     * The per-format widget schema (03 §9.4 step 3): the shared structural schema plus the semantic
     * rules a widget relies on (counts within capacity, options distinct, and so on).
     */
    configSchema: z.ZodType<WidgetConfigOf<F>>;
    /**
     * Why an item's answer is not the one this config asks for (empty: it is). Models whose widget
     * derives "done" or the answer from the config implement it, so the checker's target and the
     * widget can never disagree; the template properties run it on every generated item (3.answer).
     */
    answerIssues?(config: WidgetConfigOf<F>, answer: AnswerSpec): string[];
    /**
     * Why a label the widget prints does not fit it (empty: every one does). `text` gives a
     * narration key's words (undefined when the key has none); the template properties run it on
     * every generated item (3.label).
     */
    labelIssues?(config: WidgetConfigOf<F>, text: (key: string) => string | undefined): string[];
    /** Format features (03 §5.5) with their default weights and docs. */
    features: Record<string, {
        weight: number;
        doc: string;
    }>;
    /** Raw format feature values for a built item. Every value is 0 for the easiest item. */
    featureValues(config: WidgetConfigOf<F>, answer: AnswerSpec): Record<string, number>;
    initialState(config: WidgetConfigOf<F>): S;
    /**
     * Apply one demo or child action. Pure: returns a new state. Every model also accepts the
     * generic `answer` op (`{ value }`, `{ values }` or `{ id }`), which enters the final answer
     * the way the widget's answer control does (number pad, numeral tray, pick).
     */
    apply(state: S, action: WidgetAction): S;
    /** The response the widget would submit now, or null while nothing is submittable. */
    toResponse(state: S): ResponseValue | null;
}
export declare function argNumber(action: WidgetAction, key: string): number | undefined;
export declare function argString(action: WidgetAction, key: string): string | undefined;
export declare function argNumbers(action: WidgetAction, key: string): number[] | undefined;
export declare function requireNumber(format: ItemFormat, action: WidgetAction, key: string): number;
/** Digits of a non-negative integer (0 has one digit). */
export declare const digitCount: (n: number) => number;
//# sourceMappingURL=types.d.ts.map