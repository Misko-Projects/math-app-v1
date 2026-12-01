// K02 slice 6g (#17) misconception rules: grade 3 puzzles (03 §7.2).
// - MC.turned-garden (state): a garden already found, made again turned on its side (4 × 3 after
//   3 × 4) as a new one. array-build `new-way`: the built rectangle is a listed one turned;
//   puzzle-grid `rect-ways`: every row makes the area, and two rows are one garden turned.
// - MC.regroup-forgotten (state): a column sum or difference worked column by column without the
//   ten carried in (+) or traded away (−): each missing digit in a column that takes a carried
//   or traded ten is found as if none came, the other missing digits are right.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { columnRows, digitsIn, regroups } from '../../generators/puzzle/g3';
import { type MisconceptionRule, sameResponse } from '../rules';

const isVariant = (item: GeneratedItem, v: string) => item.params.variant === v;

// ---------- MC.turned-garden ----------

function turnedOnBoard(item: GeneratedItem, r: ResponseValue): boolean {
  const w = item.widget;
  if (w.format !== 'array-build' || w.mode !== 'new-way' || r.kind !== 'state') return false;
  const rows = Number(r.value.rows);
  const cols = Number(r.value.cols);
  // A turned one only: a square garden turned is itself, and the same way round is a plain repeat.
  return (w.found ?? []).some(([a, b]) => a !== b && a === cols && b === rows);
}

function turnedInRows(item: GeneratedItem, r: ResponseValue): boolean {
  const w = item.widget;
  if (w.format !== 'puzzle-grid' || r.kind !== 'state') return false;
  const fill = r.value.fill;
  if (!Array.isArray(fill) || fill.length !== w.rows) return false;
  const area = w.constraints.find((k) => k.kind === 'line-product');
  if (area?.kind !== 'line-product') return false;
  const pairs = fill.map((row) => (Array.isArray(row) ? row.map(Number) : []));
  if (!pairs.every((p) => p.length === 2 && (p[0] as number) * (p[1] as number) === area.product)) {
    return false;
  }
  return pairs.some(([a, b], i) =>
    pairs.some(([c, d], j) => j > i && a !== b && a === d && b === c),
  );
}

export const turnedGarden: MisconceptionRule = {
  id: 'turnedGarden',
  kind: 'state',
  applies: (item) => isVariant(item, 'rect-ways'),
  match: (item, r) => turnedOnBoard(item, r) || turnedInRows(item, r),
};

// ---------- MC.regroup-forgotten ----------

const mod10 = (n: number) => ((n % 10) + 10) % 10;

function predictForgotten(item: GeneratedItem): ResponseValue | null {
  const w = item.widget;
  if (!isVariant(item, 'missing-digit') || w.format !== 'puzzle-grid') return null;
  const d = w.cols;
  const rows = columnRows(item.params).map((n) => digitsIn(n, d));
  const carried = regroups(item.params);
  const minus = item.params.op === '-';
  const fill = rows.map((row) => [...row]);
  let changed = false;
  for (const cell of w.cells) {
    if (!cell.blank || cell.c === d - 1 || !carried[cell.c + 1]) continue;
    const [x, y, z] = [0, 1, 2].map((r) => rows[r]?.[cell.c] as number);
    const guess =
      cell.r === 2
        ? mod10(minus ? (x as number) - (y as number) : (x as number) + (y as number))
        : cell.r === 0
          ? mod10(minus ? (z as number) + (y as number) : (z as number) - (y as number))
          : mod10(minus ? (x as number) - (z as number) : (z as number) - (x as number));
    (fill[cell.r] as number[])[cell.c] = guess;
    changed = true;
  }
  return changed ? { kind: 'state', value: { fill } } : null;
}

export const regroupForgotten: MisconceptionRule = {
  id: 'regroupForgotten',
  kind: 'state',
  // The grid only: the pad's one boxed digit is a single column (its regroup is the hint's).
  applies: (item) => isVariant(item, 'missing-digit') && item.widget.format === 'puzzle-grid',
  predict: predictForgotten,
  match(item, r) {
    const p = predictForgotten(item);
    return p !== null && sameResponse(p, r);
  },
};
