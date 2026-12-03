import type { StateChecker } from './types';
type Token = Readonly<Record<string, unknown>>;
/** Whether `got` is `source` under a one-to-one renaming of its units. */
export declare function isIsomorphic(source: readonly Token[], got: readonly Token[]): boolean;
export declare const patternIsomorphic: StateChecker;
export {};
//# sourceMappingURL=pattern.isomorphic.d.ts.map