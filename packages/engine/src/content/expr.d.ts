import { type Expr, ExprError, evaluate, identifiers, parseExpr } from '@number-island/content/expr';
import type { ParamValues } from '@number-island/shared';
export { type Expr, ExprError, evaluate, identifiers, parseExpr };
/** Parse once per distinct source string. Throws `ExprError` on a syntax error. */
export declare function compileConstraint(src: string): Expr;
/** True when the constraint evaluates to a non-zero number (or a non-empty string). */
export declare function constraintHolds(src: string, env: Readonly<ParamValues>): boolean;
//# sourceMappingURL=expr.d.ts.map