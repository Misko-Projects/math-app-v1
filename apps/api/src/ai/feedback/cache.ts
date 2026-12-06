import { and, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { aiCache } from '../../db/schema';
import { sha256Hex } from '../../lib/crypto';
import { canonicalJson } from '../canonical';
import type { FeedbackProviderInput } from './request';

// Feedback results cached for 30 days in `ai_cache` (07 §2, 08 §8): identical mistakes cost
// nothing the second time. The key hashes the whole whitelisted provider input (07 §2's skill,
// item, params, response, attempt, mode and age band, and every other field the prompt carries);
// it holds no family, child or device id. The value is the validated output only.

export const FEEDBACK_CACHE_MS = 30 * 24 * 60 * 60 * 1000;
const FEATURE = 'feedback';

export async function feedbackCacheKey(input: FeedbackProviderInput): Promise<string> {
  // Every field the provider sees is in the key, so no request can seed a reply that a request
  // with different misconceptions, pattern or skill name is then served. The bank's order is not
  // meaning, so it is sorted.
  const material = canonicalJson({ v: 2, ...input, phraseBank: [...input.phraseBank].sort() });
  return `feedback:${await sha256Hex(material)}`;
}

export async function readFeedbackCache(db: Db, key: string, now: number): Promise<unknown> {
  const [row] = await db
    .select({ valueJson: aiCache.valueJson })
    .from(aiCache)
    .where(
      and(
        eq(aiCache.keyHash, key),
        eq(aiCache.feature, FEATURE),
        gt(aiCache.createdAt, now - FEEDBACK_CACHE_MS),
      ),
    )
    .limit(1);
  if (!row) return null;
  try {
    return JSON.parse(row.valueJson) as unknown;
  } catch {
    return null;
  }
}

/** Stores a validated output and deletes this feature's expired rows (08 §8 retention). */
export async function writeFeedbackCache(
  db: Db,
  key: string,
  value: unknown,
  now: number,
): Promise<void> {
  await db.batch([
    db
      .delete(aiCache)
      .where(and(eq(aiCache.feature, FEATURE), lt(aiCache.createdAt, now - FEEDBACK_CACHE_MS))),
    db
      .insert(aiCache)
      .values({ keyHash: key, feature: FEATURE, valueJson: JSON.stringify(value), createdAt: now })
      .onConflictDoUpdate({
        target: aiCache.keyHash,
        set: { valueJson: JSON.stringify(value), createdAt: now },
      }),
  ]);
}
