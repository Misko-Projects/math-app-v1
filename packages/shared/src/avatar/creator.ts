import type { AvatarSpec, AvatarSuggestion } from '../avatar';
import { avatarSuggestionSchema } from '../avatar';
import {
  AVATAR_OPTIONS,
  type AvatarOptionField,
  COVERED_HAIR_STYLES,
  knownOption,
  type ResolvedAvatar,
  resolveAvatar,
} from './options';

/*
 * The Character Creator's model (05 §9, 06 §2; issue #19): its tabs, the dice, the locked options
 * and the pieces one choice hides. Pure, so the screen, the app and the photo entry (#24) share it.
 */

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
export const CREATOR_TABS: readonly CreatorTab[] = [
  { id: 'me', pages: [{ id: 'me', sections: ['skinTone', 'faceShape'] }] },
  {
    id: 'hair',
    pages: [
      { id: 'hairStyle', sections: ['hairStyle'] },
      { id: 'hairColor', sections: ['hairColor'] },
    ],
  },
  { id: 'eyes', pages: [{ id: 'eyes', sections: ['eyeShape', 'eyeColor', 'eyebrows'] }] },
  { id: 'extras', pages: [{ id: 'extras', sections: ['glasses', 'marks'] }] },
  {
    id: 'clothes',
    pages: [
      { id: 'top', sections: ['top', 'topColor'] },
      { id: 'bottom', sections: ['bottom', 'bottomColor'] },
      { id: 'shoes', sections: ['shoes', 'shoesColor'] },
    ],
  },
  { id: 'hats', pages: [{ id: 'hats', sections: ['hat', 'accessory'] }] },
  { id: 'buddy', pages: [{ id: 'buddy', sections: ['buddy'] }] },
];

/** Fields that may be empty (nothing worn): their row starts with a "none" tile. */
export const CREATOR_NONE_FIELDS: ReadonlySet<AvatarOptionField> = new Set([
  'glasses',
  'hat',
  'accessory',
]);

/** The option ids that start locked (GameData.outfits) and are not yet unlocked for the family. */
export function lockedOptions(
  outfits: readonly { readonly option: string }[],
  unlocked: readonly string[],
): ReadonlySet<string> {
  const open = new Set(unlocked);
  return new Set(outfits.map((o) => o.option).filter((id) => !open.has(id)));
}

/**
 * What the child chose but cannot see: a bow is not drawn under a hat (19a's renderer rule,
 * art/avatar/extras.tsx). The bow stays chosen and comes back when the hat comes off.
 */
export function hiddenPieces(look: Pick<AvatarSpec, 'hat' | 'accessory'>): 'bow'[] {
  return look.accessory === 'bow' && look.hat !== null ? ['bow'] : [];
}

/** Whether the hair is a covering (hijab, head wrap): it is cut from the top's felt. */
export function isCoveredHair(hairStyle: string): boolean {
  return COVERED_HAIR_STYLES.includes(hairStyle);
}

/**
 * The dice (06 §2): a new outfit and hairdo, never a new child. It changes hair style and colour,
 * eyes, brows, glasses, clothes and their colours, hat and accessory. It keeps skin tone, face
 * shape, freckles, beauty mark and buddy, and never moves into or out of a covering (hijab, head
 * wrap: a family's choice, not a dice roll). It never picks a locked option. `rnd` returns [0, 1).
 */
export function randomLook(
  current: AvatarSpec,
  rnd: () => number,
  locked: ReadonlySet<string>,
): AvatarSpec {
  const pick = (field: AvatarOptionField, keep?: (id: string) => boolean): string => {
    const ids = AVATAR_OPTIONS[field]
      .map((o) => o.id)
      .filter((id) => !locked.has(id) && (keep ? keep(id) : true));
    return ids[Math.floor(rnd() * ids.length) % ids.length] ?? (current[field] as string);
  };
  const maybe = (field: 'glasses' | 'hat' | 'accessory', chance: number): string | null =>
    rnd() < chance ? pick(field) : null;
  const covered = isCoveredHair(current.hairStyle);
  for (let tries = 0; tries < 8; tries += 1) {
    const next: AvatarSpec = {
      ...current,
      hairStyle: covered ? current.hairStyle : pick('hairStyle', (id) => !isCoveredHair(id)),
      hairColor: pick('hairColor'),
      eyeShape: pick('eyeShape'),
      eyeColor: pick('eyeColor'),
      eyebrows: pick('eyebrows'),
      glasses: maybe('glasses', 0.3),
      top: pick('top'),
      topColor: pick('topColor'),
      bottom: pick('bottom'),
      bottomColor: pick('bottomColor'),
      shoes: pick('shoes'),
      shoesColor: pick('shoesColor'),
      hat: maybe('hat', 0.35),
      accessory: maybe('accessory', 0.35),
    };
    if (!sameLook(next, current)) return next;
  }
  return current;
}

/** Every field equal (the buddy included). */
export function sameLook(a: AvatarSpec, b: AvatarSpec): boolean {
  return (Object.keys(a) as (keyof AvatarSpec)[]).every((k) => a[k] === b[k]);
}

/**
 * The photo entry (#24): the creator opens on the stored look with the suggestion's known options
 * laid over it, for the child to adjust and confirm (saved with source `photo-suggestion`). A
 * suggestion that fails its schema changes nothing; an unknown or locked id keeps the stored one.
 */
export function creatorStartFromSuggestion(
  stored: AvatarSpec,
  suggestion: unknown,
  locked: ReadonlySet<string> = new Set(),
): AvatarSpec {
  const parsed = avatarSuggestionSchema.safeParse(suggestion);
  if (!parsed.success) return stored;
  const s: AvatarSuggestion = parsed.data;
  const take = (field: AvatarOptionField, id: string, fallback: string): string => {
    const known = knownOption(field, id);
    return known !== undefined && !locked.has(known) ? known : fallback;
  };
  const glasses =
    s.glasses === null
      ? null
      : (() => {
          const known = knownOption('glasses', s.glasses);
          return known !== undefined && !locked.has(known) ? known : stored.glasses;
        })();
  return {
    ...stored,
    skinTone: take('skinTone', s.skinTone, stored.skinTone) as AvatarSpec['skinTone'],
    hairStyle: take('hairStyle', s.hairStyle, stored.hairStyle),
    hairColor: take('hairColor', s.hairColor, stored.hairColor),
    eyeColor: take('eyeColor', s.eyeColor, stored.eyeColor),
    eyebrows: take('eyebrows', s.eyebrows, stored.eyebrows),
    glasses,
    freckles: s.freckles,
  };
}

const label = (field: AvatarOptionField, id: string | null): string | null =>
  id === null ? null : (AVATAR_OPTIONS[field].find((o) => o.id === id)?.label ?? null);

/**
 * The doll in words for a screen reader (06 §7), following every choice, e.g. "Skin tone 6, round
 * face, curly hair, black; round eyes, brown; T-shirt, sea blue; shorts, sand; sneakers, coral".
 * Built from the option labels only (no gendered words).
 */
export function describeLook(spec: Partial<Record<keyof AvatarSpec, unknown>>): string {
  const look: ResolvedAvatar = resolveAvatar(spec);
  const parts = [
    `${label('skinTone', look.skinTone)}, ${label('faceShape', look.faceShape)?.toLowerCase()}`,
    isCoveredHair(look.hairStyle)
      ? `${label('hairStyle', look.hairStyle)}`
      : `${label('hairStyle', look.hairStyle)}, ${label('hairColor', look.hairColor)?.toLowerCase()}`,
    `${label('eyeShape', look.eyeShape)}, ${label('eyeColor', look.eyeColor)?.toLowerCase()}`,
    label('glasses', look.glasses),
    look.freckles ? 'freckles' : null,
    look.beautyMark ? 'a beauty mark' : null,
    `${label('top', look.top)}, ${label('topColor', look.topColor)?.toLowerCase()}`,
    `${label('bottom', look.bottom)}, ${label('bottomColor', look.bottomColor)?.toLowerCase()}`,
    `${label('shoes', look.shoes)}, ${label('shoesColor', look.shoesColor)?.toLowerCase()}`,
    label('hat', look.hat),
    label('accessory', look.accessory),
  ];
  return parts.filter((p): p is string => p !== null).join('; ');
}
