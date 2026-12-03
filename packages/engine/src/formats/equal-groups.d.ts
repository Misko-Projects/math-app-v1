import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'equal-groups'>;
/** A container holds at most this many (two rows of five). */
export declare const GROUP_CAPACITY = 10;
/** The most containers an item has (`groups`, `maxGroups`). */
export declare const GROUPS_MAX = 6;
/**
 * The largest pile a build starts from (a given total: the size or the number of groups is
 * asked): 40 beside up to `GROUPS_PILE_WIDE` containers, 20 beside more (five or six containers
 * leave the pile less room; every sprite stays at least 22 px as drawn). A build from the bucket
 * (the total is asked) and a picture to read go up to GROUPS_MAX × GROUP_CAPACITY.
 */
export declare const GROUPS_PILE_MAX = 40;
export declare const GROUPS_PILE_WIDE = 4;
export declare const GROUPS_PILE_MAX_MANY = 20;
/** The largest pile a build with this many container places starts from. */
export declare const groupsPileMax: (containers: number) => number;
/** The container places a build shows: the most it may add, or the groups it is given. */
export declare const groupsPlaces: (c: Pick<Config, "unknown" | "groups" | "maxGroups">) => number;
export interface EqualGroupsState extends FormatState<'equal-groups'> {
    groups: number[];
    value: number | null;
    circled: number | null;
    skipCounting: boolean;
}
/** The number the item asks for. */
export declare function groupsUnknown(c: Config): number;
/**
 * The sprites the child has to build with: all of them when the total is given (the size or the
 * number of groups is asked), no limit (null) when the total is the unknown.
 */
export declare function groupsSupply(c: Config): number | null;
/**
 * The largest number the answer control offers, in steps too coarse to hint at the answer: a
 * size or a number of groups is 0 … 10; a total is 0 … 20 (the numeral tray) when it is at most
 * 20, otherwise 0 … 60 (the pad).
 */
export declare function groupsAnswerMax(c: Config): number;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): `read`
 * answers the unknown as a number; `build` is checked by `groups.equal`, whose target must be
 * this item's groups and its unknown.
 */
export declare function groupsAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const equalGroups: FormatModel<'equal-groups', EqualGroupsState>;
export {};
//# sourceMappingURL=equal-groups.d.ts.map