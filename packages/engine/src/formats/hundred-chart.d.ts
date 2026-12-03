import { PATTERN_SHOWN_MAX, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'hundred-chart'>;
export interface HundredChartState extends FormatState<'hundred-chart'> {
    tapped: number | null;
    selected: number[];
    /**
     * The blanks' values in READING order (ascending cell number, 03 §5.5 "hidden cells in reading
     * order"), whatever order `config.hidden` lists them in: `filled[i]` is the i-th blank read
     * left to right, top to bottom. `answer {values}` gives them in that order too.
     */
    filled: (number | null)[];
    highlighted: string | null;
}
export declare const chartLast: (c: Config) => number;
/**
 * The supported domain of a chart: it starts at 901 at the latest, so its numbers have at most
 * three digits (and 1,000, the last cell of a 901–1000 chart). Shipped charts are 1–100, 1–120
 * and 101–200; the cells are sized for numbers of that length.
 */
export declare const CHART_FIRST_MAX = 901;
export { PATTERN_SHOWN_MAX };
/**
 * The numbers a `pattern` chart shows as given, in order: `patternShown` terms from
 * `patternStart`, `patternStep` apart. Empty in every other mode, and when no count is set.
 *
 * It is safe on a config this model's schema would reject (a widget host renders configs that
 * only the shared schema has parsed): never more than `PATTERN_SHOWN_MAX` terms, each one a cell
 * of the chart that is not hidden, and none twice.
 */
export declare function patternGiven(c: Config): number[];
export declare const hundredChart: FormatModel<'hundred-chart', HundredChartState>;
//# sourceMappingURL=hundred-chart.d.ts.map