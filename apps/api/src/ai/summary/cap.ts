import type { Db } from '../../db/client';
import { sha256Hex } from '../../lib/crypto';
import { canonicalJson } from '../canonical';
import type { SummaryProviderInput } from './input';

// At most one paid summary per child per week (07 §5). The server never learns which child a
// request is about, so the cap is counted per family and week: paid calls for one `weekStart` stay
// within the family's number of children. The cache keyed by the provider input serves a repeat for
// free; this cap stops a week whose numbers keep changing (a late sync) from buying more calls.
// Kept in `ai_usage` as a zero-cost row: day = the week's Monday, feature `summary.week`.

export const SUMMARY_CACHE_FEATURE = 'summary';
export const SUMMARY_WEEK_FEATURE = 'summary.week';

export async function summaryCacheKey(input: SummaryProviderInput): Promise<string> {
  return `summary:${await sha256Hex(canonicalJson({ v: 1, ...input }))}`;
}

/** Children of the family that are not deleted: the week's cap (0 when none is left). */
export async function liveChildren(db: Db, familyId: string): Promise<number> {
  const row = await db.$client
    .prepare('SELECT COUNT(*) AS n FROM profiles WHERE family_id = ?1 AND deleted_at IS NULL')
    .bind(familyId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/**
 * Takes one of the week's paid-call slots in one statement (concurrent requests cannot both take
 * the last one). False when the family has used them all for this week.
 */
export async function takeWeekSlot(
  db: Db,
  args: { familyId: string; weekStart: string; cap: number },
): Promise<boolean> {
  // No live child, no paid call (the INSERT below would otherwise take a first slot).
  if (args.cap <= 0) return false;
  const row = await db.$client
    .prepare(
      `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
       VALUES (?1, ?2, ?3, 1, 0, 0, 0)
       ON CONFLICT (family_id, day, feature) DO UPDATE SET calls = calls + 1
         WHERE calls < ?4
       RETURNING calls`,
    )
    .bind(args.familyId, args.weekStart, SUMMARY_WEEK_FEATURE, args.cap)
    .first();
  return row !== null;
}

/** Gives a slot back when no provider was called (the budget was spent, the key is missing). */
export async function returnWeekSlot(
  db: Db,
  args: { familyId: string; weekStart: string },
): Promise<void> {
  await db.$client
    .prepare(
      `UPDATE ai_usage SET calls = MAX(0, calls - 1)
       WHERE family_id = ?1 AND day = ?2 AND feature = ?3`,
    )
    .bind(args.familyId, args.weekStart, SUMMARY_WEEK_FEATURE)
    .run();
}
