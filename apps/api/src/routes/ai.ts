import {
  type AiFeedbackRequest,
  type AiFeedbackResponse,
  aiConsentRequestSchema,
  aiFeedbackOutputSchema,
  aiFeedbackRequestSchema,
  type FamilySettings,
  familySettingsSchema,
  type OkResponse,
} from '@number-island/shared';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { countCacheHit } from '../ai/budget';
import { readAiConsent, writeAiConsent } from '../ai/consent';
import { feedbackCacheKey, readFeedbackCache, writeFeedbackCache } from '../ai/feedback/cache';
import { carriesPersonalData, familyPersonalData } from '../ai/feedback/personal';
import { FEEDBACK_MAX_TOKENS, FEEDBACK_SYSTEM_PROMPT } from '../ai/feedback/prompt';
import { buildFeedbackInput } from '../ai/feedback/request';
import { validateFeedback } from '../ai/feedback/validate';
import { contentGate } from '../ai/feedback/vocabulary';
import { aiGuard } from '../ai/guard';
import { requireDevice, requireParent } from '../auth/middleware';
import type { Db } from '../db/client';
import { settings } from '../db/schema';
import type { AppBindings, Env } from '../env';
import { jsonBody, KB, limitBody, requireJsonContentType } from '../lib/http';

// POST /ai/feedback (07 §2): an optional AI hint after a wrong attempt. Every kind of failure —
// the family's switch off, no key, the budget, a provider error, a timeout, a rejected reply —
// answers 200 { feedback: null }, and the child hears the deterministic line. Neither the body,
// nor the reply, nor any provider error text is logged or returned.

/** Covers the 07 §2 input at its schema caps (300 phrase ids, 32 library entries). */
const MAX_BODY = 64 * KB;

/**
 * The family's AI switches: the synced family settings document (08 §4). Before the first sync,
 * or for a document that does not parse, every AI switch is off (07 §8.6).
 */
async function familyAi(
  db: Db,
  familyId: string,
): Promise<Pick<FamilySettings, 'ai.feedback' | 'ai.feedbackMode'>> {
  const [row] = await db
    .select({ valueJson: settings.valueJson })
    .from(settings)
    .where(and(eq(settings.familyId, familyId), eq(settings.key, 'family')))
    .limit(1);
  if (row) {
    try {
      const parsed = familySettingsSchema.safeParse(JSON.parse(row.valueJson));
      if (parsed.success) return parsed.data;
    } catch {
      // fall through to "off"
    }
  }
  return { 'ai.feedback': false, 'ai.feedbackMode': 'phrases' };
}

const NONE: AiFeedbackResponse = { feedback: null };

export const aiRoutes = new Hono<AppBindings>();

/** POST /ai/consent: the parent's AI consent (07 §8.6). Parent session only; devices cannot. */
aiRoutes.post(
  '/ai/consent',
  requireJsonContentType,
  limitBody(1 * KB),
  requireParent,
  jsonBody(aiConsentRequestSchema),
  async (c) => {
    await writeAiConsent(c.get('db'), c.get('familyId'), c.req.valid('json'), c.get('now'));
    const res: OkResponse = { ok: true };
    return c.json(res);
  },
);

aiRoutes.post(
  '/ai/feedback',
  requireJsonContentType,
  limitBody(MAX_BODY),
  requireDevice,
  jsonBody(aiFeedbackRequestSchema),
  async (c) => {
    try {
      return c.json(await feedback(c.get('db'), c.env, c.get('familyId'), c.req.valid('json')));
    } catch {
      // A storage error is still only "no AI line this time".
      console.warn('ai feedback: internal');
      return c.json(NONE);
    }
  },
);

async function feedback(
  db: Db,
  env: Env,
  familyId: string,
  body: AiFeedbackRequest,
): Promise<AiFeedbackResponse> {
  // Both switches: the parent's server-side consent, and the synced family switch (either one
  // off stops the feature at once). A device alone can turn the family switch on, not consent.
  const [family, consent] = await Promise.all([
    familyAi(db, familyId),
    readAiConsent(db, familyId),
  ]);
  const enabled = family['ai.feedback'] && consent.feedback;
  if (!enabled) return NONE;

  const built = buildFeedbackInput(body, family['ai.feedbackMode']);
  if (!built) return NONE;
  // Only the content's own ids and words, with the server's skill and misconception names.
  const gated = contentGate(built);
  if (!gated.ok) {
    console.warn(`ai feedback: refused (content ${gated.reason})`);
    return NONE;
  }
  const input = gated.value;
  // Then the family's own ids, a child's birth year, a name that is not a content word, and the
  // shapes that identify anyone (an email, a phone number, a link) never reach a provider.
  if (carriesPersonalData(input, await familyPersonalData(db, familyId))) {
    console.warn('ai feedback: refused (personal data)');
    return NONE;
  }

  const key = await feedbackCacheKey(input);
  const now = Date.now();
  const cached = await readFeedbackCache(db, key, now);
  if (cached !== null) {
    const check = validateFeedback(cached, input);
    if (check.ok) {
      await countCacheHit(db, { familyId, feature: 'feedback.cache', now });
      return { feedback: check.value };
    }
  }

  const result = await aiGuard(
    { db, env, familyId },
    {
      feature: 'feedback',
      enabled,
      inputChars: FEEDBACK_SYSTEM_PROMPT.length + JSON.stringify(input).length,
      maxTokens: FEEDBACK_MAX_TOKENS,
      run: (provider, signal) =>
        provider.generateJson({
          system: FEEDBACK_SYSTEM_PROMPT,
          input,
          // The same Zod schema generates the provider's JSON schema and validates the reply.
          schema: aiFeedbackOutputSchema,
          schemaName: 'feedback',
          maxTokens: FEEDBACK_MAX_TOKENS,
          effort: 'low',
          signal,
        }),
    },
  );
  if (!result.ok) return NONE;

  const check = validateFeedback(result.value, input);
  if (!check.ok) {
    console.warn(`ai feedback: rejected (${check.reason})`);
    return NONE;
  }
  await writeFeedbackCache(db, key, check.value, now);
  return { feedback: check.value };
}
