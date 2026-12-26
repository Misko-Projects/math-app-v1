// An example of an intervention (docs/BENCHMARK.md "Trying a change"): copy it, change the id, the
// summary and one of `content`, `startingMaterials` and `plan`, and run
//   pnpm benchmark --intervention <id>

import type { Intervention } from '../intervention';

const intervention: Intervention = {
  id: 'example-start-with-light',
  version: '1',
  summary: 'The family finds 10 light in the Storehouse on the first day.',
  startingMaterials: (scenario) => ({
    ...scenario.startingMaterials,
    light: (scenario.startingMaterials.light ?? 0) + 10,
  }),
};

export default intervention;
