import type { AttemptPayload, ChildContext, LearnerState, SkillGraph, SkillId } from '@number-island/shared';
import { type EngineParams } from '../params';
/** p* for a context and child: the K column only for a K child (G1 uses G1+ here, 04 §2.4). */
export declare function targetSuccess(context: Exclude<AttemptPayload['context'], 'placement'>, child: Pick<ChildContext, 'isK'>, params?: EngineParams): number;
/**
 * d* for one item of `skill` in `context` (04 §2.4), including the rolling success offset.
 * `placement` returns 0, the reference difficulty (04 §5), and so does an evidence item of a skill
 * whose test-out is offered or in progress (03 §6.5: test-out items at d* = 0). With `graph`,
 * θs is the model's `skillOffset` (own offset, placement prior or transfer, 04 §2.1) and the
 * test-out state is the model's `inTestOut`; without one, see `offsetWithoutGraph`, and only a
 * test-out already in progress (the model's private `_testOut`) is known. The two optional
 * arguments extend the 02 §5.4 signature.
 */
export declare function targetDifficulty(state: LearnerState, skill: SkillId, context: AttemptPayload['context'], child: ChildContext, graph?: SkillGraph, params?: EngineParams): number;
//# sourceMappingURL=target.d.ts.map