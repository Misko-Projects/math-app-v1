import type { PieceKind } from '@number-island/engine';
import { describe, expect, it } from 'vitest';
import {
  DISK_FLOOR,
  diskCandidates,
  planMat,
  type SideSizes,
  type SideSpec,
  U_FLOOR,
  unitCandidates,
} from './layout';
import {
  type ArrangeInput,
  arrange,
  type PlannedRoom,
  plannedRoom,
  RIGHT_ANSWER_PX,
  shapeSize,
} from './shapes';

type Counts = Record<PieceKind, number>;
const mat = (hundreds: number, tens: number, ones: number): Counts => ({
  thousands: 0,
  hundreds,
  tens,
  ones,
});
const HTO: PieceKind[] = ['hundreds', 'tens', 'ones'];

// The parts as the browser draws them (measured on the Practice Pier's play screen).
const sizes = (k: boolean, piles: number, goal: boolean, chips: number): SideSizes => ({
  pileW: k ? 100 : 80,
  tileH: Array.from({ length: piles }, () => (k ? 100 : 80)),
  goal: goal ? { w: 128, h: k ? 96 : 76, lgW: 170, lgH: k ? 96 : 91, compactW: 113 } : null,
  chips: Array.from({ length: chips }, () => ({ w: 128, compactW: 92, h: k ? 80 : 64 })),
  checkW: k ? 96 : 149,
  checkH: k ? 102 : 82,
});
const spec = (k: boolean, piles: number, goal: string | null, chips: number): SideSpec => ({
  k,
  piles: Array.from({ length: piles }, () => false),
  goal,
  exact: HTO.slice(0, chips) as SideSpec['exact'],
  height: 0,
  sizes: sizes(k, piles, goal !== null, chips),
});

/** The items of #331: what the side panel holds and the mats they lead through. */
const ITEMS = {
  // Make 100 from 8 tens and 2 ones, or from 1 and 3: blocks drawn to scale.
  'CPS.10.t1 82': {
    piles: 2,
    goal: null,
    chips: 0,
    path: [mat(0, 8, 2), mat(1, 0, 0), mat(0, 9, 10), mat(0, 10, 0)],
  },
  'CPS.10.t1 13': {
    piles: 2,
    goal: null,
    chips: 0,
    path: [mat(0, 1, 3), mat(1, 0, 0), mat(0, 9, 10), mat(0, 10, 0)],
  },
  // Disks: one size for the most of each kind the item needs.
  'PV.04.t1 800': { piles: 1, goal: '800', chips: 3, disks: mat(8, 10, 0) },
  'PV.14.t1 602': { piles: 3, goal: '602', chips: 0, disks: mat(6, 0, 2) },
  'PV.15.t1 999': { piles: 3, goal: '999', chips: 0, disks: mat(9, 9, 9) },
  'PV.16.t1 825': { piles: 1, goal: '825', chips: 3, disks: mat(8, 12, 5) },
  'PV.16.t1 192': { piles: 1, goal: '192', chips: 3, disks: mat(1, 19, 2) },
} as const;
type Item = (typeof ITEMS)[keyof typeof ITEMS];

/**
 * The widget's own numbers (BaseTenBuildWidget.tsx) in a room of `width` × `height` px, after a
 * smallest one of `smallest`.
 */
function input(
  item: Item,
  k: boolean,
  width: number,
  height: number,
  smallest: readonly [number, number] = [width, height],
): ArrangeInput {
  const disks = 'disks' in item;
  const min = k ? 80 : 64;
  const planned = (h: number) =>
    plannedRoom(null, { width, height: h }, true, false, k ? RIGHT_ANSWER_PX : 0).height - 4;
  return {
    mat: {
      units: disks ? diskCandidates() : unitCandidates(k),
      disks,
      width: width - 0.5,
      height: 0,
      gutter: min + 6,
      columnPad: 4,
      frame: 9,
      gap: 12,
      headerWidth: (kind) => Math.max(k ? 56 : 44 + 11 * kind.length, min + 12),
      ...('path' in item ? { path: item.path } : {}),
    },
    spec: spec(k, item.piles, item.goal, item.chips),
    min: k ? 150 : 156,
    height: planned(height),
    smallest: { width: smallest[0] - 0.5, height: planned(smallest[1]) },
    matMax: 662,
    chrome: k ? 84 : 66,
  };
}
const startOf = (item: Item): Counts => ('path' in item ? item.path[0] : item.disks);

// The widget's room on the play screen, in kindergarten (the smaller one) and grade 1.
const ROOMS = {
  '960 × 600': [858, 366],
  '1024 × 640': [922, 406],
  '1024 × 768': [922, 534],
  '1180 × 820': [1068, 586],
  '1280 × 800': [1146, 566],
  '800 × 1280': [698, 1046],
} as const;

describe('arrange: the pieces keep their floor in every room (#331)', () => {
  for (const [room, [width, height]] of Object.entries(ROOMS)) {
    for (const [name, item] of Object.entries(ITEMS)) {
      for (const k of [true, false]) {
        it(`${name} at ${room} (${k ? 'kindergarten' : 'grade 1'})`, () => {
          const i = input(item, k, width, height);
          const a = arrange(i, HTO, startOf(item));
          const floor = 'disks' in item ? DISK_FLOOR : U_FLOOR;
          const states: readonly Counts[] = 'path' in item ? item.path : [item.disks];
          const plans = states.map((of) => planMat(a.input, HTO, of).layout);
          for (const l of plans) {
            expect(l.overflow).toBe(false);
            expect(l.u).toBeGreaterThanOrEqual(floor);
          }
          // One size from the item's start to its answer, each fuse included.
          expect(new Set(plans.map((l) => l.u)).size).toBe(1);
          // The panel is in the room, and under the mat it leaves the mat its height.
          if (a.shape === null) return;
          const size = shapeSize(i.spec, a.shape);
          if (a.shape === 'below') {
            expect(size.w).toBeLessThanOrEqual(width);
            expect((a.matHeight ?? 0) + 12 + size.h).toBeLessThanOrEqual(i.height);
          } else {
            // The tray's head takes what is left, up to the usual one's height.
            expect(a.head).toBe(Math.min(60, 44 + i.height - size.h));
            expect(a.head).toBeGreaterThanOrEqual(44);
            expect((plans[0]?.matWidth ?? 0) + 12 + size.w).toBeLessThanOrEqual(width);
          }
        });
      }
    }
  }

  it('keeps the usual panel wherever it leaves the pieces room', () => {
    for (const item of Object.values(ITEMS)) {
      expect(arrange(input(item, true, 1146, 566), HTO, startOf(item)).shape).toBeNull();
      expect(arrange(input(item, false, 858, 358), HTO, startOf(item)).shape).toBeNull();
    }
  });

  it('a room that grew keeps the usual panel it had, and plans a shape again as a new item', () => {
    const grown = [
      ['960 × 600', '1024 × 640'],
      ['960 × 600', '1280 × 800'],
      ['1024 × 640', '1024 × 768'],
      ['1024 × 640', '1280 × 800'],
      ['1024 × 768', '1180 × 820'],
    ] as const;
    let kept = 0;
    let again = 0;
    for (const [name, item] of Object.entries(ITEMS)) {
      for (const k of [true, false]) {
        for (const [from, to] of grown) {
          const was = ROOMS[from];
          const is = ROOMS[to];
          const before = arrange(input(item, k, was[0], was[1]), HTO, startOf(item));
          const after = arrange(input(item, k, is[0], is[1], was), HTO, startOf(item));
          if (before.shape === null && !before.input.mat.bare) {
            expect(after.input.side, `${name} ${from}`).toEqual(before.input.side);
            kept += 1;
          } else {
            const fresh = arrange(input(item, k, is[0], is[1]), HTO, startOf(item));
            // As data: the header's width is a function.
            expect(JSON.stringify(after), `${name} ${from}`).toBe(JSON.stringify(fresh));
            again += 1;
          }
        }
      }
    }
    expect(kept).toBeGreaterThan(0);
    expect(again).toBeGreaterThan(0);
  });

  it('a mat filled past the item keeps the arrangement and still fits', () => {
    const item = ITEMS['CPS.10.t1 82'];
    const a = arrange(input(item, true, 858, 366), HTO, startOf(item));
    const u = planMat(a.input, HTO, startOf(item)).layout.u;
    for (const of of [mat(0, 8, 20), mat(0, 14, 9), mat(1, 12, 12)]) {
      const l = planMat(a.input, HTO, of).layout;
      expect(l.overflow).toBe(false);
      expect(l.u).toBeLessThanOrEqual(u);
    }
  });
});

describe('shapeSize', () => {
  it('draws plain piles at 80 px, and leaves a pile with a stock tag its size', () => {
    const plain = spec(true, 2, null, 0);
    expect(shapeSize(plain, 'stack')).toEqual({ w: 100, h: 44 + 2 * 80 + 12 + 12 + 14 + 102 });
    const tagged = { ...plain, piles: [true, false] };
    expect(shapeSize(tagged, 'stack')).toEqual({ w: 120, h: 44 + 2 * 100 + 12 + 12 + 14 + 102 });
  });

  it('measures each shape as the stylesheet lays it out', () => {
    const s = spec(true, 1, '825', 3);
    const ask = { two: 96 + 12 + 80, one: 96 + 3 * 92 };
    expect(shapeSize(s, 'rows')).toEqual({ w: 113 + 12 + 92, h: ask.two + 14 + 136 });
    expect(shapeSize(s, 'cols')).toEqual({ w: 128 + 14 + 100, h: ask.one + 14 + 102 });
    expect(shapeSize(s, 'below')).toEqual({ w: 4 * 128 + 3 * 12, h: 96 + 14 + 174 });
  });
});

describe('plannedRoom: an answer being judged changes no size (#331)', () => {
  type Phase = 'open' | 'locked' | 'right';
  /** The widget's room on the play screen: the right-answer screen has 6 px less. */
  const roomIn = ([w, h]: readonly [number, number], phase: Phase) => ({
    width: Math.min(1180, w) - 102,
    height: h - 234 - (phase === 'right' ? RIGHT_ANSWER_PX : 0),
  });
  type Step = readonly [readonly [number, number], Phase];
  /** Plays windows and phases in order; returns the plan after each. */
  const play = (steps: readonly Step[]) => {
    let open: PlannedRoom | null = null;
    return steps.map(([size, phase]) => {
      const room = roomIn(size, phase);
      const plan = plannedRoom(open, room, size[0] > size[1], phase !== 'open', RIGHT_ANSWER_PX);
      if (phase === 'open' || open === null) open = plan;
      return plan;
    });
  };
  const SIZES = [
    [960, 600],
    [960, 601],
    [960, 606],
    [960, 640],
    [1024, 640],
    [1360, 608],
    [1400, 608],
    [800, 1280],
  ] as const;

  it('a right answer keeps the plan when the window was not resized while the item was locked', () => {
    for (const a of SIZES) {
      for (const b of SIZES) {
        const [, open, locked, right] = play([
          [a, 'open'],
          [b, 'open'],
          [b, 'locked'],
          [b, 'right'],
        ]);
        expect(open).toEqual({
          ...roomIn(b, 'open'),
          height: b[1] - 240,
          landscape: b[0] > b[1],
        });
        expect([locked, right]).toEqual([open, open]);
      }
    }
  });
  it('an item that opens locked keeps its plan when the child can answer, and when the answer is right', () => {
    for (const a of SIZES) {
      const [first, ...rest] = play([
        [a, 'locked'],
        [a, 'open'],
        [a, 'locked'],
        [a, 'right'],
      ]);
      expect(rest).toEqual([first, first, first]);
    }
  });
  it('a window resized while the item is locked: the plan fits, and the reserve is not left twice', () => {
    for (const a of SIZES) {
      for (const b of SIZES) {
        for (const phase of ['locked', 'right'] as const) {
          const [before, , after] = play([
            [a, 'open'],
            [a, phase],
            [b, phase],
          ]);
          const room = roomIn(b, phase);
          const where = `${a} ${b} ${phase}`;
          expect(after?.width, where).toBe(room.width);
          expect(after?.height, where).toBeLessThanOrEqual(room.height);
          // The plan it had, or the whole room, which on the right-answer screen is a new item's.
          if (after !== before) expect(after?.height, where).toBe(room.height);
          if (after !== before && phase === 'right') expect(after).toEqual(play([[b, 'open']])[0]);
        }
      }
    }
  });
  it('once the child can answer, it is the plan of a new item, whatever came before', () => {
    for (const a of SIZES) {
      for (const b of SIZES) {
        const end = play([
          [a, 'open'],
          [a, 'locked'],
          [b, 'locked'],
          [b, 'open'],
        ]).at(-1);
        expect(end).toEqual(play([[b, 'open']])[0]);
      }
    }
  });
  it('the rooms a locked item had in between do not matter', () => {
    for (const a of SIZES) {
      for (const between of SIZES) {
        for (const b of SIZES) {
          for (const phase of ['locked', 'right'] as const) {
            const straight = play([
              [a, 'open'],
              [b, phase],
            ]).at(-1);
            const round = play([
              [a, 'open'],
              [a, 'locked'],
              [between, 'locked'],
              [b, phase],
            ]).at(-1);
            expect(round, `${a} ${between} ${b} ${phase}`).toEqual(straight);
          }
        }
      }
    }
  });
  it('a page that grows with its content has no height to keep free', () => {
    const room = { width: 858, height: Number.POSITIVE_INFINITY };
    const open = plannedRoom(null, room, true, false, RIGHT_ANSWER_PX);
    expect(open.height).toBe(Number.POSITIVE_INFINITY);
    expect(plannedRoom(open, room, true, true, RIGHT_ANSWER_PX)).toBe(open);
  });
  it('from grade 1 on the header does not grow: the whole room is planned for', () => {
    const room = { width: 858, height: 366 };
    expect(plannedRoom(null, room, true, false, 0).height).toBe(366);
  });
});
