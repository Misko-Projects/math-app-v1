/** n rounded to the nearest `place`, halfway up. */
export declare function roundTo(n: number, place: number): number;
/** The parts of an item: the benchmarks below and above n, the midpoint and the result. */
export declare function roundParts(p: Record<string, unknown>): {
    n: number;
    place: number;
    b0: number;
    b1: number;
    mid: number;
    result: number;
};
//# sourceMappingURL=round-model.d.ts.map