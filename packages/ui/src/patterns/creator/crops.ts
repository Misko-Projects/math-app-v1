import type { AvatarSpec, CreatorSection } from '@number-island/shared';

/*
 * Where an option tile looks on the child's own doll (doll units: 200 wide, the feet at y 248, the
 * head scaled 1.2 about the neck at 100, 132). Every crop is square, so a tile never stretches.
 */
export const CROPS = {
  /** Head and hair, with room above for a tall hat or an afro. */
  head: '12 -26 176 176',
  /** The face: eyes, brows, glasses, freckles. */
  eyes: '46 38 108 108',
  /** The top, with the arms. */
  torso: '28 112 144 144',
  /** The bottoms. */
  legs: '38 150 124 124',
  /** The shoes. */
  feet: '48 176 104 104',
  /** The whole doll (a cape). */
  full: '-24 -30 248 288',
} as const;

export type Crop = keyof typeof CROPS;

/** The crop a section's tiles use. */
export function cropOf(section: CreatorSection, optionId: string | null): Crop {
  switch (section) {
    case 'eyeShape':
    case 'eyeColor':
    case 'eyebrows':
    case 'glasses':
    case 'marks':
      return 'eyes';
    case 'top':
    case 'topColor':
      return 'torso';
    case 'bottom':
    case 'bottomColor':
      return 'legs';
    case 'shoes':
    case 'shoesColor':
      return 'feet';
    case 'accessory':
      return optionId === 'accessory-star-cape'
        ? 'full'
        : optionId === 'bow' || optionId === null
          ? 'head'
          : 'torso';
    default:
      return 'head';
  }
}

/**
 * The look a tile draws: the child's look with that one option. A bow tile is drawn without the
 * hat, so the bow it offers can be seen.
 */
export function tileLook(
  look: AvatarSpec,
  section: CreatorSection,
  optionId: string | null,
): AvatarSpec {
  if (section === 'marks' || section === 'buddy') return look;
  const next = { ...look, [section]: optionId } as AvatarSpec;
  return section === 'accessory' ? { ...next, hat: null } : next;
}
