import type { ItemTemplate } from '@number-island/shared';
import type { GeneratorDef } from '../generators/types';
/** The resolved weight of one feature for a template, or undefined when nothing weights it (V13). */
export declare function featureWeight(t: ItemTemplate, g: GeneratorDef, feature: string): number | undefined;
/** Every resolved weight a template's items can use (generator features, then format features). */
export declare function resolvedWeights(t: ItemTemplate, g: GeneratorDef): Record<string, number>;
export declare function difficulty(t: ItemTemplate, g: GeneratorDef, features: Readonly<Record<string, number>>): number;
//# sourceMappingURL=difficulty.d.ts.map