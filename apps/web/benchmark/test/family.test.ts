// What a run reports at its end, against the store it ended with.

import * as engine from '@number-island/engine';
import { islandFacts } from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { familyFacts, loadFamilyLearners } from '@/island/building/familyFacts';
import { buildCards } from '@/island/building/rules';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import { NO_INTERVENTION } from '../intervention';
import { scenarioById } from '../scenarios';

describe('the recipes a run leaves unfinished', () => {
  let content: BenchmarkContent;
  beforeAll(() => {
    content = loadBenchmarkContent();
    bindContent(content);
  });

  /** The final build sheet's unlocked cards, from the family's last state. */
  const unlockedAtEnd = async ({ store, profiles, events }: FamilyRun) => {
    const { gameData, graph } = content;
    const island = await store.island();
    const now = events.at(-1)?.ts ?? 0;
    const learners = await loadFamilyLearners(store, profiles);
    const facts = {
      ...familyFacts(engine, graph, island, learners, now),
      ...islandFacts(island),
    };
    return buildCards(gameData, island, await store.inventory(), facts)
      .filter((c) => c.state !== 'locked')
      .map((c) => `${c.building.id}@${c.level}`);
  };

  it('include what the last request unlocked, with no request waited', async () => {
    // Few runs end on such a request, so the first ones that do are looked for.
    let found = 0;
    for (let seed = 1; seed <= 30 && found < 2; seed += 1)
      for (const id of ['k-on-level/sibling', 'k-advanced/solo-unplaced']) {
        const run = await playFamily({
          content,
          scenario: scenarioById(id),
          seed,
          days: 8,
          intervention: NO_INTERVENTION,
        });
        const reported = run.facts.unfinished.map((u) => `${u.buildingId}@${u.level}`);
        expect(reported, `${id}, seed ${seed}`).toEqual(
          expect.arrayContaining(await unlockedAtEnd(run)),
        );
        if (run.facts.unfinished.some((u) => u.waited === 0)) found += 1;
      }
    expect(found, 'no run ended on a request that unlocks something').toBeGreaterThan(0);
  });
});
