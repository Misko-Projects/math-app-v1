import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'bar-graph-read'>;
type QuestionType = Config['question']['type'];
export interface BarGraphReadState extends FormatState<'bar-graph-read'> {
    /** The category the guide (or the child) points at. */
    pointed: string | null;
    /** Categories read off the axis or counted, in order (visual marks). */
    read: string[];
    value: number | null;
    choice: string | null;
}
/** Whether the question answers with a category (most / least) rather than a number. */
export declare const asksCategory: (type: QuestionType) => boolean;
/**
 * The answer a config asks for: the count (or the category for most / least), or null when the
 * question does not have one (a tie, a missing category). The item's answer must equal it
 * (`barGraphReadAnswerIssues`), and the widget's counter stops at `readAnswerMax`.
 */
export declare function barGraphReadAnswer(c: Config): AnswerSpec | null;
/** The largest number any question about this chart can answer (the counter's top). */
export declare function readAnswerMax(c: Config): number;
/** Why an item's answer is not the one its config asks for (empty: it is). */
export declare function barGraphReadAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const barGraphRead: FormatModel<'bar-graph-read', BarGraphReadState>;
export {};
//# sourceMappingURL=bar-graph-read.d.ts.map