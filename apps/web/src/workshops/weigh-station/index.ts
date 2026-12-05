// The Weigh Station & Lookout (05 §4 W11): unlocked when ALG.01 is ready; it plays equality,
// pattern and graph requests (ALG, DAT) and makes rope and flags, one unit per item, alternating
// (04 §6.3).

import type { AppWorkshop } from '../types';

export const weighStation: AppWorkshop = {
  id: 'weigh-station',
  name: 'Weigh Station & Lookout',
  formats: ['balance', 'pattern-extend', 'bar-graph-read', 'bar-graph-build'],
  strands: ['ALG', 'DAT'],
  routeStrands: ['ALG', 'DAT'],
  building: 'weigh-station',
  produces: ['rope', 'flag'],
  load: () => import('./WeighStationWorkshop'),
};
