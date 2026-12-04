// The Brick Factory's workshop definition (02 §5.6; 05 §4 W5): ten clay units fuse into a rod
// and ten rods into a pallet; orders like "346 bricks" are filled, a rod is traded for ten units
// to "borrow", add and subtract orders are shipped. It brings bricks. It plays only requests of its
// own strands (`routeStrands`): a number-pad request of another strand stays with its own
// workshop or the Practice Pier. Only the definition is here; the screen loads on demand.

import type { AppWorkshop } from '../types';

export const brickFactory: AppWorkshop = {
  id: 'brick-factory',
  name: 'Brick Factory',
  formats: ['base-ten-build', 'base-ten-trade', 'expanded-form', 'number-pad'],
  strands: ['PV', 'MDA'],
  routeStrands: ['PV', 'MDA'],
  building: 'brick-factory',
  produces: ['brick'],
  load: () => import('./BrickFactoryWorkshop'),
};
