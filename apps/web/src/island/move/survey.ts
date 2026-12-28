// Runs `surveyMoves` (`rules.ts`) in short turns, so the page answers a finger while a full island
// is being worked out: each turn ends after `TURN_MS`, and one step more at most.

import { surveySites } from '@number-island/engine';
import type { BuildingId, IslandState } from '@number-island/shared';
import { useEffect, useRef, useState } from 'react';
import { type MoveData, type MoveFact, type MoveIsland, surveyMoves } from './rules';

/** How long one turn may go on before the page gets its own (a step takes at most a few ms). */
export const TURN_MS = 10;

/**
 * Tells every fact as it is found, then `settled`. Returns the cancel: nothing is told after it.
 * `first`: the building to ask about next, of the ones left.
 */
export function runSurvey(
  data: MoveData,
  island: MoveIsland,
  on: { fact: (fact: MoveFact) => void; settled: () => void },
  first?: (left: readonly string[]) => string | undefined,
): () => void {
  const steps = surveyMoves(surveySites, data, island, first);
  let timer = setTimeout(function turn() {
    const until = performance.now() + TURN_MS;
    do {
      const { value, done } = steps.next();
      if (done) return on.settled();
      if (value) on.fact(value);
    } while (performance.now() < until);
    timer = setTimeout(turn);
  });
  return () => clearTimeout(timer);
}

/** The buildings that stand, and where: the same as long as none came, went, grew or moved. */
export const buildingsKey = (i: Pick<IslandState, 'buildings'>) =>
  JSON.stringify(Object.entries(i.buildings).map(([id, b]) => [id, b.buildingId, b.level, b.plot]));

/** What the survey reads of an island: the same key, the same answers. */
export const surveyKey = (i: Pick<IslandState, keyof MoveIsland>) =>
  JSON.stringify([i.ringsUnlocked, i.roadLength, buildingsKey(i), Object.keys(i.residents)]);

/** The buildings without a place that one move would give one, while `on` (the Build sheet's cards). */
export function useMendable(
  data: MoveData,
  island: IslandState | undefined,
  on: boolean,
): ReadonlySet<BuildingId> {
  const [found, setFound] = useState(NONE);
  const key = on && island ? surveyKey(island) : null;
  const now = useRef(island);
  now.current = island;
  useEffect(() => {
    if (key === null || !now.current) return;
    const ids = new Set<BuildingId>();
    // Told once, at the end: the cards change size at most once.
    return runSurvey(data, now.current, {
      fact: (f) => {
        if (f.kind === 'building') for (const p of f.places) for (const id of p.helps) ids.add(id);
      },
      settled: () => setFound(ids),
    });
  }, [data, key]);
  // On a changed island the last answer stands until the new one is known: the cards do not flicker,
  // and the screen itself says what is there to move.
  return key === null ? NONE : found;
}
const NONE: ReadonlySet<BuildingId> = new Set();
