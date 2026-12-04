// The Clock Tower & Ferry's workshop definition (02 §5.6; 05 §4 W9): set the tower clock for the
// ferry's departures, read arrival times, work out how long until the ferry. It brings the
// island's ferry tickets, the price of the tower's next levels, each of which brings a Clockfish by
// the ferry. It plays its own strand only (`routeStrands`): time. Only skills whose lesson is a
// clock format come here (TIM.08's and TIM.05's lessons sort or order, so they stay on the pier).
// The screen loads on demand.

import type { AppWorkshop } from '../types';

export const clockTower: AppWorkshop = {
  id: 'clock-tower',
  name: 'Clock Tower & Ferry',
  formats: ['clock-set', 'clock-read'],
  strands: ['TIM'],
  routeStrands: ['TIM'],
  building: 'clock-tower',
  produces: ['ticket'],
  load: () => import('./ClockTowerWorkshop'),
};
