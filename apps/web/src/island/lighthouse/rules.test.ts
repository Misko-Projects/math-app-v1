// @vitest-environment node
// What the family's help does for the Lighthouse (#369): the reason a card gives, and what a
// delivery changed, over the real game data. Every state is folded from a log, as the app does.

import { foldInventory, initIsland } from '@number-island/engine';
import type {
  AnyEventEnvelope,
  IslandState,
  MaterialId,
  PlannedRequest,
  Recipe,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import type { ActivityCue } from '../activityCue';
import type { BuildCard } from '../building/rules';
import { together } from '../handover';
import { createLamp } from '.';
import { deliveryOf, type Family, openPlan, reasonFor } from './rules';

const A = '019a0000-0000-7000-8000-00000000c001';
const B = '019a0000-0000-7000-8000-00000000c002';

const { gameData } = fixtureContent();

let count = 0;
const event = (type: string, payload: unknown, at: number, childId: string | null) => {
  count += 1;
  return {
    id: `019a0000-0000-7000-8000-${count.toString(16).padStart(12, '0')}`,
    familyId: '019a0000-0000-7000-8000-00000000f001',
    childId,
    deviceId: '019a0000-0000-7000-8000-00000000d001',
    ts: Date.UTC(2026, 10, 2, 16) + at,
    type,
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
};
/** Its request: `r<at>`, and `r<at>b` when B made it. */
const made = (
  at: number,
  childId: string | null,
  materials: Recipe,
  play: { sessionId?: string; requestId?: string } = {},
) =>
  event(
    'material.produced',
    {
      sessionId: 's0',
      requestId: `r${at}${childId === B ? 'b' : ''}`,
      workshopId: null,
      materials,
      ...play,
    },
    at,
    childId,
  );
const spent = (at: number, materials: Recipe, kind = 'build', ref = 'cottage') =>
  event('material.spent', { materials, purpose: { kind, ref } }, at, B);

/** The Dock stands and a child has the skill: the Lighthouse is open. */
const learners = { skillAtLeast: () => true } as unknown as Family['learners'];
const standing = (...ids: string[]): IslandState => ({
  ...initIsland(gameData),
  buildings: Object.fromEntries(
    ids.map((buildingId, i) => [
      buildingId,
      { buildingId, level: 1, plot: [i * 2, 0], placedBy: A } as IslandState['buildings'][string],
    ]),
  ),
});

const family = (events: AnyEventEnvelope[], more: Partial<Family> = {}): Family => ({
  gameData,
  island: standing('ten-boat-dock'),
  inventory: foldInventory(events),
  learners,
  ...more,
});
const delivery = (
  events: AnyEventEnvelope[],
  brought: Recipe,
  more: Partial<Family> = {},
  from = 'r0',
) => {
  const f = family(events, more);
  return deliveryOf(openPlan(f), f.inventory, brought, [{ sessionId: 's0', requestId: from }]);
};
const stages = (d: ReturnType<typeof delivery>) =>
  d && Object.fromEntries(d.stages.map((s) => [s.materialId, s.stage]));
const MORE = 'ui.project.lighthouse.more';
const ALL = 'ui.project.lighthouse.all';

describe('the Lighthouse the family gathers for', () => {
  it('is its first card, while it is open and unbuilt', () => {
    expect(openPlan(family([]))).toMatchObject({ level: 1, state: 'short' });
  });
  it('is nothing while it is locked', () => {
    expect(openPlan(family([], { island: initIsland(gameData) }))).toBeNull();
    expect(openPlan(family([], { learners: {} as Family['learners'] }))).toBeNull();
  });
  it('is nothing once it stands', () => {
    expect(openPlan(family([], { island: standing('ten-boat-dock', 'lighthouse') }))).toBeNull();
  });
});

describe('what a delivery changed', () => {
  const all = { stone: 10, light: 10, plank: 10 };
  const cases: {
    name: string;
    events: () => AnyEventEnvelope[];
    brought: Recipe;
    /** The request that brought it. */
    from?: string;
    want: { line: string; stages: Record<MaterialId, string>; makers: string[] } | null;
  }[] = [
    {
      name: 'one child alone begins it',
      events: () => [made(0, A, { light: 4 })],
      brought: { light: 4 },
      want: {
        line: MORE,
        stages: { stone: 'waiting', light: 'begun', plank: 'waiting' },
        makers: [A],
      },
    },
    {
      name: 'one child alone brings the last of it',
      events: () => [made(0, A, { stone: 10, light: 6, plank: 10 }), made(1, A, { light: 4 })],
      brought: { light: 4 },
      from: 'r1',
      want: { line: ALL, stages: { stone: 'here', light: 'here', plank: 'here' }, makers: [A] },
    },
    {
      name: 'unequal help: each child once, in the same order whoever gave more',
      events: () => [made(0, B, { stone: 10, light: 9 }), made(1, A, { light: 1 })],
      brought: { light: 1 },
      from: 'r1',
      want: {
        line: MORE,
        stages: { stone: 'here', light: 'here', plank: 'waiting' },
        makers: [A, B],
      },
    },
    {
      name: 'both tablets bring the last light at once: both are named, and it is all there once',
      events: () => [
        made(0, A, { stone: 10, plank: 10, light: 4 }),
        made(5, A, { light: 4 }),
        made(5, B, { light: 4 }),
      ],
      brought: { light: 4 },
      from: 'r5',
      want: { line: ALL, stages: { stone: 'here', light: 'here', plank: 'here' }, makers: [A, B] },
    },
    {
      name: 'a sibling spends in between: it goes back',
      events: () => [made(0, A, { ...all, light: 12 }), spent(1, { light: 8 })],
      brought: { light: 4 },
      want: { line: MORE, stages: { stone: 'here', light: 'begun', plank: 'here' }, makers: [A] },
    },
    {
      name: 'a sibling spends all of it: nothing is claimed for the delivery',
      events: () => [made(0, A, { light: 4, plank: 10 }), spent(1, { light: 4 })],
      brought: { light: 4 },
      want: null,
    },
    {
      name: 'a sibling spends all of it and makes as much again: that is not the delivery',
      events: () => [made(0, A, { light: 4 }), spent(1, { light: 4 }), made(2, B, { light: 4 })],
      brought: { light: 4 },
      want: null,
    },
    {
      name: 'a sibling spends some of it and makes some again: what is left of it still helps',
      events: () => [made(0, A, { light: 4 }), spent(1, { light: 3 }), made(2, B, { light: 3 })],
      brought: { light: 4 },
      want: {
        line: MORE,
        stages: { stone: 'waiting', light: 'begun', plank: 'waiting' },
        makers: [A, B],
      },
    },
    {
      name: 'a sibling spends all of it and the same child makes as much again: nor is that',
      events: () => [made(0, A, { light: 4 }), spent(1, { light: 4 }), made(2, A, { light: 4 })],
      brought: { light: 4 },
      want: null,
    },
    {
      name: 'an older request of the same child was spent: this one is all there',
      events: () => [made(0, A, { light: 4 }), spent(1, { light: 4 }), made(2, A, { light: 4 })],
      brought: { light: 4 },
      from: 'r2',
      want: {
        line: MORE,
        stages: { stone: 'waiting', light: 'begun', plank: 'waiting' },
        makers: [A],
      },
    },
    {
      name: 'there was enough already',
      events: () => [made(0, A, { light: 14 })],
      brought: { light: 4 },
      want: null,
    },
    {
      name: 'something the Lighthouse does not need',
      events: () => [made(0, A, { light: 4, brick: 4 })],
      brought: { brick: 4 },
      want: null,
    },
    {
      name: 'nothing arrived (the only stone went to the road)',
      events: () => [made(0, A, { light: 4 })],
      brought: {},
      want: null,
    },
    {
      name: 'older stock nobody is named for',
      events: () => [made(0, null, { light: 4 }), made(1, A, { light: 4 })],
      brought: { light: 4 },
      from: 'r1',
      want: {
        line: MORE,
        stages: { stone: 'waiting', light: 'begun', plank: 'waiting' },
        makers: [A],
      },
    },
  ];
  it.each(cases)('$name', ({ events, brought, from, want }) => {
    const got = delivery(events(), brought, {}, from);
    if (!want) return expect(got).toBeNull();
    expect(got).toMatchObject({ line: want.line, makers: want.makers });
    expect(stages(got)).toEqual(want.stages);
  });

  it('is nothing while the Lighthouse is locked, and once it stands', () => {
    const events = [made(0, A, { light: 4 })];
    for (const island of [initIsland(gameData), standing('ten-boat-dock', 'lighthouse')])
      expect(delivery(events, { light: 4 }, { island })).toBeNull();
  });

  it("says the same whatever order the tablets' events arrive in", () => {
    const events = [
      made(0, B, { stone: 6, light: 9 }),
      made(1, A, { light: 3, plank: 4 }),
      spent(2, { light: 2 }),
      made(3, B, { plank: 2 }),
    ];
    const want = delivery(events, { plank: 2 }, {}, 'r3b');
    expect(want?.makers).toEqual([A, B]);
    expect(delivery([...events].reverse(), { plank: 2 }, {}, 'r3b')).toEqual(want);
  });
});

describe('what came back, as the tablets sync', () => {
  const island = standing('ten-boat-dock');
  /** What `request` did, by the log as it is when the request ends. */
  const ended = (log: AnyEventEnvelope[], id: string, sessionId = 's0') =>
    createLamp(
      { island: async () => island, inventory: async () => foldInventory(log) },
      gameData,
      async () => learners,
      null,
    ).delivered({ sessionId }, { id }, { light: 4 });
  const older = made(0, A, { light: 4 });
  const spend = spent(1, { light: 4 });
  const newer = made(2, A, { light: 4 });

  it('an older request and its spending come in later: what came back is still there', async () => {
    const arrived = await ended([newer], 'r2');
    const now = arrived?.now(island, foldInventory([older, spend, newer]), { light: 4 });
    expect(stages(now ?? null)?.light).toBe('begun');
  });

  it('it was spent, and made again, before the request had ended: nothing is claimed', async () => {
    expect(await ended([older, spend, newer], 'r0')).toBeNull();
  });

  it('it is spent, and made again, while it shows: the claim goes', async () => {
    const arrived = await ended([older], 'r0');
    expect(arrived?.now(island, foldInventory([older]), { light: 4 })).not.toBeNull();
    expect(arrived?.now(island, foldInventory([older, spend, newer]), { light: 4 })).toBeNull();
  });

  it('two requests in one box: as long as the units of either are there', async () => {
    const first = made(3, A, { light: 4 });
    // By another tablet's clock the later one is older, so its units are spent first.
    const later = made(2, A, { light: 4 });
    const a = await ended([first], 'r3');
    const b = await ended([first, later], 'r2');
    const both = together(
      { requestId: 'r3', materials: { light: 4 }, decor: [], lighthouse: a },
      { requestId: 'r2', materials: { light: 4 }, decor: [], lighthouse: b },
    );
    const stock = foldInventory([later, first, spent(4, { light: 4 })]);
    expect(b?.now(island, stock, { light: 4 })).toBeNull();
    expect(stages(both.lighthouse?.now(island, stock, both.materials) ?? null)?.light).toBe(
      'begun',
    );
  });

  it('two that waited join the box of a third: as long as the units of any are there', async () => {
    const log = [made(0, A, { stone: 4 }), made(1, A, { light: 4 }), made(2, A, { plank: 4 })];
    const [a, b, c] = await Promise.all(
      (['stone', 'light', 'plank'] as const).map(async (material, i) => ({
        requestId: `r${i}`,
        materials: { [material]: 4 } as Recipe,
        decor: [],
        lighthouse: await createLamp(
          { island: async () => island, inventory: async () => foldInventory(log) },
          gameData,
          async () => learners,
          null,
        ).delivered({ sessionId: 's0' }, { id: `r${i}` }, { [material]: 4 }),
      })),
    );
    if (!a || !b || !c) throw new Error('three');
    const stock = foldInventory([...log, spent(3, { stone: 4, plank: 4 })]);
    // Whichever of them were put together first.
    for (const box of [together(a, together(b, c)), together(together(a, b), c)])
      expect(stages(box.lighthouse?.now(island, stock, box.materials) ?? null)).toEqual({
        stone: 'waiting',
        light: 'begun',
        plank: 'waiting',
      });
    const none = foldInventory([...log, spent(3, { stone: 4, light: 4, plank: 4 })]);
    const all = together(a, together(b, c));
    expect(all.lighthouse?.now(island, none, all.materials)).toBeNull();
  });

  it('another tablet played the same request id in its own session: that is not this delivery', async () => {
    const here = made(0, A, { light: 4 }, { requestId: 'r', sessionId: 's1' });
    const there = made(2, A, { light: 4 }, { requestId: 'r', sessionId: 's2' });
    const arrived = await ended([here], 'r', 's1');
    expect(arrived?.now(island, foldInventory([here, there]), { light: 4 })).not.toBeNull();
    const after = foldInventory([here, spent(1, { light: 4 }), there]);
    expect(arrived?.now(island, after, { light: 4 })).toBeNull();
  });
});

describe('the reason a card gives', () => {
  const request = (id: string, reward: Recipe, more: Partial<PlannedRequest> = {}) =>
    ({
      id,
      residentId: id,
      workshopId: 'practice-pier',
      tasks: [],
      reward: { materials: reward },
      narration: 'req.help',
      vars: {},
      ...more,
    }) as PlannedRequest;
  const cue = (same = false): ActivityCue => ({ format: 'number-pad', same });
  const cuesOf = (requests: PlannedRequest[], twins: string[] = []) =>
    new Map(requests.map((r) => [r.id, cue(twins.includes(r.id))]));
  /** Short of light and planks; the stones are there. */
  const card = (): BuildCard | null => openPlan(family([made(0, A, { stone: 10, light: 3 })]));

  const light = request('a', { light: 4 });
  const planks = request('b', { plank: 4 });
  const stones = request('c', { stone: 4 });

  it("names the card's own product, on one card at most: the recommended one first", () => {
    const menu = [light, stones, planks];
    expect(reasonFor(card(), menu, cuesOf(menu), 0)).toEqual({
      requestId: 'a',
      line: 'req.lighthouse.light',
    });
    expect(reasonFor(card(), menu, cuesOf(menu), 2)).toEqual({
      requestId: 'b',
      line: 'req.lighthouse.plank',
    });
  });

  it('is on no card that makes what is there already, or something else', () => {
    const menu = [stones, request('d', { brick: 4 }), request('e', {})];
    expect(reasonFor(card(), menu, cuesOf(menu), 0)).toBeNull();
  });

  it('passes over a remediation: its words stay', () => {
    const menu = [{ ...light, narration: 'req.idea' } as PlannedRequest, planks];
    expect(reasonFor(card(), menu, cuesOf(menu), 0)?.requestId).toBe('b');
  });

  it('passes over two cards that are said to be the same, or gives none', () => {
    const twin = request('a2', { light: 4 });
    const menu = [light, twin, planks];
    expect(reasonFor(card(), menu, cuesOf(menu, ['a', 'a2']), 0)?.requestId).toBe('b');
    expect(reasonFor(card(), [light, twin], cuesOf([light, twin], ['a', 'a2']), 0)).toBeNull();
  });

  it("passes over a strand's check, which has no cue", () => {
    expect(reasonFor(card(), [light, planks], cuesOf([planks]), 0)?.requestId).toBe('b');
  });

  it('is never given when there is nothing to gather for', () => {
    const menu = [light, planks, stones];
    for (const more of [
      { island: initIsland(gameData) },
      { island: standing('ten-boat-dock', 'lighthouse') },
    ])
      expect(reasonFor(openPlan(family([], more)), menu, cuesOf(menu), 0)).toBeNull();
    const ready = openPlan(family([made(0, A, { stone: 10, light: 10, plank: 10 })]));
    expect(ready).not.toBeNull();
    expect(reasonFor(ready, menu, cuesOf(menu), 0)).toBeNull();
  });
});
