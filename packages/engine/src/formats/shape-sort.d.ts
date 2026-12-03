import { type ShapeCard, type ShapeSortConfig, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'shape-sort'>;
type Card = ShapeSortConfig['cards'][number]['card'];
/** The tray: where unsorted cards wait (`drag-card {bin: 'tray'}` puts a card back). */
export declare const TRAY = "tray";
export interface ShapeSortState extends FormatState<'shape-sort'> {
    /** sort: the cards in each bin, in the order placed. */
    bins: Record<string, string[]>;
    /** find-all: the picked cards, in the order picked. */
    picked: string[];
    /** odd-one-out: the chosen card. */
    choice: string | null;
    /** The card and attribute the widget marks (`highlight-attribute`, `count-sides`). */
    highlight: {
        id: string;
        prop: string;
    } | null;
}
export declare const isShapeCard: (card: Card) => card is ShapeCard;
/**
 * The flat props a SortRule reads for a card (03 §5.5): `shape` plus every ShapeProps field for a
 * shape card (as `cardProps` in generators/geo/shapes.ts), an object card's own props, and the
 * value, coin or event of the other kinds.
 */
export declare function sortCardProps(card: Card): Record<string, string | number | boolean>;
/** A turned, resized or squashed shape (03 §5.5 `nonPrototypical`). */
export declare const isNonPrototypical: (card: Card) => boolean;
/** An open figure or a curved near-circle among polygons (03 §5.5 `nearMiss`). */
export declare const isNearMiss: (card: Card) => boolean;
/**
 * The supported domain: what the widget's stress stories draw at the smallest area (906 × 373)
 * in kindergarten size. Shipped content reaches the card bounds (DAT.01 sorts nine things into
 * three bins; find-all shows seven) and stays inside the others (scales 0.6 to 1.5).
 */
/**
 * Cards in a sort: the most the smallest area holds with every card still at least 56 px across,
 * however lopsided the sort (all nine in one of three bins; the widget draws cards in a crowded
 * tray or bin smaller, in one row, and full size wherever there is room).
 */
export declare const SS_CARDS_MAX = 9;
/** Cards in a find-all or an odd-one-out: one row of full-size cards. */
export declare const SS_PICK_CARDS_MAX = 7;
export declare const SS_BINS_MAX = 3;
/** A shape card's size against the prototype. */
export declare const SS_SCALE_MIN = 0.5;
export declare const SS_SCALE_MAX = 2;
/** A shape card's turn, in degrees either way. */
export declare const SS_ROTATION_MAX = 360;
/** The largest number on a number card (three digits fit a card). */
export declare const SS_NUMBER_MAX = 999;
/** The largest number a bin rule compares with. */
export declare const SS_RULE_VALUE_MAX = 999;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: Config): {
    path: (string | number)[];
    message: string;
}[];
export declare const shapeSort: FormatModel<'shape-sort', ShapeSortState>;
export {};
//# sourceMappingURL=shape-sort.d.ts.map