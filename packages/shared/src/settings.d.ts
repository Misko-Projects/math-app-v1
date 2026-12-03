import { z } from 'zod';
import type { Grade } from './basics';
import type { ChildId } from './ids';
export interface FamilySettings {
    'ai.feedback': boolean;
    'ai.feedbackMode': 'phrases' | 'text';
    'ai.avatarPhoto': boolean;
    'ai.parentSummary': boolean;
    music: boolean;
    volumes: {
        voice: number;
        sfx: number;
        music: number;
    };
    voiceRate: number;
    freeBuildAfterSession: boolean;
    timezone: string;
}
export interface ChildSettings {
    sessionMinutes: number;
    dailyCapMinutes: number | null;
    quietHours: {
        start: string;
        end: string;
    } | null;
    timedChallenges: boolean;
    captions: boolean;
    tapOnly: boolean;
    snapRadiusPx: number;
    speakOnTap: boolean;
    weeklyGoal: number;
}
/** True when `tz` is an IANA zone the runtime's Intl knows (Node, browsers and workerd all ship ICU). */
export declare function isValidTimeZone(tz: string): boolean;
export declare const familySettingsSchema: z.ZodObject<{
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
export declare const HH_MM_PATTERN: RegExp;
export declare const childSettingsSchema: z.ZodObject<{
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
/** Value schema per settings-document kind. */
export declare const settingsSchemas: {
    readonly family: z.ZodObject<{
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
    readonly child: z.ZodObject<{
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
};
export type ChildSettingsKey = `child:${ChildId}`;
export type SettingsKey = 'family' | ChildSettingsKey;
export declare const childSettingsKeySchema: z.ZodCustom<`child:${string}`, `child:${string}`>;
export declare const settingsKeySchema: z.ZodUnion<readonly [z.ZodLiteral<"family">, z.ZodCustom<`child:${string}`, `child:${string}`>]>;
/** `"family"` with no argument (or null), `"child:<childId>"` otherwise. */
export declare function settingsKey(): 'family';
export declare function settingsKey(childId: ChildId): ChildSettingsKey;
export declare function settingsKey(childId?: ChildId | null): SettingsKey;
/** Inverse of `settingsKey()`; null when the string is not a valid settings key. */
export declare function parseSettingsKey(key: string): {
    kind: 'family';
} | {
    kind: 'child';
    childId: ChildId;
} | null;
/** One stored/synced settings document; the whole `value` is the LWW unit. */
export type SettingsDocument = {
    key: 'family';
    value: FamilySettings;
    updatedAt: number;
} | {
    key: ChildSettingsKey;
    value: ChildSettings;
    updatedAt: number;
};
export declare const settingsDocumentSchema: z.ZodUnion<readonly [z.ZodObject<{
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
}, z.core.$strip>]>;
/** A partial family document: any field may be missing, and `volumes` may itself be partial. */
export type FamilySettingsInput = Partial<Omit<FamilySettings, 'volumes'>> & {
    volumes?: Partial<FamilySettings['volumes']>;
};
export type ChildSettingsInput = Partial<ChildSettings>;
export declare const DEFAULT_TIMEZONE = "UTC";
/**
 * Family defaults. AI flags off and `ai.feedbackMode` 'phrases' (07 §2, §8.6). Spec-less choices:
 * music on (05 §12: music is a feature, ducked under narration and off during lessons at runtime),
 * volumes voice 1 / sfx 0.8 / music 0.5, voiceRate 1, freeBuildAfterSession false (05 §8: the
 * parent *may* allow it), timezone from the caller (the device's zone at setup) or 'UTC'.
 */
export declare function defaultFamilySettings(timezone?: string): FamilySettings;
/**
 * Child defaults by grade (02 §5.8, 04 §6.1, 06 §7). Grades above 3 reuse the G3 values
 * (the spec states K–3 only).
 */
export declare function defaultChildSettings(grade: Grade): ChildSettings;
/**
 * Fills defaults for a partial settings document (pure; does not validate).
 * - `withSettingDefaults({ kind: 'family', value, timezone? })` → FamilySettings
 * - `withSettingDefaults({ kind: 'child', value, grade })` → ChildSettings
 * Keys that are missing or `undefined` take the default; a full document is returned unchanged.
 */
export declare function withSettingDefaults(input: {
    kind: 'family';
    value?: FamilySettingsInput | null;
    timezone?: string;
}): FamilySettings;
export declare function withSettingDefaults(input: {
    kind: 'child';
    value?: ChildSettingsInput | null;
    grade: Grade;
}): ChildSettings;
//# sourceMappingURL=settings.d.ts.map