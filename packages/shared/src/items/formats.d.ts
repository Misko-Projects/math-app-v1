import { z } from 'zod';
import { type ItemFormat, type Representation, type Tier } from './core';
export type AnswerKind = 'number' | 'numbers' | 'choice' | 'placement' | 'state';
export declare const ANSWER_KINDS: readonly ["number", "numbers", "choice", "placement", "state"];
export declare const answerKindSchema: z.ZodEnum<{
    number: "number";
    placement: "placement";
    numbers: "numbers";
    choice: "choice";
    state: "state";
}>;
export interface FormatSupport {
    /** Representations the format can render, or 'any' (rendered through a `StimulusSpec`). */
    representations: readonly Representation[] | 'any';
    tiers: readonly Tier[];
    /** Demo-mode `WidgetAction.op`s (03 §5.5 "Ops", 03 §6.3). */
    ops: readonly string[];
    answers: readonly AnswerKind[];
}
export declare const formatSupportSchema: z.ZodObject<{
    representations: z.ZodUnion<readonly [z.ZodReadonly<z.ZodArray<z.ZodEnum<{
        array: "array";
        "number-bond": "number-bond";
        rekenrek: "rekenrek";
        "hundred-chart": "hundred-chart";
        "fraction-line": "fraction-line";
        balance: "balance";
        objects: "objects";
        fingers: "fingers";
        dots: "dots";
        "five-frame": "five-frame";
        "ten-frame": "ten-frame";
        "double-ten-frame": "double-ten-frame";
        "number-path": "number-path";
        "number-line": "number-line";
        "open-number-line": "open-number-line";
        bundles: "bundles";
        "base-ten": "base-ten";
        "pv-chart": "pv-chart";
        expanded: "expanded";
        words: "words";
        "bar-model": "bar-model";
        groups: "groups";
        "area-model": "area-model";
        "area-grid": "area-grid";
        tiles: "tiles";
        "fraction-shape": "fraction-shape";
        "fraction-strip": "fraction-strip";
        shapes: "shapes";
        solids: "solids";
        "pattern-blocks": "pattern-blocks";
        "dot-grid": "dot-grid";
        units: "units";
        ruler: "ruler";
        scale: "scale";
        beaker: "beaker";
        thermometer: "thermometer";
        clock: "clock";
        "digital-clock": "digital-clock";
        timeline: "timeline";
        coins: "coins";
        bills: "bills";
        "picture-graph": "picture-graph";
        "bar-graph": "bar-graph";
        "line-plot": "line-plot";
        tally: "tally";
        table: "table";
        story: "story";
        symbols: "symbols";
    }>>>, z.ZodLiteral<"any">]>;
    tiers: z.ZodReadonly<z.ZodArray<z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>>>;
    ops: z.ZodReadonly<z.ZodArray<z.ZodString>>;
    answers: z.ZodReadonly<z.ZodArray<z.ZodEnum<{
        number: "number";
        placement: "placement";
        numbers: "numbers";
        choice: "choice";
        state: "state";
    }>>>;
}, z.core.$strip>;
export declare const FORMAT_SUPPORT: Readonly<Record<ItemFormat, FormatSupport>>;
/**
 * Formats whose templates may carry `distractors` (03 §4.3): the multiple-choice formats whose
 * options the generator builds (`fraction-pick` and `clock-read` in their pick modes).
 */
export declare const DISTRACTOR_FORMATS: readonly ItemFormat[];
export declare function formatRendersRepresentation(format: ItemFormat, rep: Representation): boolean;
//# sourceMappingURL=formats.d.ts.map