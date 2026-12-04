// The Ten-Boat Dock's workshop definition (02 §5.6; 05 §4 W3): the Ten-Boat only sails with exactly
// 10 Pebblings aboard; combining groups, splitting crews and making ten bring back planks. It plays
// only requests of its own strands (`routeStrands`): a number-pad request of another strand stays on
// the Practice Pier until its own workshop exists. Only the definition is here; the screen loads on
// demand.

import type { AppWorkshop } from '../types';

export const tenBoatDock: AppWorkshop = {
  id: 'ten-boat-dock',
  name: 'Ten-Boat Dock',
  formats: ['tenframe-fill', 'number-bond', 'rekenrek', 'number-pad'],
  strands: ['CPS', 'ADD'],
  routeStrands: ['CPS', 'ADD'],
  building: 'ten-boat-dock',
  produces: ['plank'],
  load: () => import('./TenBoatDockWorkshop'),
};
