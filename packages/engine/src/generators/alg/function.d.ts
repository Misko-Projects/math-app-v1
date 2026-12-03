import type { GeneratorDef } from '../types';
/** The biggest number a machine shows (two digits). */
export declare const FUNCTION_MAX = 99;
export interface FunctionTable {
    op: 'add' | 'sub';
    n: number;
    inputs: number[];
    outputs: number[];
    /** The rows whose output the child finds. */
    asked: number[];
}
/** The rows asked: none on number-pad, the last for one blank, the second and last for two. */
export declare const askedRows: (rows: number, blanks: number) => number[];
export declare const applyRule: (op: string, n: number, x: number) => number;
/** The Out-row continuation a child reading the table as a pattern gives for row j (j ≥ 2). */
export declare const columnGuess: (outputs: readonly number[], j: number) => number | null;
/** The table an `arrange` seed gives, or null when no arrangement meets every rule. */
export declare function functionTable(p: Record<string, unknown>): FunctionTable | null;
export declare const algFunction: GeneratorDef;
//# sourceMappingURL=function.d.ts.map