// A change to try against the baseline (docs/BENCHMARK.md "Interventions"). An intervention is a
// file of its own in `interventions/`, named by its id; nothing of the baseline is edited, so the
// two reports share every input and `compare` accepts them. It changes what the app would do,
// never the scenarios, the seeds, the children or the definitions.

import type * as EngineModule from '@number-island/engine';
import type { BuildingId, Recipe } from '@number-island/shared';
import type { offerHelpful } from '@/island/askingFriend';
import type { IslandPlan, planIslandRequests } from '@/island/planRequests';
import type { BenchmarkContent } from './content';
import type { IslandView } from './policy';
import type { Scenario } from './scenarios';

export type PlanInput = Parameters<typeof planIslandRequests>[1];
export type Plan = (engine: typeof EngineModule, input: PlanInput) => IslandPlan;

/** What is known when a menu is planned, before it shows. */
export interface MenuInput {
  engine: typeof EngineModule;
  /** What the menu was planned from. */
  planInput: PlanInput;
  /** The planned menu, before a friend asks for what is short (04 §6.3). */
  planned: IslandPlan;
  /** The family as that last step reads it. */
  family: Parameters<typeof offerHelpful>[2];
}

export interface FinishedMenu {
  plan: IslandPlan;
  /** The building the island suggests to build next, or null. */
  suggested: BuildingId | null;
}

/** The last step of a menu (`askingFriend.ts` in the app). */
export type FinishMenu = (input: MenuInput) => Promise<FinishedMenu>;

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
  /** Another way to finish a planned menu, given the app's own; it may suggest a building. */
  menu?(app: FinishMenu): FinishMenu;
  /**
   * An assumption about the family, not a change of the app: on which share of the visits to the
   * island, 0 to 1, the child goes by the building suggested with their last menu (`following` in
   * policy.ts). Without it nobody does, and the family builds as in the baseline.
   */
  follows?: number;
  /**
   * An optional use for what is spare: what the family gives to the crew of the weekly event, or null
   * for nothing. Asked on the event's day of play, after the family has built and when a session ends,
   * until it gives once. The gift is spent like any price, takes no simulated time and brings nothing: what differs from the
   * baseline can only come from the stock. That a family gives whenever it can is an assumption.
   */
  crew?(view: IslandView): Recipe | null;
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
