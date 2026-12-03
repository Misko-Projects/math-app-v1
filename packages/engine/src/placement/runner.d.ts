import type { AnyEventEnvelope, ChildContext, EventPayloads, Grade, PlannedTask, SkillGraph, SkillId, TemplateId } from '@number-island/shared';
import { type EngineParams } from '../params';
import type { PlacementAnswer, PlacementBudget, PlacementContext, PlacementRun, StartPlacementInput } from './types';
/** Rounds a posterior for the `placement.completed` output (deterministic, 4 decimals). */
export declare const roundPosterior: (p: number) => number;
/** §5 prior by the skill's grade label vs the child's grade g (K = 0, HS = 9; advanced → g + 1). */
export declare function gradePrior(skillGrade: Grade, child: Pick<ChildContext, 'grade' | 'advanced'>, params?: EngineParams): number;
/** §5 item budget: K 12 × ≤ 4 mini-sessions, G1+ 20 × ≤ 3; a mini-placement is one of ≤ miniMax. */
export declare function placementBudget(child: Pick<ChildContext, 'isK'>, mini: boolean, params?: EngineParams): PlacementBudget;
export interface BktObservation {
    /** p(v) before the probe. */
    p: number;
    correct: boolean;
    skipped: boolean;
    /** Correct, but slower than rating.slowFactor × expected latency. */
    slow: boolean;
    /** k for a k-choice item (guess 1/k). */
    choices?: number;
}
/** §5 step 3: the BKT-style posterior of the probed skill. */
export declare function bktPosterior(o: BktObservation, params?: EngineParams): number;
interface Hop {
    id: SkillId;
    hops: number;
}
/** Ancestors (prerequisite closure) of `skill` within `maxHops` hops, nearest hop first (a copy). */
export declare function ancestorsWithin(graph: SkillGraph, skill: SkillId, maxHops: number): Hop[];
/**
 * §5 step 2: the templates a probe of `skill` rotates through. Abstract or pictorial tier with a
 * constructed response (`isConstructedTemplate`, the template's own answer kind); else any abstract or pictorial template; else any
 * template. Abstract first, then by id.
 */
export declare function probeTemplates(graph: SkillGraph, skill: SkillId): TemplateId[];
/** The seed of probe number `n` (0-based) of a placement. */
export declare function placementProbeSeed(placementId: string, n: number): number;
/** Probe candidates: open scope skills with p in candidateRange, probed < maxProbesPerSkill times. */
export declare function placementCandidates(run: PlacementRun, graph: SkillGraph, params?: EngineParams): SkillId[];
export interface ProbeScore {
    skillId: SkillId;
    score: number;
    /** U(v): uncertain open-scope skills among the ancestors and descendants within uncertaintyHops. */
    uncertain: number;
    /** 0.5 + 0.5 × share of direct prerequisites with p ≥ 0.5 (1 without prerequisites). */
    answerable: number;
    boost: number;
}
/** §5 step 1: every candidate's score, best first (ties by skill id). */
export declare function probeScores(run: PlacementRun, graph: SkillGraph, params?: EngineParams): ProbeScore[];
/**
 * The estimated frontier: scope skills with p < assumedAt whose prerequisites all have p ≥ 0.5.
 * "Near" adds their direct prerequisites and direct dependents in scope. Sorted.
 */
export declare function nearFrontier(run: PlacementRun, graph: SkillGraph, params?: EngineParams): SkillId[];
/** §5 step 5 convergence (the mini-placement minimum applies while a candidate exists). */
export declare function placementConverged(run: PlacementRun, graph: SkillGraph, params?: EngineParams): boolean;
/** Starts a placement: initial (strand null, every graph skill) or a per-strand mini-placement. */
export declare function startPlacement(input: StartPlacementInput): PlacementRun;
/** The next probe (context 'placement', item mode), or null once the mini-session or placement ended. */
export declare function nextProbe(run: PlacementRun, ctx: PlacementContext): PlannedTask | null;
/** Records the answer to a probe: updates p, propagates, applies the stop rules. */
export declare function recordProbe(run: PlacementRun, ctx: PlacementContext, answer: PlacementAnswer): {
    run: PlacementRun;
    event: EventPayloads['placement.probe'];
};
/**
 * Starts the next mini-session (a later day) after one ended on its budget or frustration, or after
 * the child left one part-way. No-op when the placement is done or the current mini-session has
 * not been used; with every mini-session used the placement stops on its budget.
 */
export declare function beginPlacementSession(run: PlacementRun): PlacementRun;
/** The `placement.completed` payload of a stopped placement. */
export declare function completePlacement(run: PlacementRun, params?: EngineParams): EventPayloads['placement.completed'];
/**
 * The zero-probe initial placement: what an initial placement yields before any probe is
 * answered, the §5 grade prior of every skill off the practiced track, stopped at once
 * (`items: 0`; reason 'budget', a budget of no items, unless the prior already converged).
 * Skills the child has attempts on are left out, so a changed grade never moves them (04 §5).
 * A measured initial placement written later supersedes it in the fold (its posterior wins).
 */
export declare function gradePriorPlacement(input: Omit<StartPlacementInput, 'strand'>): EventPayloads['placement.completed'];
/**
 * Rebuilds an unfinished placement from the child's event log, to the state the live run reached.
 * It reads the `placement.probe` events of this placement and the child's `session.started`
 * events, in the canonical fold order (`sortEvents`: ts, then id, each id once), so the replay
 * keeps the live order even when sync clamps several events to one ts (08 §4). Mini-sessions follow
 * app sessions: the live app calls `beginPlacementSession` at each `session.started`, and the
 * replay does the same at each one. Pass the log including the current session's
 * `session.started`; that starts a fresh mini-session, or stops the placement on its budget when
 * every mini-session is used. A probe event cannot carry the frustration signal, so a mini-session
 * that frustration ended is known as ended only at the next session start (04 §7b).
 */
export declare function resumePlacement(input: StartPlacementInput, events: readonly AnyEventEnvelope[]): PlacementRun;
export {};
//# sourceMappingURL=runner.d.ts.map