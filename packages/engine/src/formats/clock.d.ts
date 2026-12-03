import { faceMinutes } from '../check/state/clock.time';
export { faceMinutes };
/** Minutes on a 12-hour face. */
export declare const FACE_MINUTES = 720;
/** `t` folded onto the face (0–719). */
export declare const onFace: (t: number) => number;
/** The `{ h, m }` a face time reads as: h 1–12 (12:xx, not 0:xx), m 0–59. */
export declare function timeOf(t: number): {
    h: number;
    m: number;
};
/** The hour hand's angle in degrees clockwise from 12: 30° an hour plus 0.5° a minute. */
export declare const hourAngle: (t: number) => number;
/** The minute hand's angle in degrees clockwise from 12: 6° a minute. */
export declare const minuteAngle: (t: number) => number;
/** A minute snapped to the nearest multiple of `precision` (0–59; 60 wraps to 0). */
export declare function snapMinute(m: number, precision: number): number;
/** A face time snapped to `precision` minutes. */
export declare const snapTime: (t: number, precision: number) => number;
/**
 * Turns the minute hand from the minute of `t` to `to` (already snapped): clockwise (`cw`),
 * anticlockwise (`ccw`) or, by default, the shorter way (half an hour goes forward). Crossing 12
 * moves the hour hand on to the next hour, or back to the one before, as a geared clock does.
 */
export declare function turnMinuteHand(t: number, to: number, dir?: 'cw' | 'ccw'): number;
/** The 03 §5.5 precision features of a minute: the finest step it needs (as time.clock, #84). */
export declare function precisionFeatures(m: number): Record<string, number>;
/** Whether `{ h, m }` is a time a config can hold: whole h 0–23, whole m 0–59. */
export declare const isTime: (v: {
    h: number;
    m: number;
}) => boolean;
/** "h:mm", how a time is printed (03 §8.4 `time`). */
export declare const clockText: (h: number, m: number) => string;
//# sourceMappingURL=clock.d.ts.map