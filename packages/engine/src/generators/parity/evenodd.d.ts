import type { BuildContext, GeneratorDef } from '../types';
/** The largest n: two full ten-frames. */
export declare const PARITY_N_MAX = 20;
/** `cards` distinct numbers from 1 to n, at least one even and one odd, in draw order. */
export declare function parityCards(n: number, cards: number, rng: BuildContext['rng']): number[];
export declare const parityEvenOdd: GeneratorDef;
//# sourceMappingURL=evenodd.d.ts.map