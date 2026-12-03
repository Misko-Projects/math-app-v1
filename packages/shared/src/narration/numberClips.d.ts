/**
 * Clip ids that speak the integer `n` (|n| ≤ 1,000,000), US English with no "and" inside whole
 * numbers: 305 → `num.3 num.hundred num.5`, 12,345 → `num.12 num.thousand num.3 num.hundred num.45`.
 * The caller swaps the last clip of an utterance for its `.end` variant (`num.23.end`) when only
 * terminal punctuation follows the slot (03 §8.3).
 *
 * @throws RangeError when `n` is not a safe integer or |n| > 1,000,000.
 */
export declare function numberClips(n: number): string[];
//# sourceMappingURL=numberClips.d.ts.map