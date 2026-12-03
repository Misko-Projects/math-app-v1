import type { AnyEventEnvelope, ChildId, ChildSettings, WeeklyGoalState } from '@number-island/shared';
/** The weekly targets by child. A child without settings uses the G1+ default (6, 04 §6.1 / 02 §5.8). */
export type GoalSettings = Readonly<Record<ChildId, Pick<ChildSettings, 'weeklyGoal'>>>;
export declare const DEFAULT_WEEKLY_GOAL = 6;
/** Private bookkeeping: progress per week per child. */
export type EngineWeeklyGoalState = WeeklyGoalState & {
    _weeks?: Record<ChildId, Record<string, number>>;
    /** Lower-case ids of tombstoned children (08 §4). */
    _deleted?: string[];
};
export declare function initGoals(): EngineWeeklyGoalState;
export declare function applyGoalsEvent(state: EngineWeeklyGoalState, e: AnyEventEnvelope, settings: GoalSettings): EngineWeeklyGoalState;
export declare function foldGoals(events: readonly AnyEventEnvelope[], settings: GoalSettings): EngineWeeklyGoalState;
//# sourceMappingURL=goals.d.ts.map