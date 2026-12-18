// Portrait's plans hold in every state the item's own moves reach (#263, review round 10). A
// child may join the tray's tens before its ones, take the tens before the ones, split early or
// group late. Wherever the trade row is considered, and in every plan portrait uses at 800 × 1280
// (the one column with the row or the strips, and the two steps), the unit chosen for the item
// (itemFit over itemStates) must be the unit the mat is drawn at in each of those states (planMat,
// as the widget plans it). The states come from a breadth-first walk over the widget's legal
// moves, written independently of itemStates. Landscape keeps the expected path (pathStates), as
// before #263; its limit is stated in the pull request.
import { DISK_COLUMN_MAX } from '@number-island/engine';
import type { WidgetConfigOf } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  type AgeMode,
  answerCardH,
  answerPlaces,
  chooseStepsLayout,
  chooseTradeRow,
  growCaps,
  itemFit,
  itemStates,
  type MatState,
  pathStates,
  planCaps,
  planMat,
  planPortraitSteps,
  planSteps,
  portraitLayout,
  STEPS_GAIN,
  stateCaps,
  stepsCaps,
  stepsHold,
  unitRange,
  workCardSize,
} from './layout';

type Config = WidgetConfigOf<'base-ten-trade'>;
type Hto = { hundreds: number; tens: number; ones: number };
const COLS = ['hundreds', 'tens', 'ones'] as const;
type Col = (typeof COLS)[number];
const AGES: readonly AgeMode[] = ['k', 'g1-up'];

const hto = (v: number): Hto => ({
  hundreds: Math.floor(v / 100),
  tens: Math.floor(v / 10) % 10,
  ones: v % 10,
});
const compute = (a: number, op: '+' | '-', b: number): Config => ({
  format: 'base-ten-trade',
  start: hto(a),
  operation: { op, operand: hto(b) },
  goal: 'compute',
  showAlgorithm: true,
  thenAsk: true,
});
const regroup = (start: Hto, target: Hto): Config =>
  ({
    format: 'base-ten-trade',
    start,
    regroupTarget: target,
    goal: 'regroup-to',
    showAlgorithm: false,
    thenAsk: false,
  }) as Config;

const ITEMS: readonly Config[] = [
  ...(
    [
      [48, 7],
      [57, 38],
      [95, 87],
      [99, 99],
      [146, 78],
      [191, 99],
      [199, 99],
      [289, 199],
      [599, 299],
      [699, 299],
      [789, 199],
      [791, 199],
      [897, 89],
    ] as const
  ).map(([a, b]) => compute(a, '+', b)),
  ...(
    [
      [81, 47],
      [92, 9],
      [100, 9],
      [301, 47],
      [412, 187],
      [503, 268],
      [700, 199],
      [900, 399],
      [999, 99],
    ] as const
  ).map(([a, b]) => compute(a, '-', b)),
  regroup({ hundreds: 2, tens: 4, ones: 5 }, { hundreds: 2, tens: 3, ones: 15 }),
  regroup({ hundreds: 2, tens: 4, ones: 5 }, { hundreds: 1, tens: 14, ones: 5 }),
  regroup({ hundreds: 0, tens: 9, ones: 9 }, { hundreds: 0, tens: 0, ones: 99 }),
  regroup({ hundreds: 0, tens: 5, ones: 6 }, { hundreds: 0, tens: 4, ones: 16 }),
];

interface S {
  mat: Hto;
  pending: Hto;
  taken: Hto;
}
const key = (s: S) =>
  [s.mat, s.pending, s.taken].map((h) => `${h.hundreds},${h.tens},${h.ones}`).join('|');
const name = (c: Config) =>
  c.goal === 'regroup-to'
    ? `regroup ${key({ mat: c.start, pending: c.regroupTarget as Hto, taken: hto(0) })}`
    : `${JSON.stringify(c.start)} ${c.operation?.op} ${JSON.stringify(c.operation?.operand)}`;

/**
 * Breadth-first over the widget's moves for this item: a tray group joins (a column of disks
 * takes at most DISK_COLUMN_MAX), ten group into one, one splits into ten (a column of disks
 * stays within DISK_COLUMN_MAX), a piece is taken or put back. Bounded to the item's own moves:
 * no column takes more than the operand asks, a split only when a take still needs it, and a
 * regroup's columns within its start's and target's counts.
 */
function reach(c: Config): S[] {
  const disks = planCaps(c).disks === true;
  const op = c.goal === 'compute' ? c.operation : undefined;
  const t = c.regroupTarget ?? c.start;
  const cap: Hto =
    c.goal === 'regroup-to'
      ? {
          hundreds: Math.max(c.start.hundreds, t.hundreds),
          tens: Math.max(c.start.tens, t.tens),
          ones: Math.max(c.start.ones, t.ones),
        }
      : { hundreds: 99, tens: 999, ones: 999 };
  const fits = (k: Col, n: number) => (!disks || n <= DISK_COLUMN_MAX) && n <= cap[k];
  const start: S = {
    mat: { ...c.start },
    pending: op?.op === '+' ? { ...op.operand } : hto(0),
    taken: hto(0),
  };
  const seen = new Map([[key(start), start]]);
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const s = queue[q] as S;
    const left = (k: Col) => (op?.op === '-' ? op.operand[k] - s.taken[k] : 0);
    const out: S[] = [];
    const move = (mat: Partial<Hto>, pending?: Partial<Hto>, taken?: Partial<Hto>) =>
      out.push({
        mat: { ...s.mat, ...mat },
        pending: { ...s.pending, ...pending },
        taken: { ...s.taken, ...taken },
      });
    for (let i = 0; i < 2; i++) {
      const big = COLS[i] as Col;
      const small = COLS[i + 1] as Col;
      if (s.mat[small] >= 10 && fits(big, s.mat[big] + 1))
        move({ [small]: s.mat[small] - 10, [big]: s.mat[big] + 1 });
      const wanted =
        c.goal === 'regroup-to' ||
        s.mat[small] < left(small) ||
        (small === 'tens' && s.mat.tens === 0 && s.mat.ones < left('ones'));
      if (wanted && s.mat[big] >= 1 && fits(small, s.mat[small] + 10))
        move({ [big]: s.mat[big] - 1, [small]: s.mat[small] + 10 });
    }
    for (const k of COLS) {
      if (s.pending[k] > 0 && fits(k, s.mat[k] + s.pending[k]))
        move({ [k]: s.mat[k] + s.pending[k] }, { [k]: 0 });
      if (s.mat[k] > 0 && left(k) > 0) move({ [k]: s.mat[k] - 1 }, {}, { [k]: s.taken[k] + 1 });
      if (s.taken[k] > 0 && fits(k, s.mat[k] + 1))
        move({ [k]: s.mat[k] + 1 }, {}, { [k]: s.taken[k] - 1 });
    }
    for (const n of out) {
      if (!seen.has(key(n))) {
        seen.set(key(n), n);
        queue.push(n);
      }
    }
  }
  return queue;
}

/**
 * The unit the widget draws state `s` at, given the item's unit (BaseTenTradeWidget's caps; in
 * the steps, the steps' columns without the tray or the take-away box).
 */
function drawnUnit(
  c: Config,
  s: S,
  o: { age: AgeMode; width: number; height: number; unit: number; tradeRow: boolean },
  steps = false,
): number {
  const base = planCaps(c);
  const op = c.goal === 'compute' ? c.operation?.op : undefined;
  const trayEmpty = !COLS.some((k) => s.pending[k] > 0);
  const grown = growCaps(base, s.mat, s.taken);
  const planned = trayEmpty && grown.tray ? { ...grown, tray: null } : grown;
  const now = stateCaps(
    base,
    s.mat,
    trayEmpty || op !== '+' ? null : s.pending,
    op === '-' ? s.taken : null,
  );
  const caps = [planned, now];
  if (!steps) return planMat({ ...o, caps }).u;
  const { columns } = stepsCaps(base);
  return planMat({ ...o, caps: caps.map((x) => ({ ...x, columns, tray: null, taken: null })) }).u;
}

/** The widget's room at 800 × 1280: content 690 px wide, 1046 px tall in K, 1014 in grade 1. */
const PORTRAIT_W = 690;
const PORTRAIT_BUDGET: Record<AgeMode, number> = { k: 1046, 'g1-up': 1014 };

/** A portrait arrangement: where the mat is planned and at which unit. */
interface Arrangement {
  how: 'column' | 'steps';
  tradeRow: boolean;
  unit: number;
  width: number;
  height: number;
  steps: boolean;
}

/**
 * The arrangements the widget offers at 800 × 1280 (BaseTenTradeWidget's portrait branch), each
 * planned over itemStates: the one column with the row and with the strips, when its unit holds
 * the floor; the two steps with the row and with the strips (a pad, or disks), when they fit and
 * hold every piece. `chosen` is the one the widget takes: the column by chooseTradeRow, else the
 * steps the same way.
 */
function portraitArrangements(c: Config, age: AgeMode) {
  const base = planCaps(c);
  const floor = unitRange(base.disks).floor;
  const path = itemStates(c);
  const places = answerPlaces(c);
  const card = c.showAlgorithm ? workCardSize(places, age) : { w: 330, h: answerCardH(age) };
  const pp = portraitLayout({ age, contentW: PORTRAIT_W, budget: PORTRAIT_BUDGET[age], card });
  const column = (tradeRow: boolean): Arrangement | null => {
    if (!pp.fits) return null;
    const f = itemFit({ age, width: PORTRAIT_W, height: pp.spaceH, base, path, tradeRow });
    if (!f.fits || f.unit < floor) return null;
    return {
      how: 'column',
      tradeRow,
      unit: f.unit,
      width: PORTRAIT_W,
      height: pp.spaceH,
      steps: false,
    };
  };
  const parts = { bare: { w: 260, h: answerCardH(age) }, card, button: age === 'k' ? 96 : 76 };
  const all = { ...c.start };
  if (c.operation?.op === '+') for (const k of COLS) all[k] += c.operation.operand[k];
  const steps = (tradeRow: boolean): Arrangement | null => {
    if (c.showAlgorithm && !base.disks) return null;
    const height = PORTRAIT_BUDGET[age] - 12;
    const p = planPortraitSteps({ age, width: PORTRAIT_W, height, base, path, parts, tradeRow });
    if (!p.fits || !stepsHold({ age, plan: p, base, all })) return null;
    return { how: 'steps', tradeRow, unit: p.unit, width: p.matW, height: p.matH, steps: true };
  };
  const offered = [column(true), column(false), steps(true), steps(false)];
  const pick = (row: Arrangement | null, strips: Arrangement | null) => {
    const tradeRow = chooseTradeRow(row, strips);
    return tradeRow === null ? null : tradeRow ? row : strips;
  };
  const chosen =
    pick(offered[0] ?? null, offered[1] ?? null) ?? pick(offered[2] ?? null, offered[3] ?? null);
  return { offered: offered.filter((x): x is Arrangement => x !== null), chosen };
}

const WIDTHS = [500, 600, 690, 760, 900, 1000];
const HEIGHTS = [300, 380, 425, 480, 560, 640, 746, 900];
/** Each width's sweep checks at least this many (item, room) pairs where the row holds the floor. */
const MIN_HELD = 15;

describe('the item’s scale holds in every state its own moves reach', () => {
  const walked = new Map(ITEMS.map((c) => [c, reach(c)]));

  it('itemStates is a few of those states, the start first, and only states the moves reach', () => {
    for (const c of ITEMS) {
      const states = itemStates(c);
      const all = new Set((walked.get(c) as S[]).map(key));
      expect(states.length, name(c)).toBeLessThanOrEqual(500);
      expect(states[0]?.mat, name(c)).toEqual(c.start);
      for (const s of states) {
        const k = key({
          mat: s.mat,
          pending: s.pending ?? hto(0),
          taken: s.taken ?? hto(0),
        });
        expect(all.has(k), `${name(c)}: ${k}`).toBe(true);
      }
      // And every one of them (review round 14): the plans are checked against the walk's states,
      // so itemStates holds exactly those, none missing.
      expect(
        new Set(
          states.map((s) =>
            key({ mat: s.mat, pending: s.pending ?? hto(0), taken: s.taken ?? hto(0) }),
          ),
        ),
        name(c),
      ).toEqual(all);
    }
  });

  // Review round 11: itemStates used to drop, within each tray, any state another one covered in
  // every count of the mat and the nest. With the same tray the mat and the nest always hold the
  // same value, so nothing was ever dropped; the pass is gone. This is that pass, kept here to show
  // it would return the same states.
  const full = (s: ReturnType<typeof itemStates>[number]): S => ({
    mat: s.mat,
    pending: s.pending ?? hto(0),
    taken: s.taken ?? hto(0),
  });
  const oldPass = (states: S[]): S[] => {
    const counts = (s: S) => [
      s.mat.hundreds,
      s.mat.tens,
      s.mat.ones,
      s.taken.hundreds,
      s.taken.tens,
      s.taken.ones,
    ];
    const covers = (a: number[], b: number[]) => a.every((x, i) => x >= (b[i] as number));
    const total = (s: S) => counts(s).reduce((a, b) => a + b, 0);
    const groups = new Map<string, S[]>();
    for (const s of states.slice(1)) {
      const g = key({ mat: hto(0), pending: s.pending, taken: hto(0) });
      groups.set(g, [...(groups.get(g) ?? []), s]);
    }
    const kept = states.slice(0, 1);
    for (const group of groups.values()) {
      const front: number[][] = [];
      for (const s of [...group].sort((a, b) => total(b) - total(a))) {
        const v = counts(s);
        if (front.some((f) => covers(f, v))) continue;
        front.push(v);
        kept.push(s);
      }
    }
    return kept;
  };

  // The order only speeds itemFit up (a too-large unit fails on the first states); every use
  // reads the start or checks all of them.
  const pieces = (s: S) =>
    s.mat.hundreds + s.mat.tens + s.mat.ones + s.taken.hundreds + s.taken.tens + s.taken.ones;

  it('itemStates lists every state once, the most pieces first after the start, and the removed covering pass would drop none of them', () => {
    for (const c of ITEMS) {
      const states = itemStates(c).map(full);
      const keys = states.map(key);
      expect(new Set(keys).size, name(c)).toBe(keys.length);
      const counts = states.slice(1).map(pieces);
      expect(counts, name(c)).toEqual([...counts].sort((a, b) => b - a));
      expect(new Set(oldPass(states).map(key)), name(c)).toEqual(new Set(keys));
    }
  });

  it('the largest item, 998 − 899, lists 3,330 states, none of which the removed pass would drop', () => {
    const states = itemStates(compute(998, '-', 899)).map(full);
    expect(states).toHaveLength(3330);
    expect(new Set(states.map(key)).size).toBe(3330);
    expect(oldPass(states)).toHaveLength(3330);
  });

  // Each item's states and plan, built once: neither depends on the room.
  const planned = new Map(
    ITEMS.map((c) => {
      const base = planCaps(c);
      return [c, { base, path: itemStates(c), floor: unitRange(base.disks).floor }];
    }),
  );
  // One test a width and mode, so each stays well inside the default timeout on CI.
  for (const age of AGES) {
    for (const width of WIDTHS) {
      it(`${age}, the trade row: ${width} px wide, every height from 300 to 900`, () => {
        const misses: string[] = [];
        let held = 0;
        for (const height of HEIGHTS) {
          for (const c of ITEMS) {
            const { base, path, floor } = planned.get(c) as NonNullable<
              ReturnType<typeof planned.get>
            >;
            const fit = itemFit({ age, width, height, base, path, tradeRow: true });
            // The row is considered only when its unit is at or above the floor.
            if (!fit.fits || fit.unit < floor) continue;
            held++;
            for (const s of walked.get(c) as S[]) {
              const u = drawnUnit(c, s, { age, width, height, unit: fit.unit, tradeRow: true });
              if (u !== fit.unit)
                misses.push(`${name(c)} ${width}×${height}: ${fit.unit} → ${u} at ${key(s)}`);
            }
          }
        }
        expect(misses).toEqual([]);
        expect(held).toBeGreaterThanOrEqual(MIN_HELD);
      });
    }
  }

  // One test a mode and answer form, so each stays well inside the default timeout on CI.
  const computes = ITEMS.filter((c) => c.goal === 'compute');
  const offeredAt = new Map<string, ReturnType<typeof portraitArrangements>>();
  const arrangementsOf = (c: Config, age: AgeMode) => {
    const k = `${age} ${c.showAlgorithm} ${name(c)}`;
    if (!offeredAt.has(k)) offeredAt.set(k, portraitArrangements(c, age));
    return offeredAt.get(k) as ReturnType<typeof portraitArrangements>;
  };
  for (const age of AGES) {
    for (const showAlgorithm of [true, false]) {
      it(`800 × 1280, ${age}, ${showAlgorithm ? 'the algorithm' : 'the pad'}: every arrangement offered holds`, () => {
        const misses: string[] = [];
        for (const item of computes) {
          const c = { ...item, showAlgorithm };
          const { offered, chosen } = arrangementsOf(c, age);
          if (!chosen) misses.push(`${name(c)}: no portrait arrangement`);
          for (const a of offered) {
            for (const s of walked.get(item) as S[]) {
              const u = drawnUnit(c, s, { age, ...a }, a.steps);
              if (u !== a.unit)
                misses.push(
                  `${name(c)} ${a.how} ${a.tradeRow ? 'row' : 'strips'}: ${a.unit} → ${u} at ${key(s)}`,
                );
            }
          }
        }
        expect(misses).toEqual([]);
      });
    }
  }

  it('800 × 1280: the items above are offered every arrangement portrait has', () => {
    const seen = new Set<string>();
    for (const age of AGES) {
      for (const showAlgorithm of [true, false]) {
        for (const item of computes) {
          for (const a of arrangementsOf({ ...item, showAlgorithm }, age).offered)
            seen.add(`${a.how} ${a.tradeRow ? 'row' : 'strips'}`);
        }
      }
    }
    expect([...seen].sort()).toEqual(['column row', 'column strips', 'steps row', 'steps strips']);
  });

  it('800 × 1280: 9 + 19 takes the strips; the row stepped down with the ones grouped first', () => {
    // Planned on the expected path alone the row held 20 px; with the ones joined and grouped
    // before the tens join, its blocks drew at 17 (K) and 19 (grade 1). The strips hold every order.
    const c = compute(9, '+', 19);
    const walk = reach(c);
    for (const age of AGES) {
      for (const showAlgorithm of [true, false]) {
        const item = { ...c, showAlgorithm };
        const { chosen } = portraitArrangements(item, age);
        expect(chosen?.how, `${age} ${showAlgorithm}`).toBe('column');
        expect(chosen?.tradeRow, `${age} ${showAlgorithm}`).toBe(false);
        const a = chosen as Arrangement;
        for (const s of walk)
          expect(drawnUnit(item, s, { age, ...a }), `${age} ${key(s)}`).toBe(a.unit);
      }
    }
  });

  it('the reviewer’s case: K 191 + 99 at 760 × 425 keeps the strips, 28 px in either order', () => {
    const c = compute(191, '+', 99);
    const base = planCaps(c);
    const room = { age: 'k' as const, width: 760, height: 425 };
    const floor = unitRange(true).floor;
    const fitWith = (tradeRow: boolean) => {
      const f = itemFit({ ...room, base, path: itemStates(c), tradeRow });
      return f.fits && f.unit >= floor ? f : null;
    };
    // The row would hold only 23 px with the tens joined first: below the floor, so not offered.
    expect(fitWith(true)).toBeNull();
    expect(chooseTradeRow(fitWith(true), fitWith(false))).toBe(false);
    const unit = (fitWith(false) as { unit: number }).unit;
    expect(unit).toBe(28);
    const tensFirst: S = {
      mat: { hundreds: 1, tens: 18, ones: 1 },
      pending: { hundreds: 0, tens: 0, ones: 9 },
      taken: hto(0),
    };
    expect(drawnUnit(c, tensFirst, { ...room, unit, tradeRow: false })).toBe(unit);
  });
});

/**
 * Kindergarten's two steps in landscape (#263, evidence round 2, S11 and S12): the layouts the widget
 * offers besides the strips with the answer step's mat beside the card (the trade row; for three
 * columns of disks the stacked answer step, alone or with the row), each when it fits and holds
 * every piece, and the one chooseStepsLayout takes.
 */
function landscapeSteps(c: Config, width: number, height: number, states: readonly MatState[]) {
  const age = 'k' as const;
  const base = planCaps(c);
  const places = answerPlaces(c);
  const card = c.showAlgorithm ? workCardSize(places, age) : { w: 330, h: answerCardH(age) };
  // The bare problem as the widget measures it at 1024 × 768 (153 px), "check" at 80 px.
  const parts = { bare: { w: 153, h: answerCardH(age) }, card, button: 80 };
  const all = { ...c.start };
  if (c.operation?.op === '+') for (const k of COLS) all[k] += c.operation.operand[k];
  const plan = (tradeRow: boolean, stack: boolean, path: readonly MatState[]) => {
    const p = planSteps({ age, width, height, base, path, parts, tradeRow, stack });
    return p.fits && stepsHold({ age, plan: p, base, all }) ? p : null;
  };
  // The strips keep the expected path, as before; the others plan for every order of moves.
  const strips = plan(false, false, pathStates(c));
  if (!strips) return null;
  const others = [
    { tradeRow: true, stack: false, plan: plan(true, false, states) },
    ...(base.disks
      ? [
          { tradeRow: false, stack: true, plan: plan(false, true, states) },
          { tradeRow: true, stack: true, plan: plan(true, true, states) },
        ]
      : []),
  ];
  return { strips, others, chosen: chooseStepsLayout(strips, others) };
}

/** K landscape rooms around those the row and the stacked step change (stepsW, steps height). */
const LAND_W = [850, 914, 1002, 1070, 1170, 1256, 1330];
const LAND_H = [454, 490, 522, 554, 574, 654];

describe('kindergarten’s landscape steps hold in every state the item’s own moves reach', () => {
  const computes = ITEMS.filter((c) => c.goal === 'compute');
  const walked = new Map(computes.map((c) => [c, reach(c)]));
  const states = new Map(computes.map((c) => [c, itemStates(c)]));
  // A mat planned once is checked once: many rooms plan the same mat for an item.
  const checked = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const showAlgorithm of [true, false]) {
    for (const width of LAND_W) {
      it(`${showAlgorithm ? 'the algorithm' : 'the problem card'}, ${width} px wide: the row and the stacked step, wherever offered`, () => {
        const misses: string[] = [];
        for (const height of LAND_H) {
          for (const item of computes) {
            const c = { ...item, showAlgorithm };
            const l = landscapeSteps(c, width, height, states.get(item) as MatState[]);
            if (!l) continue;
            for (const o of l.others) {
              if (!o.plan) continue;
              const how = `${o.tradeRow ? 'row' : 'strips'}${o.stack ? ' stack' : ''}`;
              seen.add(how);
              const room = {
                age: 'k' as const,
                width: o.plan.matW,
                height: o.plan.matH,
                unit: o.plan.unit,
                tradeRow: o.tradeRow,
              };
              const k = `${name(item)} ${JSON.stringify(room)}`;
              if (!checked.has(k)) {
                const off: string[] = [];
                for (const s of walked.get(item) as S[]) {
                  const u = drawnUnit(c, s, room, true);
                  if (u !== room.unit) off.push(`${room.unit} → ${u} at ${key(s)}`);
                }
                checked.set(k, off);
              }
              for (const m of checked.get(k) as string[])
                misses.push(`${name(c)} ${width}×${height} ${how}: ${m}`);
            }
          }
        }
        expect(misses).toEqual([]);
      });
    }
  }

  it('every layout is offered somewhere in the sweep above, so each is checked', () => {
    expect([...seen].sort()).toEqual(['row', 'row stack', 'strips stack']);
  });

  it('the layout taken: the largest pieces, at least STEPS_GAIN larger than the strips', () => {
    const at = (unit: number | null, tradeRow: boolean, stack: boolean) => ({
      tradeRow,
      stack,
      plan: unit === null ? null : { unit },
    });
    const strips = { unit: 31 };
    const none = { tradeRow: false, stack: false };
    // A tie keeps the strips with the mat beside the card.
    expect(chooseStepsLayout(strips, [at(31, true, false), at(31, false, true)])).toEqual(none);
    expect(chooseStepsLayout(strips, [at(null, true, false), at(30, false, true)])).toEqual(none);
    const gain = 31 + STEPS_GAIN;
    expect(chooseStepsLayout(strips, [at(gain, true, false)])).toEqual({
      tradeRow: true,
      stack: false,
    });
    if (STEPS_GAIN > 1)
      expect(chooseStepsLayout(strips, [at(gain - 1, true, false)])).toEqual(none);
    // Among equals the first listed: the row before the stacked step.
    expect(
      chooseStepsLayout(strips, [at(33, true, false), at(33, false, true), at(33, true, true)]),
    ).toEqual({ tradeRow: true, stack: false });
    expect(
      chooseStepsLayout(strips, [at(32, true, false), at(33, false, true), at(33, true, true)]),
    ).toEqual({ tradeRow: false, stack: true });
  });

  it('K 791 + 199 at 1024 × 768 (S11, S12): 26 px with the strips, 34 with the row and the stacked step', () => {
    // The room the widget plans at 1024 × 768: 914 px across, 522 tall. Grade 1's sizes (main) drew
    // this item at 31 px; the row alone keeps 26, the stacked step alone 31.
    const c = compute(791, '+', 199);
    const l = landscapeSteps(c, 914, 522, itemStates(c));
    expect(l?.strips.unit).toBe(26);
    expect(l?.others.map((o) => o.plan?.unit ?? null)).toEqual([26, 31, 34]);
    expect(l?.chosen).toEqual({ tradeRow: true, stack: true });
  });
});
