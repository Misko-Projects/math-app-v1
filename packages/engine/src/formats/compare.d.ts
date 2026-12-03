import { type CompareConfig, type StimulusSpec } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Ask = CompareConfig['ask'];
export type CompareSide = 'left' | 'right';
export type CompareSymbol = '<' | '=' | '>';
export interface CompareState extends FormatState<'compare'> {
    /** Object pairs drawn so far, `[left index, right index]`; each object is in at most one pair. */
    matches: [number, number][];
    highlighted: CompareSide | null;
    /** The symbol placed between the sides (symbol asks). */
    symbol: CompareSymbol | null;
    /** The chosen answer id, or null. */
    selected: string | null;
}
/** The answer ids each ask accepts, in the order the widget shows them. */
export declare function compareChoiceIds(ask: Ask): readonly string[];
/**
 * The number a side shows, where it can be read off the stimulus: counts for objects, dots,
 * ten-frames, rekenreks, groups and arrays; the value of base-ten blocks and coins; a number line's
 * single mark; the value of a plain expression. Otherwise null (fractions, shapes, gauges…).
 */
export declare function compareSideValue(s: StimulusSpec): number | null;
export declare const compare: FormatModel<'compare', CompareState>;
export {};
//# sourceMappingURL=compare.d.ts.map