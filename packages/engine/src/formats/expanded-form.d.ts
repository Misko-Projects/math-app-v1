import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'expanded-form'>;
export interface ExpandedFormState extends FormatState<'expanded-form'> {
    /** `build`: the card values placed, in the order placed. */
    placed: number[];
    /** `fill`: one entry per expression blank, in reading order. */
    entries: (number | null)[];
    value: number | null;
    choice: string | null;
    stacked: boolean;
    highlightedDigit: number | null;
}
/** The expression's blank ids, in reading order. */
export declare const blankIds: (c: Config) => string[];
/**
 * Whether some sub-multiset of `cards` sums to `target`: subset sum over the reachable sums up to
 * the target, so it stays fast however many cards there are.
 */
export declare function cardsReach(cards: readonly number[], target: number): boolean;
/**
 * The supported domain (PR #74), well above shipped content (targets to 99) and what the widget's
 * stress stories draw at 1280 × 800: a four-digit number, seven cards, four blanks, four word
 * cards.
 */
export declare const EF_TARGET_MAX = 9999;
/**
 * pv.number deals a target's four terms and three near misses. Seven cards fit the tray even when
 * each carries the biggest picture of its place (the widget's StressSevenWideCards story).
 */
export declare const EF_CARDS_MAX = 7;
/** A card may be one place too far (pv.number's near miss for 1111 is 10000): five digits. */
export declare const EF_CARD_MAX = 90000;
export declare const EF_BLANKS_MAX = 4;
/**
 * Three bracketed pairs, as mda.addsub groups a three-digit sum by place:
 * `(300 + 200) + (40 + 30) + (7 + 2)`. A four-blank fill (`□ + □ + □ + □ = 9999`) has nine.
 */
export declare const EF_TOKENS_MAX = 17;
export declare const EF_WORD_OPTIONS_MAX = 4;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: Config): {
    path: (string | number)[];
    message: string;
}[];
export declare const expandedForm: FormatModel<'expanded-form', ExpandedFormState>;
export {};
//# sourceMappingURL=expanded-form.d.ts.map