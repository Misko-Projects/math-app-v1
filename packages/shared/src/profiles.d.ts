import { z } from 'zod';
import type { AvatarSpec } from './avatar';
import type { AgeBand, Grade } from './basics';
import type { ChildId, FamilyId, GuideId } from './ids';
import type { ChildSettings } from './settings';
export interface ChildProfile {
    id: ChildId;
    familyId: FamilyId;
    name: string;
    birthYear: number;
    grade: Grade;
    advanced: boolean;
    avatar: AvatarSpec;
    picturePasswordHash: string | null;
    /**
     * The guide the child chose (05 §1, §10). Absent until the child chooses: the chooser then comes
     * before their next session. Synced with the profile (LWW). An id this build does not know is
     * kept and drawn as the first guide.
     */
    guide?: GuideId;
    /**
     * The child has been through the Character Creator (05 §10 step 2). Absent: the creator opens
     * once, after the guide chooser, on the stored look. Synced with the profile (LWW).
     */
    avatarMade?: true;
    /**
     * The placement adventure (05 §10 step 4) is not offered to this child: seeded demo and test
     * profiles that start on the island. Absent for every real child: the adventure is offered until
     * a measured placement completes (whether one has is read from the event log, not from here).
     */
    skipPlacement?: true;
    createdAt: number;
    updatedAt: number;
    deletedAt?: number;
}
export declare const childProfileSchema: z.ZodObject<{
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
}, z.core.$strip>;
/** What pure engine functions need about a child. */
export interface ChildContext {
    childId: ChildId;
    grade: Grade;
    ageBand: AgeBand;
    advanced: boolean;
    isK: boolean;
    settings: ChildSettings;
}
export declare const childContextSchema: z.ZodObject<{
    childId: z.ZodString;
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
    ageBand: z.ZodEnum<{
        "5-6": "5-6";
        "7-8": "7-8";
        "9-10": "9-10";
        "11-12": "11-12";
        "13-14": "13-14";
    }>;
    advanced: z.ZodBoolean;
    isK: z.ZodBoolean;
    settings: z.ZodObject<{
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
}, z.core.$strip>;
//# sourceMappingURL=profiles.d.ts.map