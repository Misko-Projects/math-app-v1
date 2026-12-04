// What the Garden Terraces show for an answer (05 §4 W6: plant arrays, "4 rows of 6"; split a bed
// with a fence, 7 × 8 = 7 × 5 + 7 × 3; count by groups; tile garden plots). Framework-free.
//
// Only what the child was shown and what the checker accepted decide it, read from the widget's
// config and the response (no answer key): a bed only where the item's numbers plainly are rows by
// columns, a fence only where the item's own sentence or the child's own line splits it, baskets
// only where the item is groups of a size. Everything else grows a carrot at the shed, and no bed
// is invented. Nothing shows before the checker accepts: a wrong answer, or a lesson turn answered
// wrong, shows the same empty dug bed whatever the answer was.

import type { ResponseValue, WidgetConfig } from '@number-island/shared';

/** Where a bed is split: after `at` columns (a fence front to back) or after `at` rows. */
export interface BedSplit {
  along: 'cols' | 'rows';
  at: number;
}

export type GardenView =
  | null
  /** A right answer about an array or a rectangle: the bed, maybe split by a fence. */
  | { kind: 'bed'; rows: number; cols: number; split: BedSplit | null }
  /** A right answer about equal groups: `groups` baskets of `per`. */
  | { kind: 'baskets'; groups: number; per: number }
  /** A right answer with no bed or groups in it: the carrot grows at the shed. */
  | { kind: 'grown' }
  /** A wrong answer (or a lesson turn answered wrong): the empty dug bed. */
  | { kind: 'dug' };

/** The largest side a bed or a basket count is drawn for (the widgets' own limit). */
export const SIDE_MAX = 10;

const side = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= SIDE_MAX;

function bed(rows: unknown, cols: unknown, split: BedSplit | null = null): GardenView {
  if (!side(rows) || !side(cols)) return { kind: 'grown' };
  const limit = split?.along === 'rows' ? rows : cols;
  const ok = split === null || (Number.isInteger(split.at) && split.at >= 1 && split.at < limit);
  return { kind: 'bed', rows, cols, split: ok ? split : null };
}

function baskets(groups: unknown, per: unknown): GardenView {
  return side(groups) && side(per) ? { kind: 'baskets', groups, per } : { kind: 'grown' };
}

type Token = { t: string; v?: unknown };

/** `a × b`, the sentence's first two factors, when the sentence opens with a product `a × b =`. */
function factPair(tokens: readonly Token[]): [number, number] | null {
  const [a, x, b, eq] = tokens;
  if (a?.t !== 'num' || x?.t !== 'op' || x.v !== '×' || b?.t !== 'num' || eq?.t !== 'rel') {
    return null;
  }
  return side(a.v) && side(b.v) ? [a.v, b.v] : null;
}

/**
 * The split a strategy sentence writes for `a × b`: its second member, two products added
 * (`a × q + a × s`, or `p × b + r × b`; a lone `a` or `b` is that times one). A difference, a third
 * factor or anything else is no split.
 */
export function sentenceSplit(tokens: readonly Token[], a: number, b: number): BedSplit | null {
  const eq = tokens.findIndex((t) => t.t === 'rel');
  if (eq < 0) return null;
  const end = tokens.findIndex((t, i) => i > eq && t.t === 'rel');
  const member = tokens.slice(eq + 1, end < 0 ? undefined : end);
  const plus = member.findIndex((t) => t.t === 'op' && t.v === '+');
  if (plus < 0 || member.filter((t) => t.t === 'op' && t.v === '+').length !== 1) return null;
  const part = (ts: Token[]): [number, number] | number | null => {
    if (ts.length === 1 && ts[0]?.t === 'num' && side(ts[0].v)) return ts[0].v;
    const [p, x, q] = ts;
    if (ts.length === 3 && p?.t === 'num' && x?.t === 'op' && x.v === '×' && q?.t === 'num') {
      return side(p.v) && side(q.v) ? [p.v, q.v] : null;
    }
    return null;
  };
  const left = part(member.slice(0, plus));
  const right = part(member.slice(plus + 1));
  if (left === null || right === null) return null;
  // As a × something: a lone number n is a × 1 when n is a.
  const byRows = (p: [number, number] | number) =>
    typeof p === 'number' ? (p === a ? 1 : null) : p[0] === a ? p[1] : null;
  const l = byRows(left);
  const r = byRows(right);
  if (l !== null && r !== null && l + r === b) return { along: 'cols', at: l };
  // As something × b: a lone number n is 1 × b when n is b.
  const byCols = (p: [number, number] | number) =>
    typeof p === 'number' ? (p === b ? 1 : null) : p[1] === b ? p[0] : null;
  const lc = byCols(left);
  const rc = byCols(right);
  if (lc !== null && rc !== null && lc + rc === a) return { along: 'rows', at: lc };
  return null;
}

function stateValue(response: ResponseValue): Record<string, unknown> {
  return response.kind === 'state' && typeof response.value === 'object' && response.value !== null
    ? (response.value as Record<string, unknown>)
    : {};
}

/** What the garden shows for `given`, once the checker said `right` (or not). */
export function gardenView(
  given: { widget: WidgetConfig; response: ResponseValue } | null,
  right: boolean,
): GardenView {
  if (!given) return null;
  if (!right) return { kind: 'dug' };
  const w = given.widget as WidgetConfig & Record<string, unknown>;
  switch (w.format) {
    case 'array-build': {
      const v = stateValue(given.response);
      if (w.mode === 'split') {
        return bed(
          w.rows,
          w.cols,
          typeof v.split === 'number' ? { along: 'cols', at: v.split } : null,
        );
      }
      if (w.mode === 'read') return bed(w.rows, w.cols);
      // A built array: the child's own rectangle, as accepted.
      return bed(v.rows, v.cols);
    }
    case 'equal-groups':
      return baskets(w.groups, w.perGroup);
    case 'area-tiles': {
      const r = w.region as { w?: unknown; h?: unknown; mask?: unknown } | undefined;
      const whole =
        typeof r?.mask === 'string' &&
        side(r.w) &&
        side(r.h) &&
        r.mask.length === r.w * r.h &&
        !r.mask.includes('0');
      return whole ? bed(r?.h, r?.w) : { kind: 'grown' };
    }
    case 'number-pad': {
      const s = w.stimulus as Record<string, unknown> | undefined;
      const tokens = ((w.expression as { tokens?: Token[] } | undefined)?.tokens ?? []) as Token[];
      const pair = factPair(tokens);
      if (s?.kind === 'array') {
        const split =
          pair && pair[0] === s.rows && pair[1] === s.cols
            ? sentenceSplit(tokens, pair[0], pair[1])
            : null;
        return bed(s.rows, s.cols, split);
      }
      if (s?.kind === 'groups') return baskets(s.groups, s.perGroup);
      if (s?.kind === 'area-model') return bed(s.h, s.w);
      // No picture: a bed only where the sentence itself splits a × b.
      if ((s === undefined || s.kind === 'none') && pair) {
        const split = sentenceSplit(tokens, pair[0], pair[1]);
        return split ? bed(pair[0], pair[1], split) : { kind: 'grown' };
      }
      return { kind: 'grown' };
    }
    default:
      return { kind: 'grown' };
  }
}
