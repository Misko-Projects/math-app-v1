import type { GeneratedItem, MisconceptionSpec } from '@number-island/shared';
import type { MisconceptionRule } from './rules';
/** Found by `pnpm bundle-size` to prove this module is not in the initial JS (02 §6a, #95). */
export declare const RULES_CHUNK_MARK = "number-island:item-core/misconception-rules";
export declare function misconceptionRule(id: string): MisconceptionRule | undefined;
export declare function registeredRuleIds(): string[];
/**
 * The generator that built an item. `GeneratedItem` carries no generator field (02 §5.9 E3), so it
 * is resolved through the bound template (`templateId` → `ItemTemplate.generator`).
 */
export declare function itemGenerator(item: GeneratedItem): string | undefined;
export interface ApplicableMisconception {
    spec: MisconceptionSpec;
    rule: MisconceptionRule;
}
/**
 * Library entries that apply to the item (its generator is in `appliesTo.generators` and its skill
 * in `skills`) and whose rule is registered, filtered by detection kind, sorted by priority
 * (descending), then id.
 */
export declare function applicableMisconceptions(item: GeneratedItem, kinds: readonly MisconceptionSpec['detect']['kind'][], specs?: readonly MisconceptionSpec[]): ApplicableMisconception[];
export type { MisconceptionRule, ProcessMeta } from './rules';
export { sameResponse } from './rules';
//# sourceMappingURL=index.d.ts.map