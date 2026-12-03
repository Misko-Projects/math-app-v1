import { type AnswerSpec, type PatternToken, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'pattern-extend'>;
/** Shape kinds a pattern token may draw as (a coloured shape: `{ sprite: <kind>, color }`). */
export declare const PATTERN_SHAPES: readonly ["circle", "triangle", "square", "rectangle", "rhombus", "trapezoid", "pentagon", "hexagon", "octagon", "oval", "kite"];
/** Colour names a pattern token may carry; the widget paints each with a palette token. */
export declare const PATTERN_COLORS: readonly ["red", "blue", "yellow"];
/** The largest tile stack a growing pattern draws (and the one-more counter builds). */
export declare const MAX_TILES = 20;
/** Places in a pattern: 2 to 12 (two rows of six at kindergarten sizes in the smallest area). */
export declare const PATTERN_LENGTH_MAX = 12;
/** Places in a `translate` pattern: at most 6, so the pattern and the new row take one line each. */
export declare const PATTERN_TRANSLATE_LENGTH_MAX = 6;
/** Blanks in an `extend` or `fill` pattern: at most 4. */
export declare const PATTERN_BLANKS_MAX = 4;
/** Different units (shown, in the palette, or in `translateTo`): at most 4. */
export declare const PATTERN_UNITS_MAX = 4;
/** Numbers in a pattern or a table: whole, 0 to 999 (the pad types three digits). */
export declare const PATTERN_NUMBER_MAX = 999;
/** Places in a pattern of numbers or tile stacks: at most 6 (one line above the pad). */
export declare const PATTERN_TYPED_LENGTH_MAX = 6;
/** Rows of an input–output table: 2 to 4. */
export declare const PATTERN_TABLE_ROWS_MAX = 4;
export interface PatternExtendState extends FormatState<'pattern-extend'> {
    /**
     * Placed tokens. extend / fill / translate: one per `sequence` position (only blanks are
     * filled in extend and fill; every position of the new row in translate). table: one per row.
     */
    placed: (PatternToken | null)[];
    /** core: the marked positions, ascending. */
    selected: number[];
    highlighted: number | null;
    /** rule: the typed step. */
    value: number | null;
}
type Family = 'sprite' | 'n' | 'tiles';
export declare const tokenFamily: (t: PatternToken) => Family;
/** A well-formed token from op args (only its own fields), or null. */
export declare function readToken(v: unknown): PatternToken | null;
/** The value a number or tile token stands for (null for picture units). */
export declare const tokenNumber: (t: PatternToken | null) => number | null;
/** The positions of the blanks, in reading order. */
export declare const blankIndexes: (c: Config) => number[];
/** The rows of a table whose output is missing, in order. */
export declare const tableBlanks: (c: Config) => number[];
/**
 * The shortest core a repeating pattern can have: the smallest p with every shown token equal to
 * the shown token p places later (blanks match anything).
 */
export declare function smallestPeriod(seq: readonly (PatternToken | null)[]): number;
/** The step between the first two consecutive shown numbers (null if there are none). */
export declare function firstStep(seq: readonly (PatternToken | null)[]): number | null;
/** Whether a table's known rows follow out = in + c (an adding rule) rather than a multiplying one. */
export declare function additiveTable(table: NonNullable<Config['table']>): boolean;
/**
 * The places a `core` answer stands for. Every whole repeat is the core (the second AB of
 * AB AB AB as much as the first), so a marked run that is exactly one repeat answers as the first
 * one, which is the set the item's answer names (`patternAnswerIssues`). Any other marking is sent
 * as marked.
 */
export declare function coreValues(c: Config, selected: readonly number[]): number[];
/**
 * Why an item's answer is not the one its config asks for (empty: it is). Check sends what the
 * widget holds, so each mode's answer must be something the widget can hold: units from the
 * palette, numbers the pad types, the first repeat as the core, the step the pattern shows.
 */
export declare function patternAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const patternExtend: FormatModel<'pattern-extend', PatternExtendState>;
export {};
//# sourceMappingURL=pattern-extend.d.ts.map