// The weekly goal on the home (05 §7): "Help 6 Pebblings this week": a jar fills with shells. It
// accumulates only, a new week is simply a new jar, and it is the playing child's own (never a
// sibling's beside it). A deliberate tap speaks the week's count; it speaks with "say what is
// tapped" off, like a resident's hello (content a child taps to hear).

import type { ChildId, WeeklyGoalState } from '@number-island/shared';
import { weekStartOf } from '@number-island/shared';
import {
  JAR_MAX_PLACES,
  useNarrationText,
  useSpeech,
  useUiPreferences,
  WeeklyJarArt,
} from '@number-island/ui';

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
  const places = Math.max(1, Math.min(JAR_MAX_PLACES, Math.floor(target)));
  const mine = goals?.byChild[childId.toLowerCase() as ChildId];
  const shells = mine && mine.weekStart === weekStartOf(now, timeZone) ? mine.progress : 0;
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

export function WeeklyJar({ count, bare = false }: { count: JarCount; bare?: boolean }) {
  const { audio } = useSpeech();
  const { textLabels } = useUiPreferences();
  const text = useNarrationText();
  const line = jarLine(count);
  const label = text('ui.jar.open');
  return (
    <span className="ni-iconbtn-wrap">
      <button
        type="button"
        className={bare ? 'rounded-[20px] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95' : 'ni-btn ni-tone-cloud'}
        style={{
          minHeight: 88,
          filter: bare ? 'drop-shadow(0 3px 3px rgb(58 45 41 / 0.25))' : undefined,
          // The places are counted pictures: drawn at 1:1 (each shell 22 px wide) in both age modes.
          width: 140,
          height: 88,
          padding: 0,
          borderRadius: 24,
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
        <WeeklyJarArt places={count.places} shells={count.shells} size={136} />
      </button>
      {textLabels ? (
        <span className="ni-caption" aria-hidden>
          {label}
        </span>
      ) : null}
    </span>
  );
}
