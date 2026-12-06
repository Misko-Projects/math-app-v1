// The weekly event's items (05 §7 Festivals / Storm Watch, #25 slice 3): mixed review at the
// child's own level, through the TaskRunner like any request, and never new learning.
//
// The planner already chose this child's reviews for the island's plan (`planSession`: due
// reviews and failed reviews first, its own order and contexts). The event takes those first, then
// fills with the skills the child has practised, earliest memory due date first (the least
// retained), each as a `review` on one of its item templates. A child with no practised skill yet
// gets the first planned request's practice items (their own level). The list cycles to `count`.
// No lesson and no test-out draw is ever taken, so nothing here starts a new skill's teaching.

import type {
  LearnerState,
  PlannedRequest,
  PlannedTask,
  SkillGraph,
  SkillId,
} from '@number-island/shared';
import { createRng, fnv1a32 } from '../rng';

const REVIEW: ReadonlySet<PlannedTask['context']> = new Set(['review', 'transfer-probe']);
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export interface EventItemsInput {
  /** The island plan's requests (`planSession` output, as the app plays them). */
  requests: readonly Pick<PlannedRequest, 'tasks'>[];
  state: LearnerState;
  graph: SkillGraph;
  /** Seeds the fill's templates and every item's seed: one key per turn. */
  key: string;
  /** Whether the app can show a task (the Practice Pier hosts every format). */
  playable?: (task: PlannedTask) => boolean;
}

export function planEventItems(input: EventItemsInput, count: number): PlannedTask[] {
  const { requests, state, graph, key } = input;
  const playable = input.playable ?? (() => true);
  const rng = createRng(fnv1a32(`event:${key}`));
  const picked: PlannedTask[] = [];
  const seen = new Set<SkillId>();
  const take = (t: PlannedTask) => {
    if (seen.has(t.skillId) || !playable(t)) return;
    seen.add(t.skillId);
    picked.push(t);
  };
  // 1. The planner's own reviews, in its order.
  for (const r of requests) for (const t of r.tasks) if (REVIEW.has(t.context)) take(t);
  // 2. Practised skills, the least retained first.
  const practised = Object.entries(state.skills)
    .filter(([s, st]) => st.n > 0 && st.memory !== null && !seen.has(s))
    .sort(([a, x], [b, y]) => (x.memory?.dueTs ?? 0) - (y.memory?.dueTs ?? 0) || byId(a, b));
  for (const [s] of practised) {
    if (picked.length >= count) break;
    const skill = graph.skills[s];
    // Any of its item templates but the lesson's own.
    const templates = (skill?.templates ?? []).filter(
      (id) => graph.templates[id] !== undefined && id !== skill?.lesson.templateId,
    );
    if (templates.length === 0) continue;
    const templateId = rng.pick([...templates].sort(byId));
    take({ skillId: s, templateId, seed: 0, context: 'review', mode: 'item' });
  }
  // 3. Nothing practised yet: the first request's practice items.
  if (picked.length === 0) {
    for (const r of requests) {
      for (const t of r.tasks) {
        if (t.mode === 'item' && t.context === 'practice' && playable(t)) picked.push(t);
      }
      if (picked.length > 0) break;
    }
  }
  if (picked.length === 0) return [];
  // Cycle to `count`, each item with its own seed.
  return Array.from({ length: count }, (_, k) => ({
    ...(picked[k % picked.length] as PlannedTask),
    seed: fnv1a32(`event:${key}:${k}`),
  }));
}
