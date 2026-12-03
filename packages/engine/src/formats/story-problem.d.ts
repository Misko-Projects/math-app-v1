import { type AnswerSpec, type SituationType, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'story-problem'>;
export interface StoryProblemState extends FormatState<'story-problem'> {
    entries: (number | null)[];
    sceneShown: boolean;
    /** Counters acted out in the workspace, by sprite. */
    actedOut: {
        sprite: string;
        count: number;
    }[];
    /** The bar model's parts, once drawn. */
    bar: number[] | null;
    highlightedLine: number | null;
}
/**
 * 03 §5.5 situation priors (the CCSS situation-table progression). Types the table does not list
 * (`area/product`, `time/elapsed`, `money`, `two-step`, whose difficulty is `steps.two`) are 0.
 */
export declare const SITUATION_PRIOR: Record<SituationType, number>;
/** Whether the item answers with a free split (both addends unknown). */
export declare const answersSplit: (c: Config) => boolean;
/** A story is told in 1 to this many lines (the last one asks the question). */
export declare const STORY_LINES_MAX = 5;
/** The scene shows at most this many groups of told things, each of at least one, */
export declare const STORY_SCENE_GROUPS_MAX = 3;
/** on at most this many rows of ten (a group starts a new row): two groups of up to twenty. */
export declare const STORY_SCENE_ROWS_MAX = 4;
/** So a scene shows at most this many things. */
export declare const STORY_SCENE_TOTAL_MAX: number;
/** The rows of ten a scene's groups take. */
export declare const storySceneRows: (counts: readonly number[]) => number;
/** An answer box takes 1 to this many digits. */
export declare const STORY_DIGITS_MAX = 3;
/** The counters the workspace holds in all (two ten-frames). */
export declare const STORY_COUNTERS_MAX = 20;
/** A drawn bar has 1 to this many parts, each a whole number from 1 to STORY_BAR_PART_MAX. */
export declare const STORY_BAR_PARTS_MAX = 3;
/**
 * A bar of equal parts (groups of the same size, or the same "?" in every part) may have up to
 * this many (MDA.20's bags, #17 slice 6f).
 */
export declare const STORY_EQUAL_PARTS_MAX = 6;
/** Whether a bar's parts fit: 1–3 parts, or up to STORY_EQUAL_PARTS_MAX equal ones. */
export declare const storyBarPartsFit: (parts: readonly unknown[]) => boolean;
export declare const STORY_BAR_PART_MAX = 999;
/** The colours a story can name for its told groups; the widget draws each (kit sprite tones). */
export declare const STORY_COLOURS: readonly ["red", "white", "blue"];
export type StoryColour = (typeof STORY_COLOURS)[number];
/**
 * The one place a story's colour words meet its picture: the lines that tell the scene's groups
 * by colour, with the colours in the order the line names them (which is the order of the
 * scene's groups). The content check in apps/web (`storyColours.test.ts`) reads every shipped
 * story line's words against this table.
 */
export declare const STORY_LINE_COLOURS: Readonly<Record<string, readonly StoryColour[]>>;
/**
 * Lines that name colours for the parts of ONE told group (the whole: "some are red and some are
 * white", and the questions about its parts). The scene shows the whole only, in the thing's own
 * colour: its parts are what the child works out, so there is nothing to colour.
 */
export declare const STORY_COLOUR_LINES_OF_A_WHOLE: readonly string[];
/** The colour each scene group is drawn in (null: the thing's own colour), in group order. */
export declare function storySceneColours(c: Pick<Config, 'scene' | 'lines'>): (StoryColour | null)[];
/** The workspaces the widget draws. */
export declare const STORY_WORKSPACES: readonly ["none", "counters", "ten-frame", "bar-model"];
/** The largest number an answer box takes (0 … max): from its digits, never from the answer. */
export declare const storyEntryMax: (c: Pick<Config, "blanks">) => number;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): one box
 * answers a whole number its digits can hold; `put-together/both` is checked by `bond.split`
 * with a whole its boxes can hold.
 */
export declare function storyAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const storyProblem: FormatModel<'story-problem', StoryProblemState>;
export {};
//# sourceMappingURL=story-problem.d.ts.map