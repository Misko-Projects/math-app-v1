export interface Rng {
    /** Uniform integer in [min, max], both inclusive. */
    int(min: number, max: number): number;
    /** Uniform float in [0, 1). */
    float(): number;
    /** True with probability p. */
    bool(p: number): boolean;
    pick<T>(xs: readonly T[]): T;
    weighted<T>(xs: readonly T[], ws: readonly number[]): T;
    /** A shuffled copy (Fisher–Yates). The input is not modified. */
    shuffle<T>(xs: readonly T[]): T[];
    /** An independent stream derived from this one and `label`. Does not advance this stream. */
    fork(label: string): Rng;
}
/** FNV-1a 32-bit over the UTF-8 bytes of `text`. */
export declare function fnv1a32(text: string): number;
/** A fresh stream for an integer seed. Seeds are reduced to 32 bits. */
export declare function createRng(seed: number): Rng;
//# sourceMappingURL=rng.d.ts.map