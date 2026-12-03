import type { AvatarSpec } from '../avatar';
import { type AvatarOptionField } from './options';
/** A group of tiles: an option field, the two face marks (on/off tiles) or the buddy row. */
export type CreatorSection = AvatarOptionField | 'marks' | 'buddy';
/** One page of a tab. A tab with more than one page shows a chip per page above its tiles. */
export interface CreatorPage {
    readonly id: string;
    readonly sections: readonly CreatorSection[];
}
export interface CreatorTab {
    readonly id: 'me' | 'hair' | 'eyes' | 'extras' | 'clothes' | 'hats' | 'buddy';
    readonly pages: readonly CreatorPage[];
}
/**
 * The 7 tabs. Every page fits 4 rows of 7 tiles under a chip row at 960 × 600 (task 0 measure):
 * hair styles 3 rows, hair colours 3, eyes 1 + 2 + 1, a top's 12 styles and 12 colours 2 + 2.
 */
export declare const CREATOR_TABS: readonly CreatorTab[];
/** Fields that may be empty (nothing worn): their row starts with a "none" tile. */
export declare const CREATOR_NONE_FIELDS: ReadonlySet<AvatarOptionField>;
/** The option ids that start locked (GameData.outfits) and are not yet unlocked for the family. */
export declare function lockedOptions(outfits: readonly {
    readonly option: string;
}[], unlocked: readonly string[]): ReadonlySet<string>;
/**
 * What the child chose but cannot see: a bow is not drawn under a hat (19a's renderer rule,
 * art/avatar/extras.tsx). The bow stays chosen and comes back when the hat comes off.
 */
export declare function hiddenPieces(look: Pick<AvatarSpec, 'hat' | 'accessory'>): 'bow'[];
/** Whether the hair is a covering (hijab, head wrap): it is cut from the top's felt. */
export declare function isCoveredHair(hairStyle: string): boolean;
/**
 * The dice (06 §2): a new outfit and hairdo, never a new child. It changes hair style and colour,
 * eyes, brows, glasses, clothes and their colours, hat and accessory. It keeps skin tone, face
 * shape, freckles, beauty mark and buddy, and never moves into or out of a covering (hijab, head
 * wrap: a family's choice, not a dice roll). It never picks a locked option. `rnd` returns [0, 1).
 */
export declare function randomLook(current: AvatarSpec, rnd: () => number, locked: ReadonlySet<string>): AvatarSpec;
/** Every field equal (the buddy included). */
export declare function sameLook(a: AvatarSpec, b: AvatarSpec): boolean;
/**
 * The photo entry (#24): the creator opens on the stored look with the suggestion's known options
 * laid over it, for the child to adjust and confirm (saved with source `photo-suggestion`). A
 * suggestion that fails its schema changes nothing; an unknown or locked id keeps the stored one.
 */
export declare function creatorStartFromSuggestion(stored: AvatarSpec, suggestion: unknown, locked?: ReadonlySet<string>): AvatarSpec;
/**
 * The doll in words for a screen reader (06 §7), following every choice, e.g. "Skin tone 6, round
 * face, curly hair, black; round eyes, brown; T-shirt, sea blue; shorts, sand; sneakers, coral".
 * Built from the option labels only (no gendered words).
 */
export declare function describeLook(spec: Partial<Record<keyof AvatarSpec, unknown>>): string;
//# sourceMappingURL=creator.d.ts.map