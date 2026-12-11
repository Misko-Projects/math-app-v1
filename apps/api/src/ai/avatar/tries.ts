import { localDateOf } from '@number-island/shared';
import type { Db } from '../../db/client';
import { AVATAR_DAILY_TRIES, AVATAR_DAY_FEATURE } from './prompt';

// At most AVATAR_DAILY_TRIES photos a family a day, the day counted in the family's own time zone
// (the synced family settings), so "today" and "tomorrow" in the parent's words are true. Kept in
// `ai_usage` as a zero-cost row like the weekly summary's cap.

/** The family's local date at `now`; UTC when the zone is unknown to this runtime. */
export function familyDay(now: number, timeZone: string): string {
  try {
    return localDateOf(now, timeZone);
  } catch {
    return localDateOf(now, 'UTC');
  }
}

/** Takes one of the day's tries in one statement; false when the family has used them all. */
export async function takeTry(db: Db, familyId: string, day: string): Promise<boolean> {
  const row = await db.$client
    .prepare(
      `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
       VALUES (?1, ?2, ?3, 1, 0, 0, 0)
       ON CONFLICT (family_id, day, feature) DO UPDATE SET calls = calls + 1
         WHERE calls < ?4
       RETURNING calls`,
    )
    .bind(familyId, day, AVATAR_DAY_FEATURE, AVATAR_DAILY_TRIES)
    .first();
  return row !== null;
}

/** Gives a try back when no provider was called (no key, the budget spent). */
export async function returnTry(db: Db, familyId: string, day: string): Promise<void> {
  await db.$client
    .prepare(
      `UPDATE ai_usage SET calls = MAX(0, calls - 1)
       WHERE family_id = ?1 AND day = ?2 AND feature = ?3`,
    )
    .bind(familyId, day, AVATAR_DAY_FEATURE)
    .run();
}

/** Tries left today (for the parent page's words). */
export async function triesLeft(db: Db, familyId: string, day: string): Promise<number> {
  const row = await db.$client
    .prepare('SELECT calls FROM ai_usage WHERE family_id = ?1 AND day = ?2 AND feature = ?3')
    .bind(familyId, day, AVATAR_DAY_FEATURE)
    .first<{ calls: number }>();
  return Math.max(0, AVATAR_DAILY_TRIES - (row?.calls ?? 0));
}
