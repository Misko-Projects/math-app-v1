// The Collection Book's data rules (#25; 05 §5, §7), over the shipped residents:
// - every Pebbling has one fixed place: four chapters in number order;
// - a Pebbling not met yet shows ONE cue, read from its own arrival rule, never invented;
// - "met" has one source: the book's met Pebblings are exactly the ones the planner lets ask;
// - the book plays hello, likes, dislikes and home, never thanks;
// - collection progress comes only from building and helping: in the app, only the settle pass
//   after a build, an upgrade, a road stone or the island opening writes `resident.arrived`,
//   nothing writes a resident `collection.unlocked`, and none of it draws on a random source.

import { foldCollection } from '@number-island/engine/shell';
import type { AnyEventEnvelope, IslandState, ResidentDef } from '@number-island/shared';
import { BUILDING_IDS } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { workshopCapabilities } from '@/workshops/registry';
import { livesOnIsland } from '../met';
import {
  arrivalCue,
  BOOK_LINES,
  bookOrder,
  CHAPTERS,
  chapterResidents,
  cueKey,
  homeOf,
} from './bookLayout';

const { gameData } = fixtureContent();
const residents: readonly ResidentDef[] = gameData.residents;

describe('the book’s order', () => {
  it('puts all 43 Pebblings in one fixed place each: 14, 10, 9 and 10 in number order', () => {
    expect(residents).toHaveLength(43);
    const counts = CHAPTERS.map((c) => chapterResidents(residents, c).length);
    expect(counts).toEqual([14, 10, 9, 10]);
    const order = bookOrder(residents).map((r) => r.id);
    expect(new Set(order).size).toBe(43);
    expect(chapterResidents(residents, 'small').map((r) => r.number)).toEqual(
      [...chapterResidents(residents, 'small').map((r) => r.number)].sort(
        (a, b) => (a ?? 0) - (b ?? 0),
      ),
    );
    expect(chapterResidents(residents, 'tens').at(-1)?.family).toBe('hundreds');
    expect(chapterResidents(residents, 'special').map((r) => r.family)).toEqual([
      ...Array(3).fill('fraction'),
      ...Array(3).fill('clock'),
      ...Array(4).fill('coin'),
    ]);
  });
});

describe('the not-yet-met cue', () => {
  it('is read from each Pebbling’s own arrival rule, and draws something that exists', () => {
    const keys: Record<string, string> = {};
    for (const r of residents) {
      const cue = arrivalCue(r);
      keys[r.id] = cueKey(cue);
      const u = r.arrival.unlock;
      if (r.arrival.via === 'start') expect(cue.kind).toBe('island');
      else if ('building' in u)
        expect(cue).toEqual({ kind: 'building', building: u.building, stage: u.level ?? 1 });
      else if ('roadLength' in u) expect(cue).toEqual({ kind: 'stone', n: u.roadLength });
      else expect(cue.kind).toBe('ferry');
      if (cue.kind === 'building') {
        expect(gameData.buildings.some((b) => b.id === cue.building)).toBe(true);
        expect(BUILDING_IDS).toContain(cue.building);
      }
      const home = homeOf(r);
      if (home.kind === 'building') expect(BUILDING_IDS).toContain(home.building);
    }
    expect(keys).toMatchObject({
      nib: 'island',
      hobb: 'building:shell-cottage:1',
      lark: 'building:shell-cottage:2',
      marlo: 'building:ten-boat-dock:1',
      halvie: 'building:bakery:1',
      toma: 'stone:20',
      ula: 'stone:200',
      tenley: 'ferry',
    });
  });
});

describe('met has one source', () => {
  const capsResidents = (island: Pick<IslandState, 'buildings' | 'residents'>) =>
    new Set(workshopCapabilities(gameData, island).flatMap((c) => c.residents));

  it('the book’s met Pebblings are exactly the ones the planner lets ask for help', () => {
    const others = residents.filter((r) => !r.starterBuddy);
    for (let n = 0; n <= others.length; n += 6) {
      const island = {
        buildings: {},
        residents: Object.fromEntries(
          others.slice(0, n).map((r) => [r.id, { arrivedTs: 1, homeInstanceId: null }]),
        ),
      } satisfies Pick<IslandState, 'buildings' | 'residents'>;
      const met = new Set(residents.filter((r) => livesOnIsland(r, island)).map((r) => r.id));
      expect(capsResidents(island)).toEqual(met);
    }
  });

  it('starters are met from the start; nobody else is until they arrive', () => {
    const island = { residents: {} };
    expect(residents.filter((r) => livesOnIsland(r, island)).map((r) => r.id)).toEqual(
      residents.filter((r) => r.arrival.via === 'start').map((r) => r.id),
    );
    expect(
      livesOnIsland(
        { id: 'hobb', starterBuddy: false },
        { residents: { hobb: { arrivedTs: 1, homeInstanceId: null } } },
      ),
    ).toBe(true);
  });
});

describe('the book’s lines', () => {
  it('are hello, likes, dislikes and home of each Pebbling (never thanks), and exist', () => {
    expect(BOOK_LINES).toEqual(['hello', 'likes', 'dislikes', 'home']);
    for (const r of residents)
      for (const line of BOOK_LINES) expect(r.lines).toContain(`res.${r.id}.${line}`);
  });
});

describe('collection progress comes only from building and helping', () => {
  const sources = import.meta.glob<string>('../../**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  const app = Object.entries(sources).filter(
    ([path]) =>
      !/\.(test|test-support|stories|browser\.test)\./.test(path) && !path.includes('.test.'),
  );

  it('reads the app’s sources', () => {
    expect(app.length).toBeGreaterThan(50);
  });

  it('only the settle pass writes resident.arrived; nothing writes a resident collection.unlocked', () => {
    const arrivals = app
      .filter(([, src]) => /['"]resident\.arrived['"]\s*,/.test(src))
      .map(([p]) => p);
    expect(arrivals).toEqual(['../building/actions.ts']);
    for (const [path, src] of app)
      for (const m of src.matchAll(/append\(\s*['"]collection\.unlocked['"]\s*,\s*([^)]*)/g))
        expect(`${path}: ${m[1]}`).not.toMatch(/kind:\s*['"]resident['"]/);
    // The settle pass runs after a build, an upgrade and a stone, and when the island opens.
    const actions = sources['../building/actions.ts'] ?? '';
    expect(actions.match(/await settleResidents\(/g)).toHaveLength(3);
  });

  it('no random source decides who arrives or who is shown as met', () => {
    const files = app.filter(([p]) =>
      /^(\.\.\/building\/actions\.ts|\.\.\/met\.ts|\.\.\/ArrivalCard\.tsx|\.\/[A-Za-z]+\.tsx?)$/.test(
        p,
      ),
    );
    expect(files.map(([p]) => p)).toEqual(
      expect.arrayContaining([
        '../building/actions.ts',
        '../met.ts',
        '../ArrivalCard.tsx',
        './CollectionBook.tsx',
      ]),
    );
    for (const [path, src] of files)
      expect(`${path} ${/Math\.random|crypto\.|getRandomValues|createRng/.test(src)}`).toBe(
        `${path} false`,
      );
  });
});

describe('a gift from home adds only its decoration', () => {
  it('opening a gift changes decorOwned and nothing else of the collection', () => {
    const base = {
      familyId: '019a0000-0000-7000-8000-00000000f001',
      deviceId: '019a0000-0000-7000-8000-00000000d001',
      v: 1,
      contentVersion: 'test',
    };
    const child = '019a0000-0000-7000-8000-00000000c001';
    const events = [
      {
        ...base,
        id: '019a0000-0000-7000-8000-000000000001',
        childId: null,
        ts: 1,
        type: 'gift.left',
        payload: { giftId: 'g', toChildId: null, decorId: 'star-balloon', message: 'Hi' },
      },
      {
        ...base,
        id: '019a0000-0000-7000-8000-000000000002',
        childId: child,
        ts: 2,
        type: 'gift.opened',
        payload: { giftId: 'g' },
      },
    ] as AnyEventEnvelope[];
    const before = foldCollection([], gameData);
    const after = foldCollection(events, gameData);
    expect(after.decorOwned['star-balloon']).toBe((before.decorOwned['star-balloon'] ?? 0) + 1);
    const shown = (c: object) =>
      Object.entries(c).filter(([k]) => k !== 'decorOwned' && !k.startsWith('_'));
    expect(shown(after)).toEqual(shown(before));
  });
});
