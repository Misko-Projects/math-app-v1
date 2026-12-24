import { GROUP_CAPACITY, GROUPS_MAX, GROUPS_PILE_MAX, groupsPileMax } from '@number-island/engine';
import { describe, expect, it } from 'vitest';
import { zoneGrid } from '../kit/fives';
import { buildRoom } from '../kit/twoStep';
import {
  CHROME,
  centredIn,
  chromeAt,
  floorAt,
  groupsLayout,
  type LayoutInput,
  MIN_ITEM_PX,
  partsFor,
  zoneCell,
} from './layout';

/** The smallest widget area (906 × 373) inside its card: 3 px border and 24 px padding a side. */
const ROOM = { w: 852, h: 319 };
/** The compact action button as measured (kit `useActionSize`: the 6 px ledge is included). */
const BUTTON = { g1: { w: 76, h: 82 }, k: { w: 96, h: 102 } };

const build = (
  slots: number,
  source: LayoutInput['source'],
  pileMax: number,
  ageMode: 'k' | 'g1-up' = 'g1-up',
  addSlot = false,
): LayoutInput => {
  const room = buildRoom(ROOM, ageMode === 'k' ? BUTTON.k : BUTTON.g1);
  return {
    slots,
    addSlot,
    cap: GROUP_CAPACITY,
    mode: 'build',
    source,
    pileMax,
    width: room.w,
    height: room.h,
    maxItem: ageMode === 'k' ? 96 : 80,
    parts: partsFor(ageMode),
  };
};

describe('equal-groups build layout in the smallest area (906 × 373)', () => {
  it('fits every pile of the supported domain with every number of containers', () => {
    for (let slots = 1; slots <= GROUPS_MAX; slots += 1) {
      for (let pile = 1; pile <= groupsPileMax(slots); pile += 1) {
        const l = groupsLayout(build(slots, 'pile', pile));
        const what = `${slots} containers, a pile of ${pile}`;
        expect(l.fits, what).toBe(true);
        expect(l.s, what).toBeGreaterThanOrEqual(MIN_ITEM_PX);
      }
    }
  });

  it('fits the bucket with up to GROUPS_MAX containers, and the add slot', () => {
    for (let slots = 1; slots <= GROUPS_MAX; slots += 1) {
      expect(groupsLayout(build(slots, 'bucket', 0)).fits, `${slots} from the bucket`).toBe(true);
      const adding = groupsLayout(build(slots, 'pile', groupsPileMax(slots), 'g1-up', true));
      expect(adding.fits, `${slots} with the add slot`).toBe(true);
      // The add button (78 px with its ledge) has room in its slot.
      expect(Math.min(adding.box.w, adding.box.h)).toBeGreaterThanOrEqual(78 + 16);
    }
  });

  it('fits kindergarten content (up to 3 containers, 15 in the pile) at kindergarten sizes', () => {
    for (let slots = 1; slots <= 3; slots += 1) {
      expect(groupsLayout(build(slots, 'bucket', 0, 'k')).fits).toBe(true);
      expect(groupsLayout(build(slots, 'pile', 15, 'k')).fits).toBe(true);
    }
  });

  it('every touched part is a full target: the spot and the container (take-back handle)', () => {
    for (const ageMode of ['g1-up', 'k'] as const) {
      const target = partsFor(ageMode).target;
      const l = groupsLayout(build(2, 'bucket', 0, ageMode));
      expect(l.spot.h).toBeGreaterThanOrEqual(target);
      expect(l.spot.w).toBeGreaterThanOrEqual(target);
      expect(l.box.w).toBeGreaterThanOrEqual(target);
      expect(l.box.h).toBeGreaterThanOrEqual(target);
    }
    const crowded = groupsLayout(build(GROUPS_MAX, 'pile', 36));
    expect(crowded.box.w).toBeGreaterThanOrEqual(64);
    expect(crowded.box.h).toBeGreaterThanOrEqual(64);
  });

  it('draws every container for a full ten, in fives, whatever it holds', () => {
    const l = groupsLayout(build(3, 'pile', 12));
    expect(l.zone.cols * l.zone.rows).toBe(GROUP_CAPACITY);
    expect(Math.max(l.zone.cols, l.zone.rows)).toBe(5);
  });

  it('keeps the top line and the hand strip the same height, so the row stays centred', () => {
    const input = build(3, 'pile', 12);
    const l = groupsLayout(input);
    expect(l.top).toBe(input.parts.top);
    const groupsH = l.rows.length * l.box.h + (l.rows.length - 1) * 12;
    const row = l.flow === 'row' ? Math.max(l.supply.h, groupsH) : groupsH + 12 + l.supply.h;
    expect(l.height).toBe(row + 2 * l.top);
  });

  it('says so when nothing fits (a room too small for anything)', () => {
    const l = groupsLayout({ ...build(6, 'pile', 20), width: 300, height: 200 });
    expect(l.fits).toBe(false);
    expect(l.s).toBe(MIN_ITEM_PX);
  });
});

describe('equal-groups picture layout (the ask step, and a picture to read)', () => {
  it('fits up to GROUPS_MAX full containers beside a number pad (427 × 319)', () => {
    for (let slots = 1; slots <= GROUPS_MAX; slots += 1) {
      const l = groupsLayout({
        ...build(slots, null, 0),
        mode: 'picture',
        width: 427,
        height: 319,
      });
      expect(l.fits, `${slots} containers`).toBe(true);
      expect(l.supply.w).toBe(0);
      expect(l.top).toBe(0);
    }
  });
});

describe('container rim', () => {
  it('is the full rim from 48 px sprites up and never under 55 % of it', () => {
    expect(chromeAt(48)).toEqual(CHROME);
    expect(chromeAt(80)).toEqual(CHROME);
    expect(chromeAt(36)).toEqual({ x: 20, top: 23, bottom: 21 });
    expect(chromeAt(26)).toEqual({ x: 14, top: 17, bottom: 15 });
  });

  it('keeps its floor inside the rim, and its stitching off the sprites (drawn 1.105 cells wide)', () => {
    for (let s = MIN_ITEM_PX; s <= 96; s += 1) {
      const chrome = chromeAt(s);
      const { reach, stitch } = floorAt(chrome);
      expect(reach, `${s} px`).toBeLessThan(Math.min(chrome.x, chrome.top, chrome.bottom));
      expect(reach - stitch - 1, `${s} px`).toBeGreaterThan(0.0525 * s);
    }
  });
});

describe('a group in the middle of its container (a picture to read)', () => {
  it('centres every count, in rows and in columns of five', () => {
    const s = 40;
    for (const upright of [false, true]) {
      const zone = { ...zoneGrid(GROUP_CAPACITY, s, upright), upright };
      for (let n = 1; n <= GROUP_CAPACITY; n += 1) {
        const start = centredIn(zone, n, s);
        const cells = Array.from({ length: n }, (_, k) => zoneCell(k, s, upright));
        const right = start.x + Math.max(...cells.map((c) => c.x)) + s;
        const bottom = start.y + Math.max(...cells.map((c) => c.y)) + s;
        expect(start.x, `${n} across`).toBeCloseTo(zone.w - right);
        expect(start.y, `${n} down`).toBeCloseTo(zone.h - bottom);
        expect(Math.min(start.x, start.y)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
