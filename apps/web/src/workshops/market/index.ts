// The Market's workshop definition (02 §5.6; 05 §4 W8): run a stall, pay exact amounts, count the
// till, make change for customers by counting up; the customers' story problems play here too. It
// brings the island's coins. It plays its own strands only (`routeStrands`): money, and adding and
// subtracting in stories (ADD and MDA; the dock and the factory host the other formats of those
// strands, so between them the planner's ranking decides by format: only the story-problem
// lessons come here). The screen loads on demand.

import type { AppWorkshop } from '../types';

export const market: AppWorkshop = {
  id: 'market',
  name: 'Market',
  formats: ['coin-pay', 'coin-count', 'make-change', 'story-problem'],
  strands: ['MON', 'ADD', 'MDA'],
  routeStrands: ['MON', 'ADD', 'MDA'],
  building: 'market',
  produces: ['coin'],
  load: () => import('./MarketWorkshop'),
};
