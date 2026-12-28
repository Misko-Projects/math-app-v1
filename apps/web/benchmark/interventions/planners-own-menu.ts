// The menu as the planner makes it: no friend at the pier asks for what the family is short of
// (04 §6.3; #362). It shows what that rule does, on the same commit, content and seeds.

import type { Intervention } from '../intervention';

const intervention: Intervention = {
  id: 'planners-own-menu',
  version: '1',
  summary: 'No friend at the pier is chosen for what the family is short of.',
  // Without `pier`, no request's friend may change.
  plan: (app) => (engine, input) => {
    const { requests, warmup } = app(engine, input);
    return { requests, warmup };
  },
};

export default intervention;
