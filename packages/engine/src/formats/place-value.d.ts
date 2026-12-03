/** Base-ten piece kinds, largest first. `ones` are units, `tens` rods, `hundreds` flats. */
export declare const PIECE_KINDS: readonly ["thousands", "hundreds", "tens", "ones"];
export type PieceKind = (typeof PIECE_KINDS)[number];
/** Columns of the place-value mat (base-ten-trade). */
export declare const COLUMNS: readonly ["hundreds", "tens", "ones"];
export type Column = (typeof COLUMNS)[number];
export declare const PIECE_VALUE: Record<PieceKind, number>;
export type Pieces = Record<PieceKind, number>;
export type Hto = Record<Column, number>;
/**
 * Place-value disks (03 §5.5 base-ten-build and base-ten-trade, K02): a mat with hundreds in play
 * draws every piece as a disk of one size, labelled with its value (100, 10, 1), in rows of five.
 * Proportional flats, rods and cubes cannot stay countable in the workshop area once a flat is
 * among them, and a three-digit item looks the same every time. A column of disks holds at most
 * this many: two tens, each two rows of five.
 */
export declare const DISK_COLUMN_MAX = 20;
/** The piece kind an op argument names (`tens`, `ten` or `rod`), or undefined. */
export declare function pieceKind(v: unknown): PieceKind | undefined;
/** The mat column an op argument names, or undefined (the mat has no thousands column). */
export declare function column(v: unknown): Column | undefined;
/** The next larger kind (ten of `k` fuse into one of it), or undefined for thousands. */
export declare function largerKind(k: PieceKind): PieceKind | undefined;
/** The next smaller kind (one of `k` splits into ten of it), or undefined for ones. */
export declare function smallerKind(k: PieceKind): PieceKind | undefined;
export declare const emptyPieces: () => Pieces;
/** The value of a set of pieces, in ones (hundredths when the flat is the whole). */
export declare function piecesValue(p: Partial<Record<PieceKind, number>>): number;
/** The canonical pieces of a value (no more than nine of any kind below thousands). */
export declare function canonicalPieces(value: number): Pieces;
/** Whether a non-negative integer has a zero digit strictly between its first and last digits. */
export declare function hasInternalZero(n: number): boolean;
/** Whether `n` is one non-zero digit followed by zeros (3, 40, 500): a canonical place value. */
export declare function isPlaceValue(n: number): boolean;
//# sourceMappingURL=place-value.d.ts.map