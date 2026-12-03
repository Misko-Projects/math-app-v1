import { type StimulusSpec } from '@number-island/shared';
import type { z } from 'zod';
/**
 * The compare asks whose sides may be charts: the side picks, where the answer control fits
 * beside the sides and each side keeps the height a chart needs for 32 px numerals (05 §11),
 * down to the smallest widget area in K mode. Every other ask puts its answer row under the
 * sides, which leaves a chart too little height.
 */
export declare const CHART_COMPARE_ASKS: readonly string[];
/**
 * Where a `chart` stimulus may sit (compare's config schema applies it). A chart keeps its
 * numerals at 32 px only where the layout gives it its own box at full size, so:
 * - the ask is one of `CHART_COMPARE_ASKS`;
 * - both sides are charts (a fitted picture beside it, such as base-ten blocks, would share its
 *   smaller scale with the chart).
 */
export declare function compareChartIssues(c: {
    left: StimulusSpec;
    right: StimulusSpec;
    ask: string;
}, ctx: z.RefinementCtx): void;
/**
 * The places in an item that hold a `chart` stimulus where none may be: anything but a side of a
 * `compare` widget (whose own schema then bounds it). No other format's layout is proven to keep
 * a chart's numerals at 32 px, so a generated item with a chart elsewhere (another format's
 * stimulus, an order card, a hint overlay) fails content-check. Returns the paths found.
 */
export declare function misplacedCharts(item: {
    widget: unknown;
    hints?: unknown;
}): string[];
/**
 * Pictures shown together agree on what one unit is:
 * - `fraction` pictures are wholes of one shape, so the wholes are one size and only their parts
 *   differ (a circle and a strip have no common whole to compare parts of);
 * - `chart` pictures are one kind and orientation with one scale, one axis top and as many
 *   categories as each other (and one position scale, on line plots), so they are laid out
 *   alike and a taller bar is always a bigger number.
 * `paths[i]` is where `specs[i]` sits in the config.
 */
export declare function sharedScaleIssues(specs: readonly (StimulusSpec | undefined)[], ctx: z.RefinementCtx, paths: readonly (string | number)[][]): void;
/**
 * A `clock` or `coins` stimulus is not yet shown anywhere in a generated item: no format's layout
 * is proven to hold one in the smallest widget area. A clock face keeps its numbers at 32 px only
 * from 280 px across (taller, with its frame, than a format that stacks its answer under the
 * picture can spare), and a coins picture keeps one scale only in a full picture box. The clock
 * and coin formats draw their own clock and coins (their configs carry a time and pieces, never a
 * stimulus); a time or an amount in a prompt is said and printed, not drawn. So one found
 * anywhere in an item (a format's own picture, a choice card, a compare side, an order card, a
 * hint overlay) is a content-check error, until a layout for it is built and proven. Returns the
 * paths found.
 *
 * Proven (#17 slice 4a, fit cases at 906 × 373 and 960 × 600): a coins picture of exactly one coin
 * and no bill as the picture of a number-pad or numeral-pick (MON.01: a silent coin to name), and
 * the coins of an order card, at most ORDER_CARD_COINS coins and no bill on three cards (MON.08).
 */
export declare const ORDER_CARD_COINS = 4;
export declare function misplacedTimeMoneyPictures(item: {
    widget: unknown;
    hints?: unknown;
}): string[];
//# sourceMappingURL=pictures.d.ts.map