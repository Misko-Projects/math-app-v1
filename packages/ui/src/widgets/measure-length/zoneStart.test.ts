import { describe, expect, it } from 'vitest';
import { clampStart, endToEndFits, startBounds } from './zoneStart';

describe('measure-length start bounds (#261 review)', () => {
  // A 54 px unit in a zone 653 px long: a unit starting at 11.092 ends at 653 - 0.03 px.
  const b = startBounds(653, 54, 27, true);

  it('rounds the last start inwards, so a unit there ends inside the zone', () => {
    expect(b.hi).toBe(11.092);
    expect((b.hi + 1) * 54).toBeLessThanOrEqual(653);
  });

  it('the keyboard refuses a start one thousandth past the bound: the row is left unchanged', () => {
    // A row from a fractional start: 10.093, then end to end 11.093, one storage step too far.
    expect(endToEndFits(Math.round((10.093 + 1) * 1000) / 1000, b)).toBe(false);
    expect(endToEndFits(11.092, b)).toBe(true);
    expect(endToEndFits(10.093, b)).toBe(true);
  });

  it('a tap past the end is laid whole at the end; stacked, one before the start stays inside the lead', () => {
    expect(clampStart(11.5, b, true)).toBe(11.092);
    expect(clampStart(-0.9, b, true)).toBe(-0.5);
    expect(clampStart(0.1234, b, true)).toBe(0.123);
  });

  it('in landscape a start before the line is left as on main; the end is still bounded', () => {
    const land = startBounds(653, 54, 0, false);
    expect(land.lo).toBe(Number.NEGATIVE_INFINITY);
    expect(clampStart(-0.8, land, false)).toBe(-0.8);
    expect(clampStart(11.5, land, false)).toBe(11.092);
  });

  it('stacked, never before -1 (the engine floor), however long the lead', () => {
    expect(startBounds(653, 54, 200, true).lo).toBe(-1);
  });
});
