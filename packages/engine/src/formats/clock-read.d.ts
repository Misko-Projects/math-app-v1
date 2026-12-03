import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'clock-read'>;
export interface ClockReadState extends FormatState<'clock-read'> {
    pointed: 'hour' | 'minute' | null;
    /** The minute `count-fives` counted to (from 12). */
    fives: number | null;
    values: number[] | null;
    choice: string | null;
}
/** The answer ids a clock-read item offers: its options, or `am` / `pm`. */
export declare function readChoiceIds(c: Config): string[];
/**
 * The scenes an a.m. / p.m. item can show (TIM.05; the daily events of time.sequence, drawn as the
 * `event-<id>` sprites): each with the hours of the day it can happen in, all in one half of the
 * day. The scene is the clue a child reads: lunch is after noon, waking up is in the morning.
 */
export declare const AMPM_SCENES: {
    readonly 'wake-up': {
        readonly from: 5;
        readonly to: 8;
    };
    readonly breakfast: {
        readonly from: 6;
        readonly to: 9;
    };
    readonly lunch: {
        readonly from: 12;
        readonly to: 13;
    };
    readonly dinner: {
        readonly from: 17;
        readonly to: 19;
    };
    readonly bedtime: {
        readonly from: 19;
        readonly to: 21;
    };
};
export type AmPmScene = keyof typeof AMPM_SCENES;
/** Whether `id` is one of the a.m. / p.m. scenes (an own key of `AMPM_SCENES`). */
export declare const isAmPmScene: (id: unknown) => id is AmPmScene;
/**
 * Whether the sun is up at hour `h` (0–23): from 6 in the morning until 6 in the evening. The
 * a.m./p.m. clue (TIM.05): the two times of day one face time can be are always one in daylight
 * and one in the dark (7 a.m. and 7 p.m., 3 p.m. and 3 a.m., noon and midnight), so the sky tells
 * them apart for every time. The sky is drawn with the scene of an a.m. / p.m. item as a second,
 * agreeing clue; the scene (`AMPM_SCENES`) is the one that names the half of the day.
 */
export declare const isDaylight: (h: number) => boolean;
/** An hour pick (TIM.09, #84): every option is a numeric `opt-<h>` id, so no minutes are read. */
export declare const isHourPick: (c: Config) => boolean;
export declare const clockRead: FormatModel<'clock-read', ClockReadState>;
export {};
//# sourceMappingURL=clock-read.d.ts.map