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
  type Planned,
  plannedHeight,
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
    plannedHeight(null, h, { width, height: h }, false, k ? RIGHT_ANSWER_PX : 0).height - 4;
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

describe('plannedHeight: an answer being judged changes no size (#331)', () => {
  /**
   * Plays window heights, in order, as the play screen gives the widget its room: 234 px less, and
   * 6 more on the right-answer screen. Returns the height planned for after each.
   */
  type Phase = 'open' | 'locked' | 'right';
  const play = (steps: readonly (readonly [number, Phase])[]) => {
    let last: Planned | null = null;
    return steps.map(([h, phase]) => {
      const room = h - 234 - (phase === 'right' ? RIGHT_ANSWER_PX : 0);
      const window = { width: 960, height: h };
      last = plannedHeight(last, room, window, phase !== 'open', RIGHT_ANSWER_PX);
      return last.height;
    });
  };
  /** The height a new item plans for in a window this tall. */
  const fresh = (h: number) => h - 234 - RIGHT_ANSWER_PX;

  it('a right answer, with its taller header', () => {
    expect(
      play([
        [600, 'open'],
        [600, 'locked'],
        [600, 'right'],
      ]),
    ).toEqual([360, 360, 360]);
  });
  it('a room measured again in parts, or as it was, while the header grows', () => {
    const window = { width: 960, height: 600 };
    const at = (last: Planned | null, room: number, locked = true) =>
      plannedHeight(last, room, window, locked, RIGHT_ANSWER_PX);
    const half = at(at(at(null, 366, false), 366), 363);
    expect([half.height, half.taken]).toEqual([360, 3]);
    const grown = at(at(half, 360), 360);
    expect([grown.height, grown.taken]).toEqual([360, 6]);
    // Unlocked before the header is low again: the room comes back a moment later.
    const open = at(grown, 360, false);
    expect([open.height, at(open, 366, false).height, at(open, 366, false).taken]).toEqual([
      360, 360, 0,
    ]);
    // A host that gives more room back, or takes more than the header's 6 px.
    expect(at(grown, 366).height).toBe(360);
    expect(at(grown, 340).height).toBe(340);
  });
  it('the prompt or a hint picture locks the item, then lets it go', () => {
    expect(
      play([
        [600, 'locked'],
        [600, 'open'],
        [600, 'locked'],
        [600, 'open'],
      ]),
    ).toEqual([360, 360, 360, 360]);
  });
  it('a window resized on the right-answer screen leaves the header its room once', () => {
    expect(
      play([
        [640, 'open'],
        [640, 'right'],
        [616, 'right'],
        [640, 'right'],
        [1280, 'right'],
      ]),
    ).toEqual([400, 400, 376, 400, 1040]);
  });
  it('whatever came before, in every phase, it is the height a new item would have', () => {
    const windows = [600, 601, 606, 616, 640, 1280];
    const phases: Phase[] = ['open', 'locked', 'right'];
    for (const a of windows) {
      for (const b of windows) {
        for (const c of windows) {
          for (const first of ['open', 'locked'] as const) {
            for (const last of phases) {
              const end = play([
                [a, first],
                [b, first],
                [b, last],
                [c, last],
              ]);
              expect(end, `${a} ${b} ${c} ${first} ${last}`).toEqual([a, b, b, c].map(fresh));
            }
          }
        }
      }
    }
  });
  it('a host that grows with its content, or a widget without the taller header', () => {
    const window = { width: 960, height: 600 };
    const endless = plannedHeight(null, Number.POSITIVE_INFINITY, window, true, RIGHT_ANSWER_PX);
    expect(endless.height).toBe(Number.POSITIVE_INFINITY);
    expect(plannedHeight(endless, 366, window, true, RIGHT_ANSWER_PX).height).toBe(360);
    expect(plannedHeight(null, 366, window, true, 0).height).toBe(366);
  });
});
