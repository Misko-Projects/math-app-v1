// The weekly goal on the home (05 §7): "Help 6 Pebblings this week": a jar fills with shells. It
// accumulates only, a new week is simply a new jar, and it is the playing child's own (never a
// sibling's beside it). A deliberate tap speaks the week's count; it speaks with "say what is
// tapped" off, like a resident's hello (content a child taps to hear).

import type { ChildId, WeeklyGoalState } from '@number-island/shared';
import { weekStartOf } from '@number-island/shared';
import { useNarrationText, useSpeech, useUiPreferences, WeeklyJarArt } from '@number-island/ui';
import { jarPlaces } from '@/runner/jarPlaces';

export interface JarCount {
  /** Places drawn: the week's target, at most JAR_MAX_PLACES. */
  places: number;
  /** Shells this week (0 on a new week). */
  shells: number;
}

/** What the jar shows for `childId` at `now`: the fold's week only if it is this week. */
export function jarCount(
  goals: WeeklyGoalState | undefined,
  childId: ChildId,
  target: number,
  now: number,
  timeZone: string,
): JarCount {
  const mine = goals?.byChild[childId.toLowerCase() as ChildId];
  const thisWeek = mine !== undefined && mine.weekStart === weekStartOf(now, timeZone);
  const shells = thisWeek ? mine.progress : 0;
  // A week already met stays full whatever the goal became since (`weekMet`); a week not met yet
  // takes today's goal at once.
  const places = thisWeek && mine.met ? Math.min(jarPlaces(target), shells) : jarPlaces(target);
  return { places, shells };
}

/** The line a tap on the jar speaks (and its text, for a screen reader). */
export function jarLine({ places, shells }: JarCount): {
  key: string;
  vars: Record<string, number>;
} {
  if (shells === 0) return { key: 'ui.jar.new', vars: { t: places } };
  if (shells >= places) return { key: 'ui.jar.full', vars: { n: shells } };
  if (shells === 1) return { key: 'ui.jar.helped.one', vars: { t: places } };
  return { key: 'ui.jar.helped', vars: { n: shells, t: places } };
}

export function WeeklyJar({ count }: { count: JarCount }) {
  const { audio } = useSpeech();
  const { textLabels } = useUiPreferences();
  const text = useNarrationText();
  const line = jarLine(count);
  const label = text('ui.jar.open');
  return (
    <span className="ni-iconbtn-wrap">
      <button
        type="button"
        // A bare felt jar (look check): its whole 128 × 88 box takes the tap; focus draws a ring.
        className="flex flex-none items-center justify-center rounded-[20px] p-0 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink active:brightness-95"
        style={{
          width: 128,
          height: 88,
          filter: 'drop-shadow(0 3px 3px rgb(58 45 41 / 0.25))',
        }}
        aria-label={`${label}. ${text(line.key, line.vars)}`}
        onClick={() => {
          audio?.stop();
          void audio?.say(line.key, line.vars).catch(() => {});
        }}
        data-testid="weekly-jar"
        data-places={count.places}
        data-shells={count.shells}
      >
        <WeeklyJarArt places={count.places} shells={count.shells} size={128} />
      </button>
      {textLabels ? (
        <span className="ni-caption" aria-hidden>
          {label}
        </span>
      ) : null}
    </span>
  );
}
