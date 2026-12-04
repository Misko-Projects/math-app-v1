// The Bakery's workshop definition (02 §5.6; 05 §4 W7): slice pies fairly, share among Pebbling
// families (the seagull gets what is left over), place fractions on the counter's measuring line.
// It brings bread. It plays its own strands only (`routeStrands`): fractions, and division as
// sharing (MUL; the garden hosts the multiplication formats, so between the two the planner's
// ranking decides by format). The screen loads on demand.

import type { AppWorkshop } from '../types';

export const bakery: AppWorkshop = {
  id: 'bakery',
  name: 'Bakery',
  formats: ['fraction-cut', 'fraction-pick', 'fraction-line', 'equal-share'],
  strands: ['FRA', 'MUL'],
  routeStrands: ['FRA', 'MUL'],
  building: 'bakery',
  produces: ['bread'],
  load: () => import('./BakeryWorkshop'),
};
