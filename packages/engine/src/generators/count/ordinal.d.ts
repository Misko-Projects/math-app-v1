import type { GeneratorDef } from '../types';
declare const FROM: readonly ["left", "right"];
type From = (typeof FROM)[number];
/** The 0-based reading-order index of position k counted from `from` in a line of n. */
export declare function ordinalIndex(k: number, n: number, from: From): number;
export declare const countOrdinal: GeneratorDef;
export {};
//# sourceMappingURL=ordinal.d.ts.map