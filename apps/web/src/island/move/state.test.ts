// @vitest-environment node
// The Move screen's state (05 §6 "Moving a building"; #358): what each press does, and that every
// order of presses, syncs, the time limit, a late survey and the answer of a write leaves the child
// somewhere sensible. The islands and the survey are the real ones.

import { surveySites } from '@number-island/engine';
import type { BuildingId, IslandState, Plot } from '@number-island/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { DENSE } from '../../../../../packages/engine/test/support/island-play';
import {
  blockedOn,
  canRepair,
  freePlaces,
  isRepair,
  type MoveFact,
  type MoveIsland,
  movedTo,
  samePlot,
  surveyMoves,
} from './rules';
import {
  canLook,
  canMove,
  linesOf,
  lookedAt,
  type MoveEvent,
  type MoveState,
  madeRoomFor,
  moveReducer,
  offered,
  openMove,
  shownLines,
  wanted,
} from './state';

const { gameData } = fixtureContent();
const reduce = moveReducer(gameData);
type Building = IslandState['buildings'][string];
const at = (id: BuildingId, plot: Plot): [string, Building] => [
  id,
  { buildingId: id, plot, level: 1, placedBy: null, ts: 0 },
];
const islandOf = (...buildings: [string, Building][]): MoveIsland => ({
  ringsUnlocked: 4,
  roadLength: 100,
  buildings: Object.fromEntries(buildings),
  residents: Object.fromEntries(
    ['hobb', 'toma', 'nuno', 'fenno'].map((id) => [id, { homeInstanceId: null, arrivedTs: 0 }]),
  ),
});
/** The issue's island: no place for the Lighthouse. */
const BLOCKED = islandOf(
  at('shell-cottage', [3, 4]),
  at('ten-boat-dock', [4, 5]),
  at('storehouse', [2, 1]),
  at('lantern-grove', [4, 1]),
  at('builders-yard', [6, 1]),
  at('brick-factory', [8, 1]),
  at('puzzle-tower', [2, 3]),
);
const { 'puzzle-tower': _tower, ...six } = BLOCKED.buildings;
/** With a place for everything. */
const PLANNED: MoveIsland = { ...BLOCKED, buildings: six };
const REPAIRED = movedTo(BLOCKED, 'lantern-grove', [4, 0]);
const LIT: MoveIsland = {
  ...REPAIRED,
  buildings: { ...REPAIRED.buildings, ...Object.fromEntries([at('lighthouse', [4, 2])]) },
};
const without = (i: MoveIsland, id: string): MoveIsland => {
  const { [id]: _, ...buildings } = i.buildings;
  return { ...i, buildings };
};

/** The dense island (#359): no single move gives the Lighthouse a place. */
const PACKED = islandOf(...DENSE.map(([id, plot]) => at(id, plot)));

const known = new Map<MoveIsland, MoveFact[]>();
/** What the survey tells of an island, in order. */
function factsOf(island: MoveIsland): MoveFact[] {
  let facts = known.get(island);
  if (!facts) {
    facts = [...surveyMoves(surveySites, gameData, island)].filter((f) => f !== null);
    known.set(island, facts);
  }
  return facts;
}
const run = (s: MoveState, ...events: MoveEvent[]) => events.reduce(reduce, s);
/** The survey runs to its end. */
const survey = (s: MoveState) =>
  run(s, ...factsOf(s.island).map((fact) => ({ type: 'fact' as const, fact })), {
    type: 'settled',
  });
const sync = (s: MoveState, island: MoveIsland) => run(s, { type: 'island', island });
const open = (
  island: MoveIsland,
  opts: { forBuilding?: BuildingId | null; limited?: boolean } = {},
) => openMove(island, { forBuilding: null, limited: false, ...opts });
const choose = (instanceId: string): MoveEvent => ({ type: 'choose', instanceId });
const NEXT: MoveEvent = { type: 'look', by: 1 };
const LIMIT: MoveEvent = { type: 'limit' };
const plotsOf = (s: MoveState) => offered(s).map((p) => String(p.plot));

describe('the keys', () => {
  it('stand with the repairs first, then as in the game data, and the guide asks', () => {
    const s = survey(open(BLOCKED));
    expect(s.keys?.slice(0, 4).every((id) => canRepair(s.places[id]))).toBe(true);
    expect(s.keys?.slice(4).some((id) => canRepair(s.places[id]))).toBe(false);
    expect(s.keys).toHaveLength(7);
    expect(s.say).toEqual(['ui.move.pick']);
    expect(s.said).toBe(1);
  });

  it('on an island nothing needs repairing they are there with the first fact', () => {
    const [first] = factsOf(PLANNED) as [MoveFact];
    const s = run(open(PLANNED), { type: 'fact', fact: first });
    expect(s.keys).toHaveLength(6);
    // The answers that come later change no key's place.
    expect(survey(s).keys).toEqual(s.keys);
  });

  it('shown before the survey is over, they keep their order whatever it finds', () => {
    const s = run(open(BLOCKED), { type: 'show' });
    expect(s.keys).toHaveLength(7);
    expect(survey(s).keys).toEqual(s.keys);
    expect(survey(s).said).toBe(s.said);
  });

  it('a building that has gone keeps its key empty, one that came goes last', () => {
    const s = survey(open(PLANNED));
    const next = sync(s, {
      ...without(PLANNED, 'storehouse'),
      buildings: {
        ...without(PLANNED, 'storehouse').buildings,
        ...Object.fromEntries([at('driftwood-hut', [2, 6])]),
      },
    });
    expect(next.keys).toEqual([...(s.keys ?? []), 'driftwood-hut']);
    expect(run(next, choose('storehouse'))).toBe(next);
  });

  it('opened from a card: only the buildings that make room for that one', () => {
    const s = survey(open(BLOCKED, { forBuilding: 'garden-terraces' }));
    expect([...(s.keys ?? [])].sort()).toEqual([
      'brick-factory',
      'builders-yard',
      'lantern-grove',
      'puzzle-tower',
    ]);
    // It is the building of that card that is shown, though others get a place too.
    expect(madeRoomFor(run(s, choose('lantern-grove')))).toBe('garden-terraces');
  });

  it('opened from a card: every place both arrows show makes room for that one', () => {
    for (const by of [1, -1] as const) {
      let s = run(survey(open(BLOCKED, { forBuilding: 'lighthouse' })), choose('puzzle-tower'));
      // The tower has places that make no room for the Lighthouse, or none at all.
      const all = s.places['puzzle-tower'] ?? [];
      expect(all.length).toBeGreaterThan(offered(s).length);
      for (const _ of all) {
        expect(lookedAt(s)?.helps).toContain('lighthouse');
        expect(madeRoomFor(s)).toBe('lighthouse');
        s = run(s, { type: 'look', by });
      }
    }
  });

  it('opened from a card, a sync takes the reason away: no other building is put in its stead', () => {
    const s = run(survey(open(BLOCKED, { forBuilding: 'lighthouse' })), choose('lantern-grove'));
    const next: MoveState = {
      ...s,
      places: { 'lantern-grove': [{ plot: [4, 0], helps: ['garden-terraces'], whole: false }] },
    };
    expect(madeRoomFor(next)).toBeNull();
    expect(linesOf(next)).toEqual(['ui.move.place']);
    expect(canMove(next)).toBe(true);
  });

  it('opened from a card whose building got a place meanwhile: every building, never nothing', () => {
    const s = survey(open(PLANNED, { forBuilding: 'lighthouse' }));
    expect(s.left).toBeNull();
    expect(s.keys).toHaveLength(6);
  });
});

describe('choosing and looking', () => {
  it('names the building, then says what the first place is', () => {
    const s = run(survey(open(BLOCKED)), choose('lantern-grove'));
    expect(s.to).toEqual([4, 0]);
    expect(s.say).toEqual(['game.building.lantern-grove', 'ui.move.here', 'ui.move.room']);
    // The one that can be built there at once.
    expect(madeRoomFor(s)).toBe('lighthouse');
    const casual = run(survey(open(PLANNED)), choose('shell-cottage'));
    expect(casual.say).toEqual(['game.building.shell-cottage', 'ui.move.place']);
    expect(madeRoomFor(casual)).toBeNull();
  });

  it('the arrows go round every place, both ways, and speak only when the words change', () => {
    let s = run(survey(open(BLOCKED)), choose('puzzle-tower'));
    const all = plotsOf(s);
    expect(all).toHaveLength(7);
    const seen: string[] = [];
    for (const _ of all) {
      seen.push(String(s.to));
      const said = s.said;
      const words = linesOf(s).join();
      s = run(s, NEXT);
      expect(s.said).toBe(linesOf(s).join() === words ? said : said + 1);
    }
    expect(seen).toEqual(all);
    expect(String(s.to)).toBe(all[0]);
    expect(String(run(s, { type: 'look', by: -1 }).to)).toBe(all.at(-1));
  });

  it('a building tapped before its places are known waits, and another tap takes its place', () => {
    const s = run(open(BLOCKED), { type: 'show' }, choose('shell-cottage'), choose('puzzle-tower'));
    expect(s).toMatchObject({ chosen: { instanceId: 'puzzle-tower' }, to: null, lost: false });
    expect(survey(s)).toMatchObject({ chosen: { instanceId: 'puzzle-tower' }, to: [1, 2] });
  });

  it('a building without another place says so, tapped before or after that is known', () => {
    // Every plot of the open land that is free is a hut's: nothing else fits anywhere.
    let full = PLANNED;
    const free = freePlaces(
      gameData,
      {
        ...full,
        buildings: { ...full.buildings, ...Object.fromEntries([at('driftwood-hut', [40, 40])]) },
      },
      'driftwood-hut',
    );
    full = {
      ...full,
      buildings: {
        ...full.buildings,
        ...Object.fromEntries(free.map((p, i) => [`hut-${i}`, at('driftwood-hut', p)[1]])),
      },
    };
    expect(freePlaces(gameData, full, 'storehouse')).toEqual([]);
    const after = run(survey(open(full)), choose('storehouse'));
    const before = survey(run(open(full), { type: 'show' }, choose('storehouse')));
    for (const s of [after, before]) {
      expect(s).toMatchObject({ chosen: null, to: null, say: ['ui.build.noroom'], left: null });
      expect(shownLines(s)).toEqual(['ui.build.noroom']);
      expect(s.keys).toContain('storehouse');
    }
  });

  it('the cross goes back to the buildings, in their order, and home ends it at every step', () => {
    const keys = survey(open(BLOCKED));
    const looking = run(keys, choose('lantern-grove'));
    expect(run(looking, { type: 'back' })).toMatchObject({
      chosen: null,
      to: null,
      keys: keys.keys,
      say: ['ui.move.pick'],
    });
    const lost = sync(looking, LIT);
    const writing = run(looking, { type: 'write' });
    const done = run(writing, { type: 'wrote', refusal: null, away: [] });
    for (const s of [open(BLOCKED), keys, looking, lost, writing, done])
      expect(run(s, { type: 'home' }).left).toBe('home');
  });
});

describe('the move', () => {
  const looking = run(survey(open(BLOCKED)), choose('lantern-grove'));
  const writing = run(looking, { type: 'write' });

  it('is written once, and no other move can begin meanwhile', () => {
    expect(canMove(looking)).toBe(true);
    expect(canMove(writing)).toBe(false);
    expect(canLook(writing)).toBe(false);
    for (const e of [{ type: 'write' }, NEXT, choose('puzzle-tower')] as const)
      expect(run(writing, e)).toBe(writing);
  });

  it('the cross goes back at once while it is written, and its answer is still told', () => {
    const back = run(writing, { type: 'back' });
    expect(back).toMatchObject({ chosen: null, to: null, left: null, say: ['ui.move.pick'] });
    // No second move until the answer of the first is there.
    for (const e of [choose('puzzle-tower'), { type: 'write' }, { type: 'back' }] as const)
      expect(run(back, e)).toBe(back);
    // It was made: the screen says so, with what came back to the tray.
    expect(run(back, { type: 'wrote', refusal: null, away: ['kite-1'] })).toMatchObject({
      done: { instanceId: 'lantern-grove', to: [4, 0], away: ['kite-1'] },
      writing: null,
    });
    // It was not: the child is where they went, and nothing is said about it.
    for (const e of [
      { type: 'wrote', refusal: 'taken', away: [] },
      { type: 'wrote', refusal: 'stale', away: [] },
      { type: 'failed' },
    ] as const) {
      const s = run(back, e);
      expect(s).toMatchObject({ chosen: null, writing: null, done: null, said: back.said });
      expect(run(s, choose('puzzle-tower')).to).not.toBeNull();
    }
    // The limit came meanwhile: the screen is over with the answer.
    expect(run(back, LIMIT, { type: 'failed' }).left).toBe('limit');
  });

  it('says it is done, whether the island or the answer comes first', () => {
    const answer: MoveEvent = { type: 'wrote', refusal: null, away: [] };
    for (const s of [
      sync(run(writing, answer), REPAIRED),
      run(sync(writing, REPAIRED), answer),
      run(survey(sync(writing, REPAIRED)), answer),
    ])
      expect(s).toMatchObject({
        done: { instanceId: 'lantern-grove', to: [4, 0], away: [] },
        chosen: null,
        say: ['ui.build.done'],
      });
  });

  it('tells which decorations are back with the child’s things', () => {
    const done = (away: string[]) => run(writing, { type: 'wrote', refusal: null, away });
    expect(done(['kite-1']).say).toEqual(['ui.build.done', 'ui.move.away']);
    expect(done(['kite-1', 'bench-2']).say).toEqual(['ui.build.done', 'ui.move.away.more']);
  });

  it('refused, it asks for another place and does not offer that one again', () => {
    for (const refusal of ['taken', 'held'] as const) {
      const s = run(writing, { type: 'wrote', refusal, away: [] });
      expect(s).toMatchObject({ to: null, lost: true, writing: null, say: ['ui.move.look'] });
      expect(canMove(s)).toBe(false);
      expect(plotsOf(s)).toEqual(['4,2']);
      expect(run(s, NEXT).to).toEqual([4, 2]);
    }
    expect(run(writing, { type: 'wrote', refusal: 'stale', away: [] })).toMatchObject({
      chosen: null,
      say: ['ui.move.pick'],
    });
  });

  it('refused where there was one place only: back to the buildings, not a dead end', () => {
    const only: MoveState = {
      ...writing,
      places: {
        ...writing.places,
        'lantern-grove': writing.places['lantern-grove']?.slice(0, 1) ?? [],
      },
    };
    expect(run(only, { type: 'wrote', refusal: 'taken', away: [] })).toMatchObject({
      chosen: null,
      lost: false,
      say: ['ui.build.noroom'],
    });
  });
});

describe('a sync while the child chooses', () => {
  const looking = run(survey(open(BLOCKED)), choose('lantern-grove'));

  it('takes the place: the move is off, no other place is put in its stead', () => {
    const s = sync(looking, {
      ...BLOCKED,
      buildings: { ...BLOCKED.buildings, ...Object.fromEntries([at('driftwood-hut', [5, 0])]) },
    });
    expect(s).toMatchObject({ to: null, lost: true, say: ['ui.move.look'] });
    expect(s.chosen?.instanceId).toBe('lantern-grove');
    expect(survey(s)).toMatchObject({ to: null, lost: true });
  });

  it('leaves the place alone: nothing changes and nothing is said', () => {
    const s = sync(looking, { ...BLOCKED });
    expect(survey(s)).toMatchObject({ to: [4, 0], said: looking.said });
  });

  it('moves the building itself, or takes it away: back to the buildings', () => {
    for (const island of [
      movedTo(BLOCKED, 'lantern-grove', [4, 2]),
      without(BLOCKED, 'lantern-grove'),
    ])
      expect(sync(looking, island)).toMatchObject({
        chosen: null,
        to: null,
        say: ['ui.move.pick'],
      });
  });

  it('gives the other building its place: the move is a casual one, and still there', () => {
    // Another tablet moved the Yard, and everything has a place again.
    const s = survey(sync(looking, movedTo(BLOCKED, 'builders-yard', [6, 0])));
    expect(s).toMatchObject({ to: [4, 0], chosen: { instanceId: 'lantern-grove' } });
    expect(madeRoomFor(s)).toBeNull();
    expect(linesOf(s)).toEqual(['ui.move.place']);
    expect(canMove(s)).toBe(true);
    // The guide no longer promises a place: the new words are said, once.
    expect(s).toMatchObject({ say: ['ui.move.place'], said: looking.said + 1 });
  });
});

describe('the time limit (05 §8)', () => {
  const keys = survey(open(BLOCKED));
  const repair = run(keys, choose('lantern-grove'));
  const casual = run(survey(open(PLANNED)), choose('shell-cottage'));

  it('closes the screen while the child chooses, looks at a casual move or for another place', () => {
    const lost = sync(repair, LIT);
    for (const s of [keys, casual, lost]) expect(run(s, LIMIT).left).toBe('limit');
  });

  it('leaves a repair as it is until it is moved or left', () => {
    const s = run(repair, LIMIT);
    expect(s).toMatchObject({ left: null, to: [4, 0], said: repair.said });
    expect(canMove(s)).toBe(true);
    // The arrows go on through its repairs, and through nothing else.
    expect(offered(s).every(isRepair)).toBe(true);
    const done = run(s, { type: 'write' }, { type: 'wrote', refusal: null, away: [] });
    expect(done).toMatchObject({ left: null, done: { to: [4, 0] } });
    expect(run(s, { type: 'back' }).left).toBe('limit');
  });

  it('a sync takes the reason for the repair away: the child still finishes it', () => {
    const s = survey(sync(run(repair, LIMIT), movedTo(BLOCKED, 'builders-yard', [6, 0])));
    expect(s).toMatchObject({ left: null, to: [4, 0] });
    expect(canMove(s)).toBe(true);
    expect(lookedAt(s)?.helps).toEqual([]);
  });

  it('never cuts off a move that is being written, or its end', () => {
    for (const looking of [repair, casual]) {
      const s = run(looking, { type: 'write' }, LIMIT);
      expect(s.left).toBeNull();
      expect(run(s, { type: 'wrote', refusal: null, away: [] })).toMatchObject({ left: null });
    }
    const done = run(repair, { type: 'write' }, { type: 'wrote', refusal: null, away: [] });
    expect(run(done, LIMIT)).toMatchObject({ left: null, done: { to: [4, 0] } });
    // Refused after the limit: a casual move is over.
    expect(
      run(casual, { type: 'write' }, LIMIT, { type: 'wrote', refusal: 'stale', away: [] }).left,
    ).toBe('limit');
  });

  it('opened after it: only repairs are offered, and without one it does not open', () => {
    const s = survey(open(BLOCKED, { limited: true }));
    expect(s.keys).toHaveLength(4);
    const tower = run(s, choose('puzzle-tower'));
    expect(offered(tower).every(isRepair)).toBe(true);
    // The cross goes back to the repairs: they stay open.
    expect(run(tower, { type: 'back' })).toMatchObject({ left: null, chosen: null });
    const none = survey(open(PLANNED, { limited: true }));
    expect(none).toMatchObject({ left: 'limit', keys: null });
  });

  it('opened after it, a sync takes a repair away: a building chosen before that is known waits', () => {
    const s = survey(open(BLOCKED, { limited: true }));
    // Another tablet moved the Yard: moving the Grove gives nothing a place any more.
    const synced = sync(s, movedTo(BLOCKED, 'builders-yard', [6, 0]));
    const waits = run(synced, choose('lantern-grove'));
    expect(waits).toMatchObject({ chosen: { instanceId: 'lantern-grove' }, to: null });
    expect(canMove(waits)).toBe(false);
    expect(canLook(waits)).toBe(false);
    expect(run(waits, { type: 'write' })).toBe(waits);
    const known = survey(waits);
    expect(known).toMatchObject({ left: 'limit', to: null, done: null });
  });

  it('a sync while a repair is looked at: the arrows wait until the other places are known', () => {
    const s = sync(run(repair, LIMIT), movedTo(BLOCKED, 'builders-yard', [6, 0]));
    expect(canMove(s)).toBe(true);
    expect(canLook(s)).toBe(false);
    expect(run(s, NEXT)).toBe(s);
  });

  it('reached after a sync, before the survey of it: it waits for that answer, with the tick off', () => {
    const solved = movedTo(BLOCKED, 'builders-yard', [6, 0]);
    const due = run(sync(repair, solved), LIMIT);
    expect(due).toMatchObject({ left: null, to: [4, 0] });
    expect(canMove(due)).toBe(false);
    expect(canLook(due)).toBe(false);
    expect(run(due, { type: 'write' })).toBe(due);
    // No repair any more, or the place is gone, or the child goes back: it is over.
    expect(survey(due).left).toBe('limit');
    expect(sync(due, LIT).left).toBe('limit');
    expect(sync(due, movedTo(BLOCKED, 'builders-yard', [4, 0])).left).toBe('limit');
    expect(run(due, { type: 'back' }).left).toBe('limit');
    // A second sync asks again; the end of the survey ends the wait at the latest.
    expect(sync(due, { ...BLOCKED })).toMatchObject({ limit: 'due', left: null });
    expect(run(due, { type: 'settled' }).left).toBe('limit');
    // Still a repair: it stays until it is moved or left.
    const still = survey(run(sync(repair, { ...BLOCKED }), LIMIT));
    expect(still).toMatchObject({ left: null, limit: 'during', to: [4, 0], said: repair.said });
    expect(canMove(still)).toBe(true);
    // A casual place waits for nothing, whatever the sync may make of it.
    expect(run(sync(casual, { ...PLANNED }), LIMIT).left).toBe('limit');
  });

  it('reached before anything is shown: as if it had been opened after it', () => {
    expect(survey(run(open(BLOCKED), LIMIT)).keys).toHaveLength(4);
    expect(survey(run(open(PLANNED), LIMIT)).left).toBe('limit');
  });

  it('opened after it, and a sync repairs the island: it is over once that is known', () => {
    const s = survey(open(BLOCKED, { limited: true }));
    expect(survey(sync(s, REPAIRED)).left).toBe('limit');
  });
});

describe('opened from a card, and no single move helps that building any more (#359)', () => {
  const card = { forBuilding: 'lighthouse' as BuildingId };
  const grove = (s: MoveState) => run(s, choose('lantern-grove'));

  it('hands over to the screen that moves several, once the survey is over', () => {
    const s = open(PACKED, card);
    expect(run(s, { type: 'show' })).toMatchObject({ left: null, keys: null });
    expect(survey(s).left).toBe('all');
    // Also when a sync packed the island while the child was choosing or looking.
    expect(survey(sync(survey(open(BLOCKED, card)), PACKED)).left).toBe('all');
    expect(survey(sync(grove(survey(open(BLOCKED, card))), PACKED)).left).toBe('all');
  });

  it('a repair as well: the time limit does not stop it, reached before it opens or before anything is shown', () => {
    expect(survey(open(PACKED, { ...card, limited: true })).left).toBe('all');
    expect(survey(run(open(PACKED, card), LIMIT)).left).toBe('all');
  });

  it('past the time limit too, when a sync takes the place looked at: the repair goes on', () => {
    const before = grove(survey(open(BLOCKED, { ...card, limited: true })));
    expect(before.to).toEqual([4, 0]);
    const during = run(grove(survey(open(BLOCKED, card))), LIMIT);
    expect(during.limit).toBe('during');
    // The limit came while the survey was asked again about the place.
    const due = run(sync(grove(survey(open(BLOCKED, card))), { ...BLOCKED }), LIMIT);
    expect(due.limit).toBe('due');
    for (const s of [before, during, due]) {
      // The place is gone; the building in hand has gone; both, one after the other.
      const packed = sync(s, PACKED);
      expect(packed.left).toBeNull();
      expect(survey(packed).left).toBe('all');
      // Moving is not closed: this repair stays open.
      expect(packed.say).not.toContain('ui.move.closed');
      // It stands elsewhere now, and another building makes room: back to the buildings.
      const elsewhere = survey(sync(s, movedTo(PACKED, 'ten-boat-dock', [6, 0])));
      expect(elsewhere).toMatchObject({ left: null, chosen: null });
      expect(elsewhere.keys?.filter((id) => wanted(elsewhere, id))).toContain('builders-yard');
      // There is a place now: nothing is left to repair, and the limit holds.
      expect(survey(sync(s, LIT)).left).toBe('limit');
    }
    // The child's own cross ends it, as before.
    expect(run(during, { type: 'back' }).left).toBe('limit');
  });

  it('past the time limit, the cross ends it too while the place that went away is asked about', () => {
    const during = run(grove(survey(open(BLOCKED, card))), LIMIT);
    const due = run(sync(grove(survey(open(BLOCKED, card))), { ...BLOCKED }), LIMIT);
    for (const s of [during, due]) {
      const gone = sync(s, movedTo(BLOCKED, 'builders-yard', [4, 0]));
      expect(gone).toMatchObject({ left: null, lost: true, to: null });
      expect(gone.chosen?.instanceId).toBe('lantern-grove');
      expect(run(gone, { type: 'back' }).left).toBe('limit');
    }
  });

  it('not when the building has a place now, nor when the screen was opened for any building', () => {
    expect(survey(open(PLANNED, card))).toMatchObject({ left: null, forBuilding: null });
    expect(survey(open(PLANNED, { ...card, limited: true })).left).toBe('limit');
    expect(survey(open(PACKED)).left).toBeNull();
    expect(survey(open(PACKED, { limited: true })).left).toBe('limit');
  });
});

describe('any order of everything that can happen', () => {
  /** The Yard stands where the Grove's repair would go; the Grove has not moved. */
  const YARD_IN_THE_WAY = movedTo(BLOCKED, 'builders-yard', [4, 0]);
  const ISLANDS = [
    PACKED,
    BLOCKED,
    PLANNED,
    REPAIRED,
    LIT,
    movedTo(BLOCKED, 'lantern-grove', [4, 2]),
    movedTo(BLOCKED, 'builders-yard', [6, 0]),
    YARD_IN_THE_WAY,
    without(BLOCKED, 'lantern-grove'),
  ];
  type Happens =
    | { do: 'press'; event: MoveEvent }
    | { do: 'press key'; n: number }
    | { do: 'survey'; steps: number }
    | { do: 'sync'; island: number }
    | { do: 'answer'; refusal: 'stale' | 'taken' | 'held' | null };
  const happens: fc.Arbitrary<Happens> = fc.oneof(
    {
      weight: 4,
      arbitrary: fc
        .constantFrom<MoveEvent>(
          NEXT,
          { type: 'look', by: -1 },
          { type: 'write' },
          { type: 'write' },
          { type: 'back' },
        )
        .map((event) => ({ do: 'press' as const, event })),
    },
    { weight: 4, arbitrary: fc.nat(6).map((n) => ({ do: 'press key' as const, n })) },
    {
      weight: 6,
      arbitrary: fc.integer({ min: 1, max: 12 }).map((steps) => ({ do: 'survey' as const, steps })),
    },
    {
      weight: 2,
      arbitrary: fc.nat(ISLANDS.length - 1).map((island) => ({ do: 'sync' as const, island })),
    },
    {
      weight: 3,
      arbitrary: fc
        .constantFrom('stale' as const, 'taken' as const, 'held' as const, null, null)
        .map((refusal) => ({ do: 'answer' as const, refusal })),
    },
    {
      weight: 1,
      arbitrary: fc
        .constantFrom<MoveEvent>(LIMIT, { type: 'show' }, { type: 'failed' })
        .map((event) => ({ do: 'press' as const, event })),
    },
  );

  // Too rare to wait for: a card's repair, and the limit waits for the survey ...
  const DUE: Happens[] = [
    { do: 'survey', steps: 12 },
    {
      do: 'press key',
      n: survey(open(BLOCKED, { forBuilding: 'lighthouse' })).keys?.indexOf('lantern-grove') ?? -1,
    },
    { do: 'sync', island: ISLANDS.indexOf(BLOCKED) },
    { do: 'press', event: LIMIT },
  ];
  // ... when its place goes, and when another sync leaves it and the survey says it is a repair.
  const GONE: Happens[] = [...DUE, { do: 'sync', island: ISLANDS.indexOf(YARD_IN_THE_WAY) }];
  const KEPT: Happens[] = [
    ...DUE,
    { do: 'sync', island: ISLANDS.indexOf(BLOCKED) },
    { do: 'survey', steps: 12 },
  ];
  /** What the survey says of a place for a building; undefined when it is none. */
  const placeOn = (island: MoveIsland, id: string | undefined, plot: Plot | null) => {
    const fact = factsOf(island).find((f) => f.kind === 'building' && f.instanceId === id);
    if (fact?.kind !== 'building' || !plot) return undefined;
    return fact.places.find((p) => samePlot(p.plot, plot));
  };

  it('keeps every promise of the screen', () => {
    const reached = new Set<string>();
    const afterDue = new Set<string>();
    const promises = fc.property(
      // Most orders start where there is something to repair.
      fc.oneof(
        fc.constant(ISLANDS.indexOf(PACKED)),
        fc.constant(ISLANDS.indexOf(BLOCKED)),
        fc.nat(ISLANDS.length - 1),
      ),
      fc.boolean(),
      fc.constantFrom<BuildingId | null>(null, null, 'lighthouse'),
      // Without `size` no order is longer than 12, and hardly any gets as far as a move.
      fc.array(happens, { minLength: 1, maxLength: 40, size: 'max' }),
      (first, limited, forBuilding, all) => {
        let s = open(ISLANDS[first] as MoveIsland, { limited, forBuilding });
        let told = 0;
        for (const h of all) {
          const was = s;
          if (h.do === 'survey') {
            // As the runner tells it: from the start for each new island, `settled` at the end.
            const facts = factsOf(s.island);
            for (let i = 0; i < h.steps && told <= facts.length; i++, told++) {
              const fact = facts[told];
              s = run(s, fact ? { type: 'fact', fact } : { type: 'settled' });
            }
          } else if (h.do === 'sync') {
            told = 0;
            s = sync(s, ISLANDS[h.island] as MoveIsland);
          } else if (h.do === 'answer') {
            s = run(s, { type: 'wrote', refusal: h.refusal, away: [] });
          } else if (h.do === 'press key') {
            const id = s.keys?.[h.n];
            if (id && !s.chosen?.instanceId) s = run(s, choose(id));
          } else s = run(s, h.event);

          // Over is over, whatever still comes: the limit as well.
          if (was.left) {
            expect(s).toBe(was);
            continue;
          }
          if (s.left) {
            reached.add(`left ${s.left}`);
            // The child did not press home here: the limit ended it, or moving one building
            // is not enough for the building of the card, whatever the limit.
            if (s.left === 'all') {
              expect(s.settled || (s.keys === null && s.chosen === null)).toBe(true);
              expect(blockedOn(surveySites, gameData, s.island)).toContain(s.forBuilding);
              expect(Object.keys(s.island.buildings).some((id) => wanted(s, id))).toBe(false);
              continue;
            }
            expect(s.left).toBe('limit');
            expect(s.limit).not.toBe('no');
            // A sync, or what the survey says of it, never ends the repair of a card's building
            // that still has no place.
            if (s.forBuilding && (h.do === 'sync' || h.do === 'survey'))
              expect(blockedOn(surveySites, gameData, s.island)).not.toContain(s.forBuilding);
            // A repair the child was looking at is not taken away by the limit itself.
            if (h.do === 'press' && h.event.type === 'limit') {
              const place = lookedAt(was);
              expect(place !== null && isRepair(place)).toBe(false);
            }
            continue;
          }
          // Shown keys keep their places.
          if (was.keys) expect(s.keys?.slice(0, was.keys.length)).toEqual(was.keys);
          // Only a press puts a place under the finger, or the answer the child waits for.
          if (s.to && (!was.to || !samePlot(s.to, was.to))) {
            const waited = h.do === 'survey' && was.chosen !== null && !was.lost;
            expect(h.do === 'press' || h.do === 'press key' || waited).toBe(true);
          }
          // Where only repairs are offered, a new place is one on the island as it is now.
          if (s.to && String(s.to) !== String(was.to) && (s.forBuilding || s.limit !== 'no')) {
            const { to, forBuilding: card } = s;
            const place = placeOn(s.island, s.chosen?.instanceId, to);
            expect(place && (card ? place.helps.includes(card) : isRepair(place))).toBe(true);
            reached.add(card ? 'for the card' : 'past the limit');
          }
          // The limit has its answer. What it has to be follows from what the child looked at and the
          // island as it is now: a repair stays; if it is none any more, a card's goes on without it.
          if (was.limit === 'due' && s.limit === 'during') {
            const place = placeOn(s.island, was.chosen?.instanceId, was.to);
            const kept = place !== undefined && isRepair(place);
            const { chosen, to, lost } = s;
            expect({ chosen, to, lost }).toEqual({
              chosen: was.chosen,
              to: kept ? was.to : null,
              lost: !kept,
            });
            if (kept) expect(s.old).not.toContain(was.chosen?.instanceId);
            else {
              expect(s.forBuilding).not.toBeNull();
              expect([s.say, s.said]).toEqual([['ui.move.look'], was.said + 1]);
            }
            afterDue.add(kept ? 'kept' : 'gone');
          }
          // The cross works at once, whatever is going on.
          if (h.do === 'press' && h.event.type === 'back' && !s.done) expect(s.chosen).toBeNull();
          if (s.chosen && !s.writing) {
            // The building in hand stands where the child took it, and the place is free.
            const b = s.island.buildings[s.chosen.instanceId];
            expect(b && samePlot(b.plot, s.chosen.from)).toBe(true);
            const { to } = s;
            if (to) {
              reached.add(isRepair(lookedAt(s) ?? { helps: [] }) ? 'repair' : 'casual');
              expect(
                freePlaces(gameData, s.island, s.chosen.instanceId).some((p) => samePlot(p, to)),
              ).toBe(true);
              expect(canMove(s)).toBe(s.limit !== 'due');
            }
            if (s.lost) {
              reached.add('lost');
              expect(canMove(s)).toBe(false);
              // There is a way on, or the survey is still to say whether there is.
              expect(canLook(s) || !s.settled).toBe(true);
            }
          }
          if (s.done) reached.add('done');
          // Moving begins with the press alone, and only its answer (or its failure) ends it.
          if (s.writing !== was.writing)
            expect(
              h.do === 'answer' || (h.do === 'press' && ['write', 'failed'].includes(h.event.type)),
            ).toBe(true);
          // The words on screen are the ones for what is on screen.
          if (s.said !== was.said)
            expect(s.say.slice(-shownLines(s).length)).toEqual(shownLines(s));
        }
        // Whatever happened, once the survey is over there is something to press, or it is over.
        if (!s.left && !s.writing) {
          s = survey(s);
          if (!s.left && !s.done)
            expect(s.chosen ? canMove(s) || canLook(s) : (s.keys?.length ?? 0) > 0).toBe(true);
        }
      },
    );
    fc.assert(promises, {
      numRuns: 2,
      examples: [GONE, KEPT].map((all) => [ISLANDS.indexOf(BLOCKED), false, 'lighthouse', all]),
    });
    expect([...afterDue]).toEqual(['gone', 'kept']);
    // The random orders reach all the rest by themselves, each in more than 3 of 100.
    reached.clear();
    fc.assert(promises, { numRuns: 500 });
    expect([...reached].sort()).toEqual([
      'casual',
      'done',
      'for the card',
      'left all',
      'left limit',
      'lost',
      'past the limit',
      'repair',
    ]);
  });
});
