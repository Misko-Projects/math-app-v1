import { z } from 'zod';
import type { ResidentId } from './ids';
/** `s01`..`s12` (05 §9: 12 skin tones). */
export declare const SKIN_TONE_PATTERN: RegExp;
export interface AvatarSpec {
    skinTone: `s${string}`;
    faceShape: string;
    hairStyle: string;
    hairColor: string;
    eyeShape: string;
    eyeColor: string;
    eyebrows: string;
    glasses: string | null;
    freckles: boolean;
    beautyMark: boolean;
    top: string;
    topColor: string;
    bottom: string;
    bottomColor: string;
    shoes: string;
    shoesColor: string;
    hat: string | null;
    accessory: string | null;
    buddy: ResidentId;
}
export declare const skinToneSchema: z.ZodTemplateLiteral<`s${string}`>;
export declare const avatarSpecSchema: z.ZodObject<{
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
/** 07 §4 output: creator option ids only, never free text or sensitive inferences. */
export type AvatarSuggestion = Pick<AvatarSpec, 'skinTone' | 'hairStyle' | 'hairColor' | 'eyeColor' | 'eyebrows' | 'glasses' | 'freckles'>;
export declare const avatarSuggestionSchema: z.ZodObject<{
    skinTone: z.ZodTemplateLiteral<`s${string}`>;
    hairColor: z.ZodString;
    hairStyle: z.ZodString;
    eyeColor: z.ZodString;
    eyebrows: z.ZodString;
    glasses: z.ZodNullable<z.ZodString>;
    freckles: z.ZodBoolean;
}, z.core.$strip>;
//# sourceMappingURL=avatar.d.ts.map