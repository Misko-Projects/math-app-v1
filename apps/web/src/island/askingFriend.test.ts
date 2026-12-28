// @vitest-environment node
// Which friend asks at the Practice Pier when nothing on the menu makes what the family is short
// of (04 §6.3; Refs #362): the rule on small menus, then over the real game data and planner.
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  type BuildingId,
  defaultChildSettings,
  type GeneratedItem,
  type IslandState,
  type MaterialId,
  type PlannedRequest,
  type Recipe,
  type WorkshopCapability,
} from '@number-island/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CHILD_G2,
  CHILD_K,
  fixtureContent,
  profile,
  replayEvents,
  testEnv,
} from '@/data/store.test-support';
import { childContext } from '@/runner/childContext';
import { createTaskRunner } from '@/runner/TaskRunner';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { workshopCapabilities } from '@/workshops/registry';
import { askForShortage, offerHelpful, type Shortages, shortCards } from './askingFriend';
import { familyFacts, loadFamilyLearners } from './building/familyFacts';
import { helpersFor } from './building/helpFor';
import { type BuildCard, buildCards } from './building/rules';
import { planIslandRequests } from './planRequests';

const PIER = 'practice-pier';
/** A request's id as the planner writes it: it begins with the number the plan's turns start from. */
const at = (turn: number, i: number) => `${turn.toString(16).padStart(8, '0')}-0-r${i}`;
const [R0, R1, R2] = [at(0, 0), at(0, 1), at(0, 2)] as const;

const cap = (workshopId: string, product: MaterialId | null, residents: string[]) =>
  ({
    workshopId,
    formats: [],
    strands: [],
    available: true,
    residents,
    produces: product ? [product] : [],
  }) as WorkshopCapability;
// In the order of their names: ann, bo, cy, di, ed.
const caps = [
  cap('a-road', 'stone', ['ann', 'cy']),
  cap('b-grove', 'light', ['bo', 'ed']),
  cap('c-dock', 'plank', ['di']),
];
const island = { residents: {}, buildings: {} } as unknown as IslandState;

const request = (
  id: string,
  residentId: string,
  materials: Recipe,
  more: Partial<PlannedRequest> = {},
): PlannedRequest => ({
  id,
  residentId,
  workshopId: PIER,
  tasks: [],
  reward: { materials },
  narration: 'req.help',
  vars: { who: residentId, count: 3, material: Object.keys(materials)[0] ?? '' },
  ...more,
});
const short = (id: string, ...missing: MaterialId[]) =>
  ({
    building: { id },
    state: 'short',
    needs: missing.map((materialId) => ({ materialId, need: 4, have: 1, missing: 3 })),
  }) as unknown as BuildCard;
const shortages = (...cards: BuildCard[]): Shortages => ({ at: (i) => cards[i] ?? null });
const ask = (requests: PlannedRequest[], shorts: Shortages, free = requests.map((r) => r.id)) =>
  askForShortage(engine, { requests, free, shorts, caps, island });

describe('askForShortage: one pier card gets the next friend who asks for what is short', () => {
  it('a menu without what the closest recipe lacks: the next friend in turn, the same amount, the words that name them', () => {
    const menu = [
      request(R0, 'ann', { stone: 3 }),
      request(R1, 'cy', { stone: 4 }, { workshopId: 'a-road' }),
    ];
    const before = structuredClone(menu);
    const asked = ask(menu, shortages(short('home', 'light')), [R0]);
    expect(asked).toEqual([
      {
        ...menu[0],
        residentId: 'bo',
        reward: { materials: { light: 3 } },
        vars: { who: 'bo', count: 3, material: 'light' },
      },
      menu[1],
    ]);
    expect(menu).toEqual(before);
  });
  it('the friends who ask for it take turns: each comes up as often, whoever the plan had asked', () => {
    // On a real island: eight who may ask, light from three of them, whose names stand anywhere.
    const real = [
      cap('lantern-grove', 'light', ['bimi', 'kesi', 'tuck']),
      cap('road-crew', 'stone', ['fig', 'nib', 'wim']),
      cap('ten-boat-dock', 'plank', ['hobb', 'seela']),
    ];
    const pool = ['bimi', 'fig', 'hobb', 'kesi', 'nib', 'seela', 'tuck', 'wim'];
    const product = (who: string) => real.find((c) => c.residents.includes(who))?.produces[0];
    const asked: Record<string, number> = {};
    const after: Record<string, Set<string>> = {};
    for (let turn = 0; turn < 8 * 30; turn += 1) {
      const who = pool[turn % 8] as string;
      if (product(who) === 'light') continue;
      const menu = [request(at(turn, 0), who, { [product(who) as MaterialId]: 3 })];
      const [card] = askForShortage(engine, {
        requests: menu,
        free: [at(turn, 0)],
        shorts: shortages(short('home', 'light')),
        caps: real,
        island,
      });
      const friend = card?.residentId as string;
      asked[friend] = (asked[friend] ?? 0) + 1;
      after[who] = (after[who] ?? new Set()).add(friend);
    }
    expect(asked).toEqual({ bimi: 50, kesi: 50, tuck: 50 });
    for (const who of Object.keys(after)) expect(after[who]?.size, who).toBe(3);
  });
  it('a friend who is on the menu already is not asked twice', () => {
    const menu = [request(R0, 'ann', { stone: 3 }), request(R1, 'bo', {}, { workshopId: 'tower' })];
    expect(ask(menu, shortages(short('home', 'light')), [R0])[0]?.residentId).toBe('ed');
  });
  it('a card that already pays some of it: the same menu', () => {
    const menu = [request(R0, 'ann', { stone: 3 }), request(R1, 'di', { plank: 3 })];
    expect(ask(menu, shortages(short('home', 'light', 'plank')))).toBe(menu);
  });
  it('nothing short, no friend who asks for it, or no pier card free to change: the same menu', () => {
    const menu = [request(R0, 'ann', { stone: 3 })];
    expect(ask(menu, shortages())).toBe(menu);
    expect(ask(menu, shortages(short('home', 'gem')))).toBe(menu);
    expect(ask(menu, shortages(short('home', 'light')), [])).toBe(menu);
  });
  it('nobody makes what the closest recipe lacks: what the next ones lack, unless a card pays some of that', () => {
    const menu = [request(R0, 'ann', { stone: 3 })];
    const shorts = shortages(short('home', 'gem'), short('two', 'plank'), short('three', 'light'));
    expect(ask(menu, shorts)[0]?.reward.materials).toEqual({ plank: 3 });
    expect(ask(menu, shortages(short('home', 'gem'), short('two', 'light', 'stone')))).toBe(menu);
    expect(
      ask(menu, shortages(short('home', 'gem'), short('two', 'light'), short('three', 'stone'))),
    ).toBe(menu);
  });

  describe('which pier card changes', () => {
    const lacksLight = short('home', 'light');
    it('the first whose material another card also pays', () => {
      const menu = [
        request(R0, 'di', { plank: 3 }),
        request(R1, 'ann', { stone: 3 }),
        request(R2, 'cy', { stone: 3 }),
      ];
      const asked = ask(menu, shortages(lacksLight, short('two', 'plank', 'stone')));
      expect(asked.map((r) => Object.keys(r.reward.materials)[0])).toEqual([
        'plank',
        'light',
        'stone',
      ]);
    });
    it('or whose material nothing short lacks', () => {
      const menu = [request(R0, 'di', { plank: 3 }), request(R1, 'ann', { stone: 3 })];
      const asked = ask(menu, shortages(lacksLight, short('two', 'plank')));
      expect(asked.map((r) => r.residentId)).toEqual(['di', 'bo']);
    });
    it('else the first', () => {
      const menu = [request(R0, 'di', { plank: 3 }), request(R1, 'ann', { stone: 3 })];
      const asked = ask(menu, shortages(lacksLight, short('two', 'plank', 'stone')));
      expect(asked.map((r) => r.residentId)).toEqual(['bo', 'ann']);
    });
  });

  it('challenges and their decor stay as they are', () => {
    const tasks = [{ mode: 'item', context: 'challenge' }] as unknown as PlannedRequest['tasks'];
    const reward = { materials: { stone: 2 }, decor: ['telescope'] };
    const [asked] = ask(
      [request(R0, 'ann', {}, { tasks, reward })],
      shortages(short('home', 'light')),
    );
    expect(asked?.tasks).toBe(tasks);
    expect(asked?.reward).toEqual({ materials: { light: 2 }, decor: ['telescope'] });
  });
});

// ---------- the real game data ----------

const { gameData, graph } = fixtureContent();
type Learned = Partial<Parameters<typeof buildCards>[3]>;
const everything: Learned = {
  skillAtLeast: () => true,
  skillKindAtLeast: () => true,
  maxGrade: '2',
  maxMasteredCount: 10,
};
const nothingLearned: Learned = {
  skillAtLeast: () => false,
  skillKindAtLeast: () => false,
  maxGrade: 'K',
  maxMasteredCount: 0,
};
const factsOf = (at: IslandState, learned: Learned): Parameters<typeof buildCards>[3] => ({
  ...engine.islandFacts(at),
  ...learned,
});

/** An island where `levels` stand where the plan of a new island puts them. */
function islandWith(levels: Record<BuildingId, 1 | 2 | 3>, roadLength = 0, rings = 1): IslandState {
  const empty = {
    name: 'Shell Bay',
    ringsUnlocked: rings,
    roadLength,
    buildings: {},
    decor: {},
    residents: {},
  } as unknown as IslandState;
  const plan = engine.surveySites(gameData, { ...empty, ringsUnlocked: 1 }).plan ?? {};
  for (const [buildingId, level] of Object.entries(levels))
    (empty.buildings as Record<string, unknown>)[buildingId] = {
      buildingId,
      plot: plan[buildingId],
      level,
      placedBy: null,
      ts: 0,
    };
  return empty;
}

const stateOf = (at: IslandState, materials: Recipe, learned = everything) => ({
  gameData,
  island: at,
  inventory: { materials: materials as Record<string, number> },
  facts: factsOf(at, learned),
});
const all = (shorts: Shortages) => {
  const out: BuildCard[] = [];
  for (let c = shorts.at(0); c; c = shorts.at(out.length)) out.push(c);
  return out;
};

describe('shortCards: the Build sheet’s own short cards, in its order', () => {
  const islands = {
    new: islandWith({}),
    cottage: islandWith({ 'shell-cottage': 2, 'practice-pier': 2 }),
    grown: islandWith({ 'shell-cottage': 3, 'ten-boat-dock': 1, 'brick-factory': 1 }, 40),
  };
  it('are the sheet’s with every place looked up, for every island and Storehouse', () => {
    for (const [name, at] of Object.entries(islands))
      for (const learned of [everything, nothingLearned])
        for (const materials of [{}, { stone: 6 }, { stone: 30, light: 12, plank: 9 }]) {
          const state = stateOf(at, materials, learned);
          const sheet = buildCards(
            gameData,
            at,
            state.inventory,
            state.facts,
            engine.surveySites(gameData, at),
          ).filter((c) => c.state === 'short');
          const ours = all(shortCards(engine, state));
          expect(
            ours.map((c) => [c.building.id, c.level, c.needs]),
            name,
          ).toEqual(sheet.map((c) => [c.building.id, c.level, c.needs]));
        }
  });
  it('a building that can never have a place is not one of them; places are looked up only as far as asked', () => {
    const state = stateOf(islandWith({}), {});
    const [first, second] = all(shortCards(engine, state)).filter((c) => c.instanceId === null);
    const asked: string[] = [];
    const blocked = {
      surveySites: vi.fn(() => ({
        state: (id: string) => {
          asked.push(id);
          return id === first?.building.id ? 'blocked' : 'open';
        },
      })),
    } as unknown as Pick<typeof engine, 'surveySites'>;
    const shorts = shortCards(blocked, state);
    expect(blocked.surveySites).not.toHaveBeenCalled();
    let i = 0;
    while (shorts.at(i)?.instanceId != null) i += 1;
    expect(shorts.at(i)?.building.id).toBe(second?.building.id);
    expect(asked).toEqual([first?.building.id, second?.building.id]);
    expect(blocked.surveySites).toHaveBeenCalledTimes(1);
  });
});

describe('offerHelpful: the finished plan, over the real game data', () => {
  const home = islandWith({ 'shell-cottage': 1 });
  // Everybody who asks at the pier on this island makes stone or light.
  const lightShort = { stone: 200, light: 0 };
  const stoneMenu = () => [
    request(R0, 'nib', { stone: 4 }, { narration: 'req.idea' }),
    request(R1, 'wim', { stone: 3 }),
    request(R2, 'fig', { stone: 5 }),
  ];
  const offer = (
    requests: PlannedRequest[],
    {
      materials = lightShort as Recipe,
      on = home,
      pier = requests.map((r) => r.id),
      check = '',
    } = {},
  ) => {
    const { facts, ...state } = stateOf(on, materials);
    const known = vi.fn(async () => facts);
    const plan = { requests, warmup: null, pier };
    return {
      plan,
      known,
      done: offerHelpful(engine, plan, { ...state, facts: known, check: check || null }),
    };
  };
  const pays = (rs: readonly PlannedRequest[]) =>
    rs.map((r) => Object.keys(r.reward.materials).join('+'));

  it('changes a pier card that is neither the remediation’s nor the strand check’s', async () => {
    const requests = stoneMenu();
    const offered = await offer(requests, { check: R1 }).done;
    expect(pays(offered.requests)).toEqual(['stone', 'stone', 'light']);
    expect(offered.requests.slice(0, 2)).toEqual(requests.slice(0, 2));
  });
  it('a card planned for a workshop is never changed, also when it is played on the pier', async () => {
    const { plan, known, done } = offer(stoneMenu(), { pier: [R0] });
    expect(await done).toBe(plan);
    // Nothing to change: nothing is worked out either.
    expect(known).not.toHaveBeenCalled();
  });
  it('a plan that does not say which cards are the pier’s stays as it is', async () => {
    const { facts, ...state } = stateOf(home, lightShort);
    const plan = { requests: stoneMenu(), warmup: null };
    expect(
      await offerHelpful(engine, plan, { ...state, facts: async () => facts, check: null }),
    ).toBe(plan);
  });
  it('a menu of tower cards only, or one that pays nothing, stays as it is', async () => {
    const tower = [R0, R1].map((id) =>
      request(
        id,
        'nib',
        {},
        { workshopId: 'puzzle-tower', reward: { materials: {}, decor: ['x'] } },
      ),
    );
    for (const pier of [[], [R0, R1]]) {
      const { plan, done } = offer(tower, { pier });
      expect(await done).toBe(plan);
    }
  });
  it('the Storehouse holds enough for every recipe: the same plan', async () => {
    const plenty = Object.fromEntries(gameData.materials.map((m) => [m.id, 500]));
    const { plan, done } = offer(stoneMenu(), { materials: plenty });
    expect(await done).toBe(plan);
  });
  it('after it, the hint points at the changed card for the sheet’s first short card', async () => {
    const offered = await offer(stoneMenu()).done;
    const state = stateOf(home, lightShort);
    const sheet = buildCards(
      gameData,
      home,
      state.inventory,
      state.facts,
      engine.surveySites(gameData, home),
    );
    const goal = sheet.find((c) => c.state === 'short') ?? null;
    expect(helpersFor(goal, stoneMenu())).toEqual([]);
    expect(helpersFor(goal, offered.requests)).toEqual([R1]);
  });
  it('a road laid with the stones: the family is short of stone again, and the menu follows', async () => {
    const lit = () => [request(R0, 'tuck', { light: 4 }), request(R1, 'bimi', { light: 3 })];
    const { plan, done } = offer(lit(), { materials: { stone: 200, light: 200 } });
    const rich = await done;
    expect(pays(rich.requests)).not.toContain('stone');
    expect(rich.requests.map((r) => r.id)).toEqual(plan.requests.map((r) => r.id));
    const laid = await offer(lit(), { materials: { stone: 0, light: 200 } }).done;
    expect(pays(laid.requests)).toContain('stone');
  });
  it('the friend is one of those who ask at the pier on this island', async () => {
    const pool = workshopCapabilities(gameData, home).flatMap((c) => c.residents);
    const offered = await offer(stoneMenu()).done;
    for (const r of offered.requests) expect(pool).toContain(r.residentId);
    expect(new Set(offered.requests.map((r) => r.residentId)).size).toBe(3);
  });
});

describe('over the real planner: only who asks at the pier, and for what, may differ', () => {
  beforeAll(() => {
    const compiled = compileContent(readContentFiles()).content;
    if (!compiled) throw new Error('the fixture content does not compile');
    engine.initContent({
      templates: compiled.templates,
      narration: compiled.narration,
      misconceptions: compiled.misconceptions,
    });
  });

  it('two children after six weeks, many plans, islands and Storehouses', async () => {
    const store = await testEnv().open();
    await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
    await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
    await store.ingest(replayEvents(), { source: 'backup' });
    const last = Math.max(...replayEvents().map((e) => e.ts));
    const islands = [
      islandWith({ 'shell-cottage': 1 }),
      islandWith({ 'shell-cottage': 3, 'ten-boat-dock': 1, 'puzzle-tower': 1 }, 40, 2),
    ];
    const stocks: Recipe[] = [{}, { stone: 90 }, { light: 90, plank: 40 }];
    let changed = 0;
    let menus = 0;
    for (const [id, grade] of [
      [CHILD_K, 'K'],
      [CHILD_G2, '2'],
    ] as const) {
      const state = await store.skillStates(id);
      if (!state) throw new Error(`no learner state for ${id}`);
      const child = childContext(profile(id, grade), defaultChildSettings(grade));
      for (const on of islands)
        for (const materials of stocks)
          for (let turn = 1; turn <= 12; turn++) {
            const known = stateOf(on, materials);
            const input = {
              child,
              state,
              graph,
              gameData,
              island: on,
              inventory: known.inventory,
              now: last + turn * 7_777_777,
              minutes: 10,
            };
            const plan = planIslandRequests(engine, input);
            const untouched = structuredClone(plan);
            const offer = () =>
              offerHelpful(engine, plan, { ...known, facts: async () => known.facts, check: null });
            const offered = await offer();
            menus += 1;
            // The planner's own plan is not written to, and the same state gives the same menu.
            expect(plan).toEqual(untouched);
            expect(await offer()).toEqual(offered);
            const goal = shortCards(engine, known).at(0);
            const helped = helpersFor(goal, plan.requests).length > 0;
            if (offered === plan) continue;
            changed += 1;
            expect(helped).toBe(false);
            expect(offered.warmup).toBe(plan.warmup);
            const other = offered.requests.filter((r, i) => r !== plan.requests[i]);
            expect(other).toHaveLength(1);
            offered.requests.forEach((r, i) => {
              const was = plan.requests[i] as PlannedRequest;
              expect(r.tasks).toBe(was.tasks);
              const units = Object.values(was.reward.materials);
              expect(Object.values(r.reward.materials)).toEqual(units);
              const { residentId, reward, vars, ...rest } = r;
              const { residentId: _who, reward: before, vars: words, ...same } = was;
              expect(rest).toEqual(same);
              expect({ ...reward, materials: {} }).toEqual({ ...before, materials: {} });
              if (r === was) return;
              expect(plan.pier).toContain(r.id);
              expect(vars).toEqual({
                ...words,
                who: residentId,
                material: Object.keys(reward.materials)[0],
              });
            });
          }
    }
    store.close();
    expect(menus).toBe(144);
    // The rule had something to do, and did not do it everywhere.
    expect(changed).toBeGreaterThan(5);
    expect(changed).toBeLessThan(menus - 5);
  });

  /** One child alone, short of light, with a menu where a friend was asked to make it. */
  async function aloneShortOfLight() {
    const env = testEnv();
    const store = await env.open();
    const kid = profile(CHILD_G2, '2', 'Ben');
    await store.putProfile(kid);
    await store.ingest(
      replayEvents().filter((e) => e.childId === CHILD_G2),
      { source: 'backup' },
    );
    env.clock.set(Math.max(...replayEvents().map((e) => e.ts)) + 1);
    const { light = 0 } = (await store.inventory()).materials;
    if (light > 0)
      await store.append(
        'material.spent',
        { materials: { light }, purpose: { kind: 'build', ref: 'storehouse' } },
        { childId: CHILD_G2 },
      );
    const child = childContext(kid, defaultChildSettings('2'));
    /** The menu of this moment, as the island makes it. */
    const menu = async () => {
      const state = await store.skillStates(CHILD_G2);
      if (!state) throw new Error('no learner state');
      const [onIsland, inventory] = [await store.island(), await store.inventory()];
      const learners = await loadFamilyLearners(store, [kid]);
      const facts = familyFacts(engine, graph, onIsland, learners, store.now());
      const plan = planIslandRequests(engine, {
        child,
        state,
        graph,
        gameData,
        island: onIsland,
        inventory,
        now: store.now(),
        minutes: 10,
      });
      const family = { gameData, island: onIsland, inventory };
      const offered = await offerHelpful(engine, plan, {
        ...family,
        facts: async () => facts,
        check: null,
      });
      const sheet = buildCards(
        gameData,
        onIsland,
        inventory,
        facts,
        engine.surveySites(gameData, onIsland),
      );
      return { plan, offered, goal: sheet.find((c) => c.state === 'short') ?? null };
    };
    for (let i = 0; i < 200; i += 1) {
      env.clock.advance(3_600_000);
      const { plan, offered, goal } = await menu();
      const request = offered.requests.find((r, n) => r !== plan.requests[n]);
      if (request?.reward.materials.light && request.tasks.every((t) => t.mode === 'item'))
        return { store, child, menu, request, goal };
    }
    throw new Error('no menu asked for light');
  }
  const lightMissing = (card: BuildCard | null) =>
    card?.needs.find((n) => n.materialId === 'light')?.missing ?? 0;
  /** Plays the first `items` items right, with `during` in the middle, and leaves. */
  async function play(
    { store, child }: Awaited<ReturnType<typeof aloneShortOfLight>>,
    request: PlannedRequest,
    items: number,
    during = async () => {},
  ) {
    const made: GeneratedItem[] = [];
    const runner = await createTaskRunner({
      residents: [],
      engine: {
        ...engine,
        generateItem: (...args) => {
          const item = engine.generateItem(...args);
          made.push(item);
          return item;
        },
      },
      store,
      graph,
      child,
      request,
      hosts: pierPlayable,
      session: {
        sessionId: 'session-1',
        elapsedMs: () => 0,
        budgetMs: 10 * 60_000,
        windingDown: () => false,
        recordMath: () => {},
        recordItem: () => {},
      },
    });
    let task = runner.current();
    for (let i = 0; i < items && task; i += 1) {
      if (i === 1) await during();
      await runner.submit(engine.itemExampleCorrect(made.at(-1) as GeneratedItem), {
        latencyMs: 2000,
      });
      if (i < items - 1) task = runner.next();
    }
    return runner.finish();
  }

  it('one child alone, a request cut short: it pays what was earned, and the sheet says what is still missing', async () => {
    const family = await aloneShortOfLight();
    const { store, request, goal, menu } = family;
    const missing = lightMissing(goal);
    expect(missing).toBeGreaterThan(2);
    expect(request.reward.materials.light).toBeGreaterThan(2);
    const { materials } = await play(family, request, 2);
    expect(materials).toEqual({ light: 2 });
    expect((await store.inventory()).materials.light).toBe(2);
    const next = await menu();
    expect(next.goal?.building.id).toBe(goal?.building.id);
    expect(lightMissing(next.goal)).toBe(missing - 2);
    // The next menu still offers a way on.
    expect(helpersFor(next.goal, next.offered.requests)).not.toEqual([]);
    store.close();
  });

  it('played to its end it pays no more than its card shows, whatever a sibling spends meanwhile', async () => {
    const family = await aloneShortOfLight();
    const { store, request } = family;
    const card = structuredClone(request.reward.materials);
    const { stone = 0 } = (await store.inventory()).materials;
    expect(stone).toBeGreaterThan(0);
    const { materials } = await play(family, request, request.tasks.length, async () => {
      await store.append(
        'material.spent',
        { materials: { stone }, purpose: { kind: 'build', ref: 'storehouse' } },
        { childId: CHILD_K },
      );
    });
    expect(materials).toEqual(card);
    expect((await store.inventory()).materials).toMatchObject({ ...card, stone: 0 });
    store.close();
  });
});
