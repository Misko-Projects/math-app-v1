import type { GeneratorId } from '@number-island/shared';
import type { GeneratorDef } from './types';
/** Found by `pnpm bundle-size` to prove this module is not in the initial JS (02 §6a, #95). */
export declare const GENERATORS_CHUNK_MARK = "number-island:item-core/generators";
export declare const registry: {
    get(id: GeneratorId): GeneratorDef | undefined;
    ids(): GeneratorId[];
    all(): GeneratorDef[];
};
export type { BuildContext, GeneratorDef, GeneratorOutput, ParamDecl } from './types';
export { GenerationError } from './types';
//# sourceMappingURL=index.d.ts.map