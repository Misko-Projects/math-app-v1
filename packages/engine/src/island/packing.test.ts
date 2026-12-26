import { describe, expect, it } from 'vitest';
import { createRng, type Rng } from '../rng';
import { fits, type Land, type Piece, packPieces, TAKEN } from './packing';

const SEEDS = 500;
const SIZES = [
  [2, 2],
  [3, 1],
  [2, 1],
  [1, 2],
  [1, 1],
] as const;

function cells(land: Land, at: number, p: Piece): number[] {
  const out: number[] = [];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) out.push(at + y * land.width + x);
  return out;
}

/** Every way, in the plainest order: the oracle the search is compared with. */
function bruteForce(land: Land, pieces: readonly Piece[]): boolean {
  const ring = land.ring.slice();
  const go = (i: number): boolean => {
    const p = pieces[i];
    if (!p) return true;
    for (let at = 0; at < ring.length; at++) {
      if (!fits(land, at, p.w, p.h, p.limit, ring)) continue;
      const own = cells(land, at, p);
      const was = own.map((c) => ring[c] as number);
      for (const c of own) ring[c] = TAKEN;
      if (go(i + 1)) return true;
      own.forEach((c, k) => {
        ring[c] = was[k] as number;
      });
    }
    return false;
  };
  return go(0);
}

/** A small, half-full island whose pieces take most of what is left: both answers are common. */
function crowded(rng: Rng): { land: Land; pieces: Piece[] } {
  const width = 4 + rng.int(0, 2);
  const height = 3 + rng.int(0, 1);
  const ring = Uint8Array.from({ length: width * height }, () =>
    rng.int(0, 9) < 3 ? TAKEN : rng.int(0, 2),
  );
  const pieces = Array.from({ length: 3 + rng.int(0, 2) }, (_, i) => {
    const [w, h] = SIZES[rng.int(0, SIZES.length - 1)] as (typeof SIZES)[number];
    return { id: `p${i}`, w, h, limit: rng.int(0, 2) };
  });
  return { land: { width, height, ring }, pieces };
}

describe('packPieces (#357)', () => {
  it('finds a place for every piece exactly when there is one, over 500 crowded islands', () => {
    const seen = { feasible: 0, impossible: 0, unknown: 0 };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { land, pieces } = crowded(createRng(seed));
      const found = packPieces(land, pieces, 100_000);
      seen[found.outcome] += 1;
      expect(found.outcome, `seed ${seed}`).toBe(
        bruteForce(land, pieces) ? 'feasible' : 'impossible',
      );
      if (!found.places) continue;
      // The plan itself: every piece, on free land it may use, no two on one cell.
      const used = pieces.flatMap((p) => {
        const at = found.places?.get(p.id) as number;
        expect(fits(land, at, p.w, p.h, p.limit), `seed ${seed}: ${p.id}`).toBe(true);
        return cells(land, at, p);
      });
      expect(new Set(used).size, `seed ${seed}: two pieces on one cell`).toBe(used.length);
    }
    expect(seen.unknown).toBe(0);
    expect(seen.feasible).toBeGreaterThan(50);
    expect(seen.impossible).toBeGreaterThan(50);
  });

  it('out of steps, it says unknown: never a wrong answer, and never more steps than allowed', () => {
    let unknown = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { land, pieces } = crowded(createRng(seed));
      const whole = packPieces(land, pieces, 100_000);
      for (const maxSteps of [0, 1, 2, 4]) {
        const found = packPieces(land, pieces, maxSteps);
        expect(found.steps).toBeLessThanOrEqual(maxSteps);
        if (found.outcome === 'unknown') unknown += 1;
        else expect(found.outcome, `seed ${seed}, ${maxSteps} steps`).toBe(whole.outcome);
      }
    }
    expect(unknown).toBeGreaterThan(SEEDS);
  });

  it('the same question gets the same plan in the same number of steps, and the land is kept', () => {
    const { land, pieces } = crowded(createRng(7));
    const before = land.ring.slice();
    expect(packPieces(land, pieces, 1_000)).toEqual(packPieces(land, pieces, 1_000));
    expect(land.ring).toEqual(before);
  });

  it('nothing to place always fits', () => {
    const land = { width: 2, height: 1, ring: Uint8Array.of(TAKEN, TAKEN) };
    expect(packPieces(land, [], 0)).toMatchObject({ outcome: 'feasible', steps: 0 });
  });
});
