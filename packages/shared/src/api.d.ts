import { z } from 'zod';
import type { PhrasePart } from './audio';
import type { AvatarSuggestion } from './avatar';
import type { AgeBand, Grade } from './basics';
import type { AnyEventEnvelope } from './events';
import type { ChildId, DeviceId, EventId, FamilyId, MisconceptionId, SkillId } from './ids';
import type { ItemFormat, NarrationKey, Tier } from './items';
import type { ChildProfile } from './profiles';
import type { SettingsDocument } from './settings';
/** Stable error codes (08 §2: `{ error: { code, message } }`, never a stack trace). */
export type ApiErrorCode = 'bad_request' | 'validation_failed' | 'unsupported_media_type' | 'payload_too_large' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'rate_limited' | 'setup_closed' | 'invalid_credentials' | 'invalid_pin' | 'pair_code_invalid' | 'pair_code_expired' | 'device_revoked' | 'unknown_family' | 'internal';
export declare const API_ERROR_CODES: readonly ["bad_request", "validation_failed", "unsupported_media_type", "payload_too_large", "unauthorized", "forbidden", "not_found", "conflict", "rate_limited", "setup_closed", "invalid_credentials", "invalid_pin", "pair_code_invalid", "pair_code_expired", "device_revoked", "unknown_family", "internal"];
export declare const apiErrorCodeSchema: z.ZodEnum<{
    bad_request: "bad_request";
    validation_failed: "validation_failed";
    unsupported_media_type: "unsupported_media_type";
    payload_too_large: "payload_too_large";
    unauthorized: "unauthorized";
    forbidden: "forbidden";
    not_found: "not_found";
    conflict: "conflict";
    rate_limited: "rate_limited";
    setup_closed: "setup_closed";
    invalid_credentials: "invalid_credentials";
    invalid_pin: "invalid_pin";
    pair_code_invalid: "pair_code_invalid";
    pair_code_expired: "pair_code_expired";
    device_revoked: "device_revoked";
    unknown_family: "unknown_family";
    internal: "internal";
}>;
export interface ApiErrorBody {
    error: {
        code: ApiErrorCode;
        message: string;
    };
}
export declare const apiErrorBodySchema: z.ZodObject<{
    error: z.ZodObject<{
        code: z.ZodEnum<{
            bad_request: "bad_request";
            validation_failed: "validation_failed";
            unsupported_media_type: "unsupported_media_type";
            payload_too_large: "payload_too_large";
            unauthorized: "unauthorized";
            forbidden: "forbidden";
            not_found: "not_found";
            conflict: "conflict";
            rate_limited: "rate_limited";
            setup_closed: "setup_closed";
            invalid_credentials: "invalid_credentials";
            invalid_pin: "invalid_pin";
            pair_code_invalid: "pair_code_invalid";
            pair_code_expired: "pair_code_expired";
            device_revoked: "device_revoked";
            unknown_family: "unknown_family";
            internal: "internal";
        }>;
        message: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
/** Body of routes whose only result is success. */
export interface OkResponse {
    ok: true;
}
export declare const okResponseSchema: z.ZodObject<{
    ok: z.ZodLiteral<true>;
}, z.core.$strip>;
/** 32 random bytes, base64url without padding (08 §3). */
export declare const DEVICE_TOKEN_PATTERN: RegExp;
export declare const deviceTokenSchema: z.ZodString;
export declare const passphraseSchema: z.ZodString;
export declare const pinSchema: z.ZodString;
export declare const pairCodeSchema: z.ZodString;
export interface HealthResponse {
    ok: boolean;
    version: string;
    contentVersion: string;
    ai: {
        feedback: boolean;
        vision: boolean;
        summary: boolean;
    };
}
export declare const healthResponseSchema: z.ZodObject<{
    ok: z.ZodBoolean;
    version: z.ZodString;
    contentVersion: z.ZodString;
    ai: z.ZodObject<{
        feedback: z.ZodBoolean;
        vision: z.ZodBoolean;
        summary: z.ZodBoolean;
    }, z.core.$strip>;
}, z.core.$strip>;
export interface SetupRequest {
    familyName: string;
    passphrase: string;
    pin: string;
    deviceName: string;
}
export declare const setupRequestSchema: z.ZodObject<{
    familyName: z.ZodString;
    passphrase: z.ZodString;
    pin: z.ZodString;
    deviceName: z.ZodString;
}, z.core.$strip>;
/** Plus the parent session cookie (Set-Cookie). */
export interface SetupResponse {
    familyId: FamilyId;
    deviceId: DeviceId;
    deviceToken: string;
}
export declare const setupResponseSchema: z.ZodObject<{
    familyId: z.ZodString;
    deviceId: z.ZodString;
    deviceToken: z.ZodString;
}, z.core.$strip>;
export interface LoginRequest {
    passphrase: string;
}
export declare const loginRequestSchema: z.ZodObject<{
    passphrase: z.ZodString;
}, z.core.$strip>;
/** A parent session (cookie set by the response). `expiresAt` in ms epoch. */
export interface ParentSessionResponse {
    expiresAt: number;
}
export declare const parentSessionResponseSchema: z.ZodObject<{
    expiresAt: z.ZodNumber;
}, z.core.$strip>;
export interface PinRequest {
    pin: string;
}
export declare const pinRequestSchema: z.ZodObject<{
    pin: z.ZodString;
}, z.core.$strip>;
export interface PairStartResponse {
    code: string;
    expiresAt: number;
}
export declare const pairStartResponseSchema: z.ZodObject<{
    code: z.ZodString;
    expiresAt: z.ZodNumber;
}, z.core.$strip>;
export interface PairCompleteRequest {
    code: string;
    deviceName: string;
}
export declare const pairCompleteRequestSchema: z.ZodObject<{
    code: z.ZodString;
    deviceName: z.ZodString;
}, z.core.$strip>;
export interface PairCompleteResponse {
    deviceId: DeviceId;
    deviceToken: string;
    familyId: FamilyId;
}
export declare const pairCompleteResponseSchema: z.ZodObject<{
    deviceId: z.ZodString;
    deviceToken: z.ZodString;
    familyId: z.ZodString;
}, z.core.$strip>;
export interface DeviceInfo {
    id: DeviceId;
    name: string;
    createdAt: number;
    lastSeenAt: number | null;
    revokedAt: number | null;
}
export declare const deviceInfoSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    createdAt: z.ZodNumber;
    lastSeenAt: z.ZodNullable<z.ZodNumber>;
    revokedAt: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export interface DevicesListResponse {
    devices: DeviceInfo[];
}
export declare const devicesListResponseSchema: z.ZodObject<{
    devices: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        createdAt: z.ZodNumber;
        lastSeenAt: z.ZodNullable<z.ZodNumber>;
        revokedAt: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export interface DeviceIdParams {
    id: DeviceId;
}
export declare const deviceIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
export declare const SYNC_MAX_PUSH_EVENTS = 500;
export declare const SYNC_MAX_PULL_EVENTS = 1000;
export interface SyncRequest {
    cursor: string | null;
    events: AnyEventEnvelope[];
    settings: SettingsDocument[];
    profiles: ChildProfile[];
}
/**
 * What a correct client sends. The server parses `events` one by one (02 §5.9 S1): an event that
 * fails this schema is reported in `SyncResponse.rejected`, and the rest of the call succeeds.
 */
export declare const syncRequestSchema: z.ZodObject<{
    cursor: z.ZodNullable<z.ZodString>;
    events: z.ZodArray<z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>>;
    settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        key: z.ZodLiteral<"family">;
        value: z.ZodObject<{
            'ai.feedback': z.ZodBoolean;
            'ai.feedbackMode': z.ZodEnum<{
                text: "text";
                phrases: "phrases";
            }>;
            'ai.avatarPhoto': z.ZodBoolean;
            'ai.parentSummary': z.ZodBoolean;
            music: z.ZodBoolean;
            volumes: z.ZodObject<{
                voice: z.ZodNumber;
                sfx: z.ZodNumber;
                music: z.ZodNumber;
            }, z.core.$strip>;
            voiceRate: z.ZodNumber;
            freeBuildAfterSession: z.ZodBoolean;
            timezone: z.ZodString;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        key: z.ZodCustom<`child:${string}`, `child:${string}`>;
        value: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>]>>;
    profiles: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        familyId: z.ZodString;
        name: z.ZodString;
        birthYear: z.ZodNumber;
        grade: z.ZodEnum<{
            K: "K";
            1: "1";
            2: "2";
            3: "3";
            4: "4";
            5: "5";
            6: "6";
            7: "7";
            8: "8";
            HS: "HS";
        }>;
        advanced: z.ZodBoolean;
        avatar: z.ZodObject<{
            skinTone: z.ZodTemplateLiteral<`s${string}`>;
            faceShape: z.ZodString;
            hairStyle: z.ZodString;
            hairColor: z.ZodString;
            eyeShape: z.ZodString;
            eyeColor: z.ZodString;
            eyebrows: z.ZodString;
            glasses: z.ZodNullable<z.ZodString>;
            freckles: z.ZodBoolean;
            beautyMark: z.ZodBoolean;
            top: z.ZodString;
            topColor: z.ZodString;
            bottom: z.ZodString;
            bottomColor: z.ZodString;
            shoes: z.ZodString;
            shoesColor: z.ZodString;
            hat: z.ZodNullable<z.ZodString>;
            accessory: z.ZodNullable<z.ZodString>;
            buddy: z.ZodString;
        }, z.core.$strip>;
        picturePasswordHash: z.ZodNullable<z.ZodString>;
        guide: z.ZodOptional<z.ZodString>;
        avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
        skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
        createdAt: z.ZodNumber;
        updatedAt: z.ZodNumber;
        deletedAt: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
/**
 * The server's ingress schema for `POST /sync` (02 §5.9 S1): `syncRequestSchema` with each entry
 * of `events` left raw (the array is still capped at 500). The server validates the raw entries
 * one by one with `inboundEventEnvelopeSchema` and reports failures in `SyncResponse.rejected`.
 */
export declare const syncRequestIngressSchema: z.ZodObject<{
    cursor: z.ZodNullable<z.ZodString>;
    settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        key: z.ZodLiteral<"family">;
        value: z.ZodObject<{
            'ai.feedback': z.ZodBoolean;
            'ai.feedbackMode': z.ZodEnum<{
                text: "text";
                phrases: "phrases";
            }>;
            'ai.avatarPhoto': z.ZodBoolean;
            'ai.parentSummary': z.ZodBoolean;
            music: z.ZodBoolean;
            volumes: z.ZodObject<{
                voice: z.ZodNumber;
                sfx: z.ZodNumber;
                music: z.ZodNumber;
            }, z.core.$strip>;
            voiceRate: z.ZodNumber;
            freeBuildAfterSession: z.ZodBoolean;
            timezone: z.ZodString;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        key: z.ZodCustom<`child:${string}`, `child:${string}`>;
        value: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>]>>;
    profiles: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        familyId: z.ZodString;
        name: z.ZodString;
        birthYear: z.ZodNumber;
        grade: z.ZodEnum<{
            K: "K";
            1: "1";
            2: "2";
            3: "3";
            4: "4";
            5: "5";
            6: "6";
            7: "7";
            8: "8";
            HS: "HS";
        }>;
        advanced: z.ZodBoolean;
        avatar: z.ZodObject<{
            skinTone: z.ZodTemplateLiteral<`s${string}`>;
            faceShape: z.ZodString;
            hairStyle: z.ZodString;
            hairColor: z.ZodString;
            eyeShape: z.ZodString;
            eyeColor: z.ZodString;
            eyebrows: z.ZodString;
            glasses: z.ZodNullable<z.ZodString>;
            freckles: z.ZodBoolean;
            beautyMark: z.ZodBoolean;
            top: z.ZodString;
            topColor: z.ZodString;
            bottom: z.ZodString;
            bottomColor: z.ZodString;
            shoes: z.ZodString;
            shoesColor: z.ZodString;
            hat: z.ZodNullable<z.ZodString>;
            accessory: z.ZodNullable<z.ZodString>;
            buddy: z.ZodString;
        }, z.core.$strip>;
        picturePasswordHash: z.ZodNullable<z.ZodString>;
        guide: z.ZodOptional<z.ZodString>;
        avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
        skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
        createdAt: z.ZodNumber;
        updatedAt: z.ZodNumber;
        deletedAt: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    events: z.ZodArray<z.ZodUnknown>;
}, z.core.$strip>;
/**
 * One pushed event the server refused (02 §5.9 S1). The server validates each pushed event on its
 * own, so one bad event never fails the whole call. A rejection is permanent: the client stops
 * re-pushing that event (it marks it as not syncable) rather than retrying it forever.
 */
export interface SyncRejection {
    id: EventId | null;
    index: number;
    code: ApiErrorCode;
    message: string;
}
export declare const syncRejectionSchema: z.ZodObject<{
    id: z.ZodNullable<z.ZodString>;
    index: z.ZodNumber;
    code: z.ZodEnum<{
        bad_request: "bad_request";
        validation_failed: "validation_failed";
        unsupported_media_type: "unsupported_media_type";
        payload_too_large: "payload_too_large";
        unauthorized: "unauthorized";
        forbidden: "forbidden";
        not_found: "not_found";
        conflict: "conflict";
        rate_limited: "rate_limited";
        setup_closed: "setup_closed";
        invalid_credentials: "invalid_credentials";
        invalid_pin: "invalid_pin";
        pair_code_invalid: "pair_code_invalid";
        pair_code_expired: "pair_code_expired";
        device_revoked: "device_revoked";
        unknown_family: "unknown_family";
        internal: "internal";
    }>;
    message: z.ZodString;
}, z.core.$strip>;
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
    ts: number;
    clientTs?: number;
}
export declare const syncClampedEventSchema: z.ZodObject<{
    id: z.ZodString;
    ts: z.ZodNumber;
    clientTs: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
export interface SyncResponse {
    accepted: EventId[];
    rejected: SyncRejection[];
    clamped: SyncClampedEvent[];
    events: AnyEventEnvelope[];
    cursor: string;
    more: boolean;
    settings: SettingsDocument[];
    profiles: ChildProfile[];
}
export declare const syncResponseSchema: z.ZodObject<{
    accepted: z.ZodArray<z.ZodString>;
    rejected: z.ZodArray<z.ZodObject<{
        id: z.ZodNullable<z.ZodString>;
        index: z.ZodNumber;
        code: z.ZodEnum<{
            bad_request: "bad_request";
            validation_failed: "validation_failed";
            unsupported_media_type: "unsupported_media_type";
            payload_too_large: "payload_too_large";
            unauthorized: "unauthorized";
            forbidden: "forbidden";
            not_found: "not_found";
            conflict: "conflict";
            rate_limited: "rate_limited";
            setup_closed: "setup_closed";
            invalid_credentials: "invalid_credentials";
            invalid_pin: "invalid_pin";
            pair_code_invalid: "pair_code_invalid";
            pair_code_expired: "pair_code_expired";
            device_revoked: "device_revoked";
            unknown_family: "unknown_family";
            internal: "internal";
        }>;
        message: z.ZodString;
    }, z.core.$strip>>;
    clamped: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        ts: z.ZodNumber;
        clientTs: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    events: z.ZodArray<z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>;
    cursor: z.ZodString;
    more: z.ZodBoolean;
    settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        key: z.ZodLiteral<"family">;
        value: z.ZodObject<{
            'ai.feedback': z.ZodBoolean;
            'ai.feedbackMode': z.ZodEnum<{
                text: "text";
                phrases: "phrases";
            }>;
            'ai.avatarPhoto': z.ZodBoolean;
            'ai.parentSummary': z.ZodBoolean;
            music: z.ZodBoolean;
            volumes: z.ZodObject<{
                voice: z.ZodNumber;
                sfx: z.ZodNumber;
                music: z.ZodNumber;
            }, z.core.$strip>;
            voiceRate: z.ZodNumber;
            freeBuildAfterSession: z.ZodBoolean;
            timezone: z.ZodString;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        key: z.ZodCustom<`child:${string}`, `child:${string}`>;
        value: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>]>>;
    profiles: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        familyId: z.ZodString;
        name: z.ZodString;
        birthYear: z.ZodNumber;
        grade: z.ZodEnum<{
            K: "K";
            1: "1";
            2: "2";
            3: "3";
            4: "4";
            5: "5";
            6: "6";
            7: "7";
            8: "8";
            HS: "HS";
        }>;
        advanced: z.ZodBoolean;
        avatar: z.ZodObject<{
            skinTone: z.ZodTemplateLiteral<`s${string}`>;
            faceShape: z.ZodString;
            hairStyle: z.ZodString;
            hairColor: z.ZodString;
            eyeShape: z.ZodString;
            eyeColor: z.ZodString;
            eyebrows: z.ZodString;
            glasses: z.ZodNullable<z.ZodString>;
            freckles: z.ZodBoolean;
            beautyMark: z.ZodBoolean;
            top: z.ZodString;
            topColor: z.ZodString;
            bottom: z.ZodString;
            bottomColor: z.ZodString;
            shoes: z.ZodString;
            shoesColor: z.ZodString;
            hat: z.ZodNullable<z.ZodString>;
            accessory: z.ZodNullable<z.ZodString>;
            buddy: z.ZodString;
        }, z.core.$strip>;
        picturePasswordHash: z.ZodNullable<z.ZodString>;
        guide: z.ZodOptional<z.ZodString>;
        avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
        skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
        createdAt: z.ZodNumber;
        updatedAt: z.ZodNumber;
        deletedAt: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Built by the TaskRunner from whitelisted fields only: no names, ids or birth dates (07 §8). */
export interface AiFeedbackRequest {
    ageBand: AgeBand;
    grade: Grade;
    skill: {
        id: SkillId;
        name: string;
    };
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
    misconceptionLibrary: {
        id: MisconceptionId;
        description: string;
    }[];
    recentPattern: {
        sameSkillWrongInRow: number;
    };
    phraseBank: NarrationKey[];
}
export declare const aiFeedbackRequestSchema: z.ZodObject<{
    ageBand: z.ZodEnum<{
        "5-6": "5-6";
        "7-8": "7-8";
        "9-10": "9-10";
        "11-12": "11-12";
        "13-14": "13-14";
    }>;
    grade: z.ZodEnum<{
        K: "K";
        1: "1";
        2: "2";
        3: "3";
        4: "4";
        5: "5";
        6: "6";
        7: "7";
        8: "8";
        HS: "HS";
    }>;
    skill: z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, z.core.$strip>;
    item: z.ZodObject<{
        format: z.ZodEnum<{
            "tap-count": "tap-count";
            "make-set": "make-set";
            "dot-flash": "dot-flash";
            "numeral-pick": "numeral-pick";
            "number-pad": "number-pad";
            compare: "compare";
            order: "order";
            "tenframe-fill": "tenframe-fill";
            "number-bond": "number-bond";
            rekenrek: "rekenrek";
            "number-line-place": "number-line-place";
            "number-line-jump": "number-line-jump";
            "hundred-chart": "hundred-chart";
            "base-ten-build": "base-ten-build";
            "base-ten-trade": "base-ten-trade";
            "expanded-form": "expanded-form";
            "array-build": "array-build";
            "equal-groups": "equal-groups";
            "equal-share": "equal-share";
            "fraction-cut": "fraction-cut";
            "fraction-pick": "fraction-pick";
            "fraction-line": "fraction-line";
            "clock-set": "clock-set";
            "clock-read": "clock-read";
            "coin-pay": "coin-pay";
            "coin-count": "coin-count";
            "make-change": "make-change";
            "measure-length": "measure-length";
            "compare-length": "compare-length";
            "area-tiles": "area-tiles";
            "perimeter-walk": "perimeter-walk";
            "shape-compose": "shape-compose";
            "shape-sort": "shape-sort";
            "pattern-extend": "pattern-extend";
            balance: "balance";
            "bar-graph-read": "bar-graph-read";
            "bar-graph-build": "bar-graph-build";
            "story-problem": "story-problem";
            "puzzle-grid": "puzzle-grid";
        }>;
        tier: z.ZodEnum<{
            concrete: "concrete";
            pictorial: "pictorial";
            abstract: "abstract";
        }>;
        promptText: z.ZodString;
        params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
    }, z.core.$strip>;
    correctAnswer: z.ZodString;
    childResponse: z.ZodString;
    attemptNo: z.ZodNumber;
    matchedMisconceptions: z.ZodArray<z.ZodString>;
    misconceptionLibrary: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        description: z.ZodString;
    }, z.core.$strip>>;
    recentPattern: z.ZodObject<{
        sameSkillWrongInRow: z.ZodNumber;
    }, z.core.$strip>;
    phraseBank: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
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
export declare const aiFeedbackOutputSchema: z.ZodObject<{
    mode: z.ZodEnum<{
        text: "text";
        phrases: "phrases";
    }>;
    phrases: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        id: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        number: z.ZodNumber;
    }, z.core.$strip>]>>;
    text: z.ZodString;
    likelyMisconception: z.ZodNullable<z.ZodString>;
    confidence: z.ZodNumber;
    revealsAnswer: z.ZodBoolean;
}, z.core.$strip>;
/** `null` = use the deterministic line (flag off, no key, budget, guard rejection, failure; 07 §1). */
export interface AiFeedbackResponse {
    feedback: AiFeedbackOutput | null;
}
export declare const aiFeedbackResponseSchema: z.ZodObject<{
    feedback: z.ZodNullable<z.ZodObject<{
        mode: z.ZodEnum<{
            text: "text";
            phrases: "phrases";
        }>;
        phrases: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            id: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            number: z.ZodNumber;
        }, z.core.$strip>]>>;
        text: z.ZodString;
        likelyMisconception: z.ZodNullable<z.ZodString>;
        confidence: z.ZodNumber;
        revealsAnswer: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** 07 §4: ≤ 2 MB body. Base64 keeps the route JSON-only, as 08 §3 CSRF rules require. */
export declare const AVATAR_PHOTO_MAX_BASE64_CHARS = 2000000;
export interface AvatarFromPhotoRequest {
    photo: {
        mediaType: 'image/jpeg';
        data: string;
    };
}
export declare const avatarFromPhotoRequestSchema: z.ZodObject<{
    photo: z.ZodObject<{
        mediaType: z.ZodLiteral<"image/jpeg">;
        data: z.ZodBase64;
    }, z.core.$strip>;
}, z.core.$strip>;
/** `null` = no suggestion; the parent uses the manual creator. */
export interface AvatarFromPhotoResponse {
    suggestion: AvatarSuggestion | null;
}
export declare const avatarFromPhotoResponseSchema: z.ZodObject<{
    suggestion: z.ZodNullable<z.ZodObject<{
        skinTone: z.ZodTemplateLiteral<`s${string}`>;
        hairColor: z.ZodString;
        hairStyle: z.ZodString;
        eyeColor: z.ZodString;
        eyebrows: z.ZodString;
        glasses: z.ZodNullable<z.ZodString>;
        freckles: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Aggregated stats only; the child is "your child" (no name or id). */
export interface ParentSummaryRequest {
    ageBand: AgeBand;
    grade: Grade;
    weekStart: string;
    skillsMastered: {
        id: SkillId;
        name: string;
    }[];
    skillsInProgress: {
        id: SkillId;
        name: string;
    }[];
    upcomingSkills: {
        id: SkillId;
        name: string;
    }[];
    misconceptions: {
        id: MisconceptionId;
        description: string;
        count: number;
    }[];
    minutes: number;
    accuracyBand: 'low' | 'medium' | 'high';
    mathDensity: number;
}
export declare const parentSummaryRequestSchema: z.ZodObject<{
    ageBand: z.ZodEnum<{
        "5-6": "5-6";
        "7-8": "7-8";
        "9-10": "9-10";
        "11-12": "11-12";
        "13-14": "13-14";
    }>;
    grade: z.ZodEnum<{
        K: "K";
        1: "1";
        2: "2";
        3: "3";
        4: "4";
        5: "5";
        6: "6";
        7: "7";
        8: "8";
        HS: "HS";
    }>;
    weekStart: z.ZodISODate;
    skillsMastered: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, z.core.$strip>>;
    skillsInProgress: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, z.core.$strip>>;
    upcomingSkills: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, z.core.$strip>>;
    misconceptions: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        description: z.ZodString;
        count: z.ZodNumber;
    }, z.core.$strip>>;
    minutes: z.ZodNumber;
    accuracyBand: z.ZodEnum<{
        low: "low";
        medium: "medium";
        high: "high";
    }>;
    mathDensity: z.ZodNumber;
}, z.core.$strip>;
/** 07 §5 output (also produced by the deterministic template without AI). */
export interface ParentSummary {
    headline: string;
    highlights: [string, string, string];
    watchFor: string[];
    tryAtHome: [string, string];
}
export declare const parentSummarySchema: z.ZodObject<{
    headline: z.ZodString;
    highlights: z.ZodTuple<[z.ZodString, z.ZodString, z.ZodString], null>;
    watchFor: z.ZodArray<z.ZodString>;
    tryAtHome: z.ZodTuple<[z.ZodString, z.ZodString], null>;
}, z.core.$strip>;
/** `null` = the client renders the deterministic template from the same stats. */
export interface ParentSummaryResponse {
    summary: ParentSummary | null;
}
export declare const parentSummaryResponseSchema: z.ZodObject<{
    summary: z.ZodNullable<z.ZodObject<{
        headline: z.ZodString;
        highlights: z.ZodTuple<[z.ZodString, z.ZodString, z.ZodString], null>;
        watchFor: z.ZodArray<z.ZodString>;
        tryAtHome: z.ZodTuple<[z.ZodString, z.ZodString], null>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const BACKUP_FORMAT = "number-island-backup";
export interface BackupFile {
    format: 'number-island-backup';
    formatVersion: 1;
    exportedAt: number;
    familyId: FamilyId;
    events: AnyEventEnvelope[];
    settings: SettingsDocument[];
    profiles: ChildProfile[];
}
export declare const backupFileSchema: z.ZodObject<{
    format: z.ZodLiteral<"number-island-backup">;
    formatVersion: z.ZodLiteral<1>;
    exportedAt: z.ZodNumber;
    familyId: z.ZodString;
    events: z.ZodArray<z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>>;
    settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        key: z.ZodLiteral<"family">;
        value: z.ZodObject<{
            'ai.feedback': z.ZodBoolean;
            'ai.feedbackMode': z.ZodEnum<{
                text: "text";
                phrases: "phrases";
            }>;
            'ai.avatarPhoto': z.ZodBoolean;
            'ai.parentSummary': z.ZodBoolean;
            music: z.ZodBoolean;
            volumes: z.ZodObject<{
                voice: z.ZodNumber;
                sfx: z.ZodNumber;
                music: z.ZodNumber;
            }, z.core.$strip>;
            voiceRate: z.ZodNumber;
            freeBuildAfterSession: z.ZodBoolean;
            timezone: z.ZodString;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        key: z.ZodCustom<`child:${string}`, `child:${string}`>;
        value: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
        updatedAt: z.ZodNumber;
    }, z.core.$strip>]>>;
    profiles: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        familyId: z.ZodString;
        name: z.ZodString;
        birthYear: z.ZodNumber;
        grade: z.ZodEnum<{
            K: "K";
            1: "1";
            2: "2";
            3: "3";
            4: "4";
            5: "5";
            6: "6";
            7: "7";
            8: "8";
            HS: "HS";
        }>;
        advanced: z.ZodBoolean;
        avatar: z.ZodObject<{
            skinTone: z.ZodTemplateLiteral<`s${string}`>;
            faceShape: z.ZodString;
            hairStyle: z.ZodString;
            hairColor: z.ZodString;
            eyeShape: z.ZodString;
            eyeColor: z.ZodString;
            eyebrows: z.ZodString;
            glasses: z.ZodNullable<z.ZodString>;
            freckles: z.ZodBoolean;
            beautyMark: z.ZodBoolean;
            top: z.ZodString;
            topColor: z.ZodString;
            bottom: z.ZodString;
            bottomColor: z.ZodString;
            shoes: z.ZodString;
            shoesColor: z.ZodString;
            hat: z.ZodNullable<z.ZodString>;
            accessory: z.ZodNullable<z.ZodString>;
            buddy: z.ZodString;
        }, z.core.$strip>;
        picturePasswordHash: z.ZodNullable<z.ZodString>;
        guide: z.ZodOptional<z.ZodString>;
        avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
        skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
        createdAt: z.ZodNumber;
        updatedAt: z.ZodNumber;
        deletedAt: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export interface ImportResponse {
    imported: {
        events: number;
        settings: number;
        profiles: number;
    };
}
export declare const importResponseSchema: z.ZodObject<{
    imported: z.ZodObject<{
        events: z.ZodNumber;
        settings: z.ZodNumber;
        profiles: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strip>;
export interface ChildIdParams {
    id: ChildId;
}
export declare const childIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
export type ApiMethod = 'GET' | 'POST' | 'DELETE';
/** 08 §2 auth column: `setup` = none, only while no family exists; `pair-code` = none + code. */
export type ApiAuth = 'none' | 'setup' | 'pair-code' | 'parent' | 'device';
export interface ApiRouteDef {
    method: ApiMethod;
    path: `/api/${string}`;
    auth: ApiAuth;
    params?: z.ZodType;
    request?: z.ZodType;
    response: z.ZodType;
}
export declare const apiRoutes: {
    readonly health: {
        readonly method: "GET";
        readonly path: "/api/health";
        readonly auth: "none";
        readonly response: z.ZodObject<{
            ok: z.ZodBoolean;
            version: z.ZodString;
            contentVersion: z.ZodString;
            ai: z.ZodObject<{
                feedback: z.ZodBoolean;
                vision: z.ZodBoolean;
                summary: z.ZodBoolean;
            }, z.core.$strip>;
        }, z.core.$strip>;
    };
    readonly setup: {
        readonly method: "POST";
        readonly path: "/api/setup";
        readonly auth: "setup";
        readonly request: z.ZodObject<{
            familyName: z.ZodString;
            passphrase: z.ZodString;
            pin: z.ZodString;
            deviceName: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            familyId: z.ZodString;
            deviceId: z.ZodString;
            deviceToken: z.ZodString;
        }, z.core.$strip>;
    };
    readonly login: {
        readonly method: "POST";
        readonly path: "/api/auth/login";
        readonly auth: "none";
        readonly request: z.ZodObject<{
            passphrase: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            expiresAt: z.ZodNumber;
        }, z.core.$strip>;
    };
    readonly logout: {
        readonly method: "POST";
        readonly path: "/api/auth/logout";
        readonly auth: "parent";
        readonly response: z.ZodObject<{
            ok: z.ZodLiteral<true>;
        }, z.core.$strip>;
    };
    readonly pin: {
        readonly method: "POST";
        readonly path: "/api/auth/pin";
        readonly auth: "device";
        readonly request: z.ZodObject<{
            pin: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            expiresAt: z.ZodNumber;
        }, z.core.$strip>;
    };
    readonly pairStart: {
        readonly method: "POST";
        readonly path: "/api/devices/pair/start";
        readonly auth: "parent";
        readonly response: z.ZodObject<{
            code: z.ZodString;
            expiresAt: z.ZodNumber;
        }, z.core.$strip>;
    };
    readonly pairComplete: {
        readonly method: "POST";
        readonly path: "/api/devices/pair/complete";
        readonly auth: "pair-code";
        readonly request: z.ZodObject<{
            code: z.ZodString;
            deviceName: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            deviceId: z.ZodString;
            deviceToken: z.ZodString;
            familyId: z.ZodString;
        }, z.core.$strip>;
    };
    readonly listDevices: {
        readonly method: "GET";
        readonly path: "/api/devices";
        readonly auth: "parent";
        readonly response: z.ZodObject<{
            devices: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
                createdAt: z.ZodNumber;
                lastSeenAt: z.ZodNullable<z.ZodNumber>;
                revokedAt: z.ZodNullable<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly revokeDevice: {
        readonly method: "DELETE";
        readonly path: "/api/devices/:id";
        readonly auth: "parent";
        readonly params: z.ZodObject<{
            id: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            ok: z.ZodLiteral<true>;
        }, z.core.$strip>;
    };
    readonly sync: {
        readonly method: "POST";
        readonly path: "/api/sync";
        readonly auth: "device";
        readonly request: z.ZodObject<{
            cursor: z.ZodNullable<z.ZodString>;
            events: z.ZodArray<z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>>;
            settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                key: z.ZodLiteral<"family">;
                value: z.ZodObject<{
                    'ai.feedback': z.ZodBoolean;
                    'ai.feedbackMode': z.ZodEnum<{
                        text: "text";
                        phrases: "phrases";
                    }>;
                    'ai.avatarPhoto': z.ZodBoolean;
                    'ai.parentSummary': z.ZodBoolean;
                    music: z.ZodBoolean;
                    volumes: z.ZodObject<{
                        voice: z.ZodNumber;
                        sfx: z.ZodNumber;
                        music: z.ZodNumber;
                    }, z.core.$strip>;
                    voiceRate: z.ZodNumber;
                    freeBuildAfterSession: z.ZodBoolean;
                    timezone: z.ZodString;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                key: z.ZodCustom<`child:${string}`, `child:${string}`>;
                value: z.ZodObject<{
                    sessionMinutes: z.ZodNumber;
                    dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
                    quietHours: z.ZodNullable<z.ZodObject<{
                        start: z.ZodString;
                        end: z.ZodString;
                    }, z.core.$strip>>;
                    timedChallenges: z.ZodBoolean;
                    captions: z.ZodBoolean;
                    tapOnly: z.ZodBoolean;
                    snapRadiusPx: z.ZodNumber;
                    speakOnTap: z.ZodBoolean;
                    weeklyGoal: z.ZodNumber;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>]>>;
            profiles: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                familyId: z.ZodString;
                name: z.ZodString;
                birthYear: z.ZodNumber;
                grade: z.ZodEnum<{
                    K: "K";
                    1: "1";
                    2: "2";
                    3: "3";
                    4: "4";
                    5: "5";
                    6: "6";
                    7: "7";
                    8: "8";
                    HS: "HS";
                }>;
                advanced: z.ZodBoolean;
                avatar: z.ZodObject<{
                    skinTone: z.ZodTemplateLiteral<`s${string}`>;
                    faceShape: z.ZodString;
                    hairStyle: z.ZodString;
                    hairColor: z.ZodString;
                    eyeShape: z.ZodString;
                    eyeColor: z.ZodString;
                    eyebrows: z.ZodString;
                    glasses: z.ZodNullable<z.ZodString>;
                    freckles: z.ZodBoolean;
                    beautyMark: z.ZodBoolean;
                    top: z.ZodString;
                    topColor: z.ZodString;
                    bottom: z.ZodString;
                    bottomColor: z.ZodString;
                    shoes: z.ZodString;
                    shoesColor: z.ZodString;
                    hat: z.ZodNullable<z.ZodString>;
                    accessory: z.ZodNullable<z.ZodString>;
                    buddy: z.ZodString;
                }, z.core.$strip>;
                picturePasswordHash: z.ZodNullable<z.ZodString>;
                guide: z.ZodOptional<z.ZodString>;
                avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
                skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
                createdAt: z.ZodNumber;
                updatedAt: z.ZodNumber;
                deletedAt: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            accepted: z.ZodArray<z.ZodString>;
            rejected: z.ZodArray<z.ZodObject<{
                id: z.ZodNullable<z.ZodString>;
                index: z.ZodNumber;
                code: z.ZodEnum<{
                    bad_request: "bad_request";
                    validation_failed: "validation_failed";
                    unsupported_media_type: "unsupported_media_type";
                    payload_too_large: "payload_too_large";
                    unauthorized: "unauthorized";
                    forbidden: "forbidden";
                    not_found: "not_found";
                    conflict: "conflict";
                    rate_limited: "rate_limited";
                    setup_closed: "setup_closed";
                    invalid_credentials: "invalid_credentials";
                    invalid_pin: "invalid_pin";
                    pair_code_invalid: "pair_code_invalid";
                    pair_code_expired: "pair_code_expired";
                    device_revoked: "device_revoked";
                    unknown_family: "unknown_family";
                    internal: "internal";
                }>;
                message: z.ZodString;
            }, z.core.$strip>>;
            clamped: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                ts: z.ZodNumber;
                clientTs: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
            events: z.ZodArray<z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>;
            cursor: z.ZodString;
            more: z.ZodBoolean;
            settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                key: z.ZodLiteral<"family">;
                value: z.ZodObject<{
                    'ai.feedback': z.ZodBoolean;
                    'ai.feedbackMode': z.ZodEnum<{
                        text: "text";
                        phrases: "phrases";
                    }>;
                    'ai.avatarPhoto': z.ZodBoolean;
                    'ai.parentSummary': z.ZodBoolean;
                    music: z.ZodBoolean;
                    volumes: z.ZodObject<{
                        voice: z.ZodNumber;
                        sfx: z.ZodNumber;
                        music: z.ZodNumber;
                    }, z.core.$strip>;
                    voiceRate: z.ZodNumber;
                    freeBuildAfterSession: z.ZodBoolean;
                    timezone: z.ZodString;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                key: z.ZodCustom<`child:${string}`, `child:${string}`>;
                value: z.ZodObject<{
                    sessionMinutes: z.ZodNumber;
                    dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
                    quietHours: z.ZodNullable<z.ZodObject<{
                        start: z.ZodString;
                        end: z.ZodString;
                    }, z.core.$strip>>;
                    timedChallenges: z.ZodBoolean;
                    captions: z.ZodBoolean;
                    tapOnly: z.ZodBoolean;
                    snapRadiusPx: z.ZodNumber;
                    speakOnTap: z.ZodBoolean;
                    weeklyGoal: z.ZodNumber;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>]>>;
            profiles: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                familyId: z.ZodString;
                name: z.ZodString;
                birthYear: z.ZodNumber;
                grade: z.ZodEnum<{
                    K: "K";
                    1: "1";
                    2: "2";
                    3: "3";
                    4: "4";
                    5: "5";
                    6: "6";
                    7: "7";
                    8: "8";
                    HS: "HS";
                }>;
                advanced: z.ZodBoolean;
                avatar: z.ZodObject<{
                    skinTone: z.ZodTemplateLiteral<`s${string}`>;
                    faceShape: z.ZodString;
                    hairStyle: z.ZodString;
                    hairColor: z.ZodString;
                    eyeShape: z.ZodString;
                    eyeColor: z.ZodString;
                    eyebrows: z.ZodString;
                    glasses: z.ZodNullable<z.ZodString>;
                    freckles: z.ZodBoolean;
                    beautyMark: z.ZodBoolean;
                    top: z.ZodString;
                    topColor: z.ZodString;
                    bottom: z.ZodString;
                    bottomColor: z.ZodString;
                    shoes: z.ZodString;
                    shoesColor: z.ZodString;
                    hat: z.ZodNullable<z.ZodString>;
                    accessory: z.ZodNullable<z.ZodString>;
                    buddy: z.ZodString;
                }, z.core.$strip>;
                picturePasswordHash: z.ZodNullable<z.ZodString>;
                guide: z.ZodOptional<z.ZodString>;
                avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
                skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
                createdAt: z.ZodNumber;
                updatedAt: z.ZodNumber;
                deletedAt: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly aiFeedback: {
        readonly method: "POST";
        readonly path: "/api/ai/feedback";
        readonly auth: "device";
        readonly request: z.ZodObject<{
            ageBand: z.ZodEnum<{
                "5-6": "5-6";
                "7-8": "7-8";
                "9-10": "9-10";
                "11-12": "11-12";
                "13-14": "13-14";
            }>;
            grade: z.ZodEnum<{
                K: "K";
                1: "1";
                2: "2";
                3: "3";
                4: "4";
                5: "5";
                6: "6";
                7: "7";
                8: "8";
                HS: "HS";
            }>;
            skill: z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
            }, z.core.$strip>;
            item: z.ZodObject<{
                format: z.ZodEnum<{
                    "tap-count": "tap-count";
                    "make-set": "make-set";
                    "dot-flash": "dot-flash";
                    "numeral-pick": "numeral-pick";
                    "number-pad": "number-pad";
                    compare: "compare";
                    order: "order";
                    "tenframe-fill": "tenframe-fill";
                    "number-bond": "number-bond";
                    rekenrek: "rekenrek";
                    "number-line-place": "number-line-place";
                    "number-line-jump": "number-line-jump";
                    "hundred-chart": "hundred-chart";
                    "base-ten-build": "base-ten-build";
                    "base-ten-trade": "base-ten-trade";
                    "expanded-form": "expanded-form";
                    "array-build": "array-build";
                    "equal-groups": "equal-groups";
                    "equal-share": "equal-share";
                    "fraction-cut": "fraction-cut";
                    "fraction-pick": "fraction-pick";
                    "fraction-line": "fraction-line";
                    "clock-set": "clock-set";
                    "clock-read": "clock-read";
                    "coin-pay": "coin-pay";
                    "coin-count": "coin-count";
                    "make-change": "make-change";
                    "measure-length": "measure-length";
                    "compare-length": "compare-length";
                    "area-tiles": "area-tiles";
                    "perimeter-walk": "perimeter-walk";
                    "shape-compose": "shape-compose";
                    "shape-sort": "shape-sort";
                    "pattern-extend": "pattern-extend";
                    balance: "balance";
                    "bar-graph-read": "bar-graph-read";
                    "bar-graph-build": "bar-graph-build";
                    "story-problem": "story-problem";
                    "puzzle-grid": "puzzle-grid";
                }>;
                tier: z.ZodEnum<{
                    concrete: "concrete";
                    pictorial: "pictorial";
                    abstract: "abstract";
                }>;
                promptText: z.ZodString;
                params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
            }, z.core.$strip>;
            correctAnswer: z.ZodString;
            childResponse: z.ZodString;
            attemptNo: z.ZodNumber;
            matchedMisconceptions: z.ZodArray<z.ZodString>;
            misconceptionLibrary: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                description: z.ZodString;
            }, z.core.$strip>>;
            recentPattern: z.ZodObject<{
                sameSkillWrongInRow: z.ZodNumber;
            }, z.core.$strip>;
            phraseBank: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            feedback: z.ZodNullable<z.ZodObject<{
                mode: z.ZodEnum<{
                    text: "text";
                    phrases: "phrases";
                }>;
                phrases: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    id: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    number: z.ZodNumber;
                }, z.core.$strip>]>>;
                text: z.ZodString;
                likelyMisconception: z.ZodNullable<z.ZodString>;
                confidence: z.ZodNumber;
                revealsAnswer: z.ZodBoolean;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly aiAvatarFromPhoto: {
        readonly method: "POST";
        readonly path: "/api/ai/avatar-from-photo";
        readonly auth: "parent";
        readonly request: z.ZodObject<{
            photo: z.ZodObject<{
                mediaType: z.ZodLiteral<"image/jpeg">;
                data: z.ZodBase64;
            }, z.core.$strip>;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            suggestion: z.ZodNullable<z.ZodObject<{
                skinTone: z.ZodTemplateLiteral<`s${string}`>;
                hairColor: z.ZodString;
                hairStyle: z.ZodString;
                eyeColor: z.ZodString;
                eyebrows: z.ZodString;
                glasses: z.ZodNullable<z.ZodString>;
                freckles: z.ZodBoolean;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly aiParentSummary: {
        readonly method: "POST";
        readonly path: "/api/ai/parent-summary";
        readonly auth: "parent";
        readonly request: z.ZodObject<{
            ageBand: z.ZodEnum<{
                "5-6": "5-6";
                "7-8": "7-8";
                "9-10": "9-10";
                "11-12": "11-12";
                "13-14": "13-14";
            }>;
            grade: z.ZodEnum<{
                K: "K";
                1: "1";
                2: "2";
                3: "3";
                4: "4";
                5: "5";
                6: "6";
                7: "7";
                8: "8";
                HS: "HS";
            }>;
            weekStart: z.ZodISODate;
            skillsMastered: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
            }, z.core.$strip>>;
            skillsInProgress: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
            }, z.core.$strip>>;
            upcomingSkills: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
            }, z.core.$strip>>;
            misconceptions: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                description: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>>;
            minutes: z.ZodNumber;
            accuracyBand: z.ZodEnum<{
                low: "low";
                medium: "medium";
                high: "high";
            }>;
            mathDensity: z.ZodNumber;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            summary: z.ZodNullable<z.ZodObject<{
                headline: z.ZodString;
                highlights: z.ZodTuple<[z.ZodString, z.ZodString, z.ZodString], null>;
                watchFor: z.ZodArray<z.ZodString>;
                tryAtHome: z.ZodTuple<[z.ZodString, z.ZodString], null>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly exportBackup: {
        readonly method: "GET";
        readonly path: "/api/export";
        readonly auth: "parent";
        readonly response: z.ZodObject<{
            format: z.ZodLiteral<"number-island-backup">;
            formatVersion: z.ZodLiteral<1>;
            exportedAt: z.ZodNumber;
            familyId: z.ZodString;
            events: z.ZodArray<z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>>;
            settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                key: z.ZodLiteral<"family">;
                value: z.ZodObject<{
                    'ai.feedback': z.ZodBoolean;
                    'ai.feedbackMode': z.ZodEnum<{
                        text: "text";
                        phrases: "phrases";
                    }>;
                    'ai.avatarPhoto': z.ZodBoolean;
                    'ai.parentSummary': z.ZodBoolean;
                    music: z.ZodBoolean;
                    volumes: z.ZodObject<{
                        voice: z.ZodNumber;
                        sfx: z.ZodNumber;
                        music: z.ZodNumber;
                    }, z.core.$strip>;
                    voiceRate: z.ZodNumber;
                    freeBuildAfterSession: z.ZodBoolean;
                    timezone: z.ZodString;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                key: z.ZodCustom<`child:${string}`, `child:${string}`>;
                value: z.ZodObject<{
                    sessionMinutes: z.ZodNumber;
                    dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
                    quietHours: z.ZodNullable<z.ZodObject<{
                        start: z.ZodString;
                        end: z.ZodString;
                    }, z.core.$strip>>;
                    timedChallenges: z.ZodBoolean;
                    captions: z.ZodBoolean;
                    tapOnly: z.ZodBoolean;
                    snapRadiusPx: z.ZodNumber;
                    speakOnTap: z.ZodBoolean;
                    weeklyGoal: z.ZodNumber;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>]>>;
            profiles: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                familyId: z.ZodString;
                name: z.ZodString;
                birthYear: z.ZodNumber;
                grade: z.ZodEnum<{
                    K: "K";
                    1: "1";
                    2: "2";
                    3: "3";
                    4: "4";
                    5: "5";
                    6: "6";
                    7: "7";
                    8: "8";
                    HS: "HS";
                }>;
                advanced: z.ZodBoolean;
                avatar: z.ZodObject<{
                    skinTone: z.ZodTemplateLiteral<`s${string}`>;
                    faceShape: z.ZodString;
                    hairStyle: z.ZodString;
                    hairColor: z.ZodString;
                    eyeShape: z.ZodString;
                    eyeColor: z.ZodString;
                    eyebrows: z.ZodString;
                    glasses: z.ZodNullable<z.ZodString>;
                    freckles: z.ZodBoolean;
                    beautyMark: z.ZodBoolean;
                    top: z.ZodString;
                    topColor: z.ZodString;
                    bottom: z.ZodString;
                    bottomColor: z.ZodString;
                    shoes: z.ZodString;
                    shoesColor: z.ZodString;
                    hat: z.ZodNullable<z.ZodString>;
                    accessory: z.ZodNullable<z.ZodString>;
                    buddy: z.ZodString;
                }, z.core.$strip>;
                picturePasswordHash: z.ZodNullable<z.ZodString>;
                guide: z.ZodOptional<z.ZodString>;
                avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
                skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
                createdAt: z.ZodNumber;
                updatedAt: z.ZodNumber;
                deletedAt: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    };
    readonly importBackup: {
        readonly method: "POST";
        readonly path: "/api/import";
        readonly auth: "parent";
        readonly request: z.ZodObject<{
            format: z.ZodLiteral<"number-island-backup">;
            formatVersion: z.ZodLiteral<1>;
            exportedAt: z.ZodNumber;
            familyId: z.ZodString;
            events: z.ZodArray<z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>>;
            settings: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                key: z.ZodLiteral<"family">;
                value: z.ZodObject<{
                    'ai.feedback': z.ZodBoolean;
                    'ai.feedbackMode': z.ZodEnum<{
                        text: "text";
                        phrases: "phrases";
                    }>;
                    'ai.avatarPhoto': z.ZodBoolean;
                    'ai.parentSummary': z.ZodBoolean;
                    music: z.ZodBoolean;
                    volumes: z.ZodObject<{
                        voice: z.ZodNumber;
                        sfx: z.ZodNumber;
                        music: z.ZodNumber;
                    }, z.core.$strip>;
                    voiceRate: z.ZodNumber;
                    freeBuildAfterSession: z.ZodBoolean;
                    timezone: z.ZodString;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                key: z.ZodCustom<`child:${string}`, `child:${string}`>;
                value: z.ZodObject<{
                    sessionMinutes: z.ZodNumber;
                    dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
                    quietHours: z.ZodNullable<z.ZodObject<{
                        start: z.ZodString;
                        end: z.ZodString;
                    }, z.core.$strip>>;
                    timedChallenges: z.ZodBoolean;
                    captions: z.ZodBoolean;
                    tapOnly: z.ZodBoolean;
                    snapRadiusPx: z.ZodNumber;
                    speakOnTap: z.ZodBoolean;
                    weeklyGoal: z.ZodNumber;
                }, z.core.$strip>;
                updatedAt: z.ZodNumber;
            }, z.core.$strip>]>>;
            profiles: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                familyId: z.ZodString;
                name: z.ZodString;
                birthYear: z.ZodNumber;
                grade: z.ZodEnum<{
                    K: "K";
                    1: "1";
                    2: "2";
                    3: "3";
                    4: "4";
                    5: "5";
                    6: "6";
                    7: "7";
                    8: "8";
                    HS: "HS";
                }>;
                advanced: z.ZodBoolean;
                avatar: z.ZodObject<{
                    skinTone: z.ZodTemplateLiteral<`s${string}`>;
                    faceShape: z.ZodString;
                    hairStyle: z.ZodString;
                    hairColor: z.ZodString;
                    eyeShape: z.ZodString;
                    eyeColor: z.ZodString;
                    eyebrows: z.ZodString;
                    glasses: z.ZodNullable<z.ZodString>;
                    freckles: z.ZodBoolean;
                    beautyMark: z.ZodBoolean;
                    top: z.ZodString;
                    topColor: z.ZodString;
                    bottom: z.ZodString;
                    bottomColor: z.ZodString;
                    shoes: z.ZodString;
                    shoesColor: z.ZodString;
                    hat: z.ZodNullable<z.ZodString>;
                    accessory: z.ZodNullable<z.ZodString>;
                    buddy: z.ZodString;
                }, z.core.$strip>;
                picturePasswordHash: z.ZodNullable<z.ZodString>;
                guide: z.ZodOptional<z.ZodString>;
                avatarMade: z.ZodOptional<z.ZodLiteral<true>>;
                skipPlacement: z.ZodOptional<z.ZodLiteral<true>>;
                createdAt: z.ZodNumber;
                updatedAt: z.ZodNumber;
                deletedAt: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            imported: z.ZodObject<{
                events: z.ZodNumber;
                settings: z.ZodNumber;
                profiles: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>;
    };
    readonly deleteChild: {
        readonly method: "DELETE";
        readonly path: "/api/children/:id";
        readonly auth: "parent";
        readonly params: z.ZodObject<{
            id: z.ZodString;
        }, z.core.$strip>;
        readonly response: z.ZodObject<{
            ok: z.ZodLiteral<true>;
        }, z.core.$strip>;
    };
};
export type ApiRouteName = keyof typeof apiRoutes;
//# sourceMappingURL=api.d.ts.map