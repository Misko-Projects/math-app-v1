import type { BuildingId, Grade, Skill, SkillId, UnlockRule } from '@number-island/shared';
export interface UnlockFacts {
    /** Highest level built per building id (buildings are never un-built). */
    buildings: Readonly<Record<BuildingId, number>>;
    roadLength: number;
    residentCount: number;
    /** Learner facts, family-wide ("any child"). Omitted → rules that need them are false. */
    skillAtLeast?: (skill: SkillId, atLeast: 'ready' | 'practiced' | 'mastered') => boolean;
    skillKindAtLeast?: (kind: Skill['kind'], atLeast: 'practiced' | 'mastered') => boolean;
    /** The highest profile grade of any child. */
    maxGrade?: Grade | null;
    /** The most skills any single child has mastered. */
    maxMasteredCount?: number;
}
export declare function evaluateUnlock(rule: UnlockRule, facts: UnlockFacts): boolean;
//# sourceMappingURL=unlock.d.ts.map