import type { GameData, IslandState, PlannedRequest, Recipe } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import type { BuildCard } from '@/island/building/rules';
import { loadBenchmarkContent } from '../content';
import {
  COUNTS,
  countMenu,
  emptyCounts,
  METRICS,
  type MetricDef,
  matching,
  neededNow,
  newWorkshops,
  PIER,
  paysAny,
  pierCards,
  rate,
  STARTER_WORKSHOPS,
  suitableWorkshop,
} from '../metrics';

const request = (workshopId: string, materials: Recipe, id = workshopId) =>
  ({ id, workshopId, reward: { materials } }) as unknown as PlannedRequest;

const gameData = {
  buildings: [
    { id: 'the-pier', kind: 'workshop', workshopId: PIER },
    { id: 'the-crew', kind: 'workshop', workshopId: 'road-crew' },
    { id: 'the-bakery', kind: 'workshop', workshopId: 'bakery' },
  ],
} as unknown as Pick<GameData, 'buildings'>;

const card = (
  id: string,
  state: BuildCard['state'],
  missing: Record<string, number>,
  more: { kind?: string; instanceId?: string } = {},
) =>
  ({
    building: { id, kind: more.kind ?? 'home' },
    instanceId: more.instanceId ?? null,
    state,
    needs: Object.entries(missing).map(([materialId, n]) => ({
      materialId,
      need: n + 1,
      have: 1,
      missing: n,
    })),
  }) as unknown as BuildCard;

describe('what a menu counts for', () => {
  const count = (...menu: PlannedRequest[]) => {
    const counts = emptyCounts();
    countMenu(counts, menu, pierCards(gameData, null));
    return counts;
  };

  it('all-pier means every card, not most', () => {
    const pier = request(PIER, { stone: 5 });
    expect(count(pier, pier)).toMatchObject({ menusAllPier: 1, cards: 2, cardsPier: 2 });
    expect(count(pier, request('road-crew', { stone: 5 }))).toMatchObject({
      menusAllPier: 0,
      cardsPier: 1,
    });
  });

  it('no stone, no light and neither are three counts', () => {
    const stone = request(PIER, { stone: 5 });
    const light = request(PIER, { light: 5 });
    const planks = request(PIER, { planks: 5 });
    const of = (...menu: PlannedRequest[]) => {
      const c = count(...menu);
      return [c.menusNoStone, c.menusNoLight, c.menusNoStoneNoLight];
    };
    expect(of(stone, light)).toEqual([0, 0, 0]);
    expect(of(stone, planks)).toEqual([0, 1, 0]);
    expect(of(light, planks)).toEqual([1, 0, 0]);
    expect(of(planks, planks)).toEqual([1, 1, 1]);
    // A material named with 0 units is not paid.
    expect(of(request(PIER, { stone: 0, light: 2 }))).toEqual([1, 0, 0]);
  });
});

describe('a strand check on a themed card', () => {
  const pier = request(PIER, { stone: 5 });
  const bakery = request('bakery', { bread: 5 });
  const island = {
    buildings: { b: { buildingId: 'the-crew' }, a: { buildingId: 'the-bakery' } },
  } as unknown as IslandState;
  const isNew = (id: string) => id === 'the-bakery';

  it('is a card on the pier, as the child sees it', () => {
    const counts = emptyCounts();
    countMenu(counts, [pier, bakery], pierCards(gameData, { requestId: bakery.id }));
    expect(counts).toMatchObject({ menusAllPier: 1, cardsPier: 2 });
    const other = emptyCounts();
    countMenu(other, [pier, bakery], pierCards(gameData, { requestId: pier.id }));
    expect(other).toMatchObject({ menusAllPier: 0, cardsPier: 1 });
  });

  it('is not yet a card in the new workshop', () => {
    const suitable = (mini: { requestId: string } | null, menu = [pier, bakery]) =>
      suitableWorkshop(menu, island, gameData, isNew, pierCards(gameData, mini));
    expect(suitable({ requestId: bakery.id })).toBeNull();
    expect(suitable(null)).toBe('the-bakery');
    // Beside another card that does open it, the workshop suits the child.
    expect(
      suitable({ requestId: bakery.id }, [bakery, request('bakery', { bread: 5 }, 'second')]),
    ).toBe('the-bakery');
    // A workshop from the first day is not new, and one that does not stand is not there.
    expect(suitable(null, [request('road-crew', { stone: 5 })])).toBeNull();
  });
});

describe('what the family lacks', () => {
  const isNew = (id: string) => id !== 'free';

  it('the target is the first short card; locked and ready ones are not short', () => {
    const cards = [
      card('a', 'ready', {}),
      card('b', 'short', { stone: 2, light: 0 }, { instanceId: 'b' }),
      card('c', 'short', { light: 4 }, { kind: 'workshop' }),
      card('d', 'locked', { shells: 9 }),
    ];
    const needed = neededNow(cards, (id) => id === 'c');
    expect([...(needed?.target ?? [])]).toEqual([['stone', 2]]);
    expect([...(needed?.workshop ?? [])]).toEqual([['light', 4]]);
    expect([...(needed?.any ?? [])].sort()).toEqual(['light', 'stone']);
  });

  it('a menu is not eligible when nothing unlocked is short', () => {
    const cards = [card('a', 'ready', {}), card('d', 'locked', { shells: 9 })];
    expect(neededNow(cards, isNew)).toBeNull();
  });

  it('a workshop that stands is an upgrade, not a new workshop', () => {
    const upgrade = card('c', 'short', { light: 4 }, { kind: 'workshop', instanceId: 'c' });
    expect(neededNow([upgrade], isNew)?.workshop).toBeNull();
  });

  it('the next workshop is never one that works from the first day, whatever it costs', () => {
    const free = card('free', 'short', { stone: 1 }, { kind: 'workshop' });
    const next = card('c', 'short', { light: 4 }, { kind: 'workshop' });
    expect(neededNow([free], isNew)).toMatchObject({ workshop: null });
    expect([...(neededNow([free, next], isNew)?.workshop ?? [])]).toEqual([['light', 4]]);
  });

  it('credit counts what the recipe lacked, no more', () => {
    const lacked = new Map([['stone', 2]]);
    expect(matching({ stone: 5, light: 3 }, lacked)).toBe(2);
    expect(matching({ stone: 1 }, lacked)).toBe(1);
    expect(matching({ light: 3 }, lacked)).toBe(0);
    expect(paysAny(request(PIER, { stone: 1 }), lacked)).toBe(true);
    expect(paysAny(request(PIER, { stone: 0, light: 1 }), lacked)).toBe(false);
  });
});

describe('a new workshop', () => {
  it('is every workshop but the ones the shipped game starts with', () => {
    const { gameData: shipped } = loadBenchmarkContent();
    // The start rule alone: a price does not make a starter workshop new.
    const starters = shipped.buildings.flatMap((b) =>
      b.workshopId !== undefined && 'start' in b.unlock ? [b.workshopId] : [],
    );
    expect([...STARTER_WORKSHOPS].sort()).toEqual(starters.sort());
    const isNew = newWorkshops(shipped);
    expect(isNew('lantern-grove' as never)).toBe(false);
    expect(isNew('shell-cottage' as never)).toBe(false);
    expect(isNew('weigh-station' as never)).toBe(true);
  });
});

describe('the rates', () => {
  it('name counts that exist, and proxies say so', () => {
    for (const [id, def] of Object.entries(METRICS) as [string, MetricDef][]) {
      expect(COUNTS[def.numerator], id).toBeTruthy();
      expect(COUNTS[def.denominator], id).toBeTruthy();
    }
    expect(METRICS.offeredAnyRecipe.proxy).toMatch(/^Any-recipe proxy/);
    expect(METRICS.offeredAnyRecipe.label).toContain('proxy');
  });

  it('are null, not 0, when there was nothing to count', () => {
    expect(rate('offeredMatch', emptyCounts())).toBeNull();
    expect(rate('offeredMatch', { ...emptyCounts(), eligibleMenus: 4 })).toBe(0);
    // A fixed island has menus, and none on which something could be needed.
    expect(rate('eligible', { ...emptyCounts(), menus: 4 })).toBeNull();
    expect(rate('workshopEligible', { ...emptyCounts(), menus: 4 })).toBeNull();
    expect(rate('itemTime', { ...emptyCounts(), itemMs: 30_000, firstTries: 2 })).toBe(15);
    expect(rate('sessionTime', { ...emptyCounts(), activeMs: 600_000, sessions: 1 })).toBe(10);
  });
});
