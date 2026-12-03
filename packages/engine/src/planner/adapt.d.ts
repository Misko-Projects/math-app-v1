import type { AdaptDecision, AdaptInput, SkillId, Tier } from '@number-island/shared';
import { type EngineParams } from '../params';
/** Seed of an inserted prerequisite probe for `forSkill` (marks the task as a probe). */
export declare function probeSeed(requestId: string, forSkill: SkillId, prereq: SkillId): number;
/** Seed of the confidence item inserted on frustration (marks the task as that item). */
export declare function confidenceSeed(requestId: string): number;
/** One CPA tier down: abstract → pictorial → concrete → concrete. */
export declare function stepDownTier(t: Tier): Tier;
/** 04 §6.4: the next step inside a request. Pure and deterministic. */
export declare function adaptNext(input: AdaptInput, params?: EngineParams): AdaptDecision;
//# sourceMappingURL=adapt.d.ts.map