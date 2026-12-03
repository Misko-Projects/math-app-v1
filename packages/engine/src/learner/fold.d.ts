import type { AnyEventEnvelope, ChildId, LearnerState, SkillGraph, SkillId, SkillState } from '@number-island/shared';
import type { EngineParams } from '../params';
import { type EloFireModel } from './elo-fire';
export interface FoldLearnerOptions {
    /** The child whose events are folded (events of other children are ignored). */
    childId: ChildId;
    /** K columns of the 04 tables. Default false. */
    isK?: boolean;
    params?: EngineParams;
}
/**
 * Applies one event to a learner state at its `ts`. Applying the events of a full fold one by one,
 * in `ts`/`id` order and each id once (as `sortEvents` returns them), gives the full fold. The
 * caller's store is keyed by id, so it applies an id once; when it replaces a stored event with a
 * copy whose `ts` differs (a server clamp, 08 §4), it rebuilds the projection from the store.
 * Unknown event types and other children's events are ignored.
 */
export declare function applyLearnerEvent(model: EloFireModel, state: LearnerState, e: AnyEventEnvelope): LearnerState;
/** The whole `LearnerState` of one child (what the planner and dashboard read). */
export declare function foldLearnerState(events: readonly AnyEventEnvelope[], graph: SkillGraph, opts: FoldLearnerOptions): LearnerState;
/**
 * 02 §4.3 `foldSkillStates(events, graph, now)`. Transitions are event-driven, so `now` does not
 * change the fold; statuses at `now` come from `model.status(state, skill, now)`. `opts` names the
 * child (02 §4.3 E02 note); without it every event must belong to one child.
 */
export declare function foldSkillStates(events: readonly AnyEventEnvelope[], graph: SkillGraph, _now: number, opts?: Partial<FoldLearnerOptions>): Map<SkillId, SkillState>;
export declare function learnerModelFor(graph: SkillGraph, opts: FoldLearnerOptions): EloFireModel;
//# sourceMappingURL=fold.d.ts.map