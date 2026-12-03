import type { DecorId, ItemTemplate, LearnerState, MisconceptionId, PlanSessionInput, SessionPlan, SkillGraph, SkillId } from '@number-island/shared';
import { type EngineParams } from '../params';
export interface PlanOptions {
    params?: EngineParams;
    /** GameData decor ids with source 'puzzle': the rare decor a request with challenge items adds (reward.decor). Absent or empty → no decor. */
    puzzleDecor?: DecorId[];
    /** A remediation queued by adaptNext (AdaptDecision.queueRemediation): the plan's first request becomes that skill's lesson. */
    remediation?: {
        skillId: SkillId;
        misconceptionId: MisconceptionId;
    };
}
/** One ranked entry of the new-skill pool (04 §6.2). */
export interface RankedSkill {
    skillId: SkillId;
    score: number;
    inProgress: boolean;
}
/**
 * A skill's evidence templates (those whose items take a constructed answer, by the template's
 * own answer kind: `isConstructedTemplate`), or all its templates when it has none.
 */
export declare function evidenceTemplates(graph: SkillGraph, s: SkillId): ItemTemplate[];
/**
 * The evidence templates a skill off the practiced track still needs for its practiced rule
 * (04 §3): ones adding a format or tier (standard) or a representation, or the abstract tier
 * (gateway), that its correct, unhinted `recent` entries lack. Empty on the practiced track.
 */
export declare function neededTemplates(graph: SkillGraph, state: LearnerState, s: SkillId): ItemTemplate[];
/**
 * Rank the new-skill pool (04 §6.2): the frontier (ready or learning) plus fluency skills,
 * in-progress first, then by score = 1.0·strandBalance + 1.5·unlockValue + 1.0·gateway +
 * 2.0·inProgress (weights from params), ties by id.
 */
export declare function rankNewSkills(input: Pick<PlanSessionInput, 'child' | 'state' | 'graph' | 'now'>, params?: EngineParams): RankedSkill[];
export declare function planSession(input: PlanSessionInput, opts?: PlanOptions): SessionPlan;
//# sourceMappingURL=plan.d.ts.map