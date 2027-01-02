// The Settings section's words and choices (06 §3 Settings, 02 §5.8). Only settings some code
// obeys have a control (the owner's rule for #23: a control that is shown must work):
// - child: session length, daily limit and quiet hours (`SessionController`, the resting screen),
//   the weekly goal (`foldGoals`, the jar), the Rhythm Orchard's best-run marker
//   (`timedChallenges`, `ghostShown`), narration captions, "say numbers when tapped" (`speakOnTap`) and
//   the motor settings, tap only and snap distance (`tapOnly`, `snapRadiusPx`: `ChildUi` gives
//   them to `UiProvider`, which every drag in the game reads, 06 §7, #270);
// - family: music, the three volumes and the voice speed (`AudioManager.applyFamilySettings`),
//   and the time zone (weeks, quiet hours, the daily limit's day).
//
// Saving writes the whole document (last writer wins per document, 02 §4.4): the save reads the
// newest stored copy, changes the one field and writes it, so a change made since on this device
// is kept.

import {
  type AnyEventEnvelope,
  type ChildId,
  type ChildProfile,
  type ChildSettings,
  DEFAULT_SNAP_RADIUS_PX,
  defaultChildSettings,
  type FamilySettings,
  type Grade,
  newId,
  settingsKey,
  usableSnapRadiusPx,
} from '@number-island/shared';
import { measuredPlacementAt, placementReset } from '@/data/placementEvents';
import type { DataStore } from '@/data/store';
import { longDay } from '../skills/words';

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

/** The snap distances offered (06 §7), across the whole range play uses (`SNAP_RADIUS_RANGE_PX`). */
export const SNAP_DISTANCES: readonly Choice<number>[] = [
  { value: 24, label: 'Near (24 px)' },
  { value: DEFAULT_SNAP_RADIUS_PX, label: `Standard (${DEFAULT_SNAP_RADIUS_PX} px)` },
  { value: 72, label: 'Far (72 px)' },
  { value: 96, label: 'Farther (96 px)' },
  { value: 120, label: 'Farthest (120 px)' },
];

/**
 * The snap distance the control shows: the one play uses for the stored radius (held to the range,
 * `usableSnapRadiusPx`), so the page never shows a value the game does not use.
 */
export function shownSnapRadius(stored: number): number {
  return usableSnapRadiusPx(stored);
}

/** The listed distances, with the shown one added in order when another device chose another. */
export function snapChoices(stored: number): Choice<number>[] {
  const shown = shownSnapRadius(stored);
  return withCurrent(
    SNAP_DISTANCES.map((c) => c.value),
    shown,
  ).map((n) => SNAP_DISTANCES.find((c) => c.value === n) ?? { value: n, label: `${n} px` });
}

/** The words of the try-it area under the motor settings (nothing in it is saved). */
export const MOTOR_PREVIEW = {
  title: (name: string) => `Try ${name}’s settings`,
  note: 'Nothing here is saved.',
  drag: 'Drag the pebble to the ring. Let go inside the dashed line and it lands; farther away, it goes back.',
  tap: 'Tap the pebble, then tap the ring. Dragging moves nothing.',
  smaller:
    'This screen is too narrow for the real distance, so it is drawn smaller here. In the game it is full size.',
  pebble: 'Pebble',
  ring: 'Ring',
  landedDrag: 'The pebble landed in the ring.',
  landedTap: 'The pebble went to the ring.',
  missed: 'Too far from the ring: the pebble went back.',
  again: 'Put the pebble back',
} as const;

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
    captions: `Show the words as the island speaks, even with the voice turned down. Written questions stay the same. ${d.captions ? 'On' : 'Off'} by default for ${g}.`,
    tapOnly:
      'Pieces move with two taps: one on the piece, one where it goes. Nothing in the game can be dragged, decorating included. Off at first.',
    snapRadiusPx: `How near its place a dragged piece must be let go to land there. Farther forgives a shaky hand. Used while dragging is on. Standard: ${d.snapRadiusPx} px.`,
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

// ---------- Start placement again (06 §3 Settings, #23 slice 5) ----------

/** What the Placement row says, and whether its button is offered. */
export interface PlacementRow {
  sentence: string;
  /** False while a reset waits for its adventure: one is enough. */
  canReset: boolean;
}

/**
 * The Placement row from the child's own events (`placementEvents.ts` decides what counts): a
 * reset still waiting for its adventure, the day the counting adventure finished, or none yet.
 */
export function placementRow(
  child: Pick<ChildProfile, 'id' | 'name' | 'grade' | 'advanced'>,
  events: readonly AnyEventEnvelope[],
  timezone: string,
): PlacementRow {
  const id = child.id as ChildId;
  const at = measuredPlacementAt(events, id);
  if (placementReset(events, id) !== null && at === null)
    return {
      sentence: `Placement starts again the next time ${child.name} plays.`,
      canReset: false,
    };
  if (at !== null)
    return {
      sentence: `${child.name} did the placement adventure on ${longDay(at, timezone)}.`,
      canReset: true,
    };
  return {
    sentence: `${child.name} has not done the placement adventure yet. The game started from ${gradeName(child.grade)}${child.advanced ? ', working above grade' : ''}.`,
    canReset: true,
  };
}

/** The confirmation's words: what starts again, what stays, the parent's own choices, no undo. */
export function resetPlacementLines(name: string): string[] {
  return [
    `The game forgets what it has learned about what ${name} knows, and starts again from ${name}’s grade. The next time ${name} plays, the short placement adventure comes first.`,
    'Everything on the island stays: buildings, decorations, friends, shells, the jar, badges, gifts and treats. Nothing that was unlocked locks again.',
    'What you chose on the Skills page stays: a skill you marked as learned stays learned.',
    'This cannot be undone.',
  ];
}

/** The one event a confirmed reset writes, for the child on its envelope. */
export async function startPlacementAgain(
  store: Pick<DataStore, 'append'>,
  childId: ChildId,
): Promise<void> {
  await store.append('placement.reset', { resetId: newId() }, { childId });
}

/** The sentence Skills and Overview show while the picture is new (since the newest reset). */
export function placementStartedLine(
  events: readonly AnyEventEnvelope[],
  childId: ChildId,
  timezone: string,
): string | null {
  const reset = placementReset(events, childId);
  return reset ? `Placement started again on ${longDay(reset.ts, timezone)}.` : null;
}
