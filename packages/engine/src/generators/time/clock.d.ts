import type { GeneratorDef } from '../types';
export { minuteHandNumber, nextHour, prevHour, timeText } from './face';
/** The 03 §5.5 precision features of a time: the finest step it needs. */
export declare function precisionFeatures(m: number): Record<string, number>;
/**
 * The hour pick's option set (TIM.09, PR #84 review): a fixed partition of 1–12 into runs of
 * `size` consecutive hours (3 or 4, so the runs tile the face). Every hour of a run gets the same
 * options and each option is the key of some item, so the options never point at the hour. The
 * next hour (MC.hour-hand-next) is offered unless h ends its run, and the number the long hand
 * points at (MC.hour-minute-swap) when it falls in the run.
 */
export declare function hourClass(h: number, size: number): number[];
/** The option id of a full time on the match pick (TIM.11). */
export declare const timeOptionId: (h: number, m: number) => string;
/**
 * The match pick's four times (TIM.11): the hour's pair (1–2, 3–4, … 11–12) times the minute's
 * mirror pair (m with 60 − m, 0 with 30: the long hand on the other side of the face). The pairs
 * tile the face and its minutes, so every time of a set gets the same set and every option is
 * the key of some item: the options never give the time away.
 */
export declare function matchTimes(h: number, m: number): {
    h: number;
    m: number;
}[];
/**
 * The minute pick's four times (TIM.03): the hour's pair (as `matchTimes`) times the minute and its
 * mirror in its five-minute stretch (5k + j and 5k + 5 − j, j 1–4). The pairs tile the face and
 * the minutes off a five, so the set is the same for each of its times.
 */
export declare function minuteTimes(h: number, m: number): {
    h: number;
    m: number;
}[];
/** The hour of day (0–23) the face hour h (1–12) is in the scene's half of the day; null if none. */
export declare function sceneHour(scene: string, h: number): number | null;
/** How far the hands turn from `startH:00` to `h:m`, the shorter way round, in half-days (0–1). */
export declare function turnDistance(startH: number, h: number, m: number): number;
export declare const timeClock: GeneratorDef;
//# sourceMappingURL=clock.d.ts.map