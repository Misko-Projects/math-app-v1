import type { AvatarSpec } from '../avatar';
export interface AvatarOption {
    readonly id: string;
    /** Plain words a child can read or hear. */
    readonly label: string;
}
export interface HairColorOption extends AvatarOption {
    readonly group: 'natural' | 'fun';
}
/** 12 skin tones, lightest (s01) to deepest (s12). */
export declare const SKIN_TONES: readonly AvatarOption[];
/** 4 face shapes. */
export declare const FACE_SHAPES: readonly AvatarOption[];
/** 16 hair styles, two of them covered (05 §9). */
export declare const HAIR_STYLES: readonly AvatarOption[];
/** Hair styles that cover the hair: drawn in the top's colour, never in a hair colour. */
export declare const COVERED_HAIR_STYLES: readonly string[];
/** 10 natural hair colours and 6 fun ones. */
export declare const HAIR_COLORS: readonly HairColorOption[];
/** 6 eye shapes. */
export declare const EYE_SHAPES: readonly AvatarOption[];
/** 8 eye colours. */
export declare const EYE_COLORS: readonly AvatarOption[];
/** 5 eyebrow shapes. */
export declare const EYEBROWS: readonly AvatarOption[];
/** 6 kinds of glasses (AvatarSpec.glasses is null for none). */
export declare const GLASSES: readonly AvatarOption[];
/** 12 tops; `top-festival` starts locked (GameData.outfits). */
export declare const TOPS: readonly AvatarOption[];
/** 8 bottoms. */
export declare const BOTTOMS: readonly AvatarOption[];
/** 6 kinds of shoes. */
export declare const SHOES: readonly AvatarOption[];
/** 12 felt colours for the top, the bottom, the shoes and a covered hair style. */
export declare const CLOTH_COLORS: readonly AvatarOption[];
/** Hats (AvatarSpec.hat is null for none); the three `hat-` ones start locked. */
export declare const HATS: readonly AvatarOption[];
/** Accessories (AvatarSpec.accessory is null for none); the two `accessory-` ones start locked. */
export declare const ACCESSORIES: readonly AvatarOption[];
/** The option list of each AvatarSpec field that holds an option id. */
export declare const AVATAR_OPTIONS: {
    readonly skinTone: readonly AvatarOption[];
    readonly faceShape: readonly AvatarOption[];
    readonly hairStyle: readonly AvatarOption[];
    readonly hairColor: readonly HairColorOption[];
    readonly eyeShape: readonly AvatarOption[];
    readonly eyeColor: readonly AvatarOption[];
    readonly eyebrows: readonly AvatarOption[];
    readonly glasses: readonly AvatarOption[];
    readonly top: readonly AvatarOption[];
    readonly topColor: readonly AvatarOption[];
    readonly bottom: readonly AvatarOption[];
    readonly bottomColor: readonly AvatarOption[];
    readonly shoes: readonly AvatarOption[];
    readonly shoesColor: readonly AvatarOption[];
    readonly hat: readonly AvatarOption[];
    readonly accessory: readonly AvatarOption[];
};
export type AvatarOptionField = keyof typeof AVATAR_OPTIONS;
/** Fields that may be null (nothing worn). */
declare const OPTIONAL_FIELDS: readonly ["glasses", "hat", "accessory"];
type OptionalField = (typeof OPTIONAL_FIELDS)[number];
/** What a required field draws when its id is unknown (the setup's starting look). */
export declare const AVATAR_FALLBACK: Readonly<Record<Exclude<AvatarOptionField, OptionalField>, string>>;
/**
 * Old or other spellings, read before the fallback. The placeholder avatar (before #19) knew
 * `grey`; ids are added here whenever an option is merged into another.
 */
export declare const AVATAR_ALIASES: Partial<Record<AvatarOptionField, Readonly<Record<string, string>>>>;
/** The AvatarSpec fields the renderer draws, every id a known option (null = nothing worn). */
export type ResolvedAvatar = Omit<AvatarSpec, 'buddy'>;
/** The option id a stored value draws as: itself if known, else its alias, else undefined. */
export declare function knownOption(field: AvatarOptionField, id: unknown): string | undefined;
/**
 * The look a stored (or partial, or older) spec draws as: every id known, unknown ids read through
 * AVATAR_ALIASES, then AVATAR_FALLBACK (a worn item with an unknown id is not drawn). Never throws.
 */
export declare function resolveAvatar(spec: Partial<Record<keyof AvatarSpec, unknown>>): ResolvedAvatar;
export {};
//# sourceMappingURL=options.d.ts.map