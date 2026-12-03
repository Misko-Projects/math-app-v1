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
export const GROVE_UNDRESSED: readonly string[] = [
  'ADD.20.t1', // "@resident has 1 shell and finds 2 more" (story context beach-shells)
  'ADD.20.t2', // "… has 7 shells and gives 3 away"
  'ADD.23.t3', // story context beach-shells
  'CNT.03.t1', // its lesson: "Watch me touch each shell as I count."
  'CNT.03.t2', // the same lesson
  'GEO.05.t2', // "The crab is above the jug."
];

export const groveDressing: WidgetDressing = {
  sprite: (s) => (ROTATION_SPRITES.includes(s) ? 'firefly' : undefined),
  undressed: new Set(GROVE_UNDRESSED),
};
