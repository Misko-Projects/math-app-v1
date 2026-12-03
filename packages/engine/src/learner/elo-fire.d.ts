import type { AttemptPayload, ChildId, EventPayloads, LearnerModel, LearnerState, SkillGraph, SkillId, SkillState } from '@number-island/shared';
import { type EngineParams } from '../params';
export declare const ELO_FIRE_V1 = "elo-fire-v1";
/**
 * Private engine bookkeeping on a skill state (02 §5.8 allows `_`-prefixed private fields).
 * - `_testOut` counts the first attempts of a never-attempted skill while a test-out (04 §3) is
 *   still possible; it is null once it is decided.
 * - `_correctLatencies`: latencies of the last 10 correct evidence first attempts (fluency).
 * - `_attempts` numbers the skill's non-placement attempts, and `_hitSeqs[i]` is the attempt
 *   number of `misconceptionHits[i]` (the misconception window, robust to equal timestamps).
 */
export type EngineSkillState = SkillState & {
    _testOut?: {
        seen: number;
        clean: number;
        templates: string[];
        reps: string[];
    } | null;
    _correctLatencies?: number[];
    _attempts?: number;
    _hitSeqs?: number[];
};
/**
 * Private learner bookkeeping: `_sinceAdjust` counts first attempts since the last controller
 * adjustment (04 §2.4); `_deleted` marks a child whose tombstone was folded (08 §4: permanent).
 */
export type EngineLearnerState = LearnerState & {
    _sinceAdjust?: number;
    _deleted?: true;
};
export interface LearnerOptions {
    childId: ChildId;
    /** K columns of the 04 tables (expected latency and fluency thresholds × 1.5). */
    isK: boolean;
    params?: EngineParams;
    /** Override the item difficulty of an attempt (default: rebuilt from its template and params). */
    difficultyOf?: (attempt: AttemptPayload, graph: SkillGraph) => number;
}
/** The `elo-fire-v1` model, bound to one skill graph and one child. */
export interface EloFireModel extends LearnerModel {
    readonly graph: SkillGraph;
    readonly params: EngineParams;
    /** `placement.completed`: merge the posterior into the prior and seed assumed skills (04 §5). */
    applyPlacement(state: LearnerState, payload: EventPayloads['placement.completed'], ts: number): LearnerState;
    /** `placement.probe`: marks the placement as in progress (it resumes from its probes). */
    applyPlacementProbe(state: LearnerState, payload: EventPayloads['placement.probe']): LearnerState;
    /** `skill.override` (04 §3 parent override). */
    applyOverride(state: LearnerState, payload: EventPayloads['skill.override'], ts: number): LearnerState;
    /** `session.started`: counts the session and decays the rolling success offset (04 §2.4). */
    startSession(state: LearnerState): LearnerState;
    /** θs used for a skill: its own offset, or the transfer / prior offset if never attempted (04 §2.1). */
    skillOffset(state: LearnerState, skill: SkillId): number;
    /** P(correct) at the reference difficulty d = 0. */
    pRef(state: LearnerState, skill: SkillId): number;
    /** R = 0.9^(elapsed / I) for a skill with memory, else null (04 §4). */
    retrievability(state: LearnerState, skill: SkillId, now: number): number | null;
    /** expectedLatency(template, child) in ms (04 §2.3). */
    expectedLatency(attempt: Pick<AttemptPayload, 'templateId' | 'tier'>): number;
    /**
     * Whether the skill's next evidence item is a test-out item (03 §6.5): a test-out is offered on
     * an untouched skill, or one is in progress. Test-out items are asked at d* = 0 (E03 reading).
     */
    inTestOut(state: LearnerState, skill: SkillId): boolean;
}
export declare function createEloFireModel(graph: SkillGraph, opts: LearnerOptions): EloFireModel;
//# sourceMappingURL=elo-fire.d.ts.map