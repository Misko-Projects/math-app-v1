// The week's shell jar's room (05 §7), apart from the shell's write (`weeklyGoal.ts`) so that the
// island's jar draws it without loading the runner's write path (02 §6a).

/** The most places a jar draws (05 §7: a weekly goal above 10 still fills at 10). */
export const JAR_MAX_PLACES = 10;

/** The jar's places for a weekly goal of `target` requests. */
export const jarPlaces = (target: number) =>
  Math.max(1, Math.min(JAR_MAX_PLACES, Math.floor(target)));
