import type { AvatarSpec } from '../avatar';

/*
 * The Character Creator's option lists (05 §9, 06 §2; issue #19). Pure data: ids, and a label a
 * child can read or hear for each option (plain words, a hair style by what it is; no option is
 * called "normal" or "default").
 *
 * Ids are stored in profiles (AvatarSpec), so they are only ever added, never renamed or removed.
 * An id that is not (or no longer) in a list is read through AVATAR_ALIASES, then falls back to the
 * category's AVATAR_FALLBACK when drawn (resolveAvatar): a profile made before an option existed, or with
 * an id from the old placeholder, still draws a sensible character, and nothing is migrated.
 *
 * Every option is open to every child: no option changes the body or is meant for one gender.
 * Options that start locked are the ones in GameData.outfits (progression.yaml); this file lists
 * them like any other, and the creator reads the lock from game data.
 */

export interface AvatarOption {
  readonly id: string;
  /** Plain words a child can read or hear. */
  readonly label: string;
}

export interface HairColorOption extends AvatarOption {
  readonly group: 'natural' | 'fun';
}

const o = (id: string, label: string): AvatarOption => ({ id, label });

/** 12 skin tones, lightest (s01) to deepest (s12). */
export const SKIN_TONES: readonly AvatarOption[] = Array.from({ length: 12 }, (_, i) =>
  o(`s${String(i + 1).padStart(2, '0')}`, `Skin tone ${i + 1}`),
);

/** 4 face shapes. */
export const FACE_SHAPES: readonly AvatarOption[] = [
  o('round', 'Round face'),
  o('oval', 'Oval face'),
  o('heart', 'Heart face'),
  o('square', 'Square face'),
];

/** 16 hair styles, two of them covered (05 §9). */
export const HAIR_STYLES: readonly AvatarOption[] = [
  o('buzz', 'Buzz cut'),
  o('short', 'Short hair'),
  o('bob', 'Bob'),
  o('long', 'Long hair'),
  o('ponytail', 'Ponytail'),
  o('pigtails', 'Pigtails'),
  o('bun', 'Bun'),
  o('curly', 'Curly hair'),
  o('coily', 'Coily hair'),
  o('afro', 'Afro'),
  o('afro-puffs', 'Afro puffs'),
  o('braids', 'Braids'),
  o('cornrows', 'Cornrows'),
  o('locs', 'Locs'),
  o('hijab', 'Hijab'),
  o('head-wrap', 'Head wrap'),
];

/** Hair styles that cover the hair: drawn in the top's colour, never in a hair colour. */
export const COVERED_HAIR_STYLES: readonly string[] = ['hijab', 'head-wrap'];

/** 10 natural hair colours and 6 fun ones. */
export const HAIR_COLORS: readonly HairColorOption[] = [
  { id: 'black', label: 'Black', group: 'natural' },
  { id: 'dark-brown', label: 'Dark brown', group: 'natural' },
  { id: 'brown', label: 'Brown', group: 'natural' },
  { id: 'light-brown', label: 'Light brown', group: 'natural' },
  { id: 'auburn', label: 'Auburn', group: 'natural' },
  { id: 'red', label: 'Red', group: 'natural' },
  { id: 'blonde', label: 'Blonde', group: 'natural' },
  { id: 'light-blonde', label: 'Light blonde', group: 'natural' },
  { id: 'gray', label: 'Gray', group: 'natural' },
  { id: 'white', label: 'White', group: 'natural' },
  { id: 'sky-blue', label: 'Sky blue', group: 'fun' },
  { id: 'lilac', label: 'Lilac', group: 'fun' },
  { id: 'pink', label: 'Pink', group: 'fun' },
  { id: 'mint', label: 'Mint green', group: 'fun' },
  { id: 'teal', label: 'Teal', group: 'fun' },
  { id: 'orange', label: 'Orange', group: 'fun' },
];

/** 6 eye shapes. */
export const EYE_SHAPES: readonly AvatarOption[] = [
  o('round', 'Round eyes'),
  o('almond', 'Almond eyes'),
  o('wide', 'Big eyes'),
  o('monolid', 'Monolid eyes'),
  o('hooded', 'Hooded eyes'),
  o('upturned', 'Upturned eyes'),
];

/** 8 eye colours. */
export const EYE_COLORS: readonly AvatarOption[] = [
  o('dark-brown', 'Dark brown'),
  o('brown', 'Brown'),
  o('hazel', 'Hazel'),
  o('amber', 'Amber'),
  o('green', 'Green'),
  o('blue', 'Blue'),
  o('gray', 'Gray'),
  o('teal', 'Teal'),
];

/** 5 eyebrow shapes. */
export const EYEBROWS: readonly AvatarOption[] = [
  o('soft', 'Soft eyebrows'),
  o('straight', 'Straight eyebrows'),
  o('arched', 'Arched eyebrows'),
  o('thick', 'Thick eyebrows'),
  o('fine', 'Thin eyebrows'),
];

/** 6 kinds of glasses (AvatarSpec.glasses is null for none). */
export const GLASSES: readonly AvatarOption[] = [
  o('round', 'Round glasses'),
  o('square', 'Square glasses'),
  o('oval', 'Oval glasses'),
  o('cat-eye', 'Cat-eye glasses'),
  o('chunky', 'Big glasses'),
  o('wire', 'Thin glasses'),
];

/** 12 tops; `top-festival` starts locked (GameData.outfits). */
export const TOPS: readonly AvatarOption[] = [
  o('tee', 'T-shirt'),
  o('long-sleeve', 'Long sleeves'),
  o('stripes', 'Striped shirt'),
  o('hoodie', 'Hoodie'),
  o('sweater', 'Sweater'),
  o('polo', 'Polo shirt'),
  o('button-up', 'Button shirt'),
  o('dress', 'Dress'),
  o('tunic', 'Tunic'),
  o('raincoat', 'Raincoat'),
  o('jersey', 'Sports shirt'),
  o('top-festival', 'Festival shirt'),
];

/** 8 bottoms. */
export const BOTTOMS: readonly AvatarOption[] = [
  o('shorts', 'Shorts'),
  o('trousers', 'Trousers'),
  o('joggers', 'Joggers'),
  o('leggings', 'Leggings'),
  o('skirt', 'Skirt'),
  o('long-skirt', 'Long skirt'),
  o('overalls', 'Overalls'),
  o('cargo', 'Cargo shorts'),
];

/** 6 kinds of shoes. */
export const SHOES: readonly AvatarOption[] = [
  o('sneakers', 'Sneakers'),
  o('sandals', 'Sandals'),
  o('boots', 'Boots'),
  o('rain-boots', 'Rain boots'),
  o('slip-ons', 'Slip-on shoes'),
  o('strap-shoes', 'Strap shoes'),
];

/** 12 felt colours for the top, the bottom, the shoes and a covered hair style. */
export const CLOTH_COLORS: readonly AvatarOption[] = [
  o('sea', 'Sea blue'),
  o('sand', 'Sand'),
  o('coral', 'Coral'),
  o('sunshine', 'Sunshine yellow'),
  o('leaf', 'Leaf green'),
  o('sky', 'Sky blue'),
  o('flower', 'Flower purple'),
  o('navy', 'Navy'),
  o('berry', 'Berry red'),
  o('cream', 'Cream'),
  o('charcoal', 'Charcoal'),
  o('plum', 'Plum'),
];

/** Hats (AvatarSpec.hat is null for none); the three `hat-` ones start locked. */
export const HATS: readonly AvatarOption[] = [
  o('cap', 'Cap'),
  o('beanie', 'Beanie'),
  o('sun-hat', 'Sun hat'),
  o('hat-captain', 'Captain hat'),
  o('hat-flower-crown', 'Flower crown'),
  o('hat-festival', 'Festival hat'),
];

/** Accessories (AvatarSpec.accessory is null for none); the two `accessory-` ones start locked. */
export const ACCESSORIES: readonly AvatarOption[] = [
  o('scarf', 'Scarf'),
  o('bow', 'Bow'),
  o('accessory-shell-necklace', 'Shell necklace'),
  o('accessory-star-cape', 'Star cape'),
];

/** The option list of each AvatarSpec field that holds an option id. */
export const AVATAR_OPTIONS = {
  skinTone: SKIN_TONES,
  faceShape: FACE_SHAPES,
  hairStyle: HAIR_STYLES,
  hairColor: HAIR_COLORS,
  eyeShape: EYE_SHAPES,
  eyeColor: EYE_COLORS,
  eyebrows: EYEBROWS,
  glasses: GLASSES,
  top: TOPS,
  topColor: CLOTH_COLORS,
  bottom: BOTTOMS,
  bottomColor: CLOTH_COLORS,
  shoes: SHOES,
  shoesColor: CLOTH_COLORS,
  hat: HATS,
  accessory: ACCESSORIES,
} as const satisfies Record<string, readonly AvatarOption[]>;

export type AvatarOptionField = keyof typeof AVATAR_OPTIONS;

/** Fields that may be null (nothing worn). */
const OPTIONAL_FIELDS = ['glasses', 'hat', 'accessory'] as const;
type OptionalField = (typeof OPTIONAL_FIELDS)[number];

/** What a required field draws when its id is unknown (the setup's starting look). */
export const AVATAR_FALLBACK: Readonly<Record<Exclude<AvatarOptionField, OptionalField>, string>> =
  {
    skinTone: 's06',
    faceShape: 'round',
    hairStyle: 'short',
    hairColor: 'brown',
    eyeShape: 'round',
    eyeColor: 'brown',
    eyebrows: 'soft',
    top: 'tee',
    topColor: 'sea',
    bottom: 'shorts',
    bottomColor: 'sand',
    shoes: 'sneakers',
    shoesColor: 'coral',
  };

/**
 * Old or other spellings, read before the fallback. The placeholder avatar (before #19) knew
 * `grey`; ids are added here whenever an option is merged into another.
 */
export const AVATAR_ALIASES: Partial<Record<AvatarOptionField, Readonly<Record<string, string>>>> =
  {
    hairColor: { grey: 'gray', blond: 'blonde', 'light-blond': 'light-blonde' },
    eyeColor: { grey: 'gray' },
  };

/** The AvatarSpec fields the renderer draws, every id a known option (null = nothing worn). */
export type ResolvedAvatar = Omit<AvatarSpec, 'buddy'>;

const known = new Map<AvatarOptionField, ReadonlySet<string>>(
  (Object.keys(AVATAR_OPTIONS) as AvatarOptionField[]).map((f) => [
    f,
    new Set(AVATAR_OPTIONS[f].map((x) => x.id)),
  ]),
);

/** The option id a stored value draws as: itself if known, else its alias, else undefined. */
export function knownOption(field: AvatarOptionField, id: unknown): string | undefined {
  if (typeof id !== 'string') return undefined;
  const ids = known.get(field);
  if (ids?.has(id)) return id;
  const alias = AVATAR_ALIASES[field]?.[id];
  return alias && ids?.has(alias) ? alias : undefined;
}

/**
 * The look a stored (or partial, or older) spec draws as: every id known, unknown ids read through
 * AVATAR_ALIASES, then AVATAR_FALLBACK (a worn item with an unknown id is not drawn). Never throws.
 */
export function resolveAvatar(spec: Partial<Record<keyof AvatarSpec, unknown>>): ResolvedAvatar {
  const req = (f: keyof typeof AVATAR_FALLBACK) => knownOption(f, spec[f]) ?? AVATAR_FALLBACK[f];
  const opt = (f: OptionalField) => (spec[f] == null ? null : (knownOption(f, spec[f]) ?? null));
  return {
    skinTone: req('skinTone') as `s${string}`,
    faceShape: req('faceShape'),
    hairStyle: req('hairStyle'),
    hairColor: req('hairColor'),
    eyeShape: req('eyeShape'),
    eyeColor: req('eyeColor'),
    eyebrows: req('eyebrows'),
    glasses: opt('glasses'),
    freckles: spec.freckles === true,
    beautyMark: spec.beautyMark === true,
    top: req('top'),
    topColor: req('topColor'),
    bottom: req('bottom'),
    bottomColor: req('bottomColor'),
    shoes: req('shoes'),
    shoesColor: req('shoesColor'),
    hat: opt('hat'),
    accessory: opt('accessory'),
  };
}
