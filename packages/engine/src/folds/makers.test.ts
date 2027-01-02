// Who made what a shared project is built from (#369; 02 §4.3 "Who made it").

import type { AnyEventEnvelope, Recipe } from '@number-island/shared';
import { inventoryStateSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { applyInventoryEvent, foldInventory, initInventory } from './inventory';
import { makersFor, unitsLeft } from './makers';
import { sortEvents } from './order';

const A = '019a0000-0000-7000-8000-00000000c001';
const B = '019a0000-0000-7000-8000-00000000c002';
const T0 = Date.UTC(2026, 10, 2, 16);

let count = 0;
function ev(type: string, payload: unknown, at: number, childId: string | null) {
  count += 1;
  return {
    id: `019a0000-0000-7000-8000-${count.toString(16).padStart(12, '0')}`,
    familyId: '019a0000-0000-7000-8000-00000000f001',
    childId,
    deviceId: '019a0000-0000-7000-8000-00000000d001',
    ts: T0 + at,
    type,
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
}
const made = (
  at: number,
  childId: string | null,
  materials: Recipe,
  requestId: string | null = null,
  sessionId: string | null = 's0',
) => ev('material.produced', { sessionId, requestId, workshopId: null, materials }, at, childId);
const played = (requestId: string, sessionId = 's0') => ({ sessionId, requestId });
const spent = (at: number, childId: string | null, materials: Recipe, kind: string, ref: string) =>
  ev('material.spent', { materials, purpose: { kind, ref } }, at, childId);
const project = (at: number, childId: string | null, materials: Recipe, ref = 'lighthouse') =>
  spent(at, childId, materials, 'project', ref);

interface Case {
  name: string;
  events: AnyEventEnvelope[];
  /** Who the built Lighthouse names. */
  built: string[] | undefined;
  /** Who it would name if 4 stones and 4 lights were spent on it now. */
  now?: string[];
  stock?: Recipe;
}

const cases: Case[] = [
  {
    name: 'the makers, not the child who placed it',
    events: [
      made(0, A, { stone: 4, light: 4 }),
      made(1, B, { light: 4 }),
      project(2, B, { stone: 4, light: 4 }),
    ],
    built: [A],
    now: [B],
    stock: { stone: 0, light: 4 },
  },
  {
    name: 'one unit counts as much as many, and each child is named once',
    events: [
      made(0, A, { stone: 9 }),
      made(1, B, { stone: 1 }),
      made(2, A, { light: 2 }),
      made(3, B, { light: 2 }),
      project(4, A, { stone: 10, light: 4 }),
    ],
    built: [A, B],
  },
  {
    name: 'the oldest units go first: what was spent elsewhere names nobody here',
    events: [
      made(0, A, { stone: 4 }),
      made(1, B, { stone: 4 }),
      spent(2, B, { stone: 4 }, 'build', 'shell-cottage'),
    ],
    built: undefined,
    now: [B],
  },
  {
    name: 'a cost that ends within one delivery leaves the rest to its maker',
    events: [made(0, A, { stone: 6 }), made(1, B, { stone: 6 }), project(2, A, { stone: 4 })],
    built: [A],
    now: [A, B],
  },
  {
    name: 'units made for nobody name nobody',
    events: [
      made(0, null, { stone: 4 }),
      made(1, B, { light: 1 }),
      project(2, A, { stone: 4, light: 1 }),
    ],
    built: [B],
  },
  {
    name: 'only units made for nobody: an empty list',
    events: [made(0, null, { stone: 4 }), project(2, A, { stone: 4 })],
    built: [],
  },
  {
    name: 'a cost larger than the stock names who made what there was',
    events: [made(0, A, { stone: 2 }), project(1, B, { stone: 4, light: 4 })],
    built: [A],
    now: [],
    stock: { stone: 0, light: 0 },
  },
  {
    name: 'two tablets spend the same stones while apart: the second finds none',
    events: [
      made(0, A, { stone: 4 }),
      spent(1, B, { stone: 4 }, 'upgrade', 'road-crew'),
      project(2, A, { stone: 4 }),
    ],
    built: [],
    stock: { stone: 0 },
  },
  {
    name: 'what is made after a cost that found nothing is not charged for it',
    events: [project(0, A, { stone: 4 }), made(1, B, { stone: 4 })],
    built: [],
    now: [B],
    stock: { stone: 4 },
  },
  {
    name: 'a later level names nobody new',
    events: [
      made(0, A, { stone: 4 }),
      project(1, A, { stone: 4 }),
      made(2, B, { stone: 4 }),
      project(3, A, { stone: 4 }),
    ],
    built: [A],
  },
  {
    name: 'an id is one child however it is spelled',
    events: [
      made(0, A, { stone: 2 }),
      made(1, A.toUpperCase(), { stone: 2 }),
      project(2, B, { stone: 4 }),
    ],
    built: [A],
  },
  {
    name: 'a deleted child is no longer named, built or not; the stock stays',
    events: [
      made(0, A, { stone: 8 }),
      made(1, B, { light: 8 }),
      project(2, B, { stone: 4, light: 4 }),
      ev('child.deleted', { childId: A.toUpperCase() }, 3, null),
    ],
    built: [B],
    now: [B],
    stock: { stone: 4, light: 4 },
  },
  {
    name: 'another project has its own makers',
    events: [
      made(0, A, { stone: 4 }),
      project(1, A, { stone: 4 }, 'east-bridge'),
      made(2, B, { stone: 4 }),
      project(3, B, { stone: 4 }),
    ],
    built: [B],
  },
];

describe('who made what a project is built from', () => {
  it.each(cases)('$name', ({ events, built, now, stock }) => {
    const s = foldInventory(events);
    expect(s.projectMakers.lighthouse).toEqual(built);
    if (now) expect(makersFor(s, { stone: 4, light: 4 })).toEqual(now);
    if (stock) expect(s.materials).toEqual(stock);
    expect(inventoryStateSchema.safeParse(s).success).toBe(true);
    // In any arrival order, and event by event.
    expect(foldInventory([...events].reverse())).toEqual(s);
    expect(sortEvents(events).reduce(applyInventoryEvent, initInventory())).toEqual(s);
  });

  it('knows how much of what a request made is still there: the oldest units go first', () => {
    const log = [
      made(0, A, { light: 4 }, 'r1'),
      spent(1, B, { light: 4 }, 'upgrade', 'shell-cottage'),
      made(2, A, { light: 4 }, 'r2'),
      made(3, A, { light: 3 }, 'r3'),
      spent(4, B, { light: 5 }, 'upgrade', 'shell-cottage'),
      made(5, B, { light: 6 }),
    ];
    const left = (n: number) => {
      const s = foldInventory(log.slice(0, n));
      return ['r1', 'r2', 'r3'].map((id) => unitsLeft(s, [played(id)], 'light'));
    };
    expect([1, 2, 3, 4, 5, 6].map(left)).toEqual([
      [4, 0, 0],
      [0, 0, 0],
      [0, 4, 0],
      [0, 4, 3],
      [0, 0, 2],
      [0, 0, 2],
    ]);
    const s = foldInventory(log.slice(0, 4));
    expect(unitsLeft(s, [played('r2'), played('r3')], 'light')).toBe(7);
    expect(unitsLeft(initInventory(), [played('r1')], 'light')).toBe(0);
    // A deleted child's units are nobody's, and still that request's.
    const gone = applyInventoryEvent(s, ev('child.deleted', { childId: A }, 9, null));
    expect(unitsLeft(gone, [played('r2')], 'light')).toBe(4);
  });

  it('knows two plays of one request id by their sessions', () => {
    // Two tablets planned for the same child at the same moment.
    const s = foldInventory([
      made(0, A, { light: 4 }, 'r1', 's1'),
      spent(1, B, { light: 3 }, 'upgrade', 'shell-cottage'),
      made(2, A, { light: 2 }, 'r1', 's2'),
    ]);
    expect(unitsLeft(s, [played('r1', 's1')], 'light')).toBe(1);
    expect(unitsLeft(s, [played('r1', 's2')], 'light')).toBe(2);
  });

  it('names the same children before it is paid as right after', () => {
    const cost = { stone: 4, light: 4 };
    for (const { events } of cases) {
      const s = foldInventory(events);
      const after = applyInventoryEvent(s, project(9, null, cost, 'festival-stage'));
      expect(makersFor(s, cost)).toEqual(after.projectMakers['festival-stage']);
    }
  });
});
