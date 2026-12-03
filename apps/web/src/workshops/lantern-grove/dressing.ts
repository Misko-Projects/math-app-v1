// Lantern Grove's dressing (`../play/dress`): what a question counts in the grove is fireflies.
// The generators' rotation of everyday sprites (engine `DEFAULT_SPRITES`) becomes the kit's felt
// firefly; every other picture (fingers, stones, dots, frames, shapes, coins) stays as the template
// gives it, and so does every container (the words a child hears name the boat and the raft).

import type { SpriteId } from '@number-island/shared';
import type { WidgetDressing } from '../play/dress';

/** The sprites the generators rotate through when a template names none (engine DEFAULT_SPRITES). */
export const ROTATION_SPRITES: readonly SpriteId[] = ['shell', 'fish', 'starfish', 'crab', 'leaf'];

/**
 * Templates whose words (prompt, hints, feedback, lesson lines) name a rotation sprite, so their
 * pictures stay as authored. The dressing test derives this list from the shipped content and
 * fails when it changes.
 */
export const GROVE_UNDRESSED: readonly string[] = [];

export const groveDressing: WidgetDressing = {
  sprite: (s) => (ROTATION_SPRITES.includes(s) ? 'firefly' : undefined),
  undressed: new Set(GROVE_UNDRESSED),
};
