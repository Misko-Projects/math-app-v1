/** The hour after `h` on the face (12 → 1). */
export declare const nextHour: (h: number) => number;
/** The hour before `h` on the face (1 → 12). */
export declare const prevHour: (h: number) => number;
/** "h:mm", the value of a `time` slot (03 §8.3). */
export declare const timeText: (h: number, m: number) => string;
/** The number the long hand points at, read as an hour (MC.hour-minute-swap): 12 at :00. */
export declare const minuteHandNumber: (m: number) => number | null;
//# sourceMappingURL=face.d.ts.map