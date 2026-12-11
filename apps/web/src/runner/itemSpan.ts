// Math time as the spec means it (04 §7, §7a reading of #34): the time a child spends inside an
// item, from its prompt starting, through answering, checking, feedback, hints and lesson steps,
// to the end of that item's feedback. Not the answer phase only. Framework-free.
//
// The span runs on the page's visible clock (a tablet asleep adds nothing) and is reported once,
// when it ends: at Next, when the child leaves or the request ends, or FEEDBACK_GRACE_MS after the
// feedback line has been said, whichever comes first. A lesson's steps follow each other without
// Next, so one span covers them until the lesson's own feedback ends.

/**
 * How long the feedback screen still counts as math after its line has been said: long enough to
 * take in the praise, the cue and the guide's reaction; short enough that a child who leaves the
 * tablet on the feedback screen (Next waits for them) does not count as doing math.
 */
export const FEEDBACK_GRACE_MS = 1_500;

export interface ItemSpan {
  /** A task (an item, or a lesson step) is on screen: the span runs from now, if not running. */
  start(): void;
  /** The span ends now and is reported (Next, leaving, the summary); no-op when not running. */
  end(): void;
  /**
   * The feedback line is playing: the span ends FEEDBACK_GRACE_MS after `said` settles, unless it
   * ended before (Next) or a new feedback line took over.
   */
  endAfter(said: Promise<unknown>): void;
  /** Stops a pending grace timer without reporting (the screen is gone). */
  dispose(): void;
}

export function createItemSpan(o: {
  now: () => number;
  record: (ms: number) => void;
  schedule: (fn: () => void, ms: number) => () => void;
}): ItemSpan {
  let from: number | null = null;
  let gen = 0;
  let cancel: (() => void) | null = null;
  const clear = () => {
    cancel?.();
    cancel = null;
  };
  const end = () => {
    gen += 1;
    clear();
    if (from === null) return;
    const ms = o.now() - from;
    from = null;
    if (ms > 0) o.record(ms);
  };
  return {
    start() {
      gen += 1;
      clear();
      if (from === null) from = o.now();
    },
    end,
    endAfter(said) {
      gen += 1;
      clear();
      const mine = gen;
      const later = () => {
        if (mine !== gen || from === null) return;
        cancel = o.schedule(() => {
          cancel = null;
          if (mine === gen) end();
        }, FEEDBACK_GRACE_MS);
      };
      said.then(later, later);
    },
    dispose() {
      gen += 1;
      clear();
      from = null;
    },
  };
}
