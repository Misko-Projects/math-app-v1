import type { ExpressionToken, ParamValues } from '@number-island/shared';
export declare const FORMS: readonly ["a+b=_", "_=a+b", "a+_=c", "_+b=c", "a+b=c+_", "a+b=_+c", "_+c=a+b", "a=c+_", "between"];
export type Form = (typeof FORMS)[number];
/** Forms with an operation on both sides of the equal sign. */
export declare const TWO_SIDED: ReadonlySet<string>;
/** Forms a number bond can show (one operation, one blank). */
export declare const ONE_SIDED: ReadonlySet<string>;
/** Forms a balance can make equal: the blank is what the right pan still needs. */
export declare const MAKE_EQUAL: ReadonlySet<string>;
export type Term = {
    n: number;
} | {
    op: '+' | '-';
} | {
    blank: true;
} | {
    rel: '<' | '>' | '=';
};
/** One equation: its sides, the number the blank stands for, and every number it shows. */
export interface Equation {
    form: Form;
    op: '+' | '-';
    left: Term[];
    right: Term[];
    /** The value each side has when the blank holds `missing`. */
    value: number;
    missing: number;
    /** The numbers written in the equation (not the blank). */
    shown: number[];
}
export declare const asForm: (v: unknown) => Form;
export declare const asOp: (v: unknown) => "+" | "-";
/** The equation an item's params describe (see eq.ts for the forms). */
export declare function equation(p: ParamValues): Equation;
/** The value shown in the blank of a judged equation: right, or off by `off` when false. */
export declare function judgedValue(p: ParamValues, eq?: Equation): number;
/** Expression tokens of the equation; the blank is `x`, or the number `fill` when given. */
export declare function tokens(eq: Equation, fill?: number): ExpressionToken[];
/** The value of one side with `fill` in its blank. */
export declare function sideValue(terms: Term[], fill?: number): number;
//# sourceMappingURL=model.d.ts.map