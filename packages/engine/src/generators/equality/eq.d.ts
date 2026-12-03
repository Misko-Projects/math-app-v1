import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export { equation, FORMS, judgedValue, TWO_SIDED } from './model';
/** c's partner (`cp`, the number in c's place on the other side) and the box's partner (`bp`). */
export declare function partners(form: string, p: ParamValues): {
    cp: number;
    bp: number;
};
export declare const equalityEq: GeneratorDef;
//# sourceMappingURL=eq.d.ts.map