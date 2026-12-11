// The time a child spends answering one try (04 §2.3: latency runs from item ready to submit).
// A hint the child asks for stops it while the hint plays, and it runs on afterwards: the time
// spent before the hint still counts.
//
// In text mode (#34) the widget takes input while a line is still being said: the clock is armed
// when the widget opens and runs from whichever comes first, the child's first input or the end of
// the line (`arm`, then `go` from both). A child who starts before the prompt ends is timed from
// their first input, so "slow" keeps meaning slow to work it out, not slow to listen.

export interface AnswerTime {
  /** Item ready, or ready again after feedback: a new try starts from zero. */
  start(): void;
  /** Input is off for a while (a hint the child asked for is playing). */
  pause(): void;
  /** Input is on again, for the same try. */
  resume(): void;
  /**
   * The widget is open but a line is still being said (text mode): the clock waits for `go`.
   * `start` begins a new try from zero; `resume` goes on with the same try.
   */
  arm(mode: 'start' | 'resume'): void;
  /** The child's first input, or the end of the line: an armed clock runs from now (once). */
  go(): void;
  /** The try's answering time so far, in ms. */
  elapsed(): number;
}

export function createAnswerTime(now: () => number): AnswerTime {
  let spent = 0;
  let since: number | null = null;
  let armed: 'start' | 'resume' | null = null;
  const running = () => (since === null ? 0 : now() - since);
  return {
    start() {
      armed = null;
      spent = 0;
      since = now();
    },
    pause() {
      armed = null;
      spent += running();
      since = null;
    },
    resume() {
      armed = null;
      if (since === null) since = now();
    },
    arm(mode) {
      spent = mode === 'start' ? 0 : spent + running();
      since = null;
      armed = mode;
    },
    go() {
      if (armed === null) return;
      armed = null;
      since = now();
    },
    elapsed: () => spent + running(),
  };
}
