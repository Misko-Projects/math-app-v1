import type { AvatarSpec, CreatorSection, ResolvedAvatar } from '@number-island/shared';
import type { DollPart } from '../../art/avatar/AvatarDoll';

/*
 * The creator's pictures: each shows only the piece that varies, as large as its tile allows, on
 * the child's own skin and head shape where the piece needs them (look check 2). Doll units: 200
 * wide, the feet at y 248, the head scaled 1.2 about the neck at (100, 132). Crops are square, but
 * the eyes: a strip across both eyes and brows, so the eye shape is the largest thing on its tile.
 */

type Field = keyof ResolvedAvatar;
const FACE: readonly Field[] = [
  'skinTone',
  'faceShape',
  'eyeShape',
  'eyeColor',
  'eyebrows',
  'hairColor',
  'freckles',
  'beautyMark',
];

interface Picture {
  readonly parts: readonly DollPart[];
  readonly viewBox: string;
  /** The look fields this picture can show (its cache key). */
  readonly shows: readonly Field[];
}

export const PICTURES = {
  /** The hair on the child's own head (skin and hair tiles). */
  hair: {
    parts: ['hairBack', 'ears', 'head', 'face', 'hairFront'],
    viewBox: '14 -18 172 172',
    shows: [...FACE, 'hairStyle', 'topColor'],
  },
  /** The hair alone (the Hair tab; the "no hat" tile). */
  hairOnly: {
    parts: ['hairBack', 'hairFront'],
    viewBox: '14 -18 172 172',
    shows: ['hairStyle', 'hairColor', 'topColor', 'skinTone'],
  },
  /** The head without hair (face shapes). */
  faceBare: {
    parts: ['ears', 'head', 'face'],
    viewBox: '26 8 148 148',
    shows: FACE,
  },
  /** Eyes and brows, close. */
  eyes: { parts: ['head', 'face'], viewBox: '64 50 72 52', shows: FACE },
  /** One eye, very close (the Eyes tab). */
  eyeOne: { parts: ['head', 'face'], viewBox: '56 60 40 40', shows: FACE },
  /** The cheeks (freckles, beauty mark). */
  marks: { parts: ['ears', 'head', 'face'], viewBox: '40 34 120 120', shows: FACE },
  /** Glasses alone. */
  glasses: { parts: ['glasses'], viewBox: '40 46 120 120', shows: ['glasses'] },
  /** The top alone, with its sleeves. */
  top: {
    parts: ['top', 'arms', 'neck'],
    viewBox: '28 118 144 144',
    shows: ['top', 'topColor', 'skinTone'],
  },
  /** The bottoms on the legs, no shoes. */
  bottom: {
    parts: ['legs', 'bottom'],
    viewBox: '34 128 136 136',
    shows: ['bottom', 'bottomColor', 'skinTone'],
  },
  /** The shoes alone. */
  shoes: { parts: ['shoes'], viewBox: '58 200 84 84', shows: ['shoes', 'shoesColor', 'skinTone'] },
  /** A hat alone (each hat has its own crop, HAT_VIEW). */
  hat: {
    parts: ['hat'],
    viewBox: '16 -68 168 168',
    shows: ['hat', 'hairStyle', 'shoesColor'],
  },
  /** The bow alone. */
  bow: { parts: ['bow'], viewBox: '118 12 60 60', shows: ['accessory'] },
  /** A scarf or necklace alone. */
  neck: { parts: ['neckAccessory'], viewBox: '40 112 120 120', shows: ['accessory', 'topColor'] },
  /** The cape alone. */
  cape: { parts: ['cape'], viewBox: '10 100 180 180', shows: ['accessory'] },
} as const satisfies Record<string, Picture>;

export type PictureKind = keyof typeof PICTURES;

/** The square round each hat at its widest (on any hair), so every hat shows whole and large. */
const HAT_VIEW: Readonly<Record<string, string>> = {
  'sun-hat': '-6 -91 212 212',
  'hat-captain': '14 -72 172 172',
  'hat-flower-crown': '24 -50 152 152',
  'hat-festival': '46 -56 112 112',
};

/** The crop a picture of this look draws. */
export function viewBoxOf(kind: PictureKind, look: ResolvedAvatar): string {
  return (kind === 'hat' && look.hat && HAT_VIEW[look.hat]) || PICTURES[kind].viewBox;
}

/** The picture a section's tile shows for an option. */
export function pictureOf(section: CreatorSection, optionId: string | null): PictureKind {
  switch (section) {
    case 'faceShape':
      return 'faceBare';
    case 'eyeShape':
    case 'eyeColor':
    case 'eyebrows':
      return 'eyes';
    case 'glasses':
      return optionId === null ? 'eyes' : 'glasses';
    case 'marks':
      return 'marks';
    case 'top':
    case 'topColor':
      return 'top';
    case 'bottom':
    case 'bottomColor':
      return 'bottom';
    case 'shoes':
    case 'shoesColor':
      return 'shoes';
    case 'hat':
      return optionId === null ? 'hairOnly' : 'hat';
    case 'accessory':
      return optionId === null
        ? 'top'
        : optionId === 'bow'
          ? 'bow'
          : optionId === 'accessory-star-cape'
            ? 'cape'
            : 'neck';
    default:
      return 'hair';
  }
}

/**
 * The look a tile draws: the child's look with that one option. The pictures draw only their own
 * layers, so a hat or bow never sits on a hair tile; a hat tile draws no bow under it.
 */
export function tileLook(
  look: AvatarSpec,
  section: CreatorSection,
  optionId: string | null,
): AvatarSpec {
  if (section === 'marks' || section === 'buddy') return look;
  const next = { ...look, [section]: optionId } as AvatarSpec;
  // The bow picture is drawn only when no hat is worn (the renderer's rule).
  return section === 'accessory' ? { ...next, hat: null } : next;
}
