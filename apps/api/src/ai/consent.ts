import { type AiConsent, type AiConsentRequest, aiConsentSchema } from '@number-island/shared';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { settings } from '../db/schema';

// The parent's AI consent (07 §8.6; 08 §8 "All AI and sharing settings are parent-only"). The
// synced family document is written by any paired device, so it alone cannot authorize a
// provider call. This row is written only by `POST /api/ai/consent` behind a parent session. Its
// key is not a settings-document key, so `/sync` can neither push nor pull it, and backups do
// not carry it (a restored family consents again).

export const AI_CONSENT_KEY = 'server:ai-consent';

const NONE: AiConsent = { feedback: false, parentSummary: false, avatarPhoto: false };

/** The family's consent; every feature off when none was given or the row does not parse. */
export async function readAiConsent(db: Db, familyId: string): Promise<AiConsent> {
  const [row] = await db
    .select({ valueJson: settings.valueJson })
    .from(settings)
    .where(and(eq(settings.familyId, familyId), eq(settings.key, AI_CONSENT_KEY)))
    .limit(1);
  if (!row) return NONE;
  try {
    const parsed = aiConsentSchema.safeParse(JSON.parse(row.valueJson));
    return parsed.success ? parsed.data : NONE;
  } catch {
    return NONE;
  }
}

/** Merges `change` into the stored consent (07 §8.6). */
export async function writeAiConsent(
  db: Db,
  familyId: string,
  change: AiConsentRequest,
  now: number,
): Promise<void> {
  // A merge: a feature the request leaves out keeps its stored value.
  const consent: AiConsent = { ...(await readAiConsent(db, familyId)), ...change };
  const valueJson = JSON.stringify(consent);
  await db
    .insert(settings)
    .values({ familyId, key: AI_CONSENT_KEY, valueJson, updatedAt: now })
    .onConflictDoUpdate({
      target: [settings.familyId, settings.key],
      set: { valueJson, updatedAt: now },
    });
}
