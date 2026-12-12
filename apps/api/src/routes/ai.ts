import {
  type AiFeedbackRequest,
  type AiFeedbackResponse,
  type AvatarFromPhotoResponse,
  aiConsentRequestSchema,
  aiFeedbackOutputSchema,
  aiFeedbackRequestSchema,
  avatarFromPhotoRequestSchema,
  avatarVisionSchema,
  type FamilySettings,
  familySettingsSchema,
  type OkResponse,
  type ParentSummaryRequest,
  type ParentSummaryResponse,
  parentSummaryRequestSchema,
  suggestionFromVision,
} from '@number-island/shared';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { isWholeJpeg } from '../ai/avatar/jpeg';
import {
  AVATAR_IMAGE_INPUT_CHARS,
  AVATAR_MAX_TOKENS,
  AVATAR_SYSTEM_PROMPT,
} from '../ai/avatar/prompt';
import { familyDay, returnTry, takeTry, triesLeft } from '../ai/avatar/tries';
import { countCacheHit } from '../ai/budget';
import { featureStatus } from '../ai/config';
import { readAiConsent, writeAiConsent } from '../ai/consent';
import {
  feedbackCacheKey,
  readAiCache,
  readFeedbackCache,
  writeAiCache,
  writeFeedbackCache,
} from '../ai/feedback/cache';
import { carriesPersonalData, familyPersonalData } from '../ai/feedback/personal';
import { FEEDBACK_MAX_TOKENS, FEEDBACK_SYSTEM_PROMPT } from '../ai/feedback/prompt';
import { buildFeedbackInput } from '../ai/feedback/request';
import { validateFeedback } from '../ai/feedback/validate';
import { contentGate } from '../ai/feedback/vocabulary';
import { aiGuard } from '../ai/guard';
import {
  liveChildren,
  returnWeekSlot,
  SUMMARY_CACHE_FEATURE,
  summaryCacheKey,
  takeWeekSlot,
} from '../ai/summary/cap';
import { buildSummaryInput } from '../ai/summary/input';
import { SUMMARY_MAX_TOKENS, SUMMARY_SYSTEM_PROMPT } from '../ai/summary/prompt';
import { summaryOutputSchema, validateSummary } from '../ai/summary/validate';
import { AiCallError } from '../ai/types';
import { requireDevice, requireParent } from '../auth/middleware';
import type { Db } from '../db/client';
import { settings } from '../db/schema';
import type { AppBindings, Env } from '../env';
import { ApiError } from '../lib/errors';
import { jsonBody, KB, limitBody, MB, requireJsonContentType } from '../lib/http';
import { AI_FEEDBACK_DEVICE_LIMITS, hitRateLimit } from '../lib/rate-limit';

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
): Promise<
  Pick<
    FamilySettings,
    'ai.feedback' | 'ai.feedbackMode' | 'ai.parentSummary' | 'ai.avatarPhoto' | 'timezone'
  >
> {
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
  return {
    'ai.feedback': false,
    'ai.feedbackMode': 'phrases',
    'ai.parentSummary': false,
    'ai.avatarPhoto': false,
    timezone: 'UTC',
  };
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
      return c.json(
        await feedback(
          c.get('db'),
          c.env,
          c.get('familyId'),
          c.get('deviceId'),
          c.req.valid('json'),
        ),
      );
    } catch (error) {
      // The device's own limit answers 429 (08 §3); the tablet plays its deterministic line.
      if (error instanceof ApiError && error.code === 'rate_limited') throw error;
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
  deviceId: string,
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

  // Only a call that would reach a provider counts against the device's limits: none while the
  // feature has no key or a bad configuration. A limited call stops here, before the budget
  // reservation, so it spends nothing.
  if (!featureStatus(env, 'feedback').ok) return NONE;
  for (const rule of AI_FEEDBACK_DEVICE_LIMITS) await hitRateLimit(db, rule, deviceId, now);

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

// POST /ai/parent-summary (07 §5): AI rewrites a week's summary for the parent. Parent session
// only. Every kind of failure answers 200 { summary: null } and the parent reads the template the
// tablet made from the same numbers. Neither the body, nor the reply, nor any provider error text
// is logged or returned.

const NO_SUMMARY: ParentSummaryResponse = { summary: null };

aiRoutes.post(
  '/ai/parent-summary',
  requireJsonContentType,
  limitBody(16 * KB),
  requireParent,
  jsonBody(parentSummaryRequestSchema),
  async (c) => {
    try {
      return c.json(
        await parentSummary(
          c.get('db'),
          c.env,
          c.get('familyId'),
          c.req.valid('json'),
          c.get('now'),
        ),
      );
    } catch {
      console.warn('ai summary: internal');
      return c.json(NO_SUMMARY);
    }
  },
);

async function parentSummary(
  db: Db,
  env: Env,
  familyId: string,
  body: ParentSummaryRequest,
  now: number,
): Promise<ParentSummaryResponse> {
  // Both switches: the parent's server-side consent and the synced family switch.
  const [family, consent] = await Promise.all([
    familyAi(db, familyId),
    readAiConsent(db, familyId),
  ]);
  const enabled = family['ai.parentSummary'] && consent.parentSummary;
  if (!enabled) return NO_SUMMARY;

  const built = buildSummaryInput(body, now);
  if (!built.ok) {
    console.warn(`ai summary: refused (${built.reason})`);
    return NO_SUMMARY;
  }
  const input = built.value;
  // A week without play has nothing for AI to rewrite.
  if (input.minutesPlayed === 0) return NO_SUMMARY;
  const personal = await familyPersonalData(db, familyId);

  const key = await summaryCacheKey(input);
  const cached = await readAiCache(db, SUMMARY_CACHE_FEATURE, key, now);
  if (cached !== null) {
    const check = validateSummary(cached, input, personal);
    if (check.ok) {
      await countCacheHit(db, { familyId, feature: 'summary.cache', now });
      return { summary: check.value };
    }
  }

  const slot = { familyId, weekStart: body.weekStart };
  if (!(await takeWeekSlot(db, { ...slot, cap: await liveChildren(db, familyId) }))) {
    console.warn('ai summary: refused (weekly cap)');
    return NO_SUMMARY;
  }
  const result = await aiGuard(
    { db, env, familyId },
    {
      feature: 'summary',
      enabled,
      inputChars: SUMMARY_SYSTEM_PROMPT.length + JSON.stringify(input).length,
      maxTokens: SUMMARY_MAX_TOKENS,
      run: (provider, signal) =>
        provider.generateJson({
          system: SUMMARY_SYSTEM_PROMPT,
          input,
          // The same Zod schema generates the provider's JSON schema and validates the reply.
          schema: summaryOutputSchema,
          schemaName: 'parent_summary',
          maxTokens: SUMMARY_MAX_TOKENS,
          effort: 'low',
          signal,
        }),
    },
  );
  if (!result.ok) {
    // No provider was called: the week's slot is given back.
    if (
      result.reason === 'unavailable' ||
      result.reason === 'budget' ||
      result.reason === 'disabled'
    )
      await returnWeekSlot(db, slot);
    return NO_SUMMARY;
  }
  const check = validateSummary(result.value, input, personal);
  if (!check.ok) {
    console.warn(`ai summary: rejected (${check.reason})`);
    return NO_SUMMARY;
  }
  await writeAiCache(db, SUMMARY_CACHE_FEATURE, key, check.value, now);
  return { summary: check.value };
}

// POST /ai/avatar-from-photo (07 §4, #24): a look for the character creator from a photo. Parent
// session only, both switches on, a try left today. The photo is decoded in memory, handed to the
// vision provider once and dropped: it is never cached, stored, metered or logged, and every log
// line here is a fixed word. Every failure after the checks answers 200 { suggestion: null }.

/** 07 §4: a body over 2 MB is refused before it is read (the base64 cap plus the JSON around it). */
const PHOTO_MAX_BODY = 2 * MB;

function decodeBase64(data: string): Uint8Array | null {
  try {
    const bin = atob(data);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

aiRoutes.post(
  '/ai/avatar-from-photo',
  requireJsonContentType,
  limitBody(PHOTO_MAX_BODY),
  requireParent,
  jsonBody(avatarFromPhotoRequestSchema),
  async (c) => {
    const db = c.get('db');
    const familyId = c.get('familyId');
    const [family, consent] = await Promise.all([
      familyAi(db, familyId),
      readAiConsent(db, familyId),
    ]);
    // Both switches: the parent's server-side consent and the synced family switch.
    if (!(family['ai.avatarPhoto'] && consent.avatarPhoto))
      throw new ApiError('forbidden', 'Making a look from a photo is turned off.');
    const image = decodeBase64(c.req.valid('json').photo.data);
    // One whole JPEG, SOI to EOI, at most 768 px a side; anything else never reaches a provider.
    if (image === null || !isWholeJpeg(image))
      throw new ApiError('validation_failed', 'photo.data: expected a JPEG image');
    try {
      return c.json(
        await avatarFromPhoto(db, c.env, familyId, image, family.timezone, c.get('now')),
      );
    } catch {
      console.warn('ai vision: internal');
      const res: AvatarFromPhotoResponse = { suggestion: null, triesLeft: 0, refused: null };
      return c.json(res);
    }
  },
);

async function avatarFromPhoto(
  db: Db,
  env: Env,
  familyId: string,
  image: Uint8Array,
  timeZone: string,
  now: number,
): Promise<AvatarFromPhotoResponse> {
  const day = familyDay(now, timeZone);
  if (!(await takeTry(db, familyId, day))) {
    console.warn('ai vision: refused (daily tries)');
    return { suggestion: null, triesLeft: 0, refused: 'tries' };
  }
  const result = await aiGuard(
    { db, env, familyId },
    {
      feature: 'vision',
      enabled: true,
      inputChars: AVATAR_SYSTEM_PROMPT.length + AVATAR_IMAGE_INPUT_CHARS,
      maxTokens: AVATAR_MAX_TOKENS,
      // The photo goes to the provider once: no second request after any failure.
      retry: false,
      run: (provider, signal) => {
        // config.ts refuses a vision provider without image support; this keeps the type honest.
        if (!provider.analyzeImage) throw new AiCallError('bad_request');
        return provider.analyzeImage({
          system: AVATAR_SYSTEM_PROMPT,
          image: { mediaType: 'image/jpeg', data: image },
          // The same Zod schema generates the provider's JSON schema and validates the reply.
          schema: avatarVisionSchema,
          schemaName: 'avatar_look',
          maxTokens: AVATAR_MAX_TOKENS,
          effort: 'low',
          signal,
        });
      },
    },
  );
  if (!result.ok) {
    // No provider was called: the try is given back.
    if (result.reason === 'unavailable' || result.reason === 'budget')
      await returnTry(db, familyId, day);
    else console.warn(`ai vision: failed (${result.reason})`);
    return { suggestion: null, triesLeft: await triesLeft(db, familyId, day), refused: null };
  }
  const suggestion = suggestionFromVision(result.value);
  if (suggestion === null) console.warn('ai vision: no look');
  return { suggestion, triesLeft: await triesLeft(db, familyId, day), refused: null };
}
