// The regrouping an item's own numbers make (#29 W5: the Brick Factory shows each fuse and trade):
// a pure function of the widget config, read from the shell entry so the app's workshop chunk
// stays clear of the item core. It imports only types.
//
// A fuse joins ten pieces into one of the next larger kind: ten ones into a ten (`place` 0), ten
// tens into a hundred (`place` 1). A trade breaks one piece into ten of the next smaller kind: a
// ten into ten ones (`place` 0), a hundred into ten tens (`place` 1). An addition only ever fuses
// and a subtraction only ever trades. The steps are in the order the column algorithm works
// them: ones first; a subtraction across a zero trades a hundred before the ten it then breaks.
// Each kind of step is listed once, however many times it happens (29 ones into 2 tens is one
// fuse at place 0). Nothing is listed for a configuration the function does not read, so a
// workshop never shows a regrouping the item does not have.

import type {
  BaseTenBuildConfig,
  BaseTenTradeConfig,
  ExpressionToken,
  WidgetConfig,
} from '@number-island/shared';

export interface RegroupStep {
  kind: 'fuse' | 'trade';
  /** 0: ones and a ten; 1: tens and a hundred. */
  place: 0 | 1;
}

type Hto = { hundreds?: number; tens?: number; ones?: number };

const digit = (n: number, place: number) => Math.floor(n / 10 ** place) % 10;
const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const htoValue = (h: Hto) => (h.hundreds ?? 0) * 100 + (h.tens ?? 0) * 10 + (h.ones ?? 0);

/** The fuses of a column addition of `addends`, ones first (places 0 and 1 only). */
export function fusesOf(addends: readonly number[]): RegroupStep[] {
  const steps: RegroupStep[] = [];
  let carry = 0;
  for (const place of [0, 1] as const) {
    const sum = addends.reduce((s, a) => s + digit(a, place), 0) + carry;
    carry = Math.floor(sum / 10);
    if (carry > 0) steps.push({ kind: 'fuse', place });
  }
  return steps;
}

/**
 * The trades of a column subtraction a − b (a ≥ b), in the order they happen: a column short of
 * pieces breaks one from the next column; when that column is empty, it first breaks one from
 * the column after it (403 − 127: a hundred into ten tens, then a ten into ten ones).
 */
export function tradesOf(a: number, b: number): RegroupStep[] {
  if (a < b) return [];
  const d = [digit(a, 0), digit(a, 1), digit(a, 2), Math.floor(a / 1000)];
  const steps: RegroupStep[] = [];
  const add = (place: 0 | 1) => {
    if (!steps.some((s) => s.place === place)) steps.push({ kind: 'trade', place });
  };
  for (const place of [0, 1] as const) {
    if ((d[place] as number) >= digit(b, place)) continue;
    if (place === 0 && d[1] === 0) {
      // Break a hundred into tens first (the zero in the tens).
      add(1);
      d[2] = (d[2] as number) - 1;
      d[1] = 10;
    }
    add(place);
    d[place + 1] = (d[place + 1] as number) - 1;
    d[place] = (d[place] as number) + 10;
  }
  return steps;
}

/** From one arrangement of pieces to another of the same value: which pieces were fused or broken. */
function rearranged(from: Hto, to: Hto): RegroupStep[] {
  if (htoValue(from) !== htoValue(to)) return [];
  const [fo, ft, fh] = [from.ones ?? 0, from.tens ?? 0, from.hundreds ?? 0];
  const [to0, tt, th] = [to.ones ?? 0, to.tens ?? 0, to.hundreds ?? 0];
  const steps: RegroupStep[] = [];
  // Fuses go ones first; trades go hundreds first (the larger piece is broken before its part).
  if (to0 < fo) steps.push({ kind: 'fuse', place: 0 });
  if (th > fh) steps.push({ kind: 'fuse', place: 1 });
  if (th < fh) steps.push({ kind: 'trade', place: 1 });
  if (to0 > fo && (tt < ft || th < fh)) steps.push({ kind: 'trade', place: 0 });
  return steps;
}

/**
 * The operands of `num op num … = blank`, or of an expanded form `(num op num …) + (num op num …)
 * = blank` with one operator inside the brackets: a sum's columns are those of all its parts; a
 * difference's minuend and subtrahend are the sums of the first and second parts.
 */
function operandsOf(tokens: readonly ExpressionToken[]): { op: '+' | '-'; nums: number[] } | null {
  const rel = tokens.findIndex((t) => t.t === 'rel' && t.v === '=');
  if (rel < 0 || tokens.length !== rel + 2 || tokens[rel + 1]?.t !== 'blank') return null;
  const left = tokens.slice(0, rel);
  const ops = new Set<string>();
  const groups: number[][] = [];
  if (left[0]?.t === 'paren') {
    let current: number[] | null = null;
    for (const t of left) {
      if (t.t === 'paren') {
        if (t.v === '(') current = [];
        else if (current) {
          groups.push(current);
          current = null;
        }
      } else if (t.t === 'num') {
        if (!current || !isCount(t.v)) return null;
        current.push(t.v);
      } else if (t.t === 'op') {
        if (current) ops.add(String(t.v));
        else if (t.v !== '+') return null;
      } else return null;
    }
    const [op] = [...ops];
    if (ops.size !== 1 || groups.length === 0) return null;
    // A sum of place parts (40 + 20 + 10) + (7 + 2): all its parts are addends.
    if (op === '+') return { op, nums: groups.flat() };
    // A difference of place parts (80 − 10) + (13 − 8): minuend and subtrahend, part by part.
    if (op !== '-' || groups.some((g) => g.length !== 2)) return null;
    return {
      op,
      nums: [0, 1].map((k) => groups.reduce((s, g) => s + (g[k] ?? 0), 0)),
    };
  }
  const nums: number[] = [];
  left.forEach((t, i) => {
    if (i % 2 === 0) {
      if (t.t === 'num' && isCount(t.v)) nums.push(t.v);
      else ops.add('?');
    } else if (t.t === 'op') ops.add(String(t.v));
    else ops.add('?');
  });
  const [op] = [...ops];
  if (ops.size !== 1 || nums.length < 2 || left.length % 2 === 0) return null;
  return op === '+' || op === '-' ? { op, nums } : null;
}

/**
 * The operands of a missing-number order `a + □ = c`, `□ + b = c`, `a − □ = c` or `□ − b = c`
 * (MDA.22): the known numbers fix the missing one, so the order's columns are known too.
 */
function missingOperand(
  tokens: readonly ExpressionToken[],
): { op: '+' | '-'; nums: number[] } | null {
  if (tokens.length !== 5) return null;
  const [x, o, y, rel, z] = tokens;
  if (o?.t !== 'op' || (o.v !== '+' && o.v !== '-')) return null;
  if (rel?.t !== 'rel' || rel.v !== '=' || z?.t !== 'num' || !isCount(z.v)) return null;
  const c = z.v;
  if (x?.t === 'num' && isCount(x.v) && y?.t === 'blank') {
    const b = o.v === '+' ? c - x.v : x.v - c;
    return b >= 0 ? { op: o.v, nums: [x.v, b] } : null;
  }
  if (x?.t === 'blank' && y?.t === 'num' && isCount(y.v)) {
    const a = o.v === '+' ? c - y.v : c + y.v;
    return a >= 0 ? { op: o.v, nums: [a, y.v] } : null;
  }
  return null;
}

/**
 * The fuses of a sum of place parts as written in an expanded form, each part counted in its own
 * place (the largest power of ten it is a multiple of): 20 + 12 is two tens and twelve ones, so
 * ten of the ones fuse into a ten (PV.12.t4), where the column sum of 20 and 12 would hide it.
 */
function placePartFuses(parts: readonly number[]): RegroupStep[] {
  const count = [0, 0, 0, 0];
  for (const n of parts) {
    if (n === 0) continue;
    let p = 0;
    while (p < 3 && n % 10 ** (p + 1) === 0) p += 1;
    count[p] = (count[p] as number) + n / 10 ** p;
  }
  const steps: RegroupStep[] = [];
  let carry = 0;
  for (const place of [0, 1] as const) {
    carry = Math.floor(((count[place] as number) + carry) / 10);
    if (carry > 0) steps.push({ kind: 'fuse', place });
  }
  return steps;
}

function ofExpression(
  tokens: readonly ExpressionToken[],
  /** An expanded form: its addends are place parts, each counted in its own place. */
  placeParts = false,
): RegroupStep[] {
  const parsed = operandsOf(tokens) ?? missingOperand(tokens);
  if (!parsed) return [];
  if (parsed.op === '+') return placeParts ? placePartFuses(parsed.nums) : fusesOf(parsed.nums);
  const [a, b, ...rest] = parsed.nums;
  return rest.length === 0 && a !== undefined && b !== undefined ? tradesOf(a, b) : [];
}

function ofTrade(w: BaseTenTradeConfig): RegroupStep[] {
  if (w.goal === 'regroup-to') return w.regroupTarget ? rearranged(w.start, w.regroupTarget) : [];
  if (!w.operation) return [];
  const a = htoValue(w.start);
  const b = htoValue(w.operation.operand);
  return w.operation.op === '+' ? fusesOf([a, b]) : tradesOf(a, b);
}

function ofBuild(w: BaseTenBuildConfig): RegroupStep[] {
  if (!w.prebuilt) return [];
  if (w.mode === 'build-exact' && w.exact) return rearranged(w.prebuilt, w.exact);
  if (w.mode !== 'build') return [];
  // Build onto the pieces already there: the number built is the item's (its accepted answer).
  const a = htoValue(w.prebuilt);
  return w.target >= a ? fusesOf([a, w.target - a]) : tradesOf(a, a - w.target);
}

/** The regrouping an item's own numbers make, from its widget alone (see the file comment). */
export function regroupingOf(widget: WidgetConfig): RegroupStep[] {
  switch (widget.format) {
    case 'base-ten-trade':
      return ofTrade(widget);
    case 'base-ten-build':
      return ofBuild(widget);
    case 'expanded-form':
      return widget.mode === 'to-standard' && widget.expression
        ? ofExpression(widget.expression.tokens, true)
        : [];
    case 'number-pad': {
      if (widget.expression) return ofExpression(widget.expression.tokens);
      const s = widget.stimulus;
      // The two numbers written in place-value columns (#17 slice 7a, MDA.23): the factory shows
      // the fuses and trades of the ones and the tens, as for any sum.
      if (s.kind === 'pv-chart' && s.op && s.rows.length === 2) {
        const [a, b] = s.rows as [number, number];
        return s.op === '+' ? fusesOf([a, b]) : tradesOf(a, b);
      }
      // A non-canonical picture of base-ten pieces named as one number (1 hundred and 10 tens).
      if (s.kind === 'base-ten') {
        const canonical = htoValue(s);
        return rearranged(s, {
          hundreds: Math.floor(canonical / 100),
          tens: digit(canonical, 1),
          ones: digit(canonical, 0),
        });
      }
      return [];
    }
    default:
      return [];
  }
}
