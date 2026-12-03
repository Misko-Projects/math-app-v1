import type { GeneratedItem, ResponseValue } from '@number-island/shared';
export interface ClockItem {
    h: number;
    m: number;
    kind: 'set' | 'pad' | 'hour-pick' | 'time-pick';
}
/** The time a clock item shows or asks for, and how it is answered; null for other items. */
export declare function clockItem(item: GeneratedItem): ClockItem | null;
/** The buggy reading `{h, m}` as a response to this item, or null when it cannot discriminate. */
export declare function clockResponse(item: GeneratedItem, c: ClockItem, buggy: {
    h: number;
    m: number;
}): ResponseValue | null;
/** Whether `r` is the predicted buggy response (the same face time for numbers and states). */
export declare function matchesPrediction(predicted: ResponseValue | null, r: ResponseValue): boolean;
//# sourceMappingURL=clock.d.ts.map