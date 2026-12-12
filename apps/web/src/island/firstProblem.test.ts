// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFirstProblemTimer, FIRST_PROBLEM_MEASURE, firstProblem } from './firstProblem';

describe('tap → first problem (05 §2)', () => {
  it('measures from the tap to the first task, once per tap, on the clock it is given', () => {
    let t = 1000;
    const timer = createFirstProblemTimer(() => t);
    expect(timer.lastMs()).toBeNull();
    // A task shown with no tap before it (the content browser) measures nothing.
    timer.shown();
    expect(timer.lastMs()).toBeNull();
    timer.tapped();
    t += 730;
    timer.shown();
    expect(timer.lastMs()).toBe(730);
    // The request's later tasks do not count again.
    t += 5000;
    timer.shown();
    expect(timer.lastMs()).toBe(730);
    timer.tapped();
    t += 90;
    timer.shown();
    expect(timer.lastMs()).toBe(90);
  });

  it('reports each measurement once, with its tap time (#34)', () => {
    let t = 50;
    const seen: [number, number][] = [];
    const timer = createFirstProblemTimer(
      () => t,
      (at, ms) => seen.push([at, ms]),
    );
    timer.shown();
    timer.tapped();
    t += 400;
    timer.shown();
    timer.shown();
    expect(seen).toEqual([[50, 400]]);
  });

  it("the app's timer leaves a first-problem measure in the performance timeline", () => {
    performance.clearMeasures(FIRST_PROBLEM_MEASURE);
    firstProblem.tapped();
    firstProblem.shown();
    const marks = performance.getEntriesByName(FIRST_PROBLEM_MEASURE, 'measure');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.duration).toBeCloseTo(firstProblem.lastMs() ?? -1, 3);
  });
});
