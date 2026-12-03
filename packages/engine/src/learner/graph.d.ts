import type { CompiledGraph } from '@number-island/content';
import type { ItemTemplate, Skill, SkillGraph, SkillId } from '@number-island/shared';
export interface SkillGraphInput {
    contentVersion: string;
    skills: readonly Skill[];
    templates: readonly ItemTemplate[];
    graph: Pick<CompiledGraph, 'nodes' | 'roots' | 'gateways' | 'depth' | 'descendants2'>;
    templateStats?: SkillGraph['templateStats'];
}
export declare function buildSkillGraph(input: SkillGraphInput): SkillGraph;
/** Descendants of `skill` within `maxHops` hops, nearest first, each with its hop distance. */
export declare function descendantsWithin(graph: SkillGraph, skill: SkillId, maxHops: number): {
    id: SkillId;
    hops: number;
}[];
/** Every descendant of `skill` (any distance), sorted by id. */
export declare function allDescendants(graph: SkillGraph, skill: SkillId): SkillId[];
//# sourceMappingURL=graph.d.ts.map