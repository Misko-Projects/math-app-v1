import type { AnyEventEnvelope, ChildContext, ChildId, ItemFormat, LearnerState, MisconceptionId, MisconceptionSpec, ParamValues, RatedAttempt, ResponseValue, SkillId, SkillState, SkillStatus, StrandId, Tier } from '@number-island/shared';
import type { EloFireModel } from '../learner/elo-fire';
export interface SkillMapEntry {
    skillId: SkillId;
    strand: StrandId;
    status: SkillStatus;
    /** P(correct) at the reference difficulty d = 0. */
    pRef: number;
    /** SkillState.recent: the last 10 evidence first attempts, newest last. */
    recent: RatedAttempt[];
    /** Distinct formats of the independent (correct, no hints) entries of `recent`, sorted. */
    formats: ItemFormat[];
    /** Distinct tiers of the independent entries of `recent`, concrete → pictorial → abstract. */
    tiers: Tier[];
    /** min(memory.dueTs, atRiskDueTs), or null when neither is set. */
    nextReviewTs: number | null;
    retrievability: number | null;
    assumed: boolean;
    override: SkillState['override'];
}
/** One entry per skill of the graph, in `graph.nodes` (topological) order. */
export declare function skillMap(model: EloFireModel, state: LearnerState, now: number): SkillMapEntry[];
/** 04 §6.4 rule 5: attempts per skill looked at, and the matches that raise an alert. */
export declare const MISCONCEPTION_WINDOW = 10;
export declare const MISCONCEPTION_MIN_MATCHES = 2;
/** Example attempts shown with an alert (the most recent first). */
export declare const MISCONCEPTION_EXAMPLES = 3;
export interface MisconceptionExample {
    params: ParamValues;
    response: ResponseValue;
    ts: number;
}
export interface MisconceptionAlert {
    misconceptionId: MisconceptionId;
    skillId: SkillId;
    /** Matching attempts among the child's last 10 non-placement attempts on the skill. */
    count: number;
    /** ts of the newest matching attempt. */
    lastTs: number;
    /** Up to 3 matching attempts, newest first. */
    examples: MisconceptionExample[];
    /** The suggested offline activity (MisconceptionSpec.parentTip), null for an unknown id. */
    parentTip: string | null;
    remediation: SkillId[];
}
export declare function misconceptionAlerts(events: readonly AnyEventEnvelope[], childId: ChildId, misconceptions: readonly MisconceptionSpec[]): MisconceptionAlert[];
export interface ChildTimeSignals {
    /** Active minutes per local day ('YYYY-MM-DD' in the family timezone, keyed by session end). */
    minutesByDay: Record<string, number>;
    sessionsStarted: {
        child: number;
        parent: number;
    };
    /** natural = 'wind-down'; other = 'child-exit', 'daily-cap', 'quiet-hours'. */
    endings: {
        natural: number;
        abandoned: number;
        other: number;
    };
}
export interface TimeSignals {
    /** Children with at least one session event, keys in sorted order. */
    byChild: Record<ChildId, ChildTimeSignals>;
}
export declare function timeSignals(events: readonly AnyEventEnvelope[], opts: {
    timezone: string;
}): TimeSignals;
/** 04 §2.4 table: practice p* for K and for G1+ (G1 uses the G1+ column, 04 §2.4 "Grade columns"). */
export declare const PRACTICE_TARGET: {
    readonly k: 0.88;
    readonly g1plus: 0.85;
};
export interface AccuracyBand {
    /** First-try accuracy over the last `n` first attempts (at most 20), null when there are none. */
    accuracy: number | null;
    n: number;
    /** Practice p* (04 §2.4). */
    target: number;
    /** Against the controller band [PARAMS.controller.low, PARAMS.controller.high]; null when no attempts. */
    band: 'below' | 'on' | 'above' | null;
}
export declare function accuracyBand(events: readonly AnyEventEnvelope[], childId: ChildId, child: Pick<ChildContext, 'isK'>): AccuracyBand;
export interface MathDensityEntry {
    sessionId: string;
    /** ts of the session.ended event. */
    ts: number;
    activeMs: number;
    mathMs: number;
    /** mathMs / activeMs, clamped to [0, 1]; 0 when activeMs is 0. */
    density: number;
}
export declare function mathDensity(events: readonly AnyEventEnvelope[], childId: ChildId): MathDensityEntry[];
//# sourceMappingURL=index.d.ts.map