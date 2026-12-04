// The Garden Terraces' workshop definition (02 §5.6; 05 §4 W6): plant arrays ("4 rows of 6"),
// split a bed with a fence (7 × 8 = 7 × 5 + 7 × 3), count by groups, tile garden plots. It brings
// produce (carrots). It hosts number-pad too, for its own strands only (`routeStrands`), so the
// break-apart skill (MUL.07, whose lesson is a number pad) plays here; a number-pad request of
// another strand stays with its own workshop or the Practice Pier. The screen loads on demand.

import type { AppWorkshop } from '../types';

export const gardenTerraces: AppWorkshop = {
  id: 'garden-terraces',
  name: 'Garden Terraces',
  formats: ['array-build', 'equal-groups', 'area-tiles', 'number-pad'],
  strands: ['MUL', 'MEA'],
  routeStrands: ['MUL', 'MEA'],
  building: 'garden-terraces',
  produces: ['produce'],
  load: () => import('./GardenTerracesWorkshop'),
};
