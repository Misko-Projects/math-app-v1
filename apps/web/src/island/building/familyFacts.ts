// The facts unlock rules read, family-wide (05 §4 rule 7; 02 §5.8 `UnlockRule`): the island's
// own (buildings, road, residents) and every child's learner state. A skill rule holds when any
// child reaches it; `minGrade` reads the highest profile grade; `masteredCount` the most skills
// one child has mastered. Statuses come from the learner model at the store's clock.
//
// The learner model needs the full engine (the item core), so the caller passes the loaded
// module: the island loads it for planning anyway.

import type * as EngineModule from '@number-island/engine';
import { islandFacts, type UnlockFacts } from '@number-island/engine/shell';
import type {
  ChildId,
  ChildProfile,
  Grade,
  IslandState,
  LearnerState,
  SkillGraph,
  SkillId,
  SkillStatus,
} from '@number-island/shared';
import { GRADES } from '@number-island/shared';
import type { DataStore } from '@/data/store';

const READY: readonly SkillStatus[] = [
  'ready',
  'learning',
  'practiced',
  'fluent',
  'mastered',
  'needs-review',
];
// `needs-review` was at least practiced (04 §3) and still counts: an unlock never locks again.
const PRACTICED: readonly SkillStatus[] = ['practiced', 'fluent', 'mastered', 'needs-review'];

export interface FamilyLearner {
  profile: Pick<ChildProfile, 'id' | 'grade'>;
  state: LearnerState;
  /**
   * The pictures of each earlier placement epoch (`DataStore.everSkillStates`), for a child whose
   * log holds a reset. Unlock facts take, per skill, the highest of them all: a reset never locks
   * again what was earned (#23 slice 5).
   */
  ever?: readonly LearnerState[] | null;
}

/** Every picture of a learner: the current one, then each earlier epoch's. */
const picturesOf = (learner: Pick<FamilyLearner, 'state' | 'ever'>): LearnerState[] => [
  learner.state,
  ...(learner.ever ?? []),
];

/** The skills a child has learned (`masteredAt` set) in any picture: one count for every reader. */
export function learnedSkills(learner: Pick<FamilyLearner, 'state' | 'ever'>): Set<SkillId> {
  const out = new Set<SkillId>();
  for (const p of picturesOf(learner)) {
    for (const [s, st] of Object.entries(p.skills))
      if ((st?.masteredAt ?? null) !== null) out.add(s as SkillId);
  }
  return out;
}

/** Every child's learner state and, after a reset, its "ever" picture: what unlock facts read. */
export async function loadFamilyLearners(
  store: Pick<DataStore, 'skillStates' | 'everSkillStates'>,
  profiles: readonly Pick<ChildProfile, 'id' | 'grade'>[],
): Promise<FamilyLearner[]> {
  const found = await Promise.all(
    profiles.map(async (profile) => {
      const id = profile.id as ChildId;
      const [state, ever] = await Promise.all([store.skillStates(id), store.everSkillStates(id)]);
      return state ? [{ profile, state, ever }] : [];
    }),
  );
  return found.flat();
}

export function familyFacts(
  engine: Pick<typeof EngineModule, 'learnerModelFor'>,
  graph: SkillGraph,
  island: IslandState,
  learners: readonly FamilyLearner[],
  now: number,
): UnlockFacts {
  const children = learners.map((learner) => {
    const { profile } = learner;
    const model = engine.learnerModelFor(graph, {
      childId: profile.id,
      isK: profile.grade === 'K',
    });
    const learned = learnedSkills(learner);
    const pictures = picturesOf(learner);
    return {
      grade: profile.grade,
      atLeast: (s: SkillId, level: 'ready' | 'practiced' | 'mastered') => {
        if (!(s in graph.skills)) return false;
        if (learned.has(s)) return true;
        if (level === 'mastered') return false;
        const wanted = level === 'ready' ? READY : PRACTICED;
        return pictures.some((p) => wanted.includes(model.status(p, s, now)));
      },
      masteredCount: learned.size,
    };
  });
  const maxGrade = children.reduce<Grade | null>(
    (best, c) => (best === null || GRADES.indexOf(c.grade) > GRADES.indexOf(best) ? c.grade : best),
    null,
  );
  return {
    ...islandFacts(island),
    skillAtLeast: (skill, level) => children.some((c) => c.atLeast(skill, level)),
    skillKindAtLeast: (kind, level) =>
      Object.values(graph.skills).some(
        (s) => s.kind === kind && children.some((c) => c.atLeast(s.id, level)),
      ),
    maxGrade,
    maxMasteredCount: Math.max(0, ...children.map((c) => c.masteredCount)),
  };
}
