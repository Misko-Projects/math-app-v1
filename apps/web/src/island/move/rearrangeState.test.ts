// @vitest-environment node
// The state of the screen that offers a rearrangement (05 §6 "Rearranging the island"; #359), on real
// islands and with the real search, and every order in which these can come:
//
//   T  the tick, once or twice          F  the search ends (also an older one, late)
//   H  the cross or the house           W  the search takes a while
//   S  a sync: the island is changed, repaired by another tablet's plan, or repaired so far that
//      one move is enough, or blocked again
//   A  the write's answer: written, `stale`, `taken`, `mended`, `held`, or it failed
//   L  the time limit: no event here, it changes nothing (rearrangeHome.test.tsx)
//
//   F T A        the plan is made                     S before F     the older answer is not heard
//   T before F   nothing to press yet                 F S T          nothing to press: searching again
//   F T T A      one write                            F T S A        the answer decides, not the sync
//   F T A(no)    searching again, on the store's      F T H A        left at once; the answer is not
//   …F           island; the same plan again: none                   heard here
//   H before F   left; nothing is heard any more      F W            W says nothing after the answer
//   W F, W S F   said that it looks, then the answer  F T A S        the island goes on, "done" stays
//
// Below each of them once, by name; then any mixture of them, at random.

import { surveySites } from '@number-island/engine';
import type { BuildingId, BuildingMove, IslandState, Plot } from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { DENSE, SEVEN } from '../../../../../packages/engine/test/support/island-play';
import { freeAnchors } from '../building/rules';
import {
  canRearrange,
  openRearrange,
  planOf,
  type RearrangeEvent,
  type RearrangeState,
  rearrangeLines,
  rearrangeReducer,
  searching,
} from './rearrangeState';
import { type Found, findWay } from './room';
import { allMoved } from './rules';

const { gameData } = fixtureContent();
type Layout = readonly (readonly [BuildingId, Plot])[];
const islandOf = (layout: Layout, roadLength = 100, ringsUnlocked = 4) =>
  ({
    ringsUnlocked,
    roadLength,
    buildings: Object.fromEntries(
      layout.map(([id, plot]) => [id, { buildingId: id, plot, level: 1, placedBy: null, ts: 0 }]),
    ),
    residents: Object.fromEntries(
      ['hobb', 'toma', 'nuno', 'fenno'].map((id) => [id, { homeInstanceId: null, arrivedTs: 0 }]),
    ),
  }) as unknown as IslandState;

const DOCK: BuildingMove = { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 0] };
const YARD: BuildingMove = { instanceId: 'builders-yard', from: [4, 1], to: [4, 0] };
const PLAN = [DOCK, YARD];
const dense = islandOf(DENSE);
/** A building came to where the dock would go: another plan. */
const taken = islandOf([...DENSE, ['market', [8, 0]]]);
const repaired = allMoved(dense, PLAN);
const seven = islandOf(SEVEN);
/** No arrangement at all while the island is this small. */
const full = islandOf(
  [
    ['shell-cottage', [3, 4]],
    ['road-crew', [6, 3]],
    ['lantern-grove', [7, 1]],
    ['market', [8, 3]],
    ['bakery', [1, 3]],
    ['ten-boat-dock', [3, 5]],
    ['garden-terraces', [1, 4]],
    ['practice-pier', [5, 1]],
    ['rhythm-orchard', [1, 1]],
    ['storehouse', [3, 2]],
    ['treasure-beach', [5, 2]],
    ['burrow-house', [1, 6]],
    ['driftwood-hut', [9, 2]],
    ['weigh-station', [3, 1]],
  ],
  72,
  3,
);

const known = new Map<IslandState['buildings'], Found>();
/** What the search ends with on an island. */
function wayOn(island: IslandState): Found {
  let found = known.get(island.buildings);
  if (!found) {
    const steps = findWay(gameData, island, 'lighthouse');
    for (;;) {
      const next = steps.next();
      if (!next.done) continue;
      found = next.value;
      break;
    }
    known.set(island.buildings, found);
  }
  return found;
}

const run = (s: RearrangeState, ...events: RearrangeEvent[]) => events.reduce(rearrangeReducer, s);
const ends = (s: RearrangeState): RearrangeEvent => ({
  type: 'found',
  search: s.search,
  found: wayOn(s.island),
});
/** The running search ends. */
const found = (s: RearrangeState) => run(s, ends(s));
const waits = (s: RearrangeState) => run(s, { type: 'wait', search: s.search });
const sync = (s: RearrangeState, island: IslandState) => run(s, { type: 'island', island });
const WRITE: RearrangeEvent = { type: 'write' };
const HOME: RearrangeEvent = { type: 'home' };
const wrote = (away: string[] = []): RearrangeEvent => ({ type: 'wrote', island: repaired, away });
const refused = (island: IslandState): RearrangeEvent => ({ type: 'refused', island });

const LOOKING = ['ui.move.all.search'];
const OFFER = ['ui.move.all', 'ui.move.all.room'];

describe('what the search ends with', () => {
  it('a plan, one move, a place, or nothing for now', () => {
    expect(wayOn(dense)).toEqual({ kind: 'plan', moves: PLAN });
    expect(wayOn(taken).kind).toBe('plan');
    expect(wayOn(taken)).not.toEqual(wayOn(dense));
    expect(wayOn(seven)).toEqual({ kind: 'one' });
    expect(wayOn(repaired)).toEqual({ kind: 'place' });
    expect(wayOn(full)).toEqual({ kind: 'none' });
  });

  it('a building that stands needs no place; one that waits for more land gets no promise', () => {
    const lit = islandOf([...DENSE, ['lighthouse', [4, 2]]]);
    expect(wayOn(lit)).toEqual({ kind: 'place' });
    const later = findWay(gameData, full, 'clock-tower');
    expect([...later]).toHaveLength(1);
    expect(surveySites(gameData, full).state('clock-tower')).toBe('later');
  });

  it('the line on the card is true: with a plan, all the places left are too small', () => {
    // "The places left are too small": there is a free place, and no blocked building fits on one.
    for (const island of [dense, taken]) {
      const sites = surveySites(gameData, island);
      expect(freeAnchors(gameData, island, [1, 1]).length).toBeGreaterThan(0);
      for (const { id, footprint } of gameData.buildings)
        if (sites.state(id) === 'blocked')
          expect(freeAnchors(gameData, island, footprint), id).toEqual([]);
    }
  });
});

describe('one order after another', () => {
  const offer = found(openRearrange(dense));

  it('opens searching: nothing to press but the way out, and nothing said yet', () => {
    const s = openRearrange(dense);
    expect(searching(s)).toBe(true);
    expect(canRearrange(s)).toBe(false);
    expect(planOf(s)).toEqual([]);
    expect(s.said).toBe(0);
    expect(run(s, WRITE)).toBe(s);
  });

  it('F: the plan is shown and said, and can be made', () => {
    expect(canRearrange(offer)).toBe(true);
    expect(planOf(offer)).toEqual(PLAN);
    expect(offer).toMatchObject({ say: OFFER, said: 1 });
  });

  it('W F: says that it looks, then the plan; W after F says nothing', () => {
    const waited = waits(openRearrange(dense));
    expect(waited).toMatchObject({ say: LOOKING, said: 1 });
    expect(found(waited)).toMatchObject({ say: OFFER, said: 2 });
    expect(waits(offer)).toBe(offer);
  });

  it('F T T A: a double press writes once; then it is done, with what is back in the tray', () => {
    const writing = run(offer, WRITE);
    expect(writing.writing).toEqual(PLAN);
    expect(canRearrange(writing)).toBe(false);
    expect(run(writing, WRITE)).toBe(writing);
    const done = run(writing, wrote());
    expect(done).toMatchObject({ island: repaired, writing: null, say: ['ui.build.done'] });
    expect(done.done).toEqual({ moves: PLAN, away: [] });
    expect(run(done, WRITE, wrote())).toBe(done);
    expect(run(writing, wrote(['a-1'])).say).toEqual(['ui.build.done', 'ui.move.away']);
    expect(run(writing, wrote(['a-1', 'b-1'])).say).toEqual(['ui.build.done', 'ui.move.away.more']);
  });

  it('F S T: the old plan goes at once; the tick has nothing to make until the new one is there', () => {
    const s = sync(offer, taken);
    expect(planOf(s)).toEqual([]);
    expect(run(s, WRITE)).toBe(s);
    expect(s.said).toBe(offer.said);
    const next = found(s);
    expect(planOf(next)).toEqual(planOf(found(openRearrange(taken))));
    expect(next.say).toEqual(['ui.move.all.again', ...OFFER]);
  });

  it('S before F: the answer for the island before is not heard, nor that it takes a while', () => {
    const s = sync(openRearrange(dense), taken);
    expect(run(s, { type: 'found', search: 1, found: wayOn(dense) })).toBe(s);
    expect(run(s, { type: 'wait', search: 1 })).toBe(s);
    // Nothing was told before: the first plan is no news.
    expect(found(s).say).toEqual(OFFER);
  });

  it('a sync that leaves the plan as it is: nothing is said again', () => {
    const s = found(sync(offer, { ...dense, roadLength: 101 }));
    expect(canRearrange(s)).toBe(true);
    expect(s.said).toBe(offer.said);
    // One that changes nothing the search reads does not stop it.
    const same = sync(offer, { ...dense });
    expect(canRearrange(same)).toBe(true);
    expect(same.search).toBe(offer.search);
  });

  it('S S back and forth: said again only when the answer differs from the last one told', () => {
    const s = sync(sync(offer, taken), dense);
    expect(found(s).said).toBe(offer.said);
  });

  it('another tablet makes the plan, or repairs it so far that one move is enough', () => {
    const place = found(sync(offer, repaired));
    expect(place).toMatchObject({ found: { kind: 'place' }, say: ['ui.move.all.place'] });
    expect(run(place, WRITE)).toBe(place);
    expect(found(sync(offer, seven)).left).toBe('one');
    // And blocked again: the plan is there again.
    expect(found(sync(place, dense)).say).toEqual(OFFER);
  });

  it('no plan is found: said calmly; a later sync looks again', () => {
    const none = found(sync(offer, full));
    expect(none).toMatchObject({ found: { kind: 'none' }, say: ['ui.move.all.none'] });
    expect(run(none, WRITE)).toBe(none);
    expect(canRearrange(found(sync(none, dense)))).toBe(true);
  });

  it('F T S A: the answer decides', () => {
    // This rearrangement itself comes back as a sync before the answer does.
    const own = run(offer, WRITE, { type: 'island', island: repaired }, wrote());
    expect(own.done?.moves).toEqual(PLAN);
    expect(own.search).toBe(offer.search);
    // Something newer came on top of it: the map does not go back.
    const newer = { ...repaired, roadLength: 101 };
    expect(run(offer, WRITE, { type: 'island', island: newer }, wrote()).island).toBe(newer);
    // The tick in the same moment as a sync that took a place.
    const lost = run(offer, WRITE, { type: 'island', island: taken }, refused(taken));
    expect(searching(lost)).toBe(true);
    expect(found(lost).say).toEqual(['ui.move.all.again', ...OFFER]);
  });

  it('another change while it is written: the old plan is not drawn on the new island', () => {
    const during = run(offer, WRITE, { type: 'island', island: taken });
    expect(planOf(during)).toEqual([]);
    expect(during).toMatchObject({ island: taken, found: null, said: offer.said });
    // The answer is still to come: no search, and no second tick.
    expect(searching(during)).toBe(false);
    expect(canRearrange(during)).toBe(false);
    // Written all the same (the store took it before the change came): the moves that were made.
    const after = allMoved(taken, PLAN);
    expect(run(during, { type: 'wrote', island: after, away: [] })).toMatchObject({
      island: after,
      done: { moves: PLAN },
    });
    // Refused: what was refused is remembered, though it is not on the map any more.
    expect(run(during, refused(dense)).refused).toEqual(PLAN);
    expect(searching(run(during, { type: 'failed' }))).toBe(true);
  });

  it('refused (stale, taken, held): searching again on the island as the store has it', () => {
    // The screen has not heard of the change yet.
    const s = run(offer, WRITE, refused(taken));
    expect(s.island).toBe(taken);
    expect(canRearrange(found(s))).toBe(true);
    // Hearing of it now does not begin again.
    expect(sync(s, { ...taken }).search).toBe(s.search);
  });

  it('refused (mended): there is a place for it now', () => {
    expect(found(run(offer, WRITE, refused(repaired))).say).toEqual(['ui.move.all.place']);
  });

  it('refused, and the search has the very same plan again: it is not offered in a circle', () => {
    const again = found(run(offer, WRITE, refused(dense)));
    expect(again).toMatchObject({ found: { kind: 'none' }, say: ['ui.move.all.none'] });
    // On another island it may be the right one again.
    expect(canRearrange(found(sync(again, { ...dense, roadLength: 101 })))).toBe(true);
  });

  it('the write failed: nothing was written, and the plan can be made again', () => {
    const s = found(run(offer, WRITE, { type: 'failed' }));
    expect(canRearrange(s)).toBe(true);
    expect(s.said).toBe(offer.said);
  });

  it('H at every step: over at once, and nothing is heard any more', () => {
    const steps = {
      searching: openRearrange(dense),
      offer,
      writing: run(offer, WRITE),
      done: run(offer, WRITE, wrote()),
      none: found(openRearrange(full)),
    };
    for (const [name, s] of Object.entries(steps)) {
      const left = run(s, HOME);
      expect(left.left, name).toBe('home');
      const all = [ends(s), WRITE, wrote(), refused(taken), { type: 'failed' } as const, HOME];
      expect(run(left, ...all, { type: 'island', island: taken }), name).toBe(left);
    }
  });
});

describe('any order', () => {
  type Happens =
    | { do: 'search ends' | 'late answer' | 'waits' | 'tick' | 'home' }
    | { do: 'sync'; island: number }
    | { do: 'answer'; how: 'wrote' | 'failed' | number };
  const ISLANDS = [dense, dense, taken, repaired, full, { ...dense, roadLength: 101 }, seven];
  const happens: fc.Arbitrary<Happens> = fc.oneof(
    { weight: 6, arbitrary: fc.constant({ do: 'search ends' as const }) },
    { weight: 6, arbitrary: fc.constant({ do: 'tick' as const }) },
    { weight: 2, arbitrary: fc.constant({ do: 'late answer' as const }) },
    { weight: 2, arbitrary: fc.constant({ do: 'waits' as const }) },
    { weight: 1, arbitrary: fc.constant({ do: 'home' as const }) },
    {
      weight: 4,
      arbitrary: fc.nat(ISLANDS.length - 1).map((island) => ({ do: 'sync' as const, island })),
    },
    {
      weight: 4,
      arbitrary: fc
        .oneof(
          fc.constantFrom('wrote' as const, 'wrote' as const, 'failed' as const),
          fc.nat(ISLANDS.length - 1),
        )
        .map((how) => ({ do: 'answer' as const, how })),
    },
  );

  it('keeps every promise of the screen', () => {
    const reached = new Set<string>();
    fc.assert(
      fc.property(fc.array(happens, { minLength: 1, maxLength: 40 }), (all) => {
        let s = openRearrange(dense);
        for (const h of all) {
          const was = s;
          if (h.do === 'answer') {
            const island = allMoved(s.island, s.writing ?? []);
            if (h.how === 'wrote') s = run(s, { type: 'wrote', island, away: [] });
            else if (h.how === 'failed') s = run(s, { type: 'failed' });
            else s = run(s, refused(ISLANDS[h.how] as IslandState));
          } else if (h.do === 'sync') s = sync(s, ISLANDS[h.island] as IslandState);
          else if (h.do === 'search ends') s = found(s);
          else if (h.do === 'late answer')
            s = run(s, { type: 'found', search: s.search - 1, found: wayOn(dense) });
          else if (h.do === 'waits') s = waits(s);
          else s = run(s, h.do === 'tick' ? WRITE : HOME);

          // Over is over, and leaving is one press at every step.
          if (was.left) expect(s).toBe(was);
          if (h.do === 'home') expect(s.left).not.toBeNull();
          if (h.do === 'late answer') expect(s).toBe(was);
          if (s.left) {
            reached.add(`left: ${s.left}`);
            if (h.do !== 'home' && !was.left) {
              expect(s.left).toBe('one');
              expect(wayOn(s.island)).toEqual({ kind: 'one' });
            }
            continue;
          }
          // The tick is on only with a plan for the island on the map, as the search has it now.
          if (canRearrange(s)) {
            reached.add('offer');
            expect({ kind: 'plan', moves: planOf(s) }).toEqual(wayOn(s.island));
          }
          // The moves on the map are for the island on the map, also while they are written: the
          // plan it has, or this rearrangement itself.
          const drawn = planOf(s);
          if (drawn.length > 0 && !s.done) {
            const made = drawn.every(
              (m) => String(s.island.buildings[m.instanceId]?.plot) === String(m.to),
            );
            if (!made) expect(wayOn(s.island)).toEqual({ kind: 'plan', moves: drawn });
          }
          // Only the tick begins a write, and only its answer ends one.
          if (!was.writing && s.writing) {
            expect(h.do).toBe('tick');
            expect(canRearrange(was)).toBe(true);
          }
          if (was.writing && !s.writing) expect(h.do).toBe('answer');
          // Done comes from the answer that it is written, and stays.
          if (s.done && !was.done) {
            reached.add('done');
            expect(h).toEqual({ do: 'answer', how: 'wrote' });
            expect(s.done.moves).toBe(was.writing);
          }
          if (was.done) expect(s.done).toBe(was.done);
          // What is said is what the bubble shows, and no sync or tick says a word by itself.
          if (s.said !== was.said) {
            expect(s.say.slice(-rearrangeLines(s).length)).toEqual(rearrangeLines(s));
            expect(['search ends', 'waits', 'answer']).toContain(h.do);
          }
          if (s.found) reached.add(s.found.kind);
        }
        // Whatever happened, there is something to press once all is answered, or it is over.
        if (s.writing) s = run(s, refused(s.island));
        s = found(s);
        if (!s.left && !s.done && s.found?.kind === 'plan') expect(canRearrange(s)).toBe(true);
        if (!s.left && !s.done) expect(s.found).not.toBeNull();
      }),
      { numRuns: 1500 },
    );
    expect([...reached].sort()).toEqual(
      ['done', 'left: home', 'left: one', 'none', 'offer', 'place', 'plan'].sort(),
    );
  });
});
