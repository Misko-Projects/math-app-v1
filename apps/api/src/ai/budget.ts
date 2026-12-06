import type { Db } from '../db/client';
import type { Usage } from './types';

// The monthly AI budget (07 §1, `AI_MONTHLY_BUDGET_USD`) and metering into `ai_usage`.
//
// - The month is the UTC calendar month; `ai_usage.day` is the UTC date (YYYY-MM-DD).
// - The cap covers the whole deployment (every family's rows): the key owner pays for all of them.
// - Before a call, `reserve` books the call's worst-case cost in ONE statement that also checks the
//   cap, so concurrent requests cannot pass it together (D1 runs statements one at a time).
//   `settle` then replaces the reserve with what the provider billed.

export interface Reservation {
  familyId: string;
  day: string;
  feature: string;
  micros: number;
}

export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * Books `micros` against the month of `now` if the month's total stays within `capMicros`.
 * Returns null (nothing booked) when it would not.
 */
export async function reserve(
  db: Db,
  args: { familyId: string; feature: string; micros: number; capMicros: number; now: number },
): Promise<Reservation | null> {
  const day = utcDay(args.now);
  const month = day.slice(0, 7);
  const row = await db.$client
    .prepare(
      `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
       SELECT ?1, ?2, ?3, 0, 0, 0, ?4
       WHERE (SELECT COALESCE(SUM(est_cost_micros), 0) FROM ai_usage WHERE substr(day, 1, 7) = ?5)
             + ?4 <= ?6
       ON CONFLICT (family_id, day, feature)
         DO UPDATE SET est_cost_micros = est_cost_micros + excluded.est_cost_micros
       RETURNING est_cost_micros`,
    )
    .bind(args.familyId, day, args.feature, args.micros, month, args.capMicros)
    .first();
  if (!row) return null;
  return { familyId: args.familyId, day, feature: args.feature, micros: args.micros };
}

/**
 * Replaces a reservation with the billed usage (or keeps it whole when `keepReserve`, for a call
 * that may have been billed without telling us, such as a timeout). Counts one provider call.
 * `meterFeature` is where the billed call is recorded (e.g. `feedback.fallback`).
 */
export async function settle(
  db: Db,
  reservation: Reservation,
  outcome: { usage: Usage | null; keepReserve: boolean; meterFeature: string },
): Promise<void> {
  const billed = outcome.keepReserve ? reservation.micros : (outcome.usage?.costMicros ?? 0);
  const input = outcome.usage?.inputTokens ?? 0;
  const output = outcome.usage?.outputTokens ?? 0;
  const release = db.$client
    .prepare(
      `UPDATE ai_usage SET est_cost_micros = MAX(0, est_cost_micros - ?4)
       WHERE family_id = ?1 AND day = ?2 AND feature = ?3`,
    )
    .bind(reservation.familyId, reservation.day, reservation.feature, reservation.micros);
  const record = db.$client
    .prepare(
      `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
       VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6)
       ON CONFLICT (family_id, day, feature) DO UPDATE SET
         calls = calls + 1,
         input_units = input_units + excluded.input_units,
         output_units = output_units + excluded.output_units,
         est_cost_micros = est_cost_micros + excluded.est_cost_micros`,
    )
    .bind(reservation.familyId, reservation.day, outcome.meterFeature, input, output, billed);
  await db.$client.batch([release, record]);
}

/** Counts a call served from the cache: no cost (07 §2 "identical mistakes cost nothing"). */
export async function countCacheHit(
  db: Db,
  args: { familyId: string; feature: string; now: number },
): Promise<void> {
  await db.$client
    .prepare(
      `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
       VALUES (?1, ?2, ?3, 1, 0, 0, 0)
       ON CONFLICT (family_id, day, feature) DO UPDATE SET calls = calls + 1`,
    )
    .bind(args.familyId, utcDay(args.now), args.feature)
    .run();
}

/** The month's total in micro-dollars (whole deployment). */
export async function monthTotalMicros(db: Db, now: number): Promise<number> {
  const row = await db.$client
    .prepare(
      'SELECT COALESCE(SUM(est_cost_micros), 0) AS total FROM ai_usage WHERE substr(day, 1, 7) = ?1',
    )
    .bind(utcDay(now).slice(0, 7))
    .first<{ total: number }>();
  return row?.total ?? 0;
}
