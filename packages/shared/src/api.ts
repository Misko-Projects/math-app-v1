import { z } from 'zod';
import type { PhrasePart } from './audio';
import { phrasePartSchema } from './audio';
import type { AvatarSuggestion } from './avatar';
import { avatarSuggestionSchema } from './avatar';
import type { AgeBand, Grade } from './basics';
import { ageBandSchema, gradeSchema } from './basics';
import type { AnyEventEnvelope } from './events';
import { anyEventEnvelopeSchema, inboundEventEnvelopeSchema } from './events';
import type { ChildId, DeviceId, EventId, FamilyId, MisconceptionId, SkillId } from './ids';
import {
  childIdSchema,
  deviceIdSchema,
  eventIdSchema,
  familyIdSchema,
  misconceptionIdSchema,
  skillIdSchema,
} from './ids';
import { assertType, type Equals } from './internal/type-assert';
import type { ItemFormat, NarrationKey, Tier } from './items';
import { itemFormatSchema, narrationKeySchema, tierSchema } from './items';
import type { ChildProfile } from './profiles';
import { childProfileSchema } from './profiles';
import type { SettingsDocument } from './settings';
import { settingsDocumentSchema } from './settings';

// 02 §5.7 / 08 §2 API DTOs: every request and response body. Shapes only; behaviour lives in apps/api.

const tsSchema = z.number().int().nonnegative();
const unitIntervalSchema = z.number().min(0).max(1);

// ---------- common ----------

/** Stable error codes (08 §2: `{ error: { code, message } }`, never a stack trace). */
export type ApiErrorCode =
  | 'bad_request'
  | 'validation_failed'
  | 'unsupported_media_type' // mutating routes require application/json (08 §3)
  | 'payload_too_large'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'setup_closed'
  | 'invalid_credentials'
  | 'invalid_pin'
  | 'pair_code_invalid'
  | 'pair_code_expired'
  | 'device_revoked'
  | 'unknown_family'
  | 'internal';
export const API_ERROR_CODES = [
  'bad_request',
  'validation_failed',
  'unsupported_media_type',
  'payload_too_large',
  'unauthorized',
  'forbidden',
  'not_found',
  'conflict',
  'rate_limited',
  'setup_closed',
  'invalid_credentials',
  'invalid_pin',
  'pair_code_invalid',
  'pair_code_expired',
  'device_revoked',
  'unknown_family',
  'internal',
] as const;
export const apiErrorCodeSchema = z.enum(API_ERROR_CODES);
assertType<Equals<z.infer<typeof apiErrorCodeSchema>, ApiErrorCode>>(true);

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string };
}
export const apiErrorBodySchema = z.object({
  error: z.object({ code: apiErrorCodeSchema, message: z.string() }),
});
assertType<Equals<z.infer<typeof apiErrorBodySchema>, ApiErrorBody>>(true);

/** Body of routes whose only result is success. */
export interface OkResponse {
  ok: true;
}
export const okResponseSchema = z.object({ ok: z.literal(true) });
assertType<Equals<z.infer<typeof okResponseSchema>, OkResponse>>(true);

/** 32 random bytes, base64url without padding (08 §3). */
export const DEVICE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const deviceTokenSchema = z.string().regex(DEVICE_TOKEN_PATTERN, 'expected a device token');
export const passphraseSchema = z.string().min(10).max(256); // 08 §3: ≥ 10 chars
export const pinSchema = z.string().regex(/^\d{4,6}$/, 'expected a 4–6 digit PIN');
export const pairCodeSchema = z.string().regex(/^\d{6}$/, 'expected a 6-digit code');
const deviceNameSchema = z.string().min(1).max(60);

/** A single lowercase DNS label below the configured base (08 §1). The base has no label. */
export const familyAddressNameSchema = z
  .string()
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)
  .refine((name) => !['www', 'api', 'admin'].includes(name), 'reserved address name');

// ---------- GET /health ----------

export interface HealthResponse {
  ok: boolean;
  /** When true, show the current origin to a parent joining another device. */
  familyAddressing?: boolean;
  version: string;
  contentVersion: string;
  ai: { feedback: boolean; vision: boolean; summary: boolean }; // which features are available
  /**
   * The model each available feature calls now (07 §1): the fallback model while the primary is
   * remembered as unavailable; null when the feature is unavailable. Optional for older servers.
   */
  aiModels?: { feedback: string | null; vision: string | null; summary: string | null };
  /**
   * The deployment's monthly AI cap (`AI_MONTHLY_BUDGET_USD`) and whether any of it is left this
   * UTC month, for the parent's Settings. Never the amount spent. Optional for older servers.
   */
  aiBudget?: { monthlyUsd: number; left: boolean };
}
const healthModelSchema = z.string().max(100).nullable();
export const healthResponseSchema = z.object({
  ok: z.boolean(),
  familyAddressing: z.boolean().optional(),
  version: z.string(),
  contentVersion: z.string(),
  ai: z.object({ feedback: z.boolean(), vision: z.boolean(), summary: z.boolean() }),
  aiModels: z
    .object({ feedback: healthModelSchema, vision: healthModelSchema, summary: healthModelSchema })
    .optional(),
  aiBudget: z.object({ monthlyUsd: z.number().nonnegative(), left: z.boolean() }).optional(),
});
assertType<Equals<z.infer<typeof healthResponseSchema>, HealthResponse>>(true);

// ---------- POST /setup ----------

export interface SetupRequest {
  familyName: string;
  passphrase: string;
  pin: string;
  deviceName: string; // the first device, paired by setup
}
export const setupRequestSchema = z.object({
  familyName: z.string().min(1).max(60),
  passphrase: passphraseSchema,
  pin: pinSchema,
  deviceName: deviceNameSchema,
});
assertType<Equals<z.infer<typeof setupRequestSchema>, SetupRequest>>(true);

/** Plus the parent session cookie (Set-Cookie). */
export interface SetupResponse {
  familyId: FamilyId;
  deviceId: DeviceId;
  deviceToken: string;
}
export const setupResponseSchema = z.object({
  familyId: familyIdSchema,
  deviceId: deviceIdSchema,
  deviceToken: deviceTokenSchema,
});
assertType<Equals<z.infer<typeof setupResponseSchema>, SetupResponse>>(true);

// ---------- POST /auth/login, POST /auth/logout, POST /auth/pin ----------

export interface LoginRequest {
  passphrase: string;
}
export const loginRequestSchema = z.object({ passphrase: passphraseSchema });
assertType<Equals<z.infer<typeof loginRequestSchema>, LoginRequest>>(true);

/** A parent session (cookie set by the response). `expiresAt` in ms epoch. */
export interface ParentSessionResponse {
  expiresAt: number;
}
export const parentSessionResponseSchema = z.object({ expiresAt: tsSchema });
assertType<Equals<z.infer<typeof parentSessionResponseSchema>, ParentSessionResponse>>(true);

export interface PinRequest {
  pin: string;
}
export const pinRequestSchema = z.object({ pin: pinSchema });
assertType<Equals<z.infer<typeof pinRequestSchema>, PinRequest>>(true);

// ---------- devices ----------

export interface PairStartResponse {
  code: string; // 6 digits
  expiresAt: number; // +10 min
}
export const pairStartResponseSchema = z.object({ code: pairCodeSchema, expiresAt: tsSchema });
assertType<Equals<z.infer<typeof pairStartResponseSchema>, PairStartResponse>>(true);

export interface PairCompleteRequest {
  code: string;
  deviceName: string;
}
export const pairCompleteRequestSchema = z.object({
  code: pairCodeSchema,
  deviceName: deviceNameSchema,
});
assertType<Equals<z.infer<typeof pairCompleteRequestSchema>, PairCompleteRequest>>(true);

export interface PairCompleteResponse {
  deviceId: DeviceId;
  deviceToken: string;
  familyId: FamilyId;
}
export const pairCompleteResponseSchema = z.object({
  deviceId: deviceIdSchema,
  deviceToken: deviceTokenSchema,
  familyId: familyIdSchema,
});
assertType<Equals<z.infer<typeof pairCompleteResponseSchema>, PairCompleteResponse>>(true);

export interface DeviceInfo {
  id: DeviceId;
  name: string;
  createdAt: number;
  lastSeenAt: number | null;
  revokedAt: number | null;
}
export const deviceInfoSchema = z.object({
  id: deviceIdSchema,
  name: z.string(),
  createdAt: tsSchema,
  lastSeenAt: tsSchema.nullable(),
  revokedAt: tsSchema.nullable(),
});
assertType<Equals<z.infer<typeof deviceInfoSchema>, DeviceInfo>>(true);

export interface DevicesListResponse {
  devices: DeviceInfo[];
}
export const devicesListResponseSchema = z.object({ devices: z.array(deviceInfoSchema) });
assertType<Equals<z.infer<typeof devicesListResponseSchema>, DevicesListResponse>>(true);

export interface DeviceIdParams {
  id: DeviceId;
}
export const deviceIdParamsSchema = z.object({ id: deviceIdSchema });
assertType<Equals<z.infer<typeof deviceIdParamsSchema>, DeviceIdParams>>(true);

// ---------- POST /sync (08 §4) ----------

export const SYNC_MAX_PUSH_EVENTS = 500;
export const SYNC_MAX_PULL_EVENTS = 1000;

export interface SyncRequest {
  cursor: string | null;
  events: AnyEventEnvelope[]; // ≤ 500 per call; client loops
  settings: SettingsDocument[];
  profiles: ChildProfile[]; // with updatedAt
}
/**
 * What a correct client sends. The server parses `events` one by one (02 §5.9 S1): an event that
 * fails this schema is reported in `SyncResponse.rejected`, and the rest of the call succeeds.
 */
export const syncRequestSchema = z.object({
  cursor: z.string().min(1).nullable(),
  // 08 §4: each pushed event's payload is capped at 8 KB, measured before fields are stripped.
  events: z.array(inboundEventEnvelopeSchema).max(SYNC_MAX_PUSH_EVENTS),
  settings: z.array(settingsDocumentSchema),
  profiles: z.array(childProfileSchema),
});
assertType<Equals<z.infer<typeof syncRequestSchema>, SyncRequest>>(true);

/**
 * The server's ingress schema for `POST /sync` (02 §5.9 S1): `syncRequestSchema` with each entry
 * of `events` left raw (the array is still capped at 500). The server validates the raw entries
 * one by one with `inboundEventEnvelopeSchema` and reports failures in `SyncResponse.rejected`.
 */
export const syncRequestIngressSchema = syncRequestSchema.extend({
  events: z.array(z.unknown()).max(SYNC_MAX_PUSH_EVENTS),
});

/**
 * One pushed event the server refused (02 §5.9 S1). The server validates each pushed event on its
 * own, so one bad event never fails the whole call. A rejection is permanent: the client stops
 * re-pushing that event (it marks it as not syncable) rather than retrying it forever.
 */
export interface SyncRejection {
  id: EventId | null; // the event's id when it is a valid EventId, else null
  index: number; // position in the request's `events` array
  code: ApiErrorCode; // validation_failed | payload_too_large | unknown_family | forbidden | conflict
  message: string;
}
export const syncRejectionSchema = z.object({
  id: eventIdSchema.nullable(),
  index: z.number().int().nonnegative(),
  code: apiErrorCodeSchema,
  message: z.string(),
});
assertType<Equals<z.infer<typeof syncRejectionSchema>, SyncRejection>>(true);

/**
 * The server's stored time for a pushed event whose stored copy differs in time from the pushed
 * one (02 §5.9 S3): normally the 08 §4 clamp, which moves a `ts` more than 24 h ahead to the
 * server's receive time and keeps the device's time as `clientTs`. The pull never returns a
 * device its own events, so this echo is how the pushing device learns the server's `ts`. The
 * client replaces its local copy's `ts` and `clientTs` with these values and rebuilds its
 * projections.
 */
export interface SyncClampedEvent {
  id: EventId;
  ts: number; // the stored (server-bounded) ts that folds order by
  clientTs?: number; // the stored clientTs; absent when the stored copy has none
}
export const syncClampedEventSchema = z.object({
  id: eventIdSchema,
  ts: tsSchema,
  clientTs: tsSchema.optional(),
});
assertType<Equals<z.infer<typeof syncClampedEventSchema>, SyncClampedEvent>>(true);

export interface SyncResponse {
  accepted: EventId[]; // includes duplicates already present and a deleted child's events (not stored, 02 §5.9 S2)
  rejected: SyncRejection[]; // pushed events refused permanently, ordered by index (02 §5.9 S1); [] when none
  clamped: SyncClampedEvent[]; // accepted events stored with another ts/clientTs than pushed (02 §5.9 S3); [] when none
  events: AnyEventEnvelope[]; // events since cursor from OTHER devices, ≤ 1000, ordered by server seq
  cursor: string; // opaque (server sequence)
  more: boolean;
  settings: SettingsDocument[]; // server LWW result
  profiles: ChildProfile[]; // server LWW result
}
export const syncResponseSchema = z.object({
  accepted: z.array(eventIdSchema),
  rejected: z.array(syncRejectionSchema).max(SYNC_MAX_PUSH_EVENTS),
  clamped: z.array(syncClampedEventSchema).max(SYNC_MAX_PUSH_EVENTS),
  events: z.array(anyEventEnvelopeSchema).max(SYNC_MAX_PULL_EVENTS),
  cursor: z.string().min(1),
  more: z.boolean(),
  settings: z.array(settingsDocumentSchema),
  profiles: z.array(childProfileSchema),
});
assertType<Equals<z.infer<typeof syncResponseSchema>, SyncResponse>>(true);

// ---------- POST /ai/feedback (07 §2) ----------

/**
 * The helper character who speaks every AI line (07 §7). The one place its name is set: the
 * server's system prompt reads it, and the client should too. The owner has not confirmed it yet.
 */
export const AI_HELPER_NAME = 'Glim';

/**
 * The longest text-mode line, in characters, the helper's bubble can show at 960×600 in 16 px
 * type without making the header taller or reaching the stage's cue (07 §7). The server's system
 * prompt asks for no more and its validator refuses a longer line, so no line is paid for and then
 * dropped; the tablet drops a longer one too, as a backstop.
 */
export const AI_TEXT_MAX_CHARS = 110;

/** Built by the TaskRunner from whitelisted fields only: no names, ids or birth dates (07 §8). */
export interface AiFeedbackRequest {
  ageBand: AgeBand;
  grade: Grade;
  skill: { id: SkillId; name: string };
  item: {
    format: ItemFormat;
    tier: Tier;
    promptText: string;
    params: Record<string, number | string | boolean>;
  };
  correctAnswer: string;
  childResponse: string;
  attemptNo: number;
  matchedMisconceptions: MisconceptionId[];
  misconceptionLibrary: { id: MisconceptionId; description: string }[];
  recentPattern: { sameSkillWrongInRow: number };
  phraseBank: NarrationKey[];
}
export const aiFeedbackRequestSchema = z.object({
  ageBand: ageBandSchema,
  grade: gradeSchema,
  skill: z.object({ id: skillIdSchema, name: z.string().min(1).max(120) }),
  item: z.object({
    format: itemFormatSchema,
    tier: tierSchema,
    promptText: z.string().max(500),
    params: z
      .record(z.string(), z.union([z.number(), z.string().max(200), z.boolean()]))
      .refine((p) => Object.keys(p).length <= 32, { message: 'at most 32 params' }),
  }),
  correctAnswer: z.string().max(200),
  childResponse: z.string().max(200),
  attemptNo: z.number().int().positive(),
  matchedMisconceptions: z.array(misconceptionIdSchema).max(16),
  misconceptionLibrary: z
    .array(z.object({ id: misconceptionIdSchema, description: z.string().max(300) }))
    .max(32),
  recentPattern: z.object({ sameSkillWrongInRow: z.number().int().nonnegative() }),
  phraseBank: z.array(narrationKeySchema).max(300),
});
assertType<Equals<z.infer<typeof aiFeedbackRequestSchema>, AiFeedbackRequest>>(true);

/**
 * The validated model output (07 §2 "Output schema"). Flat with every key present so it maps to
 * provider structured outputs; the field matching `mode` carries the line.
 */
export interface AiFeedbackOutput {
  mode: 'phrases' | 'text';
  phrases: PhrasePart[];
  text: string;
  likelyMisconception: MisconceptionId | null;
  confidence: number;
  revealsAnswer: boolean;
}
export const aiFeedbackOutputSchema = z.object({
  mode: z.enum(['phrases', 'text']),
  phrases: z.array(phrasePartSchema),
  text: z.string(),
  likelyMisconception: misconceptionIdSchema.nullable(),
  confidence: unitIntervalSchema,
  revealsAnswer: z.boolean(),
});
assertType<Equals<z.infer<typeof aiFeedbackOutputSchema>, AiFeedbackOutput>>(true);

/** `null` = use the deterministic line (flag off, no key, budget, guard rejection, failure; 07 §1). */
export interface AiFeedbackResponse {
  feedback: AiFeedbackOutput | null;
}
export const aiFeedbackResponseSchema = z.object({
  feedback: aiFeedbackOutputSchema.nullable(),
});
assertType<Equals<z.infer<typeof aiFeedbackResponseSchema>, AiFeedbackResponse>>(true);

// ---------- POST /ai/consent (07 §8.6, 08 §8: AI settings are parent-only) ----------

/**
 * The parent's AI consent, kept on the server where only a parent session can write it. An AI
 * feature calls a provider only while both this consent and the synced family switch
 * (`ai.feedback` …) are on; either one off is the immediate kill switch.
 */
export interface AiConsent {
  feedback: boolean;
  parentSummary: boolean;
  avatarPhoto: boolean;
}
export const aiConsentSchema = z
  .object({ feedback: z.boolean(), parentSummary: z.boolean(), avatarPhoto: z.boolean() })
  .strict();
assertType<Equals<z.infer<typeof aiConsentSchema>, AiConsent>>(true);

/**
 * POST /ai/consent: the features to change. The server merges it into the stored consent (a
 * feature left out keeps its value), so turning one feature on or off never touches another.
 * Older builds send all three fields. At least one field. Returns `OkResponse`.
 */
export interface AiConsentRequest {
  feedback?: boolean;
  parentSummary?: boolean;
  avatarPhoto?: boolean;
}
export const aiConsentRequestSchema = z
  .object({
    feedback: z.boolean().optional(),
    parentSummary: z.boolean().optional(),
    avatarPhoto: z.boolean().optional(),
  })
  .strict()
  .refine((c) => Object.keys(c).length > 0, 'expected at least one feature');
assertType<Equals<z.infer<typeof aiConsentRequestSchema>, AiConsentRequest>>(true);

// ---------- POST /ai/avatar-from-photo (07 §4) ----------

/** 07 §4: ≤ 2 MB body. Base64 keeps the route JSON-only, as 08 §3 CSRF rules require. */
export const AVATAR_PHOTO_MAX_BASE64_CHARS = 2_000_000;

export interface AvatarFromPhotoRequest {
  photo: { mediaType: 'image/jpeg'; data: string }; // base64 JPEG, ≤ 768 px, EXIF stripped by the client
}
export const avatarFromPhotoRequestSchema = z.object({
  photo: z.object({
    mediaType: z.literal('image/jpeg'),
    data: z.base64().max(AVATAR_PHOTO_MAX_BASE64_CHARS),
  }),
});
assertType<Equals<z.infer<typeof avatarFromPhotoRequestSchema>, AvatarFromPhotoRequest>>(true);

/**
 * `suggestion: null` = no look this time; the parent can use the creator by hand. `triesLeft`: the
 * photos the family may still send today (its own time zone). `refused: 'tries'`: none was left, so
 * the photo was not looked at (#24).
 */
export interface AvatarFromPhotoResponse {
  suggestion: AvatarSuggestion | null;
  triesLeft: number;
  refused: 'tries' | null;
}
export const avatarFromPhotoResponseSchema = z.object({
  suggestion: avatarSuggestionSchema.nullable(),
  triesLeft: z.number().int().min(0),
  refused: z.literal('tries').nullable(),
});
assertType<Equals<z.infer<typeof avatarFromPhotoResponseSchema>, AvatarFromPhotoResponse>>(true);

// ---------- POST /ai/parent-summary (07 §5) ----------

/**
 * A week of one child's play, as numbers and content ids only (07 §5). No name, no id of a child,
 * device or family, and no text: the server takes every skill name and misconception description
 * from its own content table by id. The schema is strict, so a request carrying names or any other
 * field is refused.
 */
export interface ParentSummaryRequest {
  ageBand: AgeBand;
  grade: Grade;
  weekStart: string; // ISO date, a Monday in the family's time zone; the week summarised
  skillsMastered: SkillId[];
  skillsInProgress: SkillId[];
  upcomingSkills: SkillId[];
  misconceptions: { id: MisconceptionId; count: number }[];
  minutes: number;
  accuracyBand: 'low' | 'medium' | 'high';
  mathDensity: number; // 0..1 share of session time spent on math (05 §8)
}
export const parentSummaryRequestSchema = z
  .object({
    ageBand: ageBandSchema,
    grade: gradeSchema,
    weekStart: z.iso.date(),
    skillsMastered: z.array(skillIdSchema).max(100),
    skillsInProgress: z.array(skillIdSchema).max(100),
    upcomingSkills: z.array(skillIdSchema).max(100),
    misconceptions: z
      .array(
        z
          .object({ id: misconceptionIdSchema, count: z.number().int().positive().max(500) })
          .strict(),
      )
      .max(32),
    minutes: z.number().nonnegative().max(1440), // 24 hours in a week at most, so never a year
    accuracyBand: z.enum(['low', 'medium', 'high']),
    mathDensity: unitIntervalSchema,
  })
  .strict();
assertType<Equals<z.infer<typeof parentSummaryRequestSchema>, ParentSummaryRequest>>(true);

/** 07 §5 output (also produced by the deterministic template without AI). */
export interface ParentSummary {
  headline: string;
  highlights: [string, string, string];
  watchFor: string[]; // ≤ 2
  tryAtHome: [string, string]; // short offline activities tied to current skills
}
export const parentSummarySchema = z.object({
  headline: z.string().min(1),
  highlights: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
  watchFor: z.array(z.string().min(1)).max(2),
  tryAtHome: z.tuple([z.string().min(1), z.string().min(1)]),
});
assertType<Equals<z.infer<typeof parentSummarySchema>, ParentSummary>>(true);

/** `null` = the client renders the deterministic template from the same stats. */
export interface ParentSummaryResponse {
  summary: ParentSummary | null;
}
export const parentSummaryResponseSchema = z.object({ summary: parentSummarySchema.nullable() });
assertType<Equals<z.infer<typeof parentSummaryResponseSchema>, ParentSummaryResponse>>(true);

// ---------- GET /export, POST /import (02 §4.4: events + settings + profiles) ----------

export const BACKUP_FORMAT = 'number-island-backup';

export interface BackupFile {
  format: 'number-island-backup';
  formatVersion: 1;
  exportedAt: number;
  familyId: FamilyId;
  events: AnyEventEnvelope[];
  settings: SettingsDocument[];
  profiles: ChildProfile[];
}
export const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.literal(1),
  exportedAt: tsSchema,
  familyId: familyIdSchema,
  events: z.array(inboundEventEnvelopeSchema), // POST /import is inbound too: same 8 KB cap
  settings: z.array(settingsDocumentSchema),
  profiles: z.array(childProfileSchema),
});
assertType<Equals<z.infer<typeof backupFileSchema>, BackupFile>>(true);

export interface ImportResponse {
  imported: { events: number; settings: number; profiles: number };
}
export const importResponseSchema = z.object({
  imported: z.object({
    events: z.number().int().nonnegative(),
    settings: z.number().int().nonnegative(),
    profiles: z.number().int().nonnegative(),
  }),
});
assertType<Equals<z.infer<typeof importResponseSchema>, ImportResponse>>(true);

// ---------- DELETE /children/:id ----------

export interface ChildIdParams {
  id: ChildId;
}
export const childIdParamsSchema = z.object({ id: childIdSchema });
assertType<Equals<z.infer<typeof childIdParamsSchema>, ChildIdParams>>(true);

// ---------- route table (08 §2; contract tests, 08 §9) ----------

export type ApiMethod = 'GET' | 'POST' | 'DELETE';
/** 08 §2 auth column: `setup` = none, only while no family exists; `pair-code` = none + code. */
export type ApiAuth = 'none' | 'setup' | 'pair-code' | 'parent' | 'device';

export interface ApiRouteDef {
  method: ApiMethod;
  path: `/api/${string}`; // Hono path syntax (`:id`)
  auth: ApiAuth;
  params?: z.ZodType;
  request?: z.ZodType;
  response: z.ZodType;
}

export const apiRoutes = {
  health: { method: 'GET', path: '/api/health', auth: 'none', response: healthResponseSchema },
  setup: {
    method: 'POST',
    path: '/api/setup',
    auth: 'setup',
    request: setupRequestSchema,
    response: setupResponseSchema,
  },
  login: {
    method: 'POST',
    path: '/api/auth/login',
    auth: 'none',
    request: loginRequestSchema,
    response: parentSessionResponseSchema,
  },
  logout: { method: 'POST', path: '/api/auth/logout', auth: 'parent', response: okResponseSchema },
  pin: {
    method: 'POST',
    path: '/api/auth/pin',
    auth: 'device',
    request: pinRequestSchema,
    response: parentSessionResponseSchema,
  },
  pairStart: {
    method: 'POST',
    path: '/api/devices/pair/start',
    auth: 'parent',
    response: pairStartResponseSchema,
  },
  pairComplete: {
    method: 'POST',
    path: '/api/devices/pair/complete',
    auth: 'pair-code',
    request: pairCompleteRequestSchema,
    response: pairCompleteResponseSchema,
  },
  listDevices: {
    method: 'GET',
    path: '/api/devices',
    auth: 'parent',
    response: devicesListResponseSchema,
  },
  revokeDevice: {
    method: 'DELETE',
    path: '/api/devices/:id',
    auth: 'parent',
    params: deviceIdParamsSchema,
    response: okResponseSchema,
  },
  sync: {
    method: 'POST',
    path: '/api/sync',
    auth: 'device',
    request: syncRequestSchema,
    response: syncResponseSchema,
  },
  aiFeedback: {
    method: 'POST',
    path: '/api/ai/feedback',
    auth: 'device',
    request: aiFeedbackRequestSchema,
    response: aiFeedbackResponseSchema,
  },
  aiConsent: {
    method: 'POST',
    path: '/api/ai/consent',
    auth: 'parent',
    request: aiConsentRequestSchema,
    response: okResponseSchema,
  },
  aiAvatarFromPhoto: {
    method: 'POST',
    path: '/api/ai/avatar-from-photo',
    auth: 'parent',
    request: avatarFromPhotoRequestSchema,
    response: avatarFromPhotoResponseSchema,
  },
  aiParentSummary: {
    method: 'POST',
    path: '/api/ai/parent-summary',
    auth: 'parent',
    request: parentSummaryRequestSchema,
    response: parentSummaryResponseSchema,
  },
  exportBackup: { method: 'GET', path: '/api/export', auth: 'parent', response: backupFileSchema },
  importBackup: {
    method: 'POST',
    path: '/api/import',
    auth: 'parent',
    request: backupFileSchema,
    response: importResponseSchema,
  },
  deleteChild: {
    method: 'DELETE',
    path: '/api/children/:id',
    auth: 'parent',
    params: childIdParamsSchema,
    response: okResponseSchema,
  },
} as const satisfies Record<string, ApiRouteDef>;

export type ApiRouteName = keyof typeof apiRoutes;
