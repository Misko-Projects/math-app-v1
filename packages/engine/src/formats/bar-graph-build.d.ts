import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'bar-graph-build'>;
export interface BarGraphBuildState extends FormatState<'bar-graph-build'> {
    /** The count built in each slot (chartSlots order). */
    values: number[];
}
/** Objects scattered on the data board to count: at most 20 in all (each stays countable). */
export declare const BUILD_DATA_OBJECTS_MAX = 20;
/** Measurements listed on the data board of a line plot: at most 10. */
export declare const BUILD_DATA_MEASUREMENTS_MAX = 10;
/** The counts the child is asked to build, in slot order (line plots: Xs per position). */
export declare function buildTargets(c: Config): number[];
/** Why an item's answer is not the one its config asks for (empty: it is). */
export declare function barGraphBuildAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const barGraphBuild: FormatModel<'bar-graph-build', BarGraphBuildState>;
export {};
//# sourceMappingURL=bar-graph-build.d.ts.map