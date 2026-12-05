// The Puzzle Tower (05 §4 W13): unlocked for grade 1+ or after 10 mastered skills (family-wide);
// the optional challenge workshop. It plays the enrichment puzzles (PUZ) and makes no material:
// each request pays one piece of star decor (04 §6.3, §7b; `produces: []`, 02 §5.6).
//
// Strands, measured with the planner (#33 W13 task 0): with PUZ as its planner strand and its
// route, the tower plays the requests of PUZ.01, PUZ.02, PUZ.04, PUZ.05 and PUZ.10 (the PUZ skills
// whose lesson and evidence it hosts), which the Practice Pier played before; nothing else moves.
// Without `routeStrands`, balance and story-problem lessons of grade 1–3 core skills (ADD.10,
// ADD.11, CMP.08, MEA.04, MEA.19) would be sent to the optional tower: they stay on the pier.
// "+ any" (05 §4) is the challenge and review items of any strand inside a PUZ request.

import type { AppWorkshop } from '../types';

export const puzzleTower: AppWorkshop = {
  id: 'puzzle-tower',
  name: 'Puzzle Tower',
  formats: ['puzzle-grid', 'balance', 'story-problem'],
  strands: ['PUZ'],
  routeStrands: ['PUZ'],
  building: 'puzzle-tower',
  produces: [],
  load: () => import('./PuzzleTowerWorkshop'),
};
