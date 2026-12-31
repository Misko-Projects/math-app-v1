// Runs `surveyMoves` (`rules.ts`) and the search for a rearrangement in short turns, so the page
// answers a finger while a full island is being worked out: each turn ends after `TURN_MS`, and one
// step more at most.

import { rearrange, surveySites } from '@number-island/engine';
import type { BuildingId, IslandState } from '@number-island/shared';
import { useEffect, useRef, useState } from 'react';
import { helpedByOne } from './room';
import { type MoveData, type MoveFact, type MoveIsland, surveyMoves } from './rules';

/** How long one turn may go on before the page gets its own (a step takes at most a few ms). */
export const TURN_MS = 10;

/** Runs `steps` in turns, and tells what they come to. Returns the cancel: nothing is told after it. */
export function inTurns<Step, Result>(
  steps: Generator<Step, Result, void>,
  done: (result: Result) => void,
  step?: (value: Step) => void,
): () => void {
  let timer = setTimeout(function turn() {
    const until = performance.now() + TURN_MS;
    do {
      const next = steps.next();
      if (next.done) return done(next.value);
      step?.(next.value);
    } while (performance.now() < until);
    timer = setTimeout(turn);
  });
  return () => clearTimeout(timer);
}

/**
 * Tells every fact as it is found, then `settled`. Returns the cancel: nothing is told after it.
 * `first`: the building to ask about next, of the ones left.
 */
export const runSurvey = (
  data: MoveData,
  island: MoveIsland,
  on: { fact: (fact: MoveFact) => void; settled: () => void },
  first?: (left: readonly string[]) => string | undefined,
): (() => void) =>
  inTurns(surveyMoves(surveySites, data, island, first), on.settled, (fact) => {
    if (fact) on.fact(fact);
  });

/** The buildings that stand, and where: the same as long as none came, went, grew or moved. */
export const buildingsKey = (i: Pick<IslandState, 'buildings'>) =>
  JSON.stringify(Object.entries(i.buildings).map(([id, b]) => [id, b.buildingId, b.level, b.plot]));

/** What the survey reads of an island: the same key, the same answers. */
export const surveyKey = (i: Pick<IslandState, keyof MoveIsland>) =>
  JSON.stringify([i.ringsUnlocked, i.roadLength, buildingsKey(i), Object.keys(i.residents)]);

/** How a building without a place gets one: by moving one building, or several at once (#359). */
export type Way = 'one' | 'all';

/**
 * The way there is for each building without a place, for the Build sheet's cards while `on`. Moving
 * one building is asked about first, for all of them; a plan only for the page the child looks at
 * (`page`: its cards without a place), when moving one does not help one of those. Another page, or
 * a closed sheet, lets that search go.
 */
export function useWays(
  data: MoveData,
  island: IslandState | undefined,
  on: boolean,
  page: readonly BuildingId[],
): (id: BuildingId) => Way | null {
  const [one, setOne] = useState(NONE);
  const [all, setAll] = useState({ key: '', found: false });
  const key = on && island ? surveyKey(island) : null;
  const now = useRef(island);
  now.current = island;
  // Told once, at the end: the cards change size at most once for each answer.
  useEffect(() => {
    if (key === null || !now.current) return;
    return inTurns(helpedByOne(data, now.current), (ids) => setOne({ key, ids }));
  }, [data, key]);
  const asked =
    key !== null && one.key === key && all.key !== key && page.some((id) => !one.ids.has(id))
      ? page.join()
      : null;
  useEffect(() => {
    if (asked === null || key === null || !now.current) return;
    return inTurns(rearrange(data, now.current), (r) => setAll({ key, found: r.kind === 'plan' }));
  }, [data, key, asked]);
  // On a changed island the last answer stands until the new one is known: the cards do not flicker,
  // and the screen itself says what is there to move.
  return (id) => {
    if (key === null) return null;
    if (one.ids.has(id)) return 'one';
    return all.found ? 'all' : null;
  };
}
const NONE: { key: string; ids: ReadonlySet<BuildingId> } = { key: '', ids: new Set() };
