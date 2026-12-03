import type { StateChecker } from './types';
type Token = Readonly<Record<string, unknown>>;
/** Whether two pattern tokens are the same unit. */
export declare function sameToken(a: Token, b: Token): boolean;
export declare const patternTokens: StateChecker;
export {};
//# sourceMappingURL=pattern.tokens.d.ts.map