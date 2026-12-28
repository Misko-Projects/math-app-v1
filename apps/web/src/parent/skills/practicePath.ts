// The path on a skill's page (06 §3): what the skill still waits for, the skill itself, and the
// next step the child can practise now. Pure: ids and statuses in, ids out; `model.ts` has the
// words. "Can practise now" is the engine's own rule and nothing else: `status()` says `ready` or
// `learning` for exactly the skills of `frontier()` (04 §7a), the pool new work is taken from.

import type { SkillGraph, SkillId, SkillStatus } from '@number-island/shared';

export interface PathStep {
  /**
   * `this`: the skill itself can be practised now; `first`: a skill it needs first is not in
   * place, and this is the nearest behind it that can be practised; `after`: all of that is in
   * place, and this builds directly on it; `toward`: what builds on it waits for others, and this
   * is the nearest of those that can be practised.
   */
  kind: 'this' | 'first' | 'after' | 'toward';
  id: SkillId;
}

export interface PracticePath {
  /** The skills it needs first that are not in place, in the curriculum's order. */
  open: SkillId[];
  /** null: the skill, what it needs first and what builds directly on it are all in place. */
  step: PathStep | null;
}

/** Whether the game can teach the skill now (04 §7a `frontier`). */
export const canPractise = (status: SkillStatus | undefined): boolean =>
  status === 'ready' || status === 'learning';

/** Not on the practiced track (04 §3): it waits, or it can be practised. */
const notInPlace = (status: SkillStatus | undefined): boolean =>
  status === 'locked' || canPractise(status);

/**
 * The next step is the nearest one: it goes back over what is not in place, one prerequisite at a
 * time. Between equally near skills, one being learned comes before one ready to start, then the
 * curriculum's order decides. A skill that waits always has a step: the graph has no circle, and a
 * skill whose prerequisites are all in place is open to practice.
 */
export function practicePath(
  graph: Pick<SkillGraph, 'nodes' | 'prereqs' | 'dependents'>,
  statusOf: (id: SkillId) => SkillStatus | undefined,
  id: SkillId,
): PracticePath {
  const inOrder = (ids: Iterable<SkillId>): SkillId[] => {
    const want = new Set(ids);
    return graph.nodes.filter((n) => want.has(n) && notInPlace(statusOf(n)));
  };
  const nearest = (from: SkillId[]): { id: SkillId; steps: number } | null => {
    const seen = new Set<SkillId>();
    for (let layer = from, steps = 0; layer.length > 0; steps += 1) {
      const open = layer.filter((s) => canPractise(statusOf(s)));
      const found = open.find((s) => statusOf(s) === 'learning') ?? open[0];
      if (found) return { id: found, steps };
      for (const s of layer) seen.add(s);
      layer = inOrder(layer.flatMap((s) => graph.prereqs[s] ?? [])).filter((s) => !seen.has(s));
    }
    return null;
  };

  const open = inOrder(graph.prereqs[id] ?? []);
  if (canPractise(statusOf(id))) return { open, step: { kind: 'this', id } };
  const back = open.length > 0;
  const found = nearest(back ? open : inOrder(graph.dependents[id] ?? []));
  if (!found) return { open, step: null };
  return {
    open,
    step: { kind: back ? 'first' : found.steps === 0 ? 'after' : 'toward', id: found.id },
  };
}
