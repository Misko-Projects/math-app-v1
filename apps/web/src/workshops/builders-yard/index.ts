// The Builder's Yard (05 §4 W10): unlocked when GEO.01 is ready; it plays shape and length
// requests (GEO, MEA) and makes glass and beams, one unit per item, alternating (04 §6.3).

import type { AppWorkshop } from '../types';

export const buildersYard: AppWorkshop = {
  id: 'builders-yard',
  name: "Builder's Yard",
  formats: ['shape-compose', 'shape-sort', 'measure-length', 'compare-length', 'perimeter-walk'],
  strands: ['GEO', 'MEA'],
  routeStrands: ['GEO', 'MEA'],
  building: 'builders-yard',
  produces: ['glass', 'beam'],
  load: () => import('./BuildersYardWorkshop'),
};
