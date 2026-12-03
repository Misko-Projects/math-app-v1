import type { HintStep, ItemTemplate, LessonStep, StimulusSpec, WidgetAction } from '@number-island/shared';
export interface HintOptions {
    template: ItemTemplate;
    vars: Record<string, string | number>;
    solution: LessonStep[];
    /** Level 3 picture for abstract/pictorial items (e.g. a ten-frame beside a number pad). */
    overlay?: StimulusSpec;
    /** Level 2 / level 3 highlight actions for concrete items. */
    nudge?: WidgetAction[];
    highlight?: WidgetAction[];
}
/**
 * The worked-step rung shows the first step(s) of the solution in demo mode, but never the final
 * step, which enters the answer.
 */
export declare function workedStepActions(solution: LessonStep[]): WidgetAction[];
export declare function buildHints(o: HintOptions): HintStep[];
//# sourceMappingURL=hints.d.ts.map