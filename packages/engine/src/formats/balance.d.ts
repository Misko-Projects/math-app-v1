import { type AnswerSpec, type BalanceSide, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'balance'>;
export type BalanceTerm = BalanceSide['terms'][number];
export type Side = 'left' | 'right';
export interface BalanceState extends FormatState<'balance'> {
    left: BalanceTerm[];
    right: BalanceTerm[];
    /** fill-blank: one entry per blank, in reading order (left side first). */
    entries: (number | null)[];
    /** make-equal: the units the child added to each pan. */
    added: Record<Side, number>;
    /** which-heavier: the preloaded terms (indices into the config's pan) a placement has matched. */
    matched: Record<Side, number[]>;
    choice: string | null;
    /** The beam's shown reaction: `tilt` (towards the heavier pan) or `level`, once asked. */
    shown: 'tilt' | 'level' | null;
    highlighted: Side | null;
}
/** The choice ids each choice mode offers. */
export declare function balanceChoices(c: Config): string[];
/** Blank ids in reading order: the left side's, then the right side's. */
export declare function balanceBlanks(c: Pick<Config, 'left' | 'right'>): string[];
/** A number on a pan is whole, 0 to this (three digits on a tile). */
export declare const BALANCE_N_MAX = 999;
/** The values (numbers, object groups, a box, a letter) on one side, joined by operations. */
export declare const BALANCE_VALUES_MAX = 2;
/** The objects drawn on one pan (the sum of its groups). */
export declare const BALANCE_PAN_OBJECTS_MAX = 20;
/** An object's hidden weight is whole, 1 to this. */
export declare const BALANCE_WEIGHT_MAX = 99;
/** `make-equal`: the most a pan weighs, before and after the child's blocks. */
export declare const BALANCE_PAN_MAX = 20;
/**
 * A riddle (PUZ.05): the clue balance stands over the question at 960 × 600, so its pans draw at
 * most this many things, and the question's pans at most RIDDLE_PAN_OBJECTS_MAX, each 12 px from
 * the next (#17 slice 6h measured it).
 */
export declare const CLUE_PAN_OBJECTS_MAX = 4;
export declare const RIDDLE_PAN_OBJECTS_MAX = 3;
/**
 * The largest number the `fill-blank` answer control offers (0 … max): from what the pans show,
 * never from the answer. With only additions the box is at most the larger side's shown sum
 * (8 + 5 = _ + 6: at most 13); a subtraction can ask for the two sides together (_ − 3 = 5), and
 * a multiplication for a product. The range is 10, 20, 99 or 999.
 *
 * A riddle (PUZ.05, a `clue` set) asks how many of one object the other pan weighs: its bound is
 * the most any pan weighs by the hidden weights, the clue's included (the counts drawn are not
 * what the box asks).
 */
export declare function balanceEntryMax(c: Pick<Config, 'left' | 'right'> & Partial<Pick<Config, 'objectWeights' | 'clue'>>): number;
/** What each pan weighs as the config has it (undefined: a box, a letter). */
export declare function balanceValues(c: Pick<Config, 'left' | 'right' | 'objectWeights'>): {
    left: number | undefined;
    right: number | undefined;
};
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): `judge`
 * answers whether the two sides weigh the same; `which-heavier` the heavier pan; `fill-blank` a
 * whole number the answer control offers that makes the sides equal; `make-equal` is checked by
 * `balance.equal` with what the two pans weigh.
 */
export declare function balanceAnswerIssues(c: Config, answer: AnswerSpec): string[];
/**
 * A side's value: numbers, objects (count × hidden weight) and filled blanks, combined with ×
 * before + and −. Undefined when a value is unknown (a letter, an empty blank, an object with no
 * weight) or the terms don't alternate value, op, value.
 */
export declare function sideValue(terms: readonly BalanceTerm[], weights?: Readonly<Record<string, number>>, blanks?: Readonly<Record<string, number | null>>): number | undefined;
/** The heavier pan, or `same` (undefined when a side's value is unknown). */
export declare function heavier(left: number | undefined, right: number | undefined): 'left' | 'right' | 'same' | undefined;
export declare const balance: FormatModel<'balance', BalanceState>;
export {};
//# sourceMappingURL=balance.d.ts.map