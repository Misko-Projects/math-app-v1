import { ARRAY_SIDE_MAX, arrayAnswerMax } from '@number-island/engine';
import { describe, expect, it } from 'vitest';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import { buildRoom } from '../kit/twoStep';
import {
  type ArrayMode,
  type ArrayShape,
  askPlanFor,
  barReserve,
  boardCells,
  builds,
  chooseRoom,
  columnX,
  cornerPath,
  isPortrait,
  keptPlanRoom,
  MAX_PITCH,
  MIN_PITCH,
  picturePlan,
  plansFit,
  plansFor,
  portraitActionsWidth,
  portraitAskPlan,
  portraitWorkPlan,
  rememberRoom,
  SPLIT_SPACE,
  splitX,
  spriteBox,
  workPlan,
} from './layout';

/** The smallest widget area (906 × 373) inside its card: 3 px border and 24 px padding a side. */
const ROOM = { w: 852, h: 319 };
/** The tablet's widget area (1226 × 493) inside its card. */
const TABLET = { w: 1172, h: 439 };
/** The compact action button as measured (kit `useActionSize`: the 6 px ledge is included). */
const BUTTON = { 'g1-up': { w: 76, h: 82 }, k: { w: 96, h: 102 } } as const;
const AGES = ['g1-up', 'k'] as const;
const BUILD: ArrayMode[] = ['build-dims', 'build-total', 'new-way'];

describe('array-build layout in the smallest area (906 × 373)', () => {
  it('a cell of the smallest pitch holds a countable sprite', () => {
    expect(spriteBox(MIN_PITCH)).toBeGreaterThanOrEqual(26);
  });

  it('fits every board of the supported domain with its pad, at both sizes', () => {
    for (const ageMode of AGES) {
      const room = buildRoom(ROOM, BUTTON[ageMode]);
      for (const mode of BUILD) {
        for (let maxRows = 1; maxRows <= ARRAY_SIDE_MAX; maxRows += 1) {
          for (let maxCols = 1; maxCols <= ARRAY_SIDE_MAX; maxCols += 1) {
            const what = `${mode} ${maxRows} × ${maxCols} ${ageMode}`;
            const p = workPlan({ mode, maxRows, maxCols }, room, ageMode);
            expect(p.fits, what).toBe(true);
            expect(p.cell, what).toBeGreaterThanOrEqual(MIN_PITCH);
            // The board is one target for a finger.
            expect(Math.min(p.board.w, p.board.h), what).toBeGreaterThanOrEqual(
              MIN_TARGET_PX[ageMode],
            );
          }
        }
      }
    }
  });

  it('fits every array to split with its pad, at both sizes', () => {
    for (const ageMode of AGES) {
      const room = buildRoom(ROOM, BUTTON[ageMode]);
      for (let rows = 1; rows <= ARRAY_SIDE_MAX; rows += 1) {
        for (let cols = 2; cols <= ARRAY_SIDE_MAX; cols += 1) {
          const c: ArrayShape = { mode: 'split', maxRows: 10, maxCols: 10, rows, cols };
          expect(workPlan(c, room, ageMode).fits, `split ${rows} × ${cols} ${ageMode}`).toBe(true);
        }
      }
    }
  });

  it('the ask step shows every array beside every answer control, at both sizes', () => {
    for (const ageMode of AGES) {
      for (const mode of ['read', 'split'] as const) {
        for (let rows = 1; rows <= ARRAY_SIDE_MAX; rows += 1) {
          for (let cols = mode === 'split' ? 2 : 1; cols <= ARRAY_SIDE_MAX; cols += 1) {
            // The smallest and the largest board this array can sit on: both answer ranges.
            for (const board of [
              { maxRows: rows, maxCols: cols },
              { maxRows: ARRAY_SIDE_MAX, maxCols: ARRAY_SIDE_MAX },
            ]) {
              // The kit's number pad at kindergarten size does not fit this area (a known kit
              // limit); kindergarten sizes are checked where the tray or the stepper answers.
              if (ageMode === 'k' && arrayAnswerMax(board) > 20) continue;
              const c: ArrayShape = { mode, ...board, rows, cols };
              const what = `${mode} ${rows} × ${cols} of ${board.maxRows} × ${board.maxCols} ${ageMode}`;
              const plan = askPlanFor(c, arrayAnswerMax(board), ROOM, BUTTON[ageMode], ageMode);
              expect(plan.fits, what).toBe(true);
              expect(plan.picture, what).not.toBeNull();
              const pic = picturePlan(c, plan.picture as { w: number; h: number }, ageMode);
              expect(pic.fits, what).toBe(true);
              expect(pic.cell, what).toBeGreaterThanOrEqual(MIN_PITCH);
            }
          }
        }
      }
    }
  });

  it('uses the tablet room: a small array is drawn larger there', () => {
    const c: ArrayShape = { mode: 'build-dims', maxRows: 5, maxCols: 5 };
    const small = workPlan(c, buildRoom(ROOM, BUTTON['g1-up']), 'g1-up');
    const large = workPlan(c, buildRoom(TABLET, BUTTON['g1-up']), 'g1-up');
    expect(large.cell).toBeGreaterThan(small.cell);
    expect(large.fits).toBe(true);
  });

  it('says so when a board cannot fit (a room far too small)', () => {
    const p = workPlan({ mode: 'build-dims', maxRows: 10, maxCols: 10 }, { w: 300, h: 200 }, 'k');
    expect(p.fits).toBe(false);
    expect(p.cell).toBe(MIN_PITCH);
  });
});

/** The widget's room at 800 × 1280 as measured on the pier (#266), less the bar's reserve. */
const PORTRAIT = {
  'g1-up': { w: 698, h: 1038 - barReserve(true, true) },
  k: { w: 698, h: 1046 - barReserve(false, true) },
} as const;

describe('array-build layout in portrait (800 × 1280, #266)', () => {
  it('a room taller than wide is portrait; a host without a height is not', () => {
    expect(isPortrait({ width: 698, height: 1046 })).toBe(true);
    expect(isPortrait({ width: 1178, height: 566 })).toBe(false);
    expect(isPortrait({ width: 698, height: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isPortrait(null)).toBe(false);
  });

  it('every board of the supported domain fits in one column, its pitch from the board alone', () => {
    for (const ageMode of AGES) {
      for (const mode of BUILD) {
        for (let maxRows = 1; maxRows <= ARRAY_SIDE_MAX; maxRows += 1) {
          for (let maxCols = 1; maxCols <= ARRAY_SIDE_MAX; maxCols += 1) {
            const what = `${mode} ${maxRows} × ${maxCols} ${ageMode}`;
            const c: ArrayShape = { mode, maxRows, maxCols };
            const p = portraitWorkPlan(c, PORTRAIT[ageMode], BUTTON[ageMode], ageMode);
            expect(p.fits, what).toBe(true);
            expect(p.cell, what).toBeGreaterThanOrEqual(MIN_PITCH);
            expect(p.cell, what).toBeLessThanOrEqual(MAX_PITCH[ageMode]);
            expect(p.width, what).toBeLessThanOrEqual(PORTRAIT[ageMode].w);
            expect(p.height, what).toBeLessThanOrEqual(PORTRAIT[ageMode].h);
            // The rectangle built is not an input: the same board, any array asked, one pitch.
            const asked = portraitWorkPlan(
              { ...c, rows: 1, cols: 1 },
              PORTRAIT[ageMode],
              BUTTON[ageMode],
              ageMode,
            );
            expect(asked.cell, what).toBe(p.cell);
          }
        }
      }
    }
  });

  it('the fullest board (10 × 10) is drawn larger than beside its pad at 1280 × 800', () => {
    for (const ageMode of AGES) {
      const c: ArrayShape = { mode: 'build-dims', maxRows: 10, maxCols: 10 };
      const portrait = portraitWorkPlan(c, PORTRAIT[ageMode], BUTTON[ageMode], ageMode);
      const tablet = workPlan(c, buildRoom(TABLET, BUTTON[ageMode]), ageMode);
      expect(portrait.cell, ageMode).toBeGreaterThan(tablet.cell);
    }
  });

  it('the ask step shows every array over every answer control, Check on its own row', () => {
    for (const ageMode of AGES) {
      for (const mode of ['read', 'split'] as const) {
        for (let rows = 1; rows <= ARRAY_SIDE_MAX; rows += 1) {
          for (let cols = mode === 'split' ? 2 : 1; cols <= ARRAY_SIDE_MAX; cols += 1) {
            for (const board of [
              { maxRows: rows, maxCols: cols },
              { maxRows: ARRAY_SIDE_MAX, maxCols: ARRAY_SIDE_MAX },
            ]) {
              const c: ArrayShape = { mode, ...board, rows, cols };
              const what = `${mode} ${rows} × ${cols} of ${board.maxRows} × ${board.maxCols} ${ageMode}`;
              const max = arrayAnswerMax(board);
              const plan = portraitAskPlan(c, max, PORTRAIT[ageMode], BUTTON[ageMode], ageMode);
              expect(plan.fits, what).toBe(true);
              expect(plan.arrangement, what).toBe('stack');
              expect(plan.act, what).toBe('row');
              // The stepper is for short rooms; portrait has the height for keys.
              expect(plan.stepper, what).toBe(false);
              expect(plan.picture, what).not.toBeNull();
              const pic = picturePlan(c, plan.picture as { w: number; h: number }, ageMode);
              expect(pic.fits, what).toBe(true);
              expect(pic.cell, what).toBeGreaterThanOrEqual(MIN_PITCH);
            }
          }
        }
      }
    }
  });

  it("the actions row keeps Check centred: Back, Check and a free slot of Back's width", () => {
    const b = BUTTON['g1-up'];
    expect(portraitActionsWidth(b, 1)).toBe(b.w);
    expect(portraitActionsWidth(b, 2)).toBeGreaterThan(3 * b.w);
  });
});

describe('array-build: the reserve never costs a layout the room holds (#266 review)', () => {
  // MUL.07.t2's largest split, 9 × 9 on its 10 × 10 board, answered in kindergarten at 960 × 610:
  // the pier leaves the widget 858 × 376 on the answer step. Landscape now keeps no reserve, so the
  // rule is checked with kindergarten's 8 px (its portrait reserve), which this room cannot spare.
  const KEPT = 8;
  const split: ArrayShape = { mode: 'split', maxRows: 10, maxCols: 10, rows: 9, cols: 9 };
  const max = arrayAnswerMax({ maxRows: 10, maxCols: 10 });
  const k = BUTTON.k;
  const plans = (r: { w: number; h: number }) => ({
    plan: workPlan(split, buildRoom(r, k), 'k'),
    askPlan: askPlanFor(split, max, r, k, 'k'),
  });
  const fits = (r: { w: number; h: number }) => plansFit('split', plans(r));

  it('the measured room is planned when the kept one would leave no picture', () => {
    const room = { w: 858, h: 376 };
    const reserve = KEPT;
    expect(barReserve(false, true)).toBe(KEPT);
    expect(fits({ w: 858, h: 376 - reserve }), 'the kept room leaves no picture').toBe(false);
    const chosen = chooseRoom(null, room, reserve, fits);
    expect(chosen).toEqual(room);
    expect(plans(chosen).askPlan.picture).not.toBeNull();
    // Where the kept room fits, it is the plan, as before.
    const roomy = { w: 858, h: 460 };
    expect(chooseRoom(null, roomy, reserve, fits)).toEqual({ w: 858, h: 460 - reserve });
  });

  it('a room that holds nothing keeps the kept room (the fit check says so)', () => {
    const tiny = { w: 300, h: 200 };
    expect(chooseRoom(null, tiny, 8, fits)).toEqual({ w: 300, h: 192 });
  });

  it('plansFit asks for the board where the item builds and the picture where it asks', () => {
    const r = { w: 858, h: 460 };
    const p = plans(r);
    expect(plansFit('split', p)).toBe(true);
    const none = { ...p, askPlan: { ...p.askPlan, picture: null } };
    expect(plansFit('split', none)).toBe(false);
    expect(plansFit('build-dims', none)).toBe(true);
    expect(plansFit('read', none)).toBe(false);
    expect(plansFit('build-dims', { ...p, plan: { ...p.plan, fits: false } })).toBe(false);
  });
});

describe('array-build kept room (#266)', () => {
  const room = { w: 698, h: 1038 };
  const reserve = barReserve(true, true);

  it('plans for the room less the reserve, and keeps it while a hint or acceptance moves the bar', () => {
    const kept = keptPlanRoom(null, room, reserve);
    expect(kept).toEqual({ w: 698, h: 1038 - reserve });
    // A hint's longer line: the bar grows by up to the reserve.
    expect(keptPlanRoom(kept, { w: 698, h: 1038 - 31 }, reserve)).toBe(kept);
    // Acceptance after a two-line prompt: the bar is shorter than the prompt's.
    expect(keptPlanRoom(kept, { w: 698, h: 1038 + 24 }, reserve)).toBe(kept);
  });

  it('plans afresh for a new width, a room that no longer holds the plan, or one far taller', () => {
    const kept = keptPlanRoom(null, room, reserve);
    expect(keptPlanRoom(kept, { w: 1178, h: 558 }, reserve)).toEqual({ w: 1178, h: 558 - reserve });
    expect(keptPlanRoom(kept, { w: 698, h: kept.h - 1 }, reserve)).toEqual({
      w: 698,
      h: kept.h - 1 - reserve,
    });
    const tall = { w: 698, h: kept.h + 2 * reserve + 1 };
    expect(keptPlanRoom(kept, tall, reserve)).toEqual({ w: 698, h: tall.h - reserve });
  });

  it('a host without a height is planned as it is', () => {
    const open = { w: 698, h: Number.POSITIVE_INFINITY };
    expect(keptPlanRoom(null, open, reserve)).toBe(open);
  });

  it("kindergarten keeps less in hand: its bar only grows by acceptance's Next", () => {
    expect(barReserve(false, true)).toBeLessThan(barReserve(true, true));
    expect(barReserve(false, true)).toBeGreaterThanOrEqual(6);
  });

  it('landscape keeps nothing in hand: pictures as large and as centred as before #266', () => {
    expect(barReserve(true, false)).toBe(0);
    expect(barReserve(false, false)).toBe(0);
  });

  it('remembers the kept room of each width, so a turn and back finds the same plan', () => {
    const rooms = new Map<number, { w: number; h: number }>();
    const landscape = { w: 1178, h: 552 };
    rememberRoom(rooms, landscape);
    rememberRoom(rooms, { w: 698, h: 1002 });
    expect(rooms.get(1178)).toBe(landscape);
    for (let w = 1; w <= 10; w += 1) rememberRoom(rooms, { w, h: 100 });
    expect(rooms.size).toBe(4);
    expect(rooms.has(1178)).toBe(false);
  });
});

describe("array-build: the issue's sequence at plan level, within 12 px of each size (#266 review)", () => {
  /**
   * The widget's room at each viewport, as measured in the pier (its fit browser tests): 102 px
   * narrower than the screen, and 234 px (kindergarten) or 242 px (grade 1+) shorter; and the
   * action button its plan takes there (kit `useActionSize`, the 6 px ledge included).
   */
  const SIZES = [
    [960, 600],
    [1280, 800],
    [1440, 900],
    [800, 1280],
    [1024, 768],
  ] as const;
  const LESS = { k: { w: 102, h: 234 }, 'g1-up': { w: 102, h: 242 } } as const;
  const buttonAt = (ageMode: 'k' | 'g1-up', width: number) =>
    ageMode === 'k'
      ? { w: width <= 960 ? 96 : 114, h: 102 }
      : { w: width <= 960 ? 76 : 181, h: 82 };
  const READS = [
    [2, 2],
    [3, 4],
    [5, 9],
    [6, 6],
    [9, 9],
    [10, 10],
  ] as const;
  const SPLITS = [
    [3, 4],
    [5, 7],
    [9, 7],
    [9, 9],
  ] as const;
  const BOARDS = [
    [10, 10],
    [6, 6],
    [5, 10],
    [10, 5],
    [4, 5],
  ] as const;
  const SHAPES: ArrayShape[] = [
    ...BUILD.flatMap((mode) => BOARDS.map(([maxRows, maxCols]) => ({ mode, maxRows, maxCols }))),
    ...READS.map(([rows, cols]) => ({
      mode: 'read' as const,
      maxRows: 10,
      maxCols: 10,
      rows,
      cols,
    })),
    { mode: 'read', maxRows: 4, maxCols: 5, rows: 3, cols: 4 },
    ...SPLITS.map(([rows, cols]) => ({
      mode: 'split' as const,
      maxRows: 10,
      maxCols: 10,
      rows,
      cols,
    })),
  ];
  /** How much a hint's longer line grows the bar: only where the bubble shows words, in portrait. */
  const HINTS = [0, 6, 12, 18, 24, 25, 31, 32, 36];
  /** A state's board (the build step's plan) and the ask step's picture, as compared. */
  interface Planned {
    fits: boolean;
    cell: number;
    board: string;
    picture: string;
  }
  /** The plans depend only on the shape, the size, the button and the room planned for. */
  const planned = new Map<string, Planned>();

  /**
   * Plays the room's changes through the widget's own choice of room (`chooseRoom`, remembered per
   * width as the widget does) and returns each state's board and picture: the start, the states
   * that keep the room (a row away, columns, the miss), the longest hint, the rebuild under it, and
   * acceptance (kindergarten's bar 6 px taller for Next, the hint gone).
   */
  const play = (
    c: ArrayShape,
    ageMode: 'k' | 'g1-up',
    room: { w: number; h: number },
    button: { w: number; h: number },
    textLabels: boolean,
    hint: number,
  ) => {
    const portrait = isPortrait({ width: room.w, height: room.h });
    const reserve = barReserve(textLabels, portrait);
    const max = arrayAnswerMax(c);
    const rooms = new Map<number, { w: number; h: number }>();
    const plan = (x: { w: number; h: number }) => {
      const key = `${SHAPES.indexOf(c)} ${ageMode} ${portrait} ${button.w} ${button.h} ${x.w} ${x.h}`;
      let got = planned.get(key);
      if (!got) {
        const p = plansFor(c, max, x, button, ageMode, portrait);
        const pic = p.askPlan.picture ? picturePlan(c, p.askPlan.picture, ageMode) : null;
        got = {
          fits: plansFit(c.mode, p),
          cell: p.plan.cell,
          board: `${p.plan.board.w} × ${p.plan.board.h}`,
          picture: pic ? `${pic.cell} ${pic.board.w} × ${pic.board.h}` : 'none',
        };
        planned.set(key, got);
      }
      return got;
    };
    const at = (r: { w: number; h: number }) => {
      const kept = chooseRoom(rooms.get(r.w) ?? null, r, reserve, (x) => plan(x).fits);
      rememberRoom(rooms, kept);
      return plan(kept);
    };
    const start = at(room);
    const kept = at(room);
    const hinted = at({ w: room.w, h: room.h - hint });
    const rebuilt = at({ w: room.w, h: room.h - hint });
    const accepted = at({ w: room.w, h: room.h - (ageMode === 'k' ? 6 : 0) });
    return { portrait, start, steady: { kept, hinted, rebuilt }, accepted };
  };

  const same = (a: Planned, b: Planned) =>
    a.fits === b.fits && a.cell === b.cell && a.board === b.board && a.picture === b.picture;

  it.for(SIZES.flatMap(([vw, vh]) => AGES.map((ageMode) => [vw, vh, ageMode] as const)))(
    'at %i × %i in %s: every state keeps the board and the picture, except kindergarten landscape acceptance',
    ([vw, vh, ageMode]) => {
      const wrong: string[] = [];
      let replanned = 0;
      const base = { w: vw - LESS[ageMode].w, h: vh - LESS[ageMode].h };
      const button = buttonAt(ageMode, vw);
      for (let dw = -12; dw <= 12; dw += 1) {
        for (let dh = -12; dh <= 12; dh += 1) {
          const room = { w: base.w + dw, h: base.h + dh };
          const portrait = isPortrait({ width: room.w, height: room.h });
          for (const textLabels of [false, true]) {
            for (const hint of portrait && textLabels ? HINTS : [0]) {
              for (const c of SHAPES) {
                const r = play(c, ageMode, room, button, textLabels, hint);
                const what = `${c.mode} ${c.rows ?? c.maxRows} × ${c.cols ?? c.maxCols} at ${room.w} × ${room.h}${textLabels ? ' with words' : ''}, hint ${hint}`;
                for (const [name, s] of Object.entries(r.steady)) {
                  if (!same(s, r.start)) wrong.push(`${what}: ${name}`);
                }
                if (ageMode === 'k' && !portrait) {
                  // As on main: a fresh plan for the room the taller bar leaves. The board is
                  // never larger and loses at most the 6 px shared among its rows. A board to
                  // build keeps its fit; an answer step whose picture needed those 6 px loses it
                  // there, as on main (main's plan for the same rooms is the same).
                  const lost = r.start.cell - r.accepted.cell;
                  if (lost < 0 || lost > Math.ceil(6 / boardCells(c).rows)) {
                    wrong.push(`${what}: accepted pitch ${r.start.cell} to ${r.accepted.cell}`);
                  }
                  if (builds(c.mode) && r.start.fits && !r.accepted.fits) {
                    wrong.push(`${what}: accepted no longer fits`);
                  }
                  if (!same(r.accepted, r.start)) replanned += 1;
                } else if (!same(r.accepted, r.start)) {
                  wrong.push(`${what}: accepted`);
                }
              }
            }
          }
        }
      }
      expect(wrong.slice(0, 10), `${wrong.length} states changed`).toEqual([]);
      // The exception is met: kindergarten landscape acceptance does plan again in these rooms.
      if (ageMode === 'k' && vw > vh) expect(replanned).toBeGreaterThan(0);
    },
  );
});

describe('array-build geometry', () => {
  it('a split pulls the columns after it apart; the line stands in the gap', () => {
    expect(columnX(2, 40, null)).toBe(80);
    expect(columnX(1, 40, 2)).toBe(40);
    expect(columnX(2, 40, 2)).toBe(80 + SPLIT_SPACE);
    expect(splitX(2, 40)).toBe(80 + SPLIT_SPACE / 2);
  });

  it('the demo drags the rectangle out one cell at a time', () => {
    expect(cornerPath({ rows: 0, cols: 0 }, { rows: 2, cols: 3 })).toEqual([
      { rows: 1, cols: 1 },
      { rows: 2, cols: 2 },
      { rows: 2, cols: 3 },
    ]);
    expect(cornerPath({ rows: 3, cols: 3 }, { rows: 1, cols: 3 }).at(-1)).toEqual({
      rows: 1,
      cols: 3,
    });
  });
});
