import { type WidgetConfigOf } from '@number-island/shared';
import { type PieceKind, type Pieces } from './place-value';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'base-ten-build'>;
export interface BaseTenBuildState extends FormatState<'base-ten-build'> {
    /** Pieces on the mat. */
    mat: Pieces;
    /** Pieces taken from the tray so far (net), checked against `limits`. */
    taken: Pieces;
    /** The typed number (`read`). */
    value: number | null;
    /** The kind a `count-by` is counting, for the widget's highlight. */
    countingBy: PieceKind | null;
}
/** Pieces of a kind the tray still holds (Infinity without a limit). */
export declare function traySupply(c: Config, taken: Pieces, k: PieceKind): number;
/**
 * Whether `target` can be built: splitting turns any piece into smaller ones and any piece can go
 * back to the tray, so every value up to what the prebuilt pieces and the tray hold together is
 * reachable.
 */
export declare function buildable(c: Config, target: number): boolean;
/**
 * Whether some mat with exactly the `exact` counts is worth the target. Fusing and splitting make
 * every kind, so what the named counts leave over must be a whole number of the smallest kind
 * `exact` leaves free (always, when ones are free).
 */
export declare function exactReachable(c: Config): boolean;
/** Whether the limits make the canonical pieces of the target impossible (a trade is needed). */
export declare function limitsForceTrade(c: Config): boolean;
/**
 * The most pieces of a kind an item may need on the mat: what the widget's mat fits at 1280 × 800
 * with all four columns full at once (the base-ten-build widget's layout test proves it). Well
 * above every generator: they show at most 9 thousands (n ≤ 9999), 10 hundreds, 19 tens and 99
 * ones (pv.number, pv.regroup, pv.tenmore, mda.addsub, bond.parts). Ten thousands cubes would be a
 * place the mat does not have.
 */
export declare const MAT_MAX: Readonly<Pieces>;
/**
 * The decimal mat (`wholeIs: 'flat'`) has wider column names (Tenths, Hundredths), so it holds fewer
 * flats beside the fullest side panel. Still above pv.number, the only decimal generator: at most
 * 9 thousands, 10 hundreds, 10 tens and 19 ones (one unit moved down a place).
 */
export declare const MAT_MAX_FLAT: Readonly<Pieces>;
/**
 * Whether the mat draws place-value disks (place-value.ts): hundreds are in play, that is the tray
 * offers flats, some start on the mat, or the item asks for some (`exact`). Two mats keep their
 * proportional pieces: the decimal mat (`wholeIs: 'flat'`), where the flat is one whole and its
 * size is the meaning, and a mat with thousands (a four-digit number, no shipped template: the
 * rule is about numbers to 999, and the cube's column is the four-digit slice's to decide).
 */
export declare function buildShowsDisks(c: Pick<Config, 'wholeIs' | 'pieces' | 'prebuilt' | 'exact'>): boolean;
/** A mat of disks: at most DISK_COLUMN_MAX in a column, and no thousands (they keep the cubes). */
export declare const MAT_MAX_DISKS: Readonly<Pieces>;
/** The cap for an item's mat. */
export declare const matMax: (c: Pick<Config, "wholeIs" | "pieces" | "prebuilt" | "exact">) => Readonly<Pieces>;
/**
 * Where an item needs more pieces of a kind on the mat than its cap (matMax): the prebuilt pieces
 * plus what a limited tray can add, the `exact` counts and the fewest pieces the rest needs, and the
 * target's own pieces. (An unlimited tray is bounded by the widget, which never lets a move
 * overfill the mat.)
 */
export declare function overfullKinds(c: Config): {
    kind: PieceKind;
    path: string[];
    need: number;
}[];
/** The largest target of an item: what a mat full to its cap (matMax) is worth, in ones. */
export declare const targetMax: (c: Pick<Config, "wholeIs" | "pieces" | "prebuilt" | "exact">) => number;
/**
 * The supported domain (PR #74): every number of a config has a bound, whatever the mode reads.
 * `target` is at most a full mat (targetMax; a build's own pieces cap it at 9999 below), and each
 * `limits` and `exact` count is at most its kind's cap (matMax), also in a mode that ignores it.
 * `prebuilt` counts are capped by overfullKinds in every mode.
 */
export declare function domainIssues(c: Config): {
    path: string[];
    message: string;
}[];
export declare const baseTenBuild: FormatModel<'base-ten-build', BaseTenBuildState>;
export {};
//# sourceMappingURL=base-ten-build.d.ts.map