import type { GeneratorId, ItemFormat } from '@number-island/shared';
import type { ParamDecl } from './generators/types';
export declare function generatorRegistered(id: GeneratorId, format: ItemFormat): boolean;
export declare function generatorParams(id: GeneratorId): Record<string, ParamDecl>;
/** Resolved default weights: the generator's math features over the format's features. */
export declare function generatorFeatures(id: GeneratorId, format: ItemFormat): Record<string, number>;
/** Names a constraint may use for a generator: its params plus its derived names. */
export declare function generatorIdentifiers(id: GeneratorId): string[];
//# sourceMappingURL=hooks.d.ts.map