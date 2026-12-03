// What the Ten-Boat shows for an answer (05 §4 W3: "the Ten-Boat only sails with exactly 10
// Pebblings aboard"), read only from the item's widget and the answer the checker got, never
// guessed. Pure; framework-free.
//
// - An item about ten (its whole is 10: 7 + 3, a ten-frame filled to ten, a split of 10): the boat
//   has ten seats and the crew aboard is the item's known parts plus the child's number (or, when
//   the whole is what is asked, the child's number). A right answer puts exactly ten aboard and
//   the boat sails; a wrong one leaves seats empty, or Pebblings on the pier who do not fit.
// - Ten and some (14 = 10 + 4): the boat sails with ten and the rest wave from the pier. When the
//   child's answer builds the ten (the top row, the first frame, the ten part), a wrong ten shows
//   its seats too; otherwise a wrong answer simply leaves the boat moored.
// - Any other item: no seats and no count. The boat sails when the answer is right and stays when
//   it is not.
// A wrong answer whose ten is right (the counters are right, the number said is not) is never
// shown as a full boat that will not sail: the boat simply stays.

import type {
  NumberBondConfig,
  NumberPadConfig,
  RekenrekConfig,
  ResponseValue,
  TenframeFillConfig,
  WidgetConfig,
} from '@number-island/shared';

export const SEATS = 10;

/** What the item and the answer say about the crossing. */
export type Crossing =
  /** About ten: so many would be aboard. */
  | { kind: 'ten'; aboard: number }
  /** Ten and some: so many aboard and so many waiting; `built`: the child's answer makes the ten. */
  | { kind: 'some'; aboard: number; wait: number; built: boolean }
  | { kind: 'other' };

/** What the boat shows. */
export type BoatView =
  /** No seats, no count: the boat sails (right) or stays. */
  | { seats: false; sails: boolean }
  /** Ten seats: `aboard` sit in them (more than ten: the rest stand on the pier), `wait` wave from the pier. */
  | { seats: true; sails: boolean; aboard: number; wait: number };

const OTHER: Crossing = { kind: 'other' };
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/**
 * The crew of a part-whole item: `whole` and the two `parts`, one of the three unknown (null),
 * and `value` the child's number for it.
 */
export function crew(
  whole: number | null,
  parts: readonly [number | null, number | null],
  value: number,
): Crossing {
  const [p, q] = parts;
  if (!isInt(value)) return OTHER;
  if (whole === null) {
    if (!isInt(p) || !isInt(q)) return OTHER;
    const w = p + q;
    if (w === SEATS) return { kind: 'ten', aboard: value };
    if (w > SEATS && w <= 2 * SEATS && (p === SEATS || q === SEATS)) {
      return { kind: 'some', aboard: SEATS, wait: w - SEATS, built: false };
    }
    return OTHER;
  }
  const known = p === null ? q : q === null ? p : null;
  if (!isInt(whole) || !isInt(known) || (p === null) === (q === null)) return OTHER;
  if (whole === SEATS) return { kind: 'ten', aboard: known + value };
  if (whole > SEATS && whole <= 2 * SEATS) {
    if (known === SEATS) return { kind: 'some', aboard: SEATS, wait: whole - SEATS, built: false };
    if (whole - known === SEATS) return { kind: 'some', aboard: value, wait: known, built: true };
  }
  return OTHER;
}

const numberOf = (r: ResponseValue): number | null => (r.kind === 'number' ? r.value : null);
const stateOf = (r: ResponseValue): Record<string, unknown> | null =>
  r.kind === 'state' ? r.value : null;
/** The number the child said after building (`thenAsk`), if any. */
const saidOf = (r: ResponseValue): number | null => {
  const v = stateOf(r)?.value;
  return isInt(v) ? v : null;
};

/**
 * The crew of a built ten: what was built, unless the ten is built and the number said is not the
 * one the checker wants. Then the boat shows the crew that number would make (`toCrew`), so a full
 * frame with the wrong number still shows why the boat stays.
 */
function builtTen(
  built: number,
  said: number | null,
  expected: number,
  toCrew: (n: number) => number,
) {
  return built === SEATS && said !== null && said !== expected ? toCrew(said) : built;
}

function tenframe(w: TenframeFillConfig, r: ResponseValue): Crossing {
  const cells = stateOf(r)?.cells;
  if (!Array.isArray(cells) || !cells.every(Array.isArray)) return OTHER;
  const filled = (f: unknown) => (Array.isArray(f) ? f.filter((x) => x !== 0).length : 0);
  const first = filled(cells[0]);
  const second = filled(cells[1]);
  const said = saidOf(r);
  if (w.size !== SEATS) return OTHER;
  if (w.goal === 'make-ten') {
    // The first frame filled to ten (from the second frame's counters when there are two). In one
    // frame the child then says how many they added: the counters given plus that number.
    if (w.frames !== 1) return { kind: 'some', aboard: first, wait: second, built: true };
    const given = w.prefilled.filter((p) => p.frame === 0).reduce((n, p) => n + p.count, 0);
    const aboard =
      w.thenAsk === 'missing'
        ? builtTen(first, said, SEATS - given, (n) => given + n)
        : w.thenAsk === 'total'
          ? builtTen(first, said, SEATS, (n) => n)
          : first;
    return { kind: 'ten', aboard };
  }
  const whole =
    w.goal === 'add' && isInt(w.a) && isInt(w.b)
      ? w.a + w.b
      : w.goal === 'show-n' && isInt(w.n)
        ? w.n
        : null;
  if (whole === SEATS) {
    // Asked for the total after building: a full ten with another number said is that crew.
    const built = first + second;
    const aboard = w.thenAsk === 'total' ? builtTen(built, said, SEATS, (n) => n) : built;
    return { kind: 'ten', aboard };
  }
  if (whole !== null && whole > SEATS && w.frames === 2 && w.requireStandardFill) {
    return { kind: 'some', aboard: first, wait: second, built: true };
  }
  return OTHER;
}

function rekenrek(w: RekenrekConfig, r: ResponseValue): Crossing {
  if (w.mode === 'read') return OTHER;
  const rows = stateOf(r)?.rows;
  if (!Array.isArray(rows) || !rows.every(isInt)) return OTHER;
  const [top = 0, bottom = 0] = rows as number[];
  const whole = isInt(w.target) ? w.target : isInt(w.a) && isInt(w.b) ? w.a + w.b : null;
  if (whole === SEATS) {
    const built = top + (w.rows === 2 ? bottom : 0);
    const aboard = w.thenAsk === 'total' ? builtTen(built, saidOf(r), SEATS, (n) => n) : built;
    return { kind: 'ten', aboard };
  }
  if (whole !== null && whole > SEATS && w.rows === 2 && w.rowRule === 'fill-top-first') {
    return { kind: 'some', aboard: top, wait: bottom, built: true };
  }
  return OTHER;
}

function bond(w: NumberBondConfig, r: ResponseValue): Crossing {
  if (w.mode === 'split' || w.mode === 'new-way') {
    // Splitting a crew of ten: any right split is ten aboard (a wrong one simply stays).
    return w.whole === SEATS ? { kind: 'ten', aboard: SEATS } : OTHER;
  }
  const value = numberOf(r);
  if (value === null || w.parts.length !== 2) return OTHER;
  return crew(w.whole, [w.parts[0] ?? null, w.parts[1] ?? null], value);
}

type Token = NonNullable<NumberPadConfig['expression']>['tokens'][number];
const term = (t: Token | undefined): number | null | undefined =>
  t?.t === 'num' ? t.v : t?.t === 'blank' ? null : undefined;

function pad(w: NumberPadConfig, r: ResponseValue): Crossing {
  if (w.blanks.length !== 1) return OTHER;
  const value = numberOf(r);
  if (value === null) return OTHER;
  const s = w.stimulus;
  if (s.kind === 'number-bond' && !w.expression) {
    const asNum = (x: unknown) => (x === '?' ? null : isInt(x) ? x : undefined);
    const whole = asNum(s.whole);
    const parts = (s.parts as unknown[]).map(asNum);
    if (whole === undefined || parts.length !== 2 || parts.some((x) => x === undefined)) {
      return OTHER;
    }
    return crew(whole, [parts[0] as number | null, parts[1] as number | null], value);
  }
  // `a ± b = c`, either way round, one of the three a blank: a crew of a + b, or c split.
  const tokens = w.expression?.tokens;
  if (!tokens || tokens.length !== 5) return OTHER;
  const rel = tokens.findIndex((t) => t.t === 'rel');
  const side = rel === 3 ? tokens.slice(0, 3) : rel === 1 ? tokens.slice(2) : null;
  if (!side || tokens[rel]?.t !== 'rel' || (tokens[rel] as { v: string }).v !== '=') return OTHER;
  const single = term(rel === 3 ? tokens[4] : tokens[0]);
  const [x, op, y] = side;
  const a = term(x);
  const b = term(y);
  if (op?.t !== 'op' || a === undefined || b === undefined || single === undefined) return OTHER;
  if ([a, b, single].filter((v) => v === null).length !== 1) return OTHER;
  if (op.v === '+') return crew(single, [a, b], value);
  // c − a = b: a crew of c, a of them and b of them.
  if (op.v === '-') return crew(a, [b, single], value);
  return OTHER;
}

/** What the item and the child's answer say about the crossing. */
export function crossing(widget: WidgetConfig, response: ResponseValue): Crossing {
  switch (widget.format) {
    case 'tenframe-fill':
      return tenframe(widget, response);
    case 'rekenrek':
      return rekenrek(widget, response);
    case 'number-bond':
      return bond(widget, response);
    case 'number-pad':
      return pad(widget, response);
    default:
      return OTHER;
  }
}

/** What the boat shows for a crossing and whether the answer was right. */
export function boatView(c: Crossing, right: boolean): BoatView {
  const plain: BoatView = { seats: false, sails: right };
  if (c.kind === 'other') return plain;
  const wait = c.kind === 'some' ? c.wait : 0;
  if (right) {
    // A right answer is ten aboard; anything else would be a reading this file got wrong.
    return c.aboard === SEATS ? { seats: true, sails: true, aboard: SEATS, wait } : plain;
  }
  if (c.aboard === SEATS || (c.kind === 'some' && !c.built)) return plain;
  return { seats: true, sails: false, aboard: Math.max(0, c.aboard), wait };
}
