// Lantern Grove's workshop definition (02 §5.6; 05 §4 W2): fireflies blink in groups, and every
// right answer lights a lantern. Only the definition is here; the screen loads on demand.

import type { AppWorkshop } from '../types';

export const lanternGrove: AppWorkshop = {
  id: 'lantern-grove',
  name: 'Lantern Grove',
  formats: ['dot-flash', 'tap-count', 'make-set', 'numeral-pick'],
  strands: ['SUB', 'CNT'],
  routeStrands: ['SUB', 'CNT'],
  building: 'lantern-grove',
  produces: ['light'],
  load: () => import('./LanternGroveWorkshop'),
};
