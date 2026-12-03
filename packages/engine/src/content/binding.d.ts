import type { ItemTemplate, MisconceptionSpec, NarrationJson, SkillGraph, TemplateId } from '@number-island/shared';
export type TemplateStats = SkillGraph['templateStats'];
export interface ContentBinding {
    templates: readonly ItemTemplate[] | Readonly<Record<TemplateId, ItemTemplate>>;
    narration: NarrationJson;
    misconceptions: readonly MisconceptionSpec[];
    templateStats?: TemplateStats;
}
/** Bind the compiled content (03 §5.3). Calling it again replaces the previous binding. */
export declare function initContent(c: ContentBinding): void;
/** Remove the binding (tests). */
export declare function resetContent(): void;
export declare function boundTemplate(id: TemplateId): ItemTemplate | undefined;
export declare function boundTemplates(): ItemTemplate[];
export declare function boundNarration(): NarrationJson;
/**
 * Whether the bound narration table has any line, as read when it was bound. Listing the keys of
 * the whole table (about 1,900) for every generated item was most of the content checks' run time;
 * binding again reads it again.
 */
export declare function hasBoundNarration(): boolean;
export declare function boundMisconceptions(): readonly MisconceptionSpec[];
export declare function boundTemplateStats(): TemplateStats;
//# sourceMappingURL=binding.d.ts.map