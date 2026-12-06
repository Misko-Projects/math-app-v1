import { and, eq, gt } from 'drizzle-orm';
import type { Db } from '../db/client';
import { aiCache } from '../db/schema';

// "Primary model unavailable" memory for the model-availability fallback (07 §1): one hour, in
// memory (this isolate) plus a row in `ai_cache`, so every isolate and /api/health agree.
// `ai_usage` has no notes column, so the row lives in `ai_cache` (feature `model-status`).

export const MODEL_UNAVAILABLE_MS = 60 * 60 * 1000;

export interface ModelStatus {
  isUnavailable(model: string): Promise<boolean>;
  markUnavailable(model: string): Promise<void>;
}

const memory = new Map<string, number>(); // model → unavailable until (ms epoch)

function rowKey(model: string): string {
  return `model-status:${model}`;
}

/** Clears the in-memory part (tests). */
export function resetModelStatusMemory(): void {
  memory.clear();
}

export function modelStatus(db: Db, now: () => number = Date.now): ModelStatus {
  return {
    async isUnavailable(model) {
      const t = now();
      const until = memory.get(model);
      if (until !== undefined) {
        if (until > t) return true;
        memory.delete(model);
      }
      const [row] = await db
        .select({ createdAt: aiCache.createdAt })
        .from(aiCache)
        .where(
          and(eq(aiCache.keyHash, rowKey(model)), gt(aiCache.createdAt, t - MODEL_UNAVAILABLE_MS)),
        )
        .limit(1);
      if (!row) return false;
      memory.set(model, row.createdAt + MODEL_UNAVAILABLE_MS);
      return true;
    },
    async markUnavailable(model) {
      const t = now();
      memory.set(model, t + MODEL_UNAVAILABLE_MS);
      await db
        .insert(aiCache)
        .values({
          keyHash: rowKey(model),
          feature: 'model-status',
          valueJson: '{"unavailable":true}',
          createdAt: t,
        })
        .onConflictDoUpdate({ target: aiCache.keyHash, set: { createdAt: t } });
    },
  };
}

/** The model a feature calls now: the fallback while the primary is remembered as unavailable. */
export async function effectiveModel(
  status: ModelStatus,
  model: string,
  fallbackModel: string | null,
): Promise<string> {
  if (fallbackModel !== null && (await status.isUnavailable(model))) return fallbackModel;
  return model;
}
