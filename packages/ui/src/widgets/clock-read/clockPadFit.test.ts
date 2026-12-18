// The typed-time pad in kindergarten mode (06 §4, Refs #268): 80 px keys wherever a pad fits beside
// the face and the answer, 78 px only where none does. The numbers are the drawn widths measured
// in Chromium (the face 284 px, the answer 232.2 px before typing; the widget's content width and
// its pad area's height at each screen).
import { describe, expect, it } from 'vitest';
import {
  K_ANSWER_GROWTH_PX,
  K_PAD_NARROW_PX,
  K_PAD_TALL_PX,
  K_PAD_WIDE_PX,
  K_ROW_GAP_PX,
  kClockPadFit,
} from './ClockReadWidget';

const at = (inner: number, height: number) =>
  kClockPadFit({ inner, height, face: 284, answer: 232.2, gap: K_ROW_GAP_PX });

describe('kClockPadFit', () => {
  it('measures the pads at 80 px keys: 3 × 4 is 264 × 372 px, 4 × 3 is 356 px wide', () => {
    expect(K_PAD_TALL_PX).toBe(4 * 84 + 3 * 12);
    expect(K_PAD_NARROW_PX).toBe(3 * 80 + 2 * 12);
    expect(K_PAD_WIDE_PX).toBe(4 * 80 + 3 * 12);
    expect(K_ROW_GAP_PX).toBe(24);
    expect(K_ANSWER_GROWTH_PX).toBe(16);
  });

  it('78 px keys only where no pad fits: 06 §4’s band, 960 × 600 to 1038 × 605', () => {
    // The content is the screen's width less 126 px, the area its height less 234 px.
    expect(at(834, 366)).toEqual({ pad: 'tight', gap: 24 });
    expect(at(874, 366)).toEqual({ pad: 'tight', gap: 24 });
    expect(at(898, 366)).toEqual({ pad: 'tight', gap: 24 });
    // 1038 × 605: 912 px wide, 371 px tall; one pixel more either way and a pad fits.
    expect(at(912, 371)).toEqual({ pad: 'tight', gap: 24 });
    expect(at(913, 371).pad).toBe('wide');
    expect(at(912, 372).pad).toBe('tall');
  });

  it('beside the minute lens (a 268 px face) the band ends at 1022 × 605', () => {
    const lens = (inner: number, height: number) =>
      kClockPadFit({ inner, height, face: 268, answer: 232.2, gap: K_ROW_GAP_PX });
    // 268 + 232.2 + 16 + 356 + 2 × 12 = 896.2.
    expect(lens(896, 371).pad).toBe('tight');
    expect(lens(897, 366)).toEqual({ pad: 'wide', gap: 12 });
    expect(lens(898, 366)).toEqual({ pad: 'wide', gap: 12 });
    expect(lens(834, 372).pad).toBe('tall');
  });

  it('the 3 × 4 pad at 80 px where the area is 372 px tall and the row fits', () => {
    // 1024 × 640 and 1024 × 768: 284 + 232.2 + 16 + 264 + 2 × 24 = 844.2 of 898 px.
    expect(at(898, 372)).toEqual({ pad: 'tall', gap: 24 });
    expect(at(898, 582)).toEqual({ pad: 'tall', gap: 24 });
    // 960 wide with an area 372 px tall or more (960 × 640 and taller): 844.2 of 834 px with
    // 24 px gaps, 820.2 with 12 px.
    expect(at(834, 412)).toEqual({ pad: 'tall', gap: 12 });
    expect(at(834, 582)).toEqual({ pad: 'tall', gap: 12 });
    // One pixel short of the pad's height: not the 3 × 4 pad.
    expect(at(898, 371).pad).toBe('tight');
  });

  it('the 4 × 3 pad at 80 px on a short area whose row holds it (1040 × 600 and wider)', () => {
    // 284 + 232.2 + 16 + 356 + 2 × 12 = 912.2: 1040 × 600's 914 px, with 12 px gaps.
    expect(at(914, 366)).toEqual({ pad: 'wide', gap: 12 });
    expect(at(912, 366).pad).toBe('tight');
    // 936.2 with 24 px gaps: 1100 × 600's 974 px and 1280 × 600's 1154 px.
    expect(at(974, 366)).toEqual({ pad: 'wide', gap: 24 });
    expect(at(1154, 366)).toEqual({ pad: 'wide', gap: 24 });
  });

  it('keeps the usual gap where the row fits with it, and narrows it only to 12 px', () => {
    expect(kClockPadFit({ inner: 1154, height: 582, face: 388, answer: 232.2, gap: 36 })).toEqual({
      pad: 'tall',
      gap: 36,
    });
    expect(kClockPadFit({ inner: 820.2, height: 582, face: 284, answer: 232.2, gap: 36 })).toEqual({
      pad: 'tall',
      gap: 12,
    });
    expect(kClockPadFit({ inner: 820, height: 582, face: 284, answer: 232.2, gap: 36 }).pad).toBe(
      'tight',
    );
  });
});
