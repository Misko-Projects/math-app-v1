// @vitest-environment node
// What a child counts on the clay yard reads (06: marks a child counts keep 3:1): every clay
// unit, rod part, rod and pallet is bounded by the clay edge, every brick by the brick edge, and
// each edge is 3:1 or more against the yard. The fills are warm felt, lighter or darker than
// the yard, and are not what is counted.

import { describe, expect, it } from 'vitest';
import { BRICK, CLAY, YARD } from './FactoryScene';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('the factory yard', () => {
  it('keeps every counted edge at 3:1 or more against the yard', () => {
    // Units, rod parts (the seams are the same edge), standing rods and pallet stripes.
    expect(contrast(CLAY.edge, YARD)).toBeGreaterThanOrEqual(3);
    // The bricks in the tray, in the kiln and in the summary; the empty places are this edge dashed.
    expect(contrast(BRICK.edge, YARD)).toBeGreaterThanOrEqual(3);
    // The clay edge also reads on the clay itself (the seams between a rod's parts).
    expect(contrast(CLAY.edge, CLAY.fill)).toBeGreaterThanOrEqual(3);
  });
});
