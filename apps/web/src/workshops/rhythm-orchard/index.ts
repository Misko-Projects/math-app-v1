// The Rhythm Orchard (05 §4 W12): unlocked when any fact-fluency skill is practiced; it plays the
// fact-fluency requests of ADD and MUL and makes fruit, one per right answer (04 §6.3).
//
// Its planner capability lists NO strands (`strands: []`). 04 §8 already sends a practiced, not yet
// fluent fact-fluency skill here whenever the orchard qualifies; listing ADD and MUL would add a
// strand-affinity tie with the Ten-Boat Dock and the Garden Terraces, and the planner's "not used
// earlier" tie-break would then take a third of the requests of six other skills (ADD.21, ADD.23,
// ADD.25, MUL.07, MUL.08, MUL.23, measured) from those workshops. `routeStrands` keeps 05's ADD and
// MUL: a request of another strand sent here (a review-only request) plays on the Practice Pier.

import type { AppWorkshop } from '../types';

export const rhythmOrchard: AppWorkshop = {
  id: 'rhythm-orchard',
  name: 'Rhythm Orchard',
  formats: ['number-pad', 'numeral-pick'],
  strands: [],
  routeStrands: ['ADD', 'MUL'],
  building: 'rhythm-orchard',
  produces: ['fruit'],
  load: () => import('./RhythmOrchardWorkshop'),
};
