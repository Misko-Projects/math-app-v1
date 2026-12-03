import { type StateChecker } from './types';
/** The most a pan holds or a child adds (far above any K–3 item, far below 2^53). */
export declare const MAX_BLOCKS = 1000;
/**
 * The blocks a pan still needs so the two pans balance, or null when the target is one the checker
 * rejects (malformed, negative, fractional or past MAX_BLOCKS).
 */
export declare function blocksToBalance(target: Readonly<Record<string, unknown>>): {
    side: 'left' | 'right' | null;
    count: number;
} | null;
export declare const balanceEqual: StateChecker;
//# sourceMappingURL=balance.equal.d.ts.map