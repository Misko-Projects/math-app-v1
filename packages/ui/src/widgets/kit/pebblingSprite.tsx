// The survey's Pebblings as counted sprites (#32 W11; data.chart `kinds: pebblings`). Each is the
// kit's resident drawing of its species, made small: a plain shell (no lit pebbles, so the sprite
// shows no quantity of its own), standing still (06 §8: counted things do not move), one fixed
// palette a species so the five differ in outline AND colour at counted size (22 px and up).
// Ids are `pebbling-<species>`, so they never meet the object sprites `crab` and `starfish`.

import type { SpriteId } from '@number-island/shared';
import { Pebbling } from '../../art/characters/Pebbling';
import type { PebblingPalette, PebblingSpecies } from '../../art/characters/pebbling';

/** Each survey sprite: the species the kit draws and the one palette it always wears. */
export const PEBBLING_SPRITES = {
  'pebbling-turtle': { species: 'turtle', palette: 'leaf' },
  'pebbling-snail': { species: 'snail', palette: 'coral' },
  'pebbling-seal': { species: 'seal', palette: 'sky' },
  'pebbling-puffin': { species: 'puffin', palette: 'sea' },
  'pebbling-seahorse': { species: 'seahorse', palette: 'sunshine' },
} as const satisfies Record<string, { species: PebblingSpecies; palette: PebblingPalette }>;

export type PebblingSpriteId = keyof typeof PEBBLING_SPRITES;

export const isPebblingSprite = (id: SpriteId): id is PebblingSpriteId => id in PEBBLING_SPRITES;

/** One counted Pebbling, filling its box (decorative: the surrounding control names it). */
export function PebblingSprite({
  sprite,
  className,
}: {
  sprite: PebblingSpriteId;
  className?: string;
}) {
  const { species, palette } = PEBBLING_SPRITES[sprite];
  return (
    <span
      className={['ni-sprite', 'ni-sprite--pebbling', className].filter(Boolean).join(' ')}
      aria-hidden="true"
      data-sprite={sprite}
    >
      {/* The drawing's own pieces (eyes, shell, `data-part`) are not counted things: the sprite
          as a whole is (`data-decor` keeps the fit checks to the whole). */}
      <span style={{ display: 'contents' }} data-decor="true">
        <Pebbling species={species} palette={palette} number={null} pose="idle" size="100%" />
      </span>
    </span>
  );
}
