import type { GeneratorDef } from '../types';
/** The jumps a timeline offers: five minutes, ten, a quarter hour and a half hour. */
export declare const ELAPSED_JUMPS: readonly number[];
/** The longest duration: across the hour the end stays before the second hour after the start's. */
export declare const ELAPSED_MINUTES_MAX = 115;
/** The longest duration across the hour a one-hour timeline shows with room round its ends. */
export declare const TIMELINE_ACROSS_MAX = 50;
/**
 * The one-hour stretch of a timeline, in minutes after the start's hour: the hour itself within
 * it; across it, the start less half the spare time (in fives), so the start, the end and the
 * o'clock between them all lie on it.
 */
export declare function timelineWindow(m: number, minutes: number): {
    min: number;
    max: number;
};
/** The face time `minutes` after (or before, when negative) `h:m`, h 1–12. */
export declare function addMinutes(h: number, m: number, minutes: number): {
    h: number;
    m: number;
};
/** Whether a start `m` and duration fit the span (within: end ≤ the next o'clock; across: past it). */
export declare function spanFits(span: string, m: number, minutes: number): boolean;
/**
 * The hops the worked solution makes from `m` (minutes after the hour) over `minutes`: the
 * biggest offered jump that does not pass the next o'clock, up to it, then the biggest that does
 * not pass the end. Within the hour the first leg is the whole duration.
 */
export declare function elapsedHops(m: number, minutes: number): number[];
/**
 * Where the long hand stops on each step of a worked turn of `minutes` from minute `from`, on
 * (clockwise) or back: steps of at most 30 minutes, so each drag turns exactly its step.
 */
export declare function minuteTurns(from: number, minutes: number, back?: boolean): number[];
/** "Subtracting the clock readings as numbers": 3:50 to 4:10 is 410 − 350 = 60 (MC.elapsed-hundred). */
export declare function hundredDifference(h: number, m: number, minutes: number): number;
export declare const timeElapsed: GeneratorDef;
//# sourceMappingURL=elapsed.d.ts.map