// The content a benchmark run plays: the catalogue as the app loads it (`app/boot/content.ts`),
// compiled in memory from the sources, with the template statistics of the last content build.

import { compileContent } from '@number-island/content';
import { readBuiltTemplateStats, readContentFiles } from '@number-island/content/node';
import { buildSkillGraph, initContent } from '@number-island/engine';
import type { MisconceptionSpec, NarrationJson } from '@number-island/shared';
import type { StoreContent } from '@/data/projections';

export interface BenchmarkContent extends StoreContent {
  misconceptions: MisconceptionSpec[];
  narration: NarrationJson;
}

export function loadBenchmarkContent(): BenchmarkContent {
  const result = compileContent(readContentFiles());
  if (!result.content || !result.contentVersion || !result.outputs) {
    throw new Error('the content does not compile; run pnpm content:validate');
  }
  const { contentVersion, content, outputs } = result;
  return {
    contentVersion,
    gameData: content.game,
    graph: buildSkillGraph({
      contentVersion,
      skills: content.skills,
      templates: content.templates,
      graph: content.graph,
      // Refuses when `pnpm content:build` has not run on these sources.
      templateStats: JSON.parse(readBuiltTemplateStats(contentVersion)),
    }),
    misconceptions: JSON.parse(outputs['misconceptions.json'] ?? '[]'),
    narration: JSON.parse(outputs['narration.json'] ?? '{}'),
  };
}

/** Binds the content to the item core, as the app's boot does (`app/boot/itemCore.ts`). */
export function bindContent(content: BenchmarkContent): void {
  initContent({
    templates: content.graph.templates,
    narration: content.narration,
    misconceptions: content.misconceptions,
    templateStats: content.graph.templateStats,
  });
}
