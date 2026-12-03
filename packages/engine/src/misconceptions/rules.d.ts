import type { GeneratedItem, InteractionEvent, ResponseValue } from '@number-island/shared';
export type ProcessMeta = {
    latencyMs: number;
    trace?: InteractionEvent[];
};
export interface MisconceptionRule {
    /** Matches `MisconceptionSpec.detect.rule`, e.g. 'countStartNumber'. */
    id: string;
    kind: 'answer' | 'state' | 'process';
    /**
     * The buggy response, if the rule implies one. Returns null when the buggy answer equals the
     * correct one (the item cannot discriminate). Also builds diagnostic distractors.
     */
    predict?(item: GeneratedItem): ResponseValue | null;
    /**
     * Whether the item is one the rule is about at all (its situation or form), when that is
     * narrower than the library entry's generators and skills. An item it does not apply to is
     * outside the rule: it is never matched, and V25 does not count it. Absent: every item.
     */
    applies?(item: GeneratedItem): boolean;
    match(item: GeneratedItem, r: ResponseValue, meta?: ProcessMeta): boolean;
}
/** Deep equality of two responses (choice ids, numbers, number lists, state objects). */
export declare function sameResponse(a: ResponseValue, b: ResponseValue): boolean;
//# sourceMappingURL=rules.d.ts.map