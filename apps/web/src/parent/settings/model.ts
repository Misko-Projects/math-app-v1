// The Settings section's words and choices (06 §3 Settings, 02 §5.8). Only settings some code
// obeys have a control (the owner's rule for #23: a control that is shown must work):
// - child: session length, daily limit and quiet hours (`SessionController`, the resting screen),
//   the weekly goal (`foldGoals`, the jar), the Rhythm Orchard's best-run marker
//   (`timedChallenges`, `ghostShown`) and "say numbers when tapped" (`speakOnTap`, `UiProvider`);
// - family: music, the three volumes and the voice speed (`AudioManager.applyFamilySettings`),
//   and the time zone (weeks, quiet hours, the daily limit's day).
// Captions, tap only, snap distance and free building after a session are read by nothing yet,
// and no AI feature exists: they have no control here.
//
// Saving writes the whole document (last writer wins per document, 02 §4.4): the save reads the
// newest stored copy, changes the one field and writes it, so a change made since on this device
// is kept.

import {
  type ChildId,
  type ChildSettings,
  defaultChildSettings,
  type FamilySettings,
  type Grade,
  settingsKey,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';

type SettingsStore = Pick<DataStore, 'putSettings' | 'childSettings' | 'familySettings'>;

// Saves on one store run one after another: each reads the newest copy only once the save before
// it is written, so two quick changes (a slow tablet) never write over each other.
const queues = new WeakMap<object, Promise<unknown>>();
function inTurn<T>(store: object, save: () => Promise<T>): Promise<T> {
  const next = (queues.get(store) ?? Promise.resolve()).catch(() => undefined).then(save);
  queues.set(store, next);
  return next;
}

export function saveChildSetting(
  store: SettingsStore,
  childId: ChildId,
  patch: Partial<ChildSettings>,
): Promise<void> {
  return inTurn(store, async () => {
    const newest = await store.childSettings(childId);
    await store.putSettings({ key: settingsKey(childId), value: { ...newest, ...patch } });
  });
}

export function saveFamilySetting(
  store: SettingsStore,
  patch: Partial<Omit<FamilySettings, 'volumes'>> & {
    volumes?: Partial<FamilySettings['volumes']>;
  },
): Promise<void> {
  return inTurn(store, async () => {
    const newest = await store.familySettings();
    const { volumes, ...rest } = patch;
    await store.putSettings({
      key: 'family',
      value: { ...newest, ...rest, volumes: { ...newest.volumes, ...volumes } },
    });
  });
}

export interface Choice<T> {
  value: T;
  label: string;
}

/** The listed values, with the stored one added in order when it is not among them. */
function withCurrent(values: readonly number[], current: number): number[] {
  return values.includes(current) ? [...values] : [...values, current].sort((a, b) => a - b);
}

export const minutes = (n: number) => `${n} minute${n === 1 ? '' : 's'}`;

export function gradeName(grade: Grade): string {
  return grade === 'K' ? 'kindergarten' : grade === 'HS' ? 'high school' : `grade ${grade}`;
}

export function sessionChoices(current: number): Choice<number>[] {
  return withCurrent([5, 10, 15, 20, 25, 30], current).map((n) => ({
    value: n,
    label: minutes(n),
  }));
}

export function capChoices(current: number | null): Choice<number | null>[] {
  const list = withCurrent([15, 20, 30, 45, 60, 90, 120], current ?? 15);
  return [
    { value: null, label: 'No limit' },
    ...list.map((n) => ({ value: n, label: minutes(n) })),
  ];
}

export const WEEKLY_GOAL_MAX = 10;

export function goalChoices(current: number): Choice<number>[] {
  const list = withCurrent(
    Array.from({ length: WEEKLY_GOAL_MAX }, (_, i) => i + 1),
    current,
  );
  return list.map((n) => ({ value: n, label: `${n} shell${n === 1 ? '' : 's'}` }));
}

export const VOICE_RATES: readonly Choice<number>[] = [
  { value: 0.8, label: 'Slower' },
  { value: 0.9, label: 'A little slower' },
  { value: 1, label: 'Normal' },
  { value: 1.1, label: 'A little faster' },
  { value: 1.2, label: 'Faster' },
];

/** The listed speed nearest to the stored one (it may hold any value in 0.8..1.2). */
export function nearestRate(rate: number): number {
  let best = 1;
  for (const c of VOICE_RATES) if (Math.abs(c.value - rate) < Math.abs(best - rate)) best = c.value;
  return best;
}

export const DEFAULT_QUIET_HOURS = { start: '19:30', end: '07:00' } as const;

/** The help line of each child control: what the child then meets, and the grade's default. */
export function childHelp(grade: Grade, name: string) {
  const d = defaultChildSettings(grade);
  const g = gradeName(grade);
  const isK = grade === 'K';
  return {
    sessionMinutes: `Play winds down gently after this long. For ${g}: ${minutes(d.sessionMinutes)}.`,
    dailyCapMinutes: 'When today’s play reaches this, the island rests until tomorrow.',
    quietHours: 'The island rests during these hours.',
    // A request with at least one answer puts one shell in the jar (`appendRequestCompleted`),
    // in the jar's own words ("You helped 3 Pebblings this week").
    weeklyGoal: `Each Pebbling ${name} helps, with at least one question answered, adds a shell to the jar. For ${g}: ${d.weeklyGoal}. A change counts from the next shell. A week already finished stays finished.`,
    timedChallenges: `In the Rhythm Orchard, a marker shows where ${name}’s best run had got by now, to race against.${isK ? ' Always off in kindergarten.' : ''}`,
    speakOnTap: isK
      ? 'Tapping a number, coin or shape says its name, and buttons say their label.'
      : 'Tapping a number, coin or shape says its name.',
  };
}

/** "Central Time (America/Chicago)" from Intl; the id alone when Intl names no zone. */
export function zoneName(id: string): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'longGeneric' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value;
    return part && !/^(GMT|UTC)/.test(part) && part !== id ? `${part} (${id})` : id;
  } catch {
    return id;
  }
}

export const SAVE_NOTE = 'Changes save at once. Other devices get them the next time they sync.';

/** The time zone line: the stored zone, and this device's when it differs. */
export function zoneOffer(stored: string, device: string | undefined): string | null {
  return device && device !== stored ? device : null;
}
