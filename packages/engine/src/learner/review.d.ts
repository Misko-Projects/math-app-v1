import type { DueReview, SkillGraph, SkillId, SkillStatus } from '@number-island/shared';
import { type EngineParams } from '../params';
import type { Rng } from '../rng';
/**
 * Review compression (04 §4): walk the due skills deepest first, pick one, and drop from the due
 * set every skill it encompasses with weight ≥ 0.5 (a success gives them implicit credit), until
 * `budget` skills are picked. `due` is ordered as `dueReviews` returns it.
 */
export declare function compressReviews(due: readonly DueReview[], graph: SkillGraph, budget: number, params?: EngineParams): DueReview[];
/**
 * The skills a review of `s` removes from the due set in review compression (04 §4): those it
 * encompasses with weight ≥ `compressionMinWeight` (a success gives them implicit credit).
 */
export declare function compressedBy(graph: SkillGraph, s: SkillId, params?: EngineParams): SkillId[];
/**
 * The context of one review task (04 §4 transfer probes): 10% of review tasks for mastered skills
 * are `transfer-probe` (abstract tier, no manipulative); everything else is `review`.
 */
export declare function reviewContext(status: SkillStatus, rng: Rng, params?: EngineParams): 'review' | 'transfer-probe';
//# sourceMappingURL=review.d.ts.map