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
  // A merge in one statement: a feature the request leaves out keeps its stored value, and two
  // parents changing different features at once both keep their change. A stored row that
  // readAiConsent would not accept (not JSON, a field that is not true or false, an extra key) is
  // replaced: it reads as all off, so the change starts from all off too.
  const fresh = JSON.stringify({ ...NONE, ...change });
  await db.$client
    .prepare(
      `INSERT INTO settings (family_id, key, value_json, updated_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (family_id, key) DO UPDATE SET
         value_json = CASE WHEN json_valid(settings.value_json) THEN
           CASE WHEN json_type(settings.value_json, '$.feedback') IN ('true', 'false')
             AND json_type(settings.value_json, '$.parentSummary') IN ('true', 'false')
             AND json_type(settings.value_json, '$.avatarPhoto') IN ('true', 'false')
             AND json_remove(settings.value_json, '$.feedback', '$.parentSummary', '$.avatarPhoto') = '{}'
           THEN json_patch(settings.value_json, ?5) ELSE excluded.value_json END
         ELSE excluded.value_json END,
         updated_at = ?4`,
    )
    .bind(familyId, AI_CONSENT_KEY, fresh, now, JSON.stringify(change))
    .run();
}
