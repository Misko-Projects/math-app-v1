import type { GeneratedItem, ItemTemplate, ParamSpec, ParamValues } from '@number-island/shared';
import { type GeneratorDef, type GeneratorOutput } from '../generators/types';
export declare const CANDIDATES_WITH_TARGET = 24;
export declare const REJECTION_TRIES = 200;
/** Generator param defaults overridden by the template's params (03 §5.3). */
export declare function mergedSpec(t: ItemTemplate, g: GeneratorDef): Record<string, ParamSpec>;
export declare function requireGenerator(t: ItemTemplate): GeneratorDef;
export declare function generateItem(t: ItemTemplate, seed: number, target?: {
    difficulty: number;
}): GeneratedItem;
/**
 * Builds an item from fixed params (authored lesson examples, 03 §6.1; misconception examples,
 * V18). Params the caller does not give are drawn from `seed` as usual. Throws GenerationError
 * when the generator rejects the params, or when `checkConstraints` is set and a template
 * constraint fails.
 */
export declare function generateItemFromParams(t: ItemTemplate, params: Readonly<ParamValues>, opts?: {
    seed?: number;
    checkConstraints?: boolean;
}): GeneratedItem;
/**
 * The raw features of a generated item (rebuilt from its params; layout randomness never changes
 * a feature value). Used by validation (V13) and the property test (step 8).
 */
export declare function itemFeatures(item: GeneratedItem, t: ItemTemplate): Record<string, number>;
/** Identifies repeats: the template plus its canonical params (03 §5.3). */
export declare function itemKey(item: Pick<GeneratedItem, 'templateId' | 'params'>): string;
/**
 * The generator output behind an item, rebuilt deterministically (lesson demos and the property
 * test need `exampleCorrect` and `solution`, which read the output, not the item).
 */
export declare function itemOutput(item: GeneratedItem): GeneratorOutput;
//# sourceMappingURL=generate.d.ts.map