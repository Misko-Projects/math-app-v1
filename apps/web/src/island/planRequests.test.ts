// @vitest-environment node
// The island's plan over the real store and the fixture content: what a new child is offered,
// what a request brings to the Storehouse, and that the next plan reflects what was just played.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  type AnyEventEnvelope,
  defaultChildSettings,
  type GeneratedItem,
  type ItemTemplate,
  type PlannedRequest,
  type PlannedTask,
} from '@number-island/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { childContext } from '@/runner/childContext';
import { createTaskRunner, type RunnerEngine } from '@/runner/TaskRunner';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import {
  payAsPlayed,
  routeRequest,
  UNREGISTERED_PRODUCTS,
  WORKSHOPS,
  workshopCapabilities,
  workshopFor,
} from '@/workshops/registry';
import { settleResidents } from './building/actions';
import {
  type IslandPlan,
  planIslandRequests,
  type StrandRules,
  strandStep,
  warmupDue,
  withWarmup,
} from './planRequests';

const kid = profile(CHILD_K, 'K');
const child = childContext(kid, defaultChildSettings('K'));
const { graph: contentGraph, gameData } = fixtureContent();
// The planner seeds a plan from (child, now, graph.contentVersion) (planner/plan.ts), and that
// hash picks which resident asks. The real version is a hash of all content, so any content or
// narration edit used to change which visit a material first came round on (anything from the
// first to the 73rd over 20 versions tried). These tests plan over the real skills, templates
// and game data under a fixed version name, so their plans change only when the planner or what
// it reads changes.
const graph = { ...contentGraph, contentVersion: 'plan-requests-test' };

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

async function planAll(store: DataStore): Promise<IslandPlan> {
  const state = await store.skillStates(CHILD_K);
  if (!state) throw new Error('no learner state');
  return planIslandRequests(engine, {
    child,
    state,
    graph,
    gameData,
    island: await store.island(),
    inventory: await store.inventory(),
    now: store.now(),
    minutes: 10,
  });
}

const plan = async (store: DataStore): Promise<PlannedRequest[]> => (await planAll(store)).requests;

/** Plays `request` to its end, every item right, and returns what it produced. */
async function playRight(store: DataStore, request: PlannedRequest) {
  const items: GeneratedItem[] = [];
  const spied: RunnerEngine = {
    ...engine,
    generateItem: (...args) => {
      const item = engine.generateItem(...args);
      items.push(item);
      return item;
    },
  };
  const runner = await createTaskRunner({
    residents: [],
    engine: spied,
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
  for (let task = runner.current(); task; task = runner.next()) {
    if (task.kind !== 'item') throw new Error('this request has items only');
    await runner.submit(engine.itemExampleCorrect(items.at(-1) as GeneratedItem), {
      latencyMs: 2000,
    });
  }
  return runner.finish();
}

describe('workshop registration (02 §5.6)', () => {
  it('a request plays in its registered workshop, and on the Practice Pier when it has none', () => {
    expect(workshopFor('practice-pier').id).toBe('practice-pier');
    expect(workshopFor('road-crew').id).toBe('road-crew');
    expect(workshopFor('lantern-grove').id).toBe('lantern-grove');
    expect(workshopFor('ten-boat-dock').id).toBe('ten-boat-dock');
    expect(workshopFor('treasure-beach').id).toBe('treasure-beach');
    expect(workshopFor('brick-factory').id).toBe('brick-factory');
    expect(workshopFor('garden-terraces').id).toBe('garden-terraces');
    expect(workshopFor('bakery').id).toBe('bakery');
    expect(workshopFor('market').id).toBe('market');
    expect(workshopFor('clock-tower').id).toBe('clock-tower');
    expect(workshopFor('builders-yard').id).toBe('builders-yard');
    expect(workshopFor('weigh-station').id).toBe('weigh-station');
    expect(workshopFor('rhythm-orchard').id).toBe('rhythm-orchard');
    expect(workshopFor('puzzle-tower').id).toBe('puzzle-tower');
    expect(WORKSHOPS.map((w) => w.id)).toEqual([
      'practice-pier',
      'road-crew',
      'lantern-grove',
      'ten-boat-dock',
      'treasure-beach',
      'brick-factory',
      'garden-terraces',
      'bakery',
      'market',
      'clock-tower',
      'builders-yard',
      'weigh-station',
      'rhythm-orchard',
      'puzzle-tower',
    ]);
  });

  it('the stand-in products are only for workshops that have not registered, and are real', () => {
    const materials = new Set(gameData.materials.map((m) => m.id));
    const workshops = new Set(gameData.buildings.flatMap((b) => b.workshopId ?? []));
    for (const [id, produces] of Object.entries(UNREGISTERED_PRODUCTS)) {
      expect(
        WORKSHOPS.some((w) => w.id === id),
        id,
      ).toBe(false);
      expect(workshops.has(id), id).toBe(true);
      for (const m of produces) expect(materials.has(m), m).toBe(true);
    }
  });

  it('on a new island the workshops that stand from the start are available, with their residents', async () => {
    const store = await testEnv().open();
    const caps = workshopCapabilities(gameData, await store.island());
    // Every workshop that makes a material is listed; only the free ones are available.
    expect(caps.filter((c) => !c.available).map((c) => c.workshopId)).toContain('ten-boat-dock');
    const available = caps.filter((c) => c.available);
    expect(available.map((c) => [c.workshopId, c.available, c.produces])).toEqual([
      ['road-crew', true, ['stone']],
      ['lantern-grove', true, ['light']],
      // The pier is registered: its entry brings the residents that like it; it makes no product
      // of its own (the planner gives it the asking resident's).
      ['practice-pier', true, []],
    ]);
    for (const cap of available.filter((c) => c.workshopId !== 'practice-pier')) {
      // Road Crew and Lantern Grove are registered and bring their formats.
      expect(cap.formats).toEqual(
        cap.workshopId === 'road-crew'
          ? ['hundred-chart', 'number-line-jump', 'tap-count', 'order']
          : ['dot-flash', 'tap-count', 'make-set', 'numeral-pick'],
      );
      expect(cap.residents.length).toBeGreaterThan(0);
      for (const id of cap.residents) {
        const resident = gameData.residents.find((r) => r.id === id);
        expect(resident?.starterBuddy, id).toBe(true);
        expect(resident?.affinity, id).toContain(cap.workshopId);
      }
    }
  });
});

describe('a built workshop makes its product (05 §4; #22 part 2)', () => {
  const placed = (store: DataStore, buildingId: string, plot: [number, number]) =>
    store.append(
      'building.placed',
      { instanceId: buildingId, buildingId, plot },
      { childId: CHILD_K },
    );

  it('once the Ten-Boat Dock stands, the residents who prefer it ask for planks, and a request makes them', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    await placed(store, 'shell-cottage', [3, 4]);
    await store.append(
      'resident.arrived',
      { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
      { childId: CHILD_K },
    );
    const before = workshopCapabilities(gameData, await store.island());
    const residentsOf = (caps: typeof before, id: string) =>
      caps.find((c) => c.workshopId === id)?.residents ?? [];
    // Before the dock: Seela and Hobb prefer it, and ask for what their next affinity makes.
    expect(before.find((c) => c.workshopId === 'ten-boat-dock')?.available).toBe(false);
    expect(residentsOf(before, 'lantern-grove')).toContain('seela');
    expect(residentsOf(before, 'road-crew')).toContain('hobb');

    await placed(store, 'ten-boat-dock', [1, 2]);
    const caps = workshopCapabilities(gameData, await store.island());
    const dock = caps.find((c) => c.workshopId === 'ten-boat-dock');
    expect(dock).toMatchObject({
      available: true,
      produces: ['plank'],
      formats: ['tenframe-fill', 'number-bond', 'rekenrek', 'number-pad'],
    });
    expect(dock?.residents).toEqual(expect.arrayContaining(['seela', 'hobb']));
    expect(residentsOf(caps, 'lantern-grove')).not.toContain('seela');
    expect(residentsOf(caps, 'road-crew')).not.toContain('hobb');
    // Stone and light are still asked for by the residents who prefer those.
    expect(residentsOf(caps, 'road-crew').length).toBeGreaterThan(0);
    expect(residentsOf(caps, 'lantern-grove').length).toBeGreaterThan(0);

    // The planner's own output: over a few visits a request asks for planks, and playing it
    // puts planks in the Storehouse. With Road Crew registered the pier's request for a new
    // child opens with a lesson; `playRight` plays no lesson, so its items are played.
    // (With the fixed plan seed above, the first visit already asks for planks.)
    let plank: PlannedRequest | undefined;
    for (let visit = 0; visit < 12 && !plank; visit += 1) {
      env.clock.advance(60 * 60_000);
      plank = (await plan(store)).find((r) => 'plank' in r.reward.materials);
    }
    if (!plank) throw new Error('no request asked for planks in 12 visits');
    expect(plank.workshopId).toBe('practice-pier');
    expect(['seela', 'hobb']).toContain(plank.residentId);
    plank = { ...plank, tasks: plank.tasks.filter((t) => t.mode === 'item') };
    const summary = await playRight(store, plank);
    expect(summary.materials.plank).toBeGreaterThan(0);
    expect((await store.inventory()).materials.plank).toBe(summary.materials.plank);
  });
});

describe('the Ten-Boat Dock plays only its strands (05 §4 W3: CPS, ADD)', () => {
  const task = (skillId: string, context: PlannedTask['context'] = 'practice'): PlannedTask => ({
    skillId,
    templateId: `${skillId}.t1`,
    seed: 1,
    context,
    mode: 'item',
  });
  const request = (workshopId: string, tasks: PlannedTask[]) =>
    ({ workshopId, tasks }) as Pick<PlannedRequest, 'workshopId' | 'tasks'>;

  it('a multiplication number-pad request goes to the Practice Pier, a CPS one stays at the dock', () => {
    expect(routeRequest(request('ten-boat-dock', [task('MUL.05')])).workshopId).toBe(
      'practice-pier',
    );
    expect(routeRequest(request('ten-boat-dock', [task('CPS.03')])).workshopId).toBe(
      'ten-boat-dock',
    );
    expect(routeRequest(request('ten-boat-dock', [task('ADD.06')])).workshopId).toBe(
      'ten-boat-dock',
    );
    // The focus is the request's practice, not a review or warmup before it.
    expect(
      routeRequest(request('ten-boat-dock', [task('MUL.05', 'review'), task('CPS.03')])).workshopId,
    ).toBe('ten-boat-dock');
    expect(
      routeRequest(request('ten-boat-dock', [task('CPS.03', 'warmup'), task('TIM.06')])).workshopId,
    ).toBe('practice-pier');
    // A review-only request: its first task.
    expect(routeRequest(request('ten-boat-dock', [task('MEA.05', 'review')])).workshopId).toBe(
      'practice-pier',
    );
    // Road Crew and the grove declare their strands too (#28 W4): a multiplication request sent
    // there plays on the pier.
    expect(routeRequest(request('road-crew', [task('MUL.05')])).workshopId).toBe('practice-pier');
    expect(routeRequest(request('lantern-grove', [task('MUL.05')])).workshopId).toBe(
      'practice-pier',
    );
  });

  it('before the first home the dock is not offered; once it stands, only CPS and ADD requests play there', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    const dockOf = async () =>
      workshopCapabilities(gameData, await store.island()).find(
        (c) => c.workshopId === 'ten-boat-dock',
      );
    expect((await dockOf())?.available).toBe(false);
    const dockRequests: PlannedRequest[] = [];
    for (let visit = 0; visit < 4; visit += 1) {
      env.clock.advance(60 * 60_000);
      for (const r of await plan(store))
        expect(r.workshopId, 'no dock yet').not.toBe('ten-boat-dock');
    }
    const append = (buildingId: string, plot: [number, number]) =>
      store.append(
        'building.placed',
        { instanceId: buildingId, buildingId, plot },
        { childId: CHILD_K },
      );
    await append('shell-cottage', [3, 4]);
    await append('ten-boat-dock', [1, 2]);
    expect((await dockOf())?.available).toBe(true);
    // A child with every skill but the partners of ten (CPS.03) mastered (a parent's
    // override): it comes next, and the dock is its workshop.
    for (const s of Object.values(graph.skills)) {
      if (s.id === 'CPS.03') continue;
      await store.append('skill.override', { skillId: s.id, to: 'mastered' }, { childId: CHILD_K });
    }
    // The planner's own requests for the dock, and where the island plays them.
    const raw: PlannedRequest[] = [];
    const spy = {
      planSession: ((...args: Parameters<typeof engine.planSession>) => {
        const p = engine.planSession(...args);
        raw.push(...p.requests);
        return p;
      }) as typeof engine.planSession,
    };
    const routed: PlannedRequest[] = [];
    for (let visit = 0; visit < 12; visit += 1) {
      env.clock.advance(60 * 60_000);
      const state = await store.skillStates(CHILD_K);
      if (!state) throw new Error('no learner state');
      routed.push(
        ...planIslandRequests(spy, {
          child,
          state,
          graph,
          gameData,
          island: await store.island(),
          inventory: await store.inventory(),
          now: store.now(),
          minutes: 10,
        }).requests,
      );
    }
    const strandOf = (r: PlannedRequest) =>
      (
        r.tasks.find((t) => t.context === 'lesson' || t.context === 'practice') ?? r.tasks[0]
      )?.skillId.split('.')[0];
    const toDock = raw.filter((r) => r.workshopId === 'ten-boat-dock');
    expect(toDock.length, 'the planner uses the dock once it stands').toBeGreaterThan(0);
    for (const r of toDock) {
      const played = routed.find((x) => x.id === r.id);
      if (!played) continue; // nothing the screen can show
      expect(played.workshopId, `${r.id} (${strandOf(r)})`).toBe(
        ['CPS', 'ADD'].includes(strandOf(r) ?? '') ? 'ten-boat-dock' : 'practice-pier',
      );
    }
    for (const r of routed.filter((x) => x.workshopId === 'ten-boat-dock')) {
      expect(['CPS', 'ADD'], r.id).toContain(strandOf(r));
    }
    dockRequests.push(...routed.filter((x) => x.workshopId === 'ten-boat-dock'));
  });
});

describe('routing by strand (05 §4 "Strands"; #28 W4)', () => {
  const task = (skillId: string, context: PlannedTask['context'] = 'practice'): PlannedTask => ({
    skillId,
    templateId: `${skillId}.t1`,
    seed: 1,
    context,
    mode: 'item',
  });
  const route = (workshopId: string, skillId: string) =>
    routeRequest({ workshopId, tasks: [task(skillId)] } as Pick<
      PlannedRequest,
      'workshopId' | 'tasks'
    >).workshopId;

  it('each workshop plays its declared strands; a request of another strand goes to the Practice Pier', () => {
    expect(route('treasure-beach', 'CMP.04')).toBe('treasure-beach');
    expect(route('treasure-beach', 'PV.17')).toBe('treasure-beach');
    expect(route('treasure-beach', 'FRA.06')).toBe('practice-pier');
    expect(route('brick-factory', 'PV.12')).toBe('brick-factory');
    expect(route('brick-factory', 'MDA.17')).toBe('brick-factory');
    expect(route('brick-factory', 'ADD.04')).toBe('practice-pier');
    expect(route('brick-factory', 'MUL.05')).toBe('practice-pier');
    expect(route('road-crew', 'CNT.11')).toBe('road-crew');
    expect(route('road-crew', 'CMP.06')).toBe('road-crew');
    expect(route('road-crew', 'TIM.08')).toBe('practice-pier');
    expect(route('lantern-grove', 'SUB.01')).toBe('lantern-grove');
    expect(route('lantern-grove', 'CNT.01')).toBe('lantern-grove');
    expect(route('lantern-grove', 'GEO.01')).toBe('practice-pier');
    // Every registered themed workshop declares its strands, and they are the ones it ranks by;
    // but the Rhythm Orchard, which plays ADD and MUL and ranks by none: the planner sends it the
    // fact-fluency skills on its own (05 §4 W12 as built), and the six others never move.
    for (const w of WORKSHOPS) {
      if (w.id === 'practice-pier') continue;
      if (w.id === 'rhythm-orchard') {
        expect(w.routeStrands, w.id).toEqual(['ADD', 'MUL']);
        expect(w.strands, w.id).toEqual([]);
        continue;
      }
      expect(w.routeStrands, w.id).toEqual(w.strands);
    }
  });

  /**
   * Where the island plays the requests about `skillId` for a child who has mastered every other
   * skill (a parent's override), with these buildings placed.
   */
  async function playedFor(
    skillId: string,
    buildings: string[],
    /** The skill was assumed by a placement: practiced, not yet fluent (04 §6.5). */
    assumed = false,
  ): Promise<string[]> {
    return [
      ...new Set((await plannedFor(skillId, buildings, assumed)).map((r) => r.workshopId)),
    ].sort();
  }

  /** The requests about `skillId` over six visits, as the island plays them (see `playedFor`). */
  async function plannedFor(
    skillId: string,
    buildings: string[],
    assumed = false,
  ): Promise<PlannedRequest[]> {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    // The skills first: a workshop unlocked by a skill (the Brick Factory, CPS.04) is placed only
    // once that skill is practiced.
    for (const s of Object.values(graph.skills)) {
      if (s.id === skillId) continue;
      await store.append('skill.override', { skillId: s.id, to: 'mastered' }, { childId: CHILD_K });
    }
    for (const [i, buildingId] of buildings.entries()) {
      await store.append(
        'building.placed',
        { instanceId: buildingId, buildingId, plot: [1 + 2 * i, 2] },
        { childId: CHILD_K },
      );
    }
    if (assumed) {
      await store.append(
        'placement.completed',
        {
          placementId: 'w12',
          strand: null,
          posterior: { [skillId]: 0.9 },
          assumed: [skillId],
          items: 3,
          reason: 'budget',
        },
        { childId: CHILD_K },
      );
    }
    const placed = Object.values((await store.island()).buildings).map((b) => b.buildingId);
    expect(placed.sort()).toEqual([...buildings].sort());
    const found: PlannedRequest[] = [];
    for (let visit = 0; visit < 6; visit += 1) {
      env.clock.advance(60 * 60_000);
      for (const r of await plan(store)) {
        const focus =
          r.tasks.find((t) => t.context === 'lesson' || t.context === 'practice') ?? r.tasks[0];
        if (focus?.skillId === skillId) found.push(r);
      }
    }
    return found;
  }

  const units = (r: PlannedRequest) =>
    Object.values(r.reward.materials as Record<string, number>).reduce((a, n) => a + n, 0);
  const items = (r: PlannedRequest) => r.tasks.filter((t) => t.mode === 'item').length;

  it('comparing (CMP) plays in Road Crew or on the pier until the beach stands, then mostly at the beach', async () => {
    const before = await playedFor('CMP.06', []);
    expect(before.length).toBeGreaterThan(0);
    expect(before).not.toContain('treasure-beach');
    const after = await playedFor('CMP.06', ['treasure-beach']);
    expect(after).toContain('treasure-beach');
  });

  it('place value (PV) plays at the beach once it stands; counting (CNT) never does', async () => {
    expect(await playedFor('PV.17', ['treasure-beach'])).toContain('treasure-beach');
    const counting = await playedFor('CNT.11', ['treasure-beach']);
    expect(counting.length).toBeGreaterThan(0);
    expect(counting).not.toContain('treasure-beach');
  });

  // #28: their placement templates (PV.08.t5, PV.18.t5, CMP.12.t6) make the beach a candidate,
  // and their lessons (PV.08.t2, PV.18.t2, CMP.12.t1) are number-line templates it hosts.
  it.each(['PV.08', 'PV.18', 'CMP.12'])(
    'rounding (%s) plays on the pier, then at the beach once it stands (#28)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['treasure-beach'])).toEqual(['treasure-beach']);
    },
  );

  // #29: the factory hosts the lesson template and a constructed template of these skills, so the
  // planner can send their requests there; before it stands they play on the pier.
  it.each(['PV.12', 'MDA.03', 'MDA.10', 'MDA.17'])(
    'place value and add/subtract with regrouping (%s) play on the pier, then at the Brick Factory once it stands (#29)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['brick-factory'])).toEqual(['brick-factory']);
    },
  );

  it('the beach keeps its place-value requests, and a story-problem lesson stays on the pier, with the factory built (#29)', async () => {
    expect(await playedFor('PV.17', ['treasure-beach', 'brick-factory'])).toEqual([
      'treasure-beach',
    ]);
    expect(await playedFor('MDA.06', ['brick-factory'])).toEqual(['practice-pier']);
  });

  // #30: the garden hosts the lesson template and a constructed template of these skills (number
  // pad too, for MUL and MEA only: MUL.07's lesson is a number pad), so the planner can send their
  // requests there; before it stands they play on the pier.
  it.each(['MUL.03', 'MUL.07', 'MUL.14', 'MEA.12'])(
    'multiplication and area (%s) play on the pier, then at the Garden Terraces once they stand (#30)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['garden-terraces'])).toEqual(['garden-terraces']);
    },
  );

  it('the garden takes no number-pad request of another strand (#30)', async () => {
    expect(route('garden-terraces', 'MUL.09')).toBe('garden-terraces');
    expect(route('garden-terraces', 'MEA.17')).toBe('garden-terraces');
    expect(route('garden-terraces', 'ADD.04')).toBe('practice-pier');
    expect(route('garden-terraces', 'PV.12')).toBe('practice-pier');
    expect(await playedFor('MDA.03', ['brick-factory', 'garden-terraces'])).toEqual([
      'brick-factory',
    ]);
  });

  // Split from the test above (three planner sweeps ran 1.7 s locally; CI's limit is 5 s a test).
  it('length and sharing stay on the pier with the garden built (#30)', async () => {
    // Length (the Builder's Yard's) and equal sharing (the Bakery's lesson) wait for their workshops.
    expect(await playedFor('MEA.03', ['garden-terraces'])).toEqual(['practice-pier']);
    expect(await playedFor('MUL.05', ['garden-terraces'])).toEqual(['practice-pier']);
  });

  // #30 W7: the Bakery hosts the lesson and a constructed template of fraction and sharing skills,
  // so once it stands the planner sends their requests there (measured for every FRA and MUL skill).
  it.each(['FRA.01', 'FRA.10', 'FRA.17', 'MUL.12', 'MUL.05', 'MUL.01'])(
    'fractions and sharing (%s) play on the pier, then at the Bakery once it stands (#30 W7)',
    async (skillId) => {
      expect(await playedFor(skillId, ['garden-terraces'])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['garden-terraces', 'bakery'])).toEqual(['bakery']);
    },
  );

  it('the Bakery plays its strands only (#30 W7)', () => {
    expect(route('bakery', 'FRA.06')).toBe('bakery');
    expect(route('bakery', 'MUL.05')).toBe('bakery');
    expect(route('bakery', 'ADD.04')).toBe('practice-pier');
    expect(route('bakery', 'MEA.21')).toBe('practice-pier');
  });

  // One skill a test (each plans six visits): the planner's 5 s limit per test.
  it.each([
    ['MUL.03', 'garden-terraces'],
    ['MUL.07', 'garden-terraces'],
    ['MUL.09', 'garden-terraces'],
    // FRA.05's lesson is a number pad and FRA.06's a comparison: neither is a Bakery format.
    ['FRA.05', 'practice-pier'],
    ['FRA.06', 'practice-pier'],
  ])('with the garden and the Bakery standing, %s plays at %s (#30 W7)', async (skillId, where) => {
    expect(await playedFor(skillId, ['garden-terraces', 'bakery'])).toEqual([where]);
  });

  // #31 W8: the Market hosts the lesson and a constructed template of the money skills and of the
  // story-problem lessons, so once it stands the planner sends their requests there (measured for
  // every MON, ADD and MDA skill). One skill a test.
  it.each([
    'MON.02',
    'MON.03',
    'MON.04',
    'MON.05',
    'MON.06',
    'MON.07',
    'ADD.12',
    'MDA.06',
    'MDA.19',
    'MDA.20',
  ])(
    'money and story problems (%s) play on the pier, then at the Market once it stands (#31 W8)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['market'])).toEqual(['market']);
    },
  );

  // Nothing leaves the dock or the factory: their lessons are formats the Market does not host.
  // MON.01 (a number-pad lesson) and MON.08 (an order lesson) stay on the pier.
  it.each([
    ['ADD.06', 'ten-boat-dock', ['market', 'ten-boat-dock']],
    ['ADD.21', 'ten-boat-dock', ['market', 'ten-boat-dock']],
    ['MDA.03', 'brick-factory', ['market', 'brick-factory']],
    ['MDA.15', 'brick-factory', ['market', 'brick-factory']],
    ['MON.01', 'practice-pier', ['market']],
    ['MON.08', 'practice-pier', ['market']],
  ] as const)(
    'with the Market standing, %s plays at %s (#31 W8)',
    async (skillId, where, buildings) => {
      expect(await playedFor(skillId, [...buildings])).toEqual([where]);
    },
  );

  it('the Market plays its strands only (#31 W8)', () => {
    expect(route('market', 'MON.07')).toBe('market');
    expect(route('market', 'ADD.12')).toBe('market');
    expect(route('market', 'MDA.19')).toBe('market');
    expect(route('market', 'MEA.04')).toBe('practice-pier');
    expect(route('market', 'MUL.23')).toBe('practice-pier');
    expect(route('market', 'PUZ.09')).toBe('practice-pier');
  });

  // #31 W9: the tower hosts the lesson and a constructed template of every time skill whose lesson
  // is a clock (measured for every TIM skill), so once it stands the planner sends their requests
  // there; elapsed time (TIM.06, TIM.07) plays as setting the clock. One skill a test.
  it.each([
    'TIM.01',
    'TIM.04',
    'TIM.09',
    'TIM.02',
    'TIM.10',
    'TIM.11',
    'TIM.03',
    'TIM.06',
    'TIM.07',
  ])(
    'telling time (%s) plays on the pier, then at the Clock Tower once it stands (#31 W9)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['clock-tower'])).toEqual(['clock-tower']);
    },
  );

  // TIM.08's lesson orders events and TIM.05's sorts morning from evening: not tower formats.
  it.each(['TIM.08', 'TIM.05'])(
    'with the Clock Tower standing, %s stays on the pier (#31 W9)',
    async (skillId) => {
      expect(await playedFor(skillId, ['clock-tower'])).toEqual(['practice-pier']);
    },
  );

  it('the Clock Tower plays its strand only (#31 W9)', () => {
    expect(route('clock-tower', 'TIM.01')).toBe('clock-tower');
    expect(route('clock-tower', 'TIM.07')).toBe('clock-tower');
    expect(route('clock-tower', 'MON.02')).toBe('practice-pier');
    expect(route('clock-tower', 'MEA.04')).toBe('practice-pier');
  });

  // #32 W10: the yard hosts the lesson and a constructed template of every shape and length skill
  // whose lesson is a yard format (measured with the planner for every GEO and MEA skill), so once
  // it stands the planner sends their requests there. One skill a test.
  it.each([
    'GEO.01',
    'GEO.05',
    'GEO.06',
    'GEO.07',
    'GEO.08',
    'GEO.09',
    'GEO.10',
    'MEA.01',
    'MEA.15',
    'GEO.02',
    'GEO.11',
    'MEA.02',
    'MEA.07',
    'MEA.22',
    'GEO.03',
    'GEO.12',
    'GEO.15',
    'GEO.16',
    'MEA.03',
    'MEA.08',
    'MEA.09',
    'GEO.13',
    'GEO.14',
    'MEA.06',
    'MEA.11',
    'MEA.14',
    'MEA.21',
  ])(
    "shapes and lengths (%s) play on the pier, then at the Builder's Yard once it stands (#32 W10)",
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['builders-yard'])).toEqual(['builders-yard']);
    },
  );

  // Their lessons are area tiles, a story, a numeral pick or a balance: not yard formats.
  it.each(['GEO.04', 'MEA.04', 'MEA.10', 'MEA.16', 'MEA.19'])(
    "with the Builder's Yard standing, %s stays on the pier (#32 W10)",
    async (skillId) => {
      expect(await playedFor(skillId, ['builders-yard'])).toEqual(['practice-pier']);
    },
  );

  // Area and the number-pad measurement skills stay at the garden: nothing moves away from it.
  it.each(['MEA.05', 'MEA.12', 'MEA.13', 'MEA.17', 'MEA.18', 'MEA.20'])(
    "with the garden and the Builder's Yard standing, %s stays at the garden (#32 W10)",
    async (skillId) => {
      expect(await playedFor(skillId, ['garden-terraces', 'builders-yard'])).toEqual([
        'garden-terraces',
      ]);
    },
  );

  it("the Builder's Yard plays its strands only (#32 W10)", () => {
    expect(route('builders-yard', 'GEO.01')).toBe('builders-yard');
    expect(route('builders-yard', 'MEA.02')).toBe('builders-yard');
    expect(route('builders-yard', 'TIM.01')).toBe('practice-pier');
    expect(route('builders-yard', 'ADD.04')).toBe('practice-pier');
  });

  // #32 W11: the 17 patterns, equality and graph skills whose lesson and at least one constructed
  // template the station hosts (task 0, measured with the planner: K 4, grade 1 2, grade 2 7,
  // grade 3 4).
  it.each([
    'ALG.01',
    'ALG.04',
    'ALG.05',
    'DAT.10',
    'DAT.02',
    'DAT.09',
    'ALG.06',
    'ALG.07',
    'ALG.09',
    'ALG.10',
    'DAT.03',
    'DAT.04',
    'DAT.05',
    'ALG.08',
    'DAT.06',
    'DAT.07',
    'DAT.08',
  ])(
    '%s plays on the pier, then at the Weigh Station & Lookout once it stands (#32 W11)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['weigh-station'])).toEqual(['weigh-station']);
    },
  );

  // Their lessons are a shape sort (DAT.01) or the hundred chart (ALG.02, ALG.03): not W11 formats.
  it.each(['DAT.01', 'ALG.02', 'ALG.03'])(
    'with the Weigh Station & Lookout standing, %s stays on the pier (#32 W11)',
    async (skillId) => {
      expect(await playedFor(skillId, ['weigh-station'])).toEqual(['practice-pier']);
    },
  );

  // Balance lessons of other strands stay where they played: nothing moves away from the pier, the
  // dock or the factory when the station stands.
  it.each([
    ['ADD.10', ['weigh-station'], 'practice-pier'],
    ['ADD.11', ['weigh-station'], 'practice-pier'],
    ['CMP.08', ['weigh-station'], 'practice-pier'],
    ['MDA.22', ['weigh-station'], 'practice-pier'],
    ['MEA.16', ['weigh-station'], 'practice-pier'],
    ['PUZ.04', ['weigh-station'], 'practice-pier'],
    ['PUZ.05', ['weigh-station'], 'practice-pier'],
    ['ADD.05', ['weigh-station', 'ten-boat-dock'], 'ten-boat-dock'],
    ['MDA.15', ['weigh-station', 'brick-factory'], 'brick-factory'],
  ] as const)(
    'with the Weigh Station & Lookout standing, %s still plays where it did (#32 W11)',
    async (skillId, buildings, where) => {
      expect(await playedFor(skillId, [...buildings])).toEqual([where]);
    },
  );

  it('the Weigh Station & Lookout plays its strands only (#32 W11)', () => {
    expect(route('weigh-station', 'ALG.07')).toBe('weigh-station');
    expect(route('weigh-station', 'DAT.04')).toBe('weigh-station');
    expect(route('weigh-station', 'ADD.10')).toBe('practice-pier');
    expect(route('weigh-station', 'MEA.16')).toBe('practice-pier');
  });

  it('an undeclared strand no longer plays in the grove (GEO numeral-pick) or Road Crew (TIM order)', async () => {
    const shapes = await playedFor('GEO.01', []);
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes).not.toContain('lantern-grove');
    const time = await playedFor('TIM.08', []);
    expect(time.length).toBeGreaterThan(0);
    expect(time).not.toContain('road-crew');
  });

  // The fact-fluency skills (04 §6.5): practiced and not yet fluent, they play at the Rhythm Orchard
  // once it stands, and before that where they played.
  const FLUENCY_HOME = {
    'ADD.02': 'ten-boat-dock',
    'ADD.06': 'ten-boat-dock',
    'ADD.14': 'ten-boat-dock',
    'ADD.22': 'ten-boat-dock',
    'MUL.09': 'garden-terraces',
    'MUL.17': 'garden-terraces',
  } as const;
  it.each(Object.entries(FLUENCY_HOME))(
    'practiced and not yet fluent, %s plays at the Rhythm Orchard once it stands (#33 W12)',
    async (skillId, home) => {
      expect(await playedFor(skillId, [home], true)).toEqual([home]);
      expect(await playedFor(skillId, ['rhythm-orchard', home], true)).toEqual(['rhythm-orchard']);
    },
  );

  // Not yet practiced, a fluency skill keeps learning where it did.
  it.each(Object.entries(FLUENCY_HOME))(
    'not yet practiced, %s still plays where it did with the Rhythm Orchard standing (#33 W12)',
    async (skillId, home) => {
      expect(await playedFor(skillId, ['rhythm-orchard', home])).toEqual([home]);
    },
  );

  // Not fluency skills: the orchard lists no planner strands, so none of their requests moves.
  it.each([
    ['ADD.21', 'ten-boat-dock'],
    ['ADD.23', 'ten-boat-dock'],
    ['ADD.25', 'ten-boat-dock'],
    ['MUL.07', 'garden-terraces'],
    ['MUL.08', 'garden-terraces'],
    ['MUL.23', 'garden-terraces'],
  ] as const)(
    'with the Rhythm Orchard standing, %s still plays where it did (#33 W12)',
    async (skillId, home) => {
      expect(await playedFor(skillId, ['rhythm-orchard', home])).toEqual([home]);
    },
  );

  it('the Rhythm Orchard plays its strands only (#33 W12)', () => {
    expect(route('rhythm-orchard', 'ADD.06')).toBe('rhythm-orchard');
    expect(route('rhythm-orchard', 'MUL.09')).toBe('rhythm-orchard');
    expect(route('rhythm-orchard', 'FRA.17')).toBe('practice-pier');
  });

  // The Puzzle Tower (#33 W13): the PUZ skills whose lesson and evidence it hosts move from the
  // pier to the tower once it stands.
  it.each(['PUZ.01', 'PUZ.02', 'PUZ.04', 'PUZ.05', 'PUZ.10'])(
    '%s plays on the pier, then at the Puzzle Tower once it stands (#33 W13)',
    async (skillId) => {
      expect(await playedFor(skillId, [])).toEqual(['practice-pier']);
      expect(await playedFor(skillId, ['puzzle-tower'])).toEqual(['puzzle-tower']);
    },
  );

  // Their lessons are shape-compose, order, hundred-chart, array-build or coin-pay: not the tower's.
  it.each(['PUZ.03', 'PUZ.06', 'PUZ.07', 'PUZ.08', 'PUZ.09'])(
    'with the Puzzle Tower standing, %s stays on the pier (#33 W13)',
    async (skillId) => {
      expect(await playedFor(skillId, ['puzzle-tower'])).toEqual(['practice-pier']);
    },
  );

  // The tower is optional: balance and story-problem lessons of core skills never move into it.
  it.each(['ADD.10', 'ADD.11', 'CMP.08', 'MEA.04', 'MEA.19'])(
    'with the Puzzle Tower standing, %s still plays on the pier (#33 W13)',
    async (skillId) => {
      expect(await playedFor(skillId, ['puzzle-tower'])).toEqual(['practice-pier']);
    },
  );

  // A core request the planner gives the tower is played on the pier, and pays as the pier pays:
  // a material per item, decor only with challenge items (#192 review round 1).
  it.each(['ADD.10', 'ADD.11', 'CMP.08', 'MEA.04', 'MEA.19'])(
    'with only the Puzzle Tower built, %s on the pier still makes a material per item (#33 W13)',
    async (skillId) => {
      const requests = await plannedFor(skillId, ['puzzle-tower']);
      expect(requests.length).toBeGreaterThan(0);
      for (const r of requests) {
        expect(r.workshopId).toBe('practice-pier');
        expect(units(r), JSON.stringify(r.reward)).toBe(items(r));
        expect(units(r)).toBeGreaterThan(0);
        if (r.reward.decor) expect(r.tasks.some((t) => t.context === 'challenge')).toBe(true);
      }
    },
  );

  it('the pier pays a material per item task, as the planner counts them (#33 W13)', async () => {
    for (const r of await plannedFor('MEA.19', [])) expect(units(r)).toBe(items(r));
  });

  it('the Puzzle Tower plays PUZ only (#33 W13)', () => {
    expect(route('puzzle-tower', 'PUZ.04')).toBe('puzzle-tower');
    expect(route('puzzle-tower', 'ADD.10')).toBe('practice-pier');
    expect(route('puzzle-tower', 'MEA.04')).toBe('practice-pier');
  });
});

describe('every built workshop can be asked for all it makes (05 §4; #22 part 2)', () => {
  const placed = (store: DataStore, buildingId: string, plot: [number, number]) =>
    store.append(
      'building.placed',
      { instanceId: buildingId, buildingId, plot },
      { childId: CHILD_K },
    );
  /**
   * Plans visit after visit until the planner's own request rewards `material`, then records the
   * request as completed with every item right (what the runner's `finish` writes; "a played
   * request fills the Storehouse" below plays one for real) and returns what it made.
   */
  const VISITS = 24;
  async function earn(env: ReturnType<typeof testEnv>, store: DataStore, material: string) {
    // One visit an hour, so a day of visits. With the fixed plan seed (see `graph` above) the
    // slowest material, `flag`, comes on the 19th visit, whatever the content hash is.
    for (let visit = 0; visit < VISITS; visit += 1) {
      env.clock.advance(60 * 60_000);
      const request = (await plan(store)).find((r) => material in r.reward.materials);
      if (!request) continue;
      expect(request.workshopId).toBe('practice-pier');
      await store.append(
        'material.produced',
        {
          sessionId: 'session-1',
          requestId: request.id,
          workshopId: request.workshopId,
          materials: request.reward.materials,
        },
        { childId: CHILD_K },
      );
      return request.reward.materials;
    }
    throw new Error(`no request asked for ${material} in ${VISITS} visits`);
  }

  it('Garden Terraces: the road brings a resident who asks for produce, and a request makes it', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    await placed(store, 'garden-terraces', [1, 2]);
    // Built, but nobody on the island prefers it yet: no request can make produce.
    const before = workshopCapabilities(gameData, await store.island());
    expect(before.find((c) => c.workshopId === 'garden-terraces')).toMatchObject({
      available: true,
      residents: [],
    });
    // The road reaches 60: Vina, who prefers the terraces, arrives by her own rule.
    await store.append('road.extended', { to: 60 }, { childId: CHILD_K });
    await settleResidents(store, CHILD_K, gameData);
    expect(Object.keys((await store.island()).residents)).toEqual(
      expect.arrayContaining(['toma', 'nuno', 'fenno', 'soli', 'vina']),
    );
    const caps = workshopCapabilities(gameData, await store.island());
    // Vina prefers the terraces; Fenno prefers the beach, which is not built, so asks here too.
    expect(caps.find((c) => c.workshopId === 'garden-terraces')?.residents).toEqual([
      'fenno',
      'vina',
    ]);
    const made = await earn(env, store, 'produce');
    expect(made.produce).toBeGreaterThan(0);
    expect((await store.inventory()).materials.produce).toBe(made.produce);
  });

  // #32 W11: the registered station makes its own two products, one unit per item, alternating
  // (04 §6.3): every request it plays pays both, rope first.
  it('the Weigh Station & Lookout pays rope and flags in every request it plays, rope first (#32 W11)', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    for (const s of Object.values(graph.skills)) {
      if (s.id === 'ALG.05') continue;
      await store.append('skill.override', { skillId: s.id, to: 'mastered' }, { childId: CHILD_K });
    }
    await placed(store, 'weigh-station', [1, 2]);
    expect(
      workshopCapabilities(gameData, await store.island()).find(
        (c) => c.workshopId === 'weigh-station',
      )?.produces,
    ).toEqual(['rope', 'flag']);
    const station = (await plan(store)).filter((r) => r.workshopId === 'weigh-station');
    expect(station.length).toBeGreaterThan(0);
    for (const r of station) {
      const { rope = 0, flag = 0 } = r.reward.materials;
      expect(flag, r.id).toBeGreaterThan(0);
      expect(rope - flag, r.id).toBeGreaterThanOrEqual(0);
      expect(rope - flag, r.id).toBeLessThanOrEqual(1);
      expect(Object.keys(r.reward.materials), r.id).toEqual(['rope', 'flag']);
    }
    // With more rope in the Storehouse, the station's requests alternate the two flag first (the
    // tray shows the order the runner pays, whichever comes first).
    await store.append(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'weigh-station', materials: { rope: 3 } },
      { childId: CHILD_K },
    );
    expect(
      workshopCapabilities(gameData, await store.island(), await store.inventory()).find(
        (c) => c.workshopId === 'weigh-station',
      )?.produces,
    ).toEqual(['flag', 'rope']);
    const flagFirst = (await plan(store)).filter((r) => r.workshopId === 'weigh-station');
    expect(flagFirst.length).toBeGreaterThan(0);
    for (const r of flagFirst) {
      const { rope = 0, flag = 0 } = r.reward.materials;
      expect(rope, r.id).toBeGreaterThan(0);
      expect(flag - rope, r.id).toBeGreaterThanOrEqual(0);
      expect(flag - rope, r.id).toBeLessThanOrEqual(1);
      expect(Object.keys(r.reward.materials), r.id).toEqual(['flag', 'rope']);
    }
  });

  // #186 review: a request whose skill the station cannot host is played on the Practice Pier,
  // which makes only the first product the station lists. The station lists the scarcer first, so
  // Ilo's pier requests still bring flags once the family has rope (the level 2 upgrade needs both).
  it('the Practice Pier still brings flags for the Weigh Station: the scarcer product first (#32 W11)', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    await placed(store, 'weigh-station', [4, 2]);
    await store.append('road.extended', { to: 80 }, { childId: CHILD_K });
    await settleResidents(store, CHILD_K, gameData); // Ilo (the station)
    const produces = async () =>
      workshopCapabilities(gameData, await store.island(), await store.inventory()).find(
        (c) => c.workshopId === 'weigh-station',
      )?.produces;
    expect(await produces()).toEqual(['rope', 'flag']);
    await store.append(
      'material.produced',
      { sessionId: 's', requestId: 'r', workshopId: 'weigh-station', materials: { rope: 10 } },
      { childId: CHILD_K },
    );
    expect(await produces()).toEqual(['flag', 'rope']);
    // A request on the pier (a skill the station cannot host) now pays flags.
    for (let visit = 0; visit < VISITS; visit += 1) {
      env.clock.advance(60 * 60_000);
      const pier = (await plan(store)).find(
        (r) => r.workshopId === 'practice-pier' && 'flag' in r.reward.materials,
      );
      if (!pier) continue;
      expect(pier.reward.materials.flag).toBeGreaterThan(0);
      return;
    }
    throw new Error(`no pier request paid flags in ${VISITS} visits`);
  });

  // #32 W11: "= means the same as". The requests the planner makes at the station serve the box alone on the left (`__ = a + b`) and the box among operations on
  // both sides (`a + b = __ + c`).
  it('a request planned at the Weigh Station & Lookout serves both relational forms of equals (#32 W11)', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    for (const s of Object.values(graph.skills)) {
      if (s.id === 'ALG.07') continue;
      await store.append('skill.override', { skillId: s.id, to: 'mastered' }, { childId: CHILD_K });
    }
    await placed(store, 'weigh-station', [1, 2]);
    const forms = new Set<string>();
    for (let visit = 0; visit < 8 && forms.size < 2; visit += 1) {
      env.clock.advance(60 * 60_000);
      const request = (await plan(store)).find(
        (r) => r.workshopId === 'weigh-station' && r.tasks.some((t) => t.skillId === 'ALG.07'),
      );
      if (!request) continue;
      const state = await store.skillStates(CHILD_K);
      if (!state) throw new Error('no learner state');
      // Each planned ALG.07.t1 task, generated as the runner does (TaskRunner `itemCurrent`).
      const items = request.tasks
        .filter((t) => t.templateId === 'ALG.07.t1' && t.mode === 'item')
        .map((t) =>
          engine.generateItem(graph.templates['ALG.07.t1'] as ItemTemplate, t.seed, {
            difficulty: engine.targetDifficulty(state, t.skillId, t.context, child, graph),
          }),
        );
      for (const item of items) {
        if (item.widget.format !== 'balance') continue;
        const { left, right } = item.widget;
        const blankAlone = (side: typeof left) =>
          side.terms.length === 1 && side.terms.some((t) => 'blank' in t);
        const ops = (side: typeof left) => side.terms.some((t) => 'op' in t);
        if (blankAlone(left) && ops(right)) forms.add('__ = a + b');
        if (ops(left) && ops(right) && [...left.terms, ...right.terms].some((t) => 'blank' in t))
          forms.add('a + b = __ + c');
      }
    }
    expect([...forms].sort()).toEqual(['__ = a + b', 'a + b = __ + c']);
  });

  // #32 W10: the registered yard makes its own two products, one unit per item, alternating
  // (04 §6.3): every request it plays pays both, glass first.
  it("the Builder's Yard pays glass and beams in every request it plays (#32 W10)", async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    for (const s of Object.values(graph.skills)) {
      if (s.id === 'GEO.06') continue;
      await store.append('skill.override', { skillId: s.id, to: 'mastered' }, { childId: CHILD_K });
    }
    await placed(store, 'builders-yard', [1, 2]);
    expect(
      workshopCapabilities(gameData, await store.island()).find(
        (c) => c.workshopId === 'builders-yard',
      )?.produces,
    ).toEqual(['glass', 'beam']);
    const yard = (await plan(store)).filter((r) => r.workshopId === 'builders-yard');
    expect(yard.length).toBeGreaterThan(0);
    for (const r of yard) {
      const { glass = 0, beam = 0 } = r.reward.materials;
      expect(glass, r.id).toBeGreaterThan(0);
      expect(beam, r.id).toBeGreaterThan(0);
      expect(glass - beam, r.id).toBeGreaterThanOrEqual(0);
      expect(glass - beam, r.id).toBeLessThanOrEqual(1);
      expect(Object.keys(r.reward.materials).sort(), r.id).toEqual(['beam', 'glass']);
    }
  });
});

describe('the island plan (04 §6.3)', () => {
  it('offers a new child two or three requests, each voiced by a resident and making a material', async () => {
    const store = await testEnv().open();
    await store.putProfile(kid);
    const requests = await plan(store);
    expect(requests.length).toBeGreaterThanOrEqual(2);
    expect(requests.length).toBeLessThanOrEqual(3);
    for (const request of requests) {
      expect(['practice-pier', 'road-crew', 'lantern-grove']).toContain(request.workshopId);
      expect(gameData.residents.some((r) => r.id === request.residentId)).toBe(true);
      const made = Object.entries(request.reward.materials);
      expect(made).toHaveLength(1);
      expect(['stone', 'light']).toContain(made[0]?.[0]);
      // Road Crew makes road stones and nothing else.
      if (request.workshopId === 'road-crew') expect(made[0]?.[0]).toBe('stone');
      // Lantern Grove makes light and nothing else.
      if (request.workshopId === 'lantern-grove') expect(made[0]?.[0]).toBe('light');
      expect(request.tasks.length).toBeGreaterThan(0);
    }
  });

  it('a played request fills the Storehouse, and the next plan reflects what was played', async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    const first = await plan(store);
    const recommended = first[0] as PlannedRequest;
    const summary = await playRight(store, recommended);
    const made = Object.entries(summary.materials);
    expect(made.length).toBeGreaterThan(0);
    // One unit per item answered right, of the material the resident asked for.
    expect(summary.materials).toEqual(recommended.reward.materials);
    expect((await store.inventory()).materials).toEqual(summary.materials);

    env.clock.advance(3 * 60_000);
    const next = await plan(store);
    expect(next.length).toBeGreaterThan(0);
    // The tasks just played are not offered again as they were: the plan moved on.
    const played = recommended.tasks.map((t) => `${t.templateId}:${t.seed}`);
    const offered = (next[0] as PlannedRequest).tasks.map((t) => `${t.templateId}:${t.seed}`);
    expect(offered).not.toEqual(played);
    expect(next.map((r) => r.id)).not.toContain(recommended.id);
  });

  it("the plan's warmup comes with it and goes before the request the child picks (04 §6.1)", async () => {
    const env = testEnv();
    const store = await env.open();
    await store.putProfile(kid);
    // Nothing attempted yet: the warmup is the lesson of the first skill (case e), and it is
    // owed before every request until it has been played.
    const first = await planAll(store);
    expect(first.warmup).toMatchObject({ mode: 'lesson', context: 'lesson' });
    const lesson = first.warmup as PlannedTask;
    expect(warmupDue(first.warmup, false)).toBe(true);
    expect(warmupDue(first.warmup, true)).toBe(true);
    const picked = first.requests.at(-1) as PlannedRequest;
    expect(withWarmup(picked, lesson).tasks).toEqual([lesson, ...picked.tasks]);
    expect(withWarmup(picked, lesson).id).toBe(picked.id);

    // Once the child has answered items, the warmup is an item: the easy win of a session's
    // first request only.
    await playRight(
      store,
      first.requests.find((r) => r.tasks.every((t) => t.mode === 'item')) as PlannedRequest,
    );
    env.clock.advance(3 * 60_000);
    const next = await planAll(store);
    expect(next.warmup).toMatchObject({ mode: 'item', context: 'warmup' });
    expect(warmupDue(next.warmup, false)).toBe(true);
    expect(warmupDue(next.warmup, true)).toBe(false);
    expect(warmupDue(null, false)).toBe(false);
  });

  it('gives the planner the Puzzle Tower decor, so a request with challenge items carries one', async () => {
    const planSession = vi.fn(engine.planSession);
    const store = await testEnv().open();
    await store.putProfile(kid);
    const state = await store.skillStates(CHILD_K);
    if (!state) throw new Error('no learner state');
    planIslandRequests(
      { planSession },
      {
        child,
        state,
        graph,
        gameData,
        island: await store.island(),
        now: store.now(),
        minutes: 10,
      },
    );
    const puzzle = gameData.decor.filter((d) => d.source === 'puzzle').map((d) => d.id);
    expect(puzzle.length).toBeGreaterThan(0);
    expect(planSession.mock.calls[0]?.[1]).toMatchObject({ puzzleDecor: puzzle });
  });
});

describe('strand placements before a plan (Refs #26, review R3 of PR #171)', () => {
  const measured = {
    id: 'e-done',
    childId: CHILD_K,
    familyId: 'f',
    deviceId: 'd',
    ts: 5,
    type: 'placement.completed',
    v: 1,
    contentVersion: 'x',
    payload: {
      placementId: 'adventure:x',
      strand: null,
      posterior: {},
      assumed: [],
      items: 3,
      reason: 'budget',
    },
  } as unknown as AnyEventEnvelope;
  const counting = (events: AnyEventEnvelope[]) => {
    let reads = 0;
    return {
      store: {
        events: async () => {
          reads += 1;
          return events;
        },
      },
      reads: () => reads,
    };
  };

  it('a child without a measured placement: the log is read once and no strand rules load', async () => {
    const { store, reads } = counting([]);
    const load = vi.fn();
    const settle = vi.fn();
    const step = await strandStep(store, CHILD_K, load, settle);
    expect(step).toEqual({ placedAt: null, events: [], strands: null });
    expect(reads()).toBe(1);
    expect(load).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
  });

  it('a placed child: the rules load; the log is read again only after a strand placement was settled', async () => {
    const rules = {} as StrandRules;
    for (const settled of [false, true]) {
      const { store, reads } = counting([measured]);
      const step = await strandStep(
        store,
        CHILD_K,
        async () => rules,
        async () => settled,
      );
      expect(step.placedAt).toBe(5);
      expect(step.strands).toBe(rules);
      expect(reads()).toBe(settled ? 2 : 1);
    }
  });
});

describe('payAsPlayed: a tower request played elsewhere pays as the pier pays (#33 W13)', () => {
  const cap = (
    workshopId: string,
    produces: string[],
    residents: string[] = [],
    available = true,
  ) => ({ workshopId, formats: [], strands: [], available, residents, produces }) as never;
  const caps = [
    cap('practice-pier', []),
    cap('road-crew', ['stone']),
    cap('lantern-grove', ['light'], ['pip']),
    cap('ten-boat-dock', ['plank'], ['bo'], false),
    cap('puzzle-tower', []),
  ];
  const item = (context = 'practice') => ({ mode: 'item', context, skillId: 'ADD.10' });
  const req = (workshopId: string, residentId: string, tasks: object[], decor = ['telescope']) =>
    ({
      workshopId,
      residentId,
      tasks,
      reward: { materials: {}, decor },
    }) as unknown as PlannedRequest;
  const tower = { workshopId: 'puzzle-tower' };

  it('a request not planned at the tower is returned as routed', () => {
    const r = req('practice-pier', 'pip', [item()]);
    expect(payAsPlayed({ workshopId: 'road-crew' }, r, caps)).toBe(r);
  });
  it('a tower request played at the tower is returned as it is', () => {
    const r = req('puzzle-tower', 'pip', [item()]);
    expect(payAsPlayed(tower, r, caps)).toBe(r);
  });
  it('routed away: a unit per item of the resident’s workshop’s first product, no decor', () => {
    const r = payAsPlayed(
      tower,
      req('practice-pier', 'pip', [{ mode: 'lesson' }, item(), item()]),
      caps,
    );
    expect(r.reward).toEqual({ materials: { light: 2 } });
  });
  it('a resident of no available workshop: the first available one by id', () => {
    expect(payAsPlayed(tower, req('practice-pier', 'bo', [item()]), caps).reward).toEqual({
      materials: { light: 1 },
    });
  });
  it('with challenge items: the decor stays, as on any request', () => {
    const r = payAsPlayed(tower, req('practice-pier', 'pip', [item(), item('challenge')]), caps);
    expect(r.reward).toEqual({ materials: { light: 2 }, decor: ['telescope'] });
  });
  it('no available workshop makes anything: no material (as the pier would)', () => {
    expect(
      payAsPlayed(tower, req('practice-pier', 'pip', [item()]), [caps[0], caps[4]] as never).reward,
    ).toEqual({
      materials: {},
    });
  });
});
