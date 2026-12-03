import type { CoinKind } from '@number-island/shared';
/** A piece a purse can hold: the four coins and the dollar bill (03 §5.5 coin-pay). */
export type PurseKind = CoinKind | 'dollar';
export type Purse = Partial<Record<PurseKind, number | 'unlimited'>>;
/** Counts of each piece (missing kinds are 0). */
export type Tray = Partial<Record<PurseKind, number>>;
/** Cents per piece. */
export declare const PIECE_CENTS: Readonly<Record<PurseKind, number>>;
/** The coins, smallest value first. */
export declare const COIN_ORDER: readonly CoinKind[];
/** Every piece, biggest value first (how a child counts a mix, MON.02). */
export declare const PIECES_BIG_FIRST: readonly PurseKind[];
export declare const isPurseKind: (v: unknown) => v is PurseKind;
/** Cents of a list of coins. */
export declare function coinsCents(coins: readonly CoinKind[]): number;
/** Cents of a tray. */
export declare function trayCents(tray: Tray): number;
/** Pieces in a tray. */
export declare function trayPieces(tray: Tray): number;
/** How many of a kind the purse allows (Infinity for 'unlimited', 0 when not listed). */
export declare function purseLimit(purse: Purse, kind: PurseKind): number;
/** The stack units a purse takes in a row: 1 a coin kind, 2 for the dollar bill. */
export declare function purseUnits(purse: Purse): number;
/** The kinds a purse makes available, biggest value first. */
export declare function purseKinds(purse: Purse): PurseKind[];
/** The purse every coin kind is unlimited in (no dollar bills): the checkers' default. */
export declare const ALL_COINS: Purse;
/**
 * Reads a tray from a response value: every count a whole number ≥ 0, no unknown kinds.
 * Returns undefined for anything else (a malformed response is never correct).
 */
export declare function readTray(v: unknown): Tray | undefined;
/** Reads a purse from a checker target (unknown kinds or bad counts → undefined). */
export declare function readPurse(v: unknown): Purse | undefined;
/** Whether every piece of the tray is one the purse has, within its count. */
export declare function trayFitsPurse(tray: Tray, purse: Purse): boolean;
/** The multiset key of a tray (03 §5.5 coin-pay new-way): `q1d0n0p0`, `b1q0d2n0p0`. */
export declare function trayKey(tray: Tray): string;
/** The tray a multiset key stands for, or null when it is not a key. */
export declare function parseTrayKey(key: string): Tray | null;
/** A key in canonical form (`b0` dropped), or null when it is not a key. */
export declare function canonicalKey(key: string): string | null;
/** A tray with every coin kind listed (and `dollar` when `withDollar`): the response shape. */
export declare function fullTray(tray: Tray, withDollar: boolean): Tray;
/**
 * The fewest pieces the purse can pay `cents` with, or null when it cannot pay it exactly.
 * Bounded by the purse's counts (a bounded change-making table, so 30¢ from one quarter, three
 * dimes and no nickels is three dimes, not a quarter and a nickel).
 */
export declare function fewestPieces(cents: number, purse: Purse): number | null;
/** Whether the purse can pay `cents` exactly. */
export declare const canPay: (cents: number, purse: Purse) => boolean;
/**
 * Every tray from the purse worth exactly `cents` (biggest pieces decided first), up to `max`
 * trays, never one of more than `maxPieces` pieces (so a small tray's ways are all listed, however
 * many the purse has). Used to check that a new-way item still has a way that is not found yet.
 */
export declare function waysToPay(cents: number, purse: Purse, max?: number, maxPieces?: number): Tray[];
//# sourceMappingURL=money.d.ts.map