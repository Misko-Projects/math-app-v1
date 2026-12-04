// Treasure Beach's workshop definition (02 §5.6; 05 §4 W4): a crab buried treasure on the beach
// line; placing a number on it digs, and the dig shows how close it was; comparing opens chests.
// It brings gems. It plays only requests of its own strands (`routeStrands`): an `order` or
// `compare` request of another strand (fractions, money) stays on the Practice Pier until its own
// workshop exists. Only the definition is here; the screen loads on demand.

import type { AppWorkshop } from '../types';

export const treasureBeach: AppWorkshop = {
  id: 'treasure-beach',
  name: 'Treasure Beach',
  formats: ['number-line-place', 'compare', 'order'],
  strands: ['CMP', 'PV'],
  routeStrands: ['CMP', 'PV'],
  building: 'treasure-beach',
  produces: ['gem'],
  load: () => import('./TreasureBeachWorkshop'),
};
