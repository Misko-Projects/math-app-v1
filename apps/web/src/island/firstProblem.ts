// "First problem within 10 s" (05 §2; #22): the time from the tap on a request to its first task
// on screen. The clock is `performance.now` unless one is injected, so a test measures it on a
// clock it controls.

/** The budget (05 §2). */
export const FIRST_PROBLEM_BUDGET_MS = 10_000;

/** The name of the measure the app's timer leaves in the performance timeline (#34). */
export const FIRST_PROBLEM_MEASURE = 'first-problem';

export interface FirstProblemTimer {
  /** The child tapped a request. */
  tapped(): void;
  /** The request's first task is on screen. Counts once per tap. */
  shown(): void;
  /** The last tap-to-first-task time, or null before one was measured. */
  lastMs(): number | null;
}

export function createFirstProblemTimer(
  now: () => number,
  /** Called with each measurement: when the tap was, and the time to the first task. */
  measured?: (tappedAt: number, ms: number) => void,
): FirstProblemTimer {
  let tappedAt: number | null = null;
  let last: number | null = null;
  return {
    tapped() {
      tappedAt = now();
    },
    shown() {
      if (tappedAt === null) return;
      const start = tappedAt;
      tappedAt = null;
      last = now() - start;
      measured?.(start, last);
    },
    lastMs: () => last,
  };
}

/**
 * The app's timer. Each measurement also leaves a `performance.measure` named `first-problem`
 * (from the tap, for the time to the first task), so the soak's acceptance reads the app's own
 * number from the timeline (`pnpm soak:accept`, #34). Nothing is stored.
 */
export const firstProblem = createFirstProblemTimer(
  () => performance.now(),
  (start, ms) => {
    try {
      performance.measure(FIRST_PROBLEM_MEASURE, { start, duration: ms });
    } catch {
      // A browser without measure options: the timer still holds the number.
    }
  },
);
