import { ISLAND_LAYOUT } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { badgeCorner, badgeSize } from './family';

// Felt slice 5: a built-by badge on the map is a small corner tag, about 40 % of a plot's width,
// so it never covers the building it tags; never larger than the Storehouse badge (36 px).
describe('the map badge size', () => {
  it('pins the smallest, a proportional and the largest size', () => {
    expect(badgeSize(0.25)).toBe(12);
    expect(badgeSize(0.44)).toBe(18);
    expect(badgeSize(0.59)).toBe(24);
    expect(badgeSize(1)).toBe(36);
  });

  it('is about 40 % of a plot wide, between 12 and 36 px', () => {
    for (const scale of [0.25, 0.31, 0.41, 0.44, 0.59, 0.64, 1, 2]) {
      const plot = scale * ISLAND_LAYOUT.cellW;
      const size = badgeSize(scale);
      expect(size).toBeGreaterThanOrEqual(12);
      expect(size).toBeLessThanOrEqual(36);
      if (size > 12 && size < 36) expect(Math.abs(size - 0.4 * plot)).toBeLessThanOrEqual(0.5);
    }
  });

  it('stands in the front-left corner unless that would touch a road numeral', () => {
    const foot = { x: 100, y: 100, w: 100, h: 70 };
    const scale = 0.31;
    const size = badgeSize(scale);
    expect(badgeCorner(foot, size, 1, scale, [])).toBe('left');
    // A signpost in the front-left corner (as the 1000 sign by the top-left building): the tag
    // moves to the front-right, clear of it.
    const sign = { left: 95, right: 150, top: 140, bottom: 175 };
    expect(badgeCorner(foot, size, 1, scale, [sign])).toBe('right');
    // A stone on the right too: it stays where it touches fewer numerals (the left).
    const stone = { left: 160, right: 205, top: 150, bottom: 172 };
    expect(badgeCorner(foot, size, 1, scale, [sign, stone])).toBe('left');
  });

  it('covers at most about a quarter of a one-plot building (the full island at 960 × 600)', () => {
    const scale = 0.31;
    const plot = scale * ISLAND_LAYOUT.cellW;
    expect(badgeSize(scale) / plot).toBeLessThanOrEqual(0.4);
  });
});
