// K02 slice 6g: the grade 3 puzzles of puzzle.grid (g3.ts). A missing-digit puzzle has exactly
// one solution over the whole range (carries and trades included); a garden puzzle accepts every
// true new garden and no repeat.
import { describe, expect, it } from 'vitest';
import { arrayArea } from '../../check/state/array.area';
import { puzzleSatisfies } from '../../check/state/puzzle.satisfies';
import { boardRectangles, columnRows, digitsIn, factorsOf, rectanglesOfArea, regroups } from './g3';

type Op = '+' | '-';

/**
 * How many ways the blanks of a column sum can be filled with digits 0–9 so that it holds,
 * counted column by column from the ones with the ten carried (+) or traded (−) between them.
 * `rows` are the three numbers' digits, a blank is null.
 */
function countSolutions(rows: (number | null)[][], op: Op): number {
  const d = (rows[0] as unknown[]).length;
  // ways[carry] after the columns done so far.
  let ways = [1, 0];
  for (let col = d - 1; col >= 0; col -= 1) {
    const next = [0, 0];
    const opts = (v: number | null) => (v === null ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [v]);
    for (const carry of [0, 1]) {
      if ((ways[carry] as number) === 0) continue;
      for (const x of opts(rows[0]?.[col] ?? null))
        for (const y of opts(rows[1]?.[col] ?? null))
          for (const z of opts(rows[2]?.[col] ?? null)) {
            const raw = op === '+' ? x + y + carry : x - y - carry;
            const out = op === '+' ? (raw >= 10 ? 1 : 0) : raw < 0 ? 1 : 0;
            if (raw + 10 * (op === '+' ? -out : out) !== z) continue;
            next[out] = (next[out] as number) + (ways[carry] as number);
          }
    }
    ways = next;
  }
  // Nothing is carried past the first column.
  return ways[0] as number;
}

/** Every way to take one cell (or none) from each column, with 1 to `d` taken. */
function blankPatterns(d: number): number[][] {
  const out: number[][] = [];
  const go = (col: number, acc: number[]) => {
    if (col === d) {
      if (acc.some((r) => r >= 0)) out.push(acc);
      return;
    }
    for (const r of [-1, 0, 1, 2]) go(col + 1, [...acc, r]);
  };
  go(0, []);
  return out;
}

const rowsOf = (top: number, bottom: number, op: Op, d: number) =>
  columnRows({ top, bottom, op, digits: d }).map((n) => digitsIn(n, d));

const valid = (top: number, bottom: number, op: Op, d: number) => {
  const lo = 10 ** (d - 1);
  const hi = 10 ** d - 1;
  return columnRows({ top, bottom, op, digits: d }).every((n) => n >= lo && n <= hi);
};

describe('missing-digit: one solution', () => {
  it('a column with one missing digit has one digit and one carry, whatever comes in', () => {
    for (const op of ['+', '-'] as const)
      for (const carry of [0, 1])
        for (let x = 0; x <= 9; x += 1)
          for (let y = 0; y <= 9; y += 1) {
            const raw = op === '+' ? x + y + carry : x - y - carry;
            const z = (raw + 20) % 10;
            for (const hide of [0, 1, 2]) {
              let found = 0;
              for (let v = 0; v <= 9; v += 1) {
                const [a, b, c] = [x, y, z].map((w, i) => (i === hide ? v : w));
                const r =
                  op === '+'
                    ? (a as number) + (b as number) + carry
                    : (a as number) - (b as number) - carry;
                if ((r + 20) % 10 === c) found += 1;
              }
              expect(found, `${op} ${carry} ${x} ${y} hide ${hide}`).toBe(1);
            }
          }
  });

  it('every 2-digit sum and difference, every blank pattern: exactly one solution', () => {
    const patterns = blankPatterns(2);
    let regrouped = 0;
    let all = 0;
    for (const op of ['+', '-'] as const)
      for (let top = 10; top <= 99; top += 1)
        for (let bottom = 10; bottom <= 99; bottom += 1) {
          if (!valid(top, bottom, op, 2)) continue;
          all += 1;
          if (regroups({ top, bottom, op, digits: 2 }).some(Boolean)) regrouped += 1;
          const rows = rowsOf(top, bottom, op, 2);
          for (const p of patterns) {
            const shown = rows.map((row, r) => row.map((v, c) => (p[c] === r ? null : v)));
            expect(countSolutions(shown, op)).toBe(1);
          }
        }
    expect(all).toBeGreaterThan(5000);
    expect(regrouped).toBeGreaterThan(0);
  });

  it('3-digit sums and differences (every 7th pair), every blank pattern: one solution', () => {
    const patterns = blankPatterns(3);
    let n = 0;
    for (const op of ['+', '-'] as const)
      for (let top = 100; top <= 999; top += 7)
        for (let bottom = 100; bottom <= 999; bottom += 7) {
          if (!valid(top, bottom, op, 3)) continue;
          const rows = rowsOf(top, bottom, op, 3);
          for (const p of patterns) {
            const shown = rows.map((row, r) => row.map((v, c) => (p[c] === r ? null : v)));
            expect(countSolutions(shown, op)).toBe(1);
            n += 1;
          }
        }
    expect(n).toBeGreaterThan(100_000);
  });

  it('the checker accepts the solution and refuses a fill one digit off', () => {
    const rows = rowsOf(47, 38, '+', 2);
    const cells = rows.flatMap((row, r) =>
      row.map((v, c) => (r === 1 && c === 0 ? { r, c, blank: true } : { r, c, given: v })),
    );
    const target = {
      variant: 'missing-digit',
      rows: 3,
      cols: 2,
      cells,
      constraints: [{ kind: 'column-arith', op: '+' }],
      palette: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    };
    expect(puzzleSatisfies.check(target, { fill: rows })).toBe(true);
    const off = rows.map((row) => [...row]);
    (off[1] as number[])[0] = 4;
    expect(puzzleSatisfies.check(target, { fill: off })).toBe(false);
  });
});

describe('rect-ways: gardens', () => {
  it('lists every rectangle once, the shorter side first', () => {
    expect(rectanglesOfArea(24)).toEqual([
      [1, 24],
      [2, 12],
      [3, 8],
      [4, 6],
    ]);
    expect(rectanglesOfArea(16)).toEqual([
      [1, 16],
      [2, 8],
      [4, 4],
    ]);
    expect(factorsOf(12)).toEqual([1, 2, 3, 4, 6, 12]);
  });

  it('array-build: every true new garden on the board is accepted, every repeat refused', () => {
    for (let area = 4; area <= 30; area += 1) {
      const fits = boardRectangles(area);
      for (let found = 1; found < fits.length && found <= 2; found += 1) {
        const listed = fits.slice(0, found);
        const target = { total: area, found: listed };
        for (let r = 1; r <= 10; r += 1)
          for (let c = 1; c <= 10; c += 1) {
            const repeat = listed.some(([a, b]) => (a === r && b === c) || (a === c && b === r));
            const want = r * c === area && !repeat;
            expect(arrayArea.check(target, { rows: r, cols: c }), `${area} ${r}x${c}`).toBe(want);
          }
      }
    }
  });
});
