// A change to try against the baseline (docs/BENCHMARK.md "Interventions"). An intervention is a
// file of its own in `interventions/`, named by its id; nothing of the baseline is edited, so the
// two reports share every input and `compare` accepts them. It changes what the app would do,
// never the scenarios, the seeds, the children or the definitions.

import type * as EngineModule from '@number-island/engine';
import type { Recipe } from '@number-island/shared';
import type { IslandPlan, planIslandRequests } from '@/island/planRequests';
import type { BenchmarkContent } from './content';
import type { Scenario } from './scenarios';

export type PlanInput = Parameters<typeof planIslandRequests>[1];
export type Plan = (engine: typeof EngineModule, input: PlanInput) => IslandPlan;

export interface Intervention {
  /** Its file name. */
  id: string;
  /** Raise it whenever the change itself changes. */
  version: string;
  /** One line: what is different. */
  summary: string;
  /**
   * Other game data or another skill graph, for example a recipe to try. It keeps
   * `contentVersion`: the plans are seeded with it. The report holds the hash of the sources and a
   * digest of what this returned.
   */
  content?(base: BenchmarkContent): BenchmarkContent;
  /** Materials the family has before its first session, instead of the scenario's. */
  startingMaterials?(scenario: Scenario): Recipe;
  /** Another way to plan the island's menu, given the app's own. */
  plan?(app: Plan): Plan;
}

/** The app as it is. */
export const NO_INTERVENTION: Intervention = {
  id: 'none',
  version: '1',
  summary: 'The app as it is.',
};

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Loads `interventions/<id>.ts` (its default export); `none` is the app as it is. */
export async function loadIntervention(id: string): Promise<Intervention> {
  if (id === NO_INTERVENTION.id) return NO_INTERVENTION;
  if (!ID.test(id)) throw new Error(`an intervention id is kebab-case, not "${id}"`);
  const loaded = (await import(`./interventions/${id}.ts`).catch((cause: unknown) => {
    throw new Error(`could not load benchmark/interventions/${id}.ts`, { cause });
  })) as { default?: Intervention };
  if (loaded.default?.id !== id)
    throw new Error(`interventions/${id}.ts must export default an intervention with id "${id}"`);
  return loaded.default;
}
