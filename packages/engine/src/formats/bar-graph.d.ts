import type { ChartSpec } from '@number-island/shared';
/** Rows of a chart that reads across (picture rows, tally charts, tables, horizontal bars). */
export declare const GRAPH_ROWS_MAX = 3;
/** Columns of a chart that reads upward (vertical bars; every other kind reads across). */
export declare const GRAPH_COLUMNS_MAX = 3;
/**
 * Rows of horizontal bars and of a picture graph whose pictures stand for more than one: two,
 * because the number axis or the key takes a row's height.
 */
export declare const GRAPH_BAR_ROWS_MAX = 2;
/**
 * Steps on a bar graph's axis (the top ÷ scale): at most 10, so the widget labels every step,
 * every second or every fifth one and a bar is read from a labelled line plus at most 4 steps.
 */
export declare const GRAPH_BAR_STEPS_MAX = 10;
/**
 * The axis top of vertical bars, as drawn: two-digit numerals, so three named columns keep their
 * width. The widget may extend the axis to its next labelled line (a multiple of five steps at
 * most), so the top rounded up to five steps is the one that must stay within the bound.
 */
export declare const GRAPH_VERTICAL_TOP_MAX = 99;
/** Symbols in one row or column of a picture graph (the axis top ÷ scale). */
export declare const GRAPH_PICTURES_MAX = 10;
/** Marks in one row of a tally chart, and the count in a table cell. */
export declare const GRAPH_TALLY_MAX = 20;
/** Positions on a line plot the child reads. */
export declare const GRAPH_LINE_POSITIONS_MAX = 13;
/** Xs above one position of a line plot (the axis top). */
export declare const GRAPH_LINE_STACK_MAX = 6;
/** Positions on a line plot the child builds: each is a drop lane of the kindergarten size. */
export declare const BUILD_LINE_POSITIONS_MAX = 4;
/**
 * Blocks in one bar the child builds (the axis top ÷ scale): one tap or drag adds one block, one
 * step of the scale (K02 s6c: a bar at scale 5 rises by 5 a tap).
 */
export declare const BUILD_BAR_MAX = 10;
/** Pictures in one row the child builds (the axis top ÷ scale). */
export declare const BUILD_PICTURES_MAX = 6;
/** Marks in one row of the tally chart a build item shows as its data. */
export declare const BUILD_DATA_TALLY_MAX = 10;
/** The largest number a graph question answers (the pad types three digits). */
export declare const GRAPH_ANSWER_MAX = 999;
/** Letters in a category's name as printed beside its row or under its column. */
export declare const GRAPH_LABEL_CHARS_MAX = 9;
/**
 * Why a chart's category names do not fit their label cells (empty: they do): each is a line of
 * the narration table with at most GRAPH_LABEL_CHARS_MAX letters and no space (one word, so it
 * never wraps).
 */
export declare function graphLabelIssues(chart: ChartSpec, text: (key: string) => string | undefined): string[];
type Add = (path: (string | number)[], message: string) => void;
/** The bounds of a graph the child reads (`read`) or builds (`build`); issues go to `add`. */
export declare function graphIssues(chart: ChartSpec, purpose: 'read' | 'build', add: Add): void;
export {};
//# sourceMappingURL=bar-graph.d.ts.map