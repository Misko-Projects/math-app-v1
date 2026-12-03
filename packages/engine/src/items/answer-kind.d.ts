import type { AnswerKind, ItemTemplate } from '@number-island/shared';
/**
 * The answer kind of a template's items: that of the item generated at seed 0 (a generator gives
 * every item of a template the same kind). Null when the item cannot be generated, for example
 * when its generator is not registered. Memoized per template object; deterministic, because the
 * generator registry is static.
 */
export declare function templateAnswerKind(t: ItemTemplate): AnswerKind | null;
/**
 * Whether a template's items take a constructed (non-choice) answer: from its answer kind when
 * known, else from whether its format accepts any non-choice answer (03 §5.5 `FORMAT_SUPPORT`).
 */
export declare function isConstructedTemplate(t: ItemTemplate): boolean;
//# sourceMappingURL=answer-kind.d.ts.map