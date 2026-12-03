import type { GeneratorDef } from '../types';
/** Daily events in the order they happen; an event's place in the day is its index + 1. */
export declare const DAY_EVENTS: readonly ["wake-up", "breakfast", "lunch", "dinner", "bedtime"];
/** Events that clearly belong to the morning or to the night (shape-sort). */
export declare const MORNING_EVENTS: readonly ["wake-up", "breakfast", "sunrise"];
export declare const NIGHT_EVENTS: readonly ["bedtime", "stars", "pajamas"];
/** Events always in one half of the day (shape-sort `split: ampm`, TIM.05). */
export declare const AM_EVENTS: readonly ["wake-up", "breakfast", "sunrise"];
export declare const PM_EVENTS: readonly ["dinner", "bedtime"];
/** The art-kit picture of a daily event. */
export declare const eventSprite: (event: string) => string;
export declare const timeSequence: GeneratorDef;
//# sourceMappingURL=sequence.d.ts.map