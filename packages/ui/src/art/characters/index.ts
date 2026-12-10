// Characters (05 §5, §9; 07 §7; U02): the procedural Pebbling generator. The guides a child
// chooses are in ../guides. The AI helper's drawing is not here: it is `@number-island/ui/glim`
// only, so it is never in the app's initial JS (a barrel export puts it in the initial chunk as
// soon as the helper's lazy chunk uses it).

export { BadgeRosette, BuddyWithBadge } from './BuddyBadge';
export { CHARACTER_CONTRAST_PAIRS } from './contrast';
export { Pebbling, type PebblingProps } from './Pebbling';
export {
  COIN_LOOK,
  COIN_VALUES,
  type CoinValue,
  CRITTER_H,
  CRITTER_W,
  clockHour,
  coinValue,
  effectiveFamily,
  fractionParts,
  hundredFrames,
  PALETTE_FILLS,
  type PaletteFills,
  PEBBLE_MARK,
  PEBBLING_FAMILIES,
  PEBBLING_PALETTES,
  PEBBLING_POSES,
  PEBBLING_SPECIES,
  type PebblingFamily,
  type PebblingPalette,
  type PebblingPose,
  type PebblingSpec,
  type PebblingSpecies,
  paletteOf,
  pebblingFromResident,
  speciesOf,
  TEN_FRAME,
  type TenFrameSlot,
  tenFrameSlots,
  tensLayout,
} from './pebbling';
