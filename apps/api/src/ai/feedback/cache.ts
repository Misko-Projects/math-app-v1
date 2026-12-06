import { and, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { aiCache } from '../../db/schema';
import { sha256Hex } from '../../lib/crypto';
import { canonicalJson } from '../canonical';
import type { FeedbackProviderInput } from './request';

// Feedback results cached for 30 days in `ai_cache` (07 §2, 08 §8): identical mistakes cost
// nothing the second time. The key hashes the whitelisted input only (07 §2: skill, item, params,
// response, attempt, mode, age band, plus grade, answer and phrase bank, which change what a valid
// reply is); it holds no family, child or device id. The value is the validated output only.

export const FEEDBACK_CACHE_MS = 30 * 24 * 60 * 60 * 1000;
const FEATURE = 'feedback';

export async function feedbackCacheKey(input: FeedbackProviderInput): Promise<string> {
  const material = canonicalJson({
    v: 1,
    skill: input.skill.id,
    format: input.item.format,
    tier: input.item.tier,
    prompt: input.item.promptText,
    params: input.item.params,
    correctAnswer: input.correctAnswer,
    childResponse: input.childResponse,
    attemptNo: input.attemptNo,
    mode: input.mode,
    ageBand: input.ageBand,
    grade: input.grade,
    phraseBank: [...input.phraseBank].sort(),
  });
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
