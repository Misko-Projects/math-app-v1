import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'equal-share'>;
export interface EqualShareState extends FormatState<'equal-share'> {
    shares: number[];
    /** Items still in the pile. */
    pile: number;
    /** Items given to the seagull. */
    seagull: number;
    value: number | null;
    choice: string | null;
}
/** The choice ids each ask offers ([] for the typed asks). */
export declare function shareChoices(c: Config): string[];
/**
 * The supported domain (what the widget draws in the smallest widget area, 906 × 373): at most
 * `SHARE_ITEMS_MAX` things shared among 2 … `SHARE_RECIPIENTS_MAX`, and at most `shareZoneMax`
 * on one recipient (15 of two, 10 of three or four).
 */
export declare const SHARE_ITEMS_MAX = 24;
export declare const SHARE_RECIPIENTS_MAX = 4;
export declare const SHARE_ZONE_MAX = 15;
/** Beside three or four recipients one of them holds this many at most. */
export declare const SHARE_ZONE_MAX_MANY = 10;
/** The most one of `recipients` recipients can hold (pre-dealt, or while dealing). */
export declare const shareZoneMax: (recipients: number) => number;
/**
 * How many things one recipient can hold: the next whole five above a fair share, never fewer
 * than ten (so the room never shows the share) or than a pre-dealt count, never more than there
 * are. It is always more than a fair share, so a full recipient is never part of the answer.
 * Dealing stops there (`deal`, `deal-round`); the widget draws exactly this many places.
 */
export declare function shareCapacity(c: Pick<Config, 'items' | 'recipients' | 'predealt'>): number;
/** Whether every recipient holds the same. */
export declare const sharesEqual: (shares: readonly number[]) => boolean;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues). The typed
 * asks are checked by `share.fair`, whose target must describe this share; the choices must be
 * what the picture shows.
 */
export declare function shareAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const equalShare: FormatModel<'equal-share', EqualShareState>;
export {};
//# sourceMappingURL=equal-share.d.ts.map