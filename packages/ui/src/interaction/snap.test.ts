import { describe, expect, it } from 'vitest';
import { distanceToRect, findSnapTarget, rectCenter, scaledReach, translateRect } from './snap';

const basket = { left: 100, top: 100, width: 200, height: 100 };
const jar = { left: 400, top: 100, width: 100, height: 100 };

describe('snap geometry', () => {
  it('measures distance to a rect edge (0 inside)', () => {
    expect(distanceToRect({ x: 150, y: 150 }, basket)).toBe(0);
    expect(distanceToRect({ x: 60, y: 150 }, basket)).toBe(40);
    expect(distanceToRect({ x: 150, y: 260 }, basket)).toBe(60);
    expect(distanceToRect({ x: 70, y: 60 }, basket)).toBe(50); // corner: 3-4-5
  });

  it('snaps to a target within the radius and not beyond it (06 §4: 48 px)', () => {
    const targets = [{ id: 'basket', rect: basket }];
    expect(findSnapTarget({ x: 100 - 48, y: 150 }, targets, 48)).toBe('basket');
    expect(findSnapTarget({ x: 100 - 49, y: 150 }, targets, 48)).toBeNull();
    expect(findSnapTarget({ x: 150, y: 150 }, targets, 0)).toBe('basket');
  });

  it('picks the nearest target, and inside beats near', () => {
    const targets = [
      { id: 'basket', rect: basket },
      { id: 'jar', rect: jar },
    ];
    expect(findSnapTarget({ x: 340, y: 150 }, targets, 48)).toBe('basket'); // 40 vs 60
    expect(findSnapTarget({ x: 370, y: 150 }, targets, 48)).toBe('jar'); // 70 vs 30
    expect(findSnapTarget({ x: 450, y: 150 }, targets, 400)).toBe('jar'); // inside jar
  });

  it('skips disabled targets', () => {
    const targets = [
      { id: 'basket', rect: basket, enabled: false },
      { id: 'jar', rect: jar },
    ];
    expect(findSnapTarget({ x: 150, y: 150 }, targets, 48)).toBeNull();
    expect(findSnapTarget({ x: 150, y: 150 }, targets, 400)).toBe('jar');
  });

  it('leaves an item let go inside the place it is in already, however near the next one is', () => {
    const bin = { left: 100, top: 216, width: 200, height: 100 }; // 16 px under the basket
    const targets = [
      { id: 'basket', rect: basket, enabled: false, home: true },
      { id: 'bin', rect: bin },
    ];
    expect(findSnapTarget({ x: 200, y: 192 }, targets, 48)).toBeNull(); // 24 px from the bin
    expect(findSnapTarget({ x: 200, y: 200 }, targets, 120)).toBeNull(); // on its own edge
    expect(findSnapTarget({ x: 200, y: 201 }, targets, 48)).toBe('bin'); // between the two
    expect(findSnapTarget({ x: 200, y: 250 }, targets, 48)).toBe('bin');
  });

  it('lets the place under the finger decide first, however the item is held', () => {
    const bin = { left: 100, top: 216, width: 200, height: 100 }; // 16 px under the basket
    const targets = [
      { id: 'basket', rect: basket, enabled: false, home: true },
      { id: 'bin', rect: bin },
      { id: 'full', rect: jar, enabled: false },
    ];
    const at = (fingerY: number, centreY: number) =>
      findSnapTarget({ x: 200, y: centreY }, targets, 48, { x: 200, y: fingerY });
    // Held 32 px under its middle, the finger 8 px inside the bin: the middle is still in the basket.
    expect(at(224, 192)).toBe('bin');
    // Held 32 px over its middle, the finger 8 px inside the basket: the middle is in the bin.
    expect(at(192, 224)).toBeNull();
    // The finger between the two: the middle decides, as without a finger.
    expect(at(208, 176)).toBeNull();
    expect(at(208, 240)).toBe('bin');
    // Under both, the middle in reach of the bin, then out of it.
    expect(at(380, 348)).toBe('bin');
    expect(at(400, 368)).toBeNull();
    // On a place that can't take it the item goes nowhere, as after a tap.
    expect(findSnapTarget({ x: 340, y: 230 }, targets, 48, { x: 410, y: 150 })).toBeNull();
  });

  it('treats a negative radius as 0', () => {
    expect(findSnapTarget({ x: 99, y: 150 }, [{ id: 'b', rect: basket }], -10)).toBeNull();
  });

  it('moves rects and finds centres', () => {
    expect(rectCenter(basket)).toEqual({ x: 200, y: 150 });
    expect(translateRect(basket, 10, -5)).toEqual({ left: 110, top: 95, width: 200, height: 100 });
  });
});

describe("scaledReach (a widget's own drop reach follows the child's snap distance, 06 §7)", () => {
  it('is unchanged at the default 48 px and scales with the setting', () => {
    expect(scaledReach(20, 48)).toBe(20);
    expect(scaledReach(20, 96)).toBe(40);
    expect(scaledReach(0.9, 24)).toBeCloseTo(0.45);
    expect(scaledReach(0.6, 120)).toBeCloseTo(1.5);
  });
});
