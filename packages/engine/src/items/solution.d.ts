import type { GeneratedItem, ItemTemplate, LessonStep, ResponseValue } from '@number-island/shared';
/** `generator.solution(item)`: the narrated worked solution (LessonStep[]). */
export declare function itemSolution(item: GeneratedItem, t?: ItemTemplate): LessonStep[];
/** `generator.exampleCorrect(item)`: a correct response. */
export declare function itemExampleCorrect(item: GeneratedItem, t?: ItemTemplate): ResponseValue;
/**
 * Replays the steps' actions through the format's state model from `initialState` and returns
 * the response the widget would then submit (null when nothing is submittable). Throws when the
 * format has no model yet.
 */
export declare function replaySteps(item: GeneratedItem, steps: readonly LessonStep[]): ResponseValue | null;
//# sourceMappingURL=solution.d.ts.map