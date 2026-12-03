import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'fraction-pick'>;
export interface FractionPickState extends FormatState<'fraction-pick'> {
    choice: string | null;
    /** The typed name [a, b] (`name` with pads); an entry is null until typed. */
    values: [number | null, number | null];
    highlighted: string | null;
    overlay: {
        a: number;
        b: number;
    } | null;
    /** How many times the parts were counted (count-parts). */
    counted: number;
}
/** Fewest options a pick shows (03 §5.1). */
export declare const MIN_PICK_OPTIONS = 3;
/**
 * Most options a pick shows. Four pictures in one row are about 130 px each in the smallest area
 * (five with a stimulus: about 90 px), so every cut can be counted; six were about 62 px with
 * hairline cuts (PR #100 evidence review).
 */
export declare const MAX_PICK_OPTIONS = 4;
/** Most options when a card has no picture (words and symbols are wide cards). */
export declare const MAX_WORD_OPTIONS = 3;
/** Most parts a fraction picture is cut into (the kit draws 1 to 12). */
export declare const MAX_PICTURE_PARTS = 12;
/** The largest number typed on a pad (two digits). */
export declare const MAX_TYPED_NUMBER = 99;
/** The fixed pair a fair-or-not item answers with. */
export declare const FAIR_CHOICES: readonly ["yes", "no"];
export declare const nameInputOf: (c: Config) => "pads" | "words";
/** Whether the mode answers by picking one of `options`. */
export declare const usesOptions: (c: Config) => boolean;
/** The choice ids the item offers (none for the typed name). */
export declare function pickChoices(c: Config): string[];
/** A label "a/b" read as numbers, or null. */
export declare function labelFraction(label: string | undefined): {
    a: number;
    b: number;
} | null;
export declare const fractionPick: FormatModel<'fraction-pick', FractionPickState>;
export {};
//# sourceMappingURL=fraction-pick.d.ts.map