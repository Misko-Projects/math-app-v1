import { ITEM_FORMATS, type ItemFormat } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { COUNTING_PRAISE_FORMATS, praiseKey } from './praise';

const COUNTED = 'fb.correct.2';
const KEPT_TRYING = 'fb.correct.4';
const seeds = Array.from({ length: 400 }, (_, i) => i - 200);

describe('praiseKey: praise that fits the item (#34)', () => {
  const all: readonly ItemFormat[] = ITEM_FORMATS;

  it('never says "You counted carefully" after an item that is not counting', () => {
    for (const f of all.filter((x) => !COUNTING_PRAISE_FORMATS.includes(x))) {
      for (const s of seeds) {
        expect(praiseKey(f, s, 1)).not.toBe(COUNTED);
        expect(praiseKey(f, s, 2)).not.toBe(COUNTED);
      }
    }
  });

  it('dot-flash is not a counting format (seeing at a glance)', () => {
    expect(COUNTING_PRAISE_FORMATS).not.toContain('dot-flash');
  });

  it('never says "You kept trying" on a first try', () => {
    for (const f of all) for (const s of seeds) expect(praiseKey(f, s, 1)).not.toBe(KEPT_TRYING);
  });

  it('a first try varies over the lines that fit: four general, five when counting', () => {
    const heard = (f: ItemFormat) => new Set(seeds.map((s) => praiseKey(f, s, 1)));
    expect([...heard('number-pad')].sort()).toEqual([
      'fb.correct.1',
      'fb.correct.3',
      'fb.correct.5',
      'fb.correct.6',
    ]);
    expect([...heard('tap-count')].sort()).toEqual([
      'fb.correct.1',
      'fb.correct.2',
      'fb.correct.3',
      'fb.correct.5',
      'fb.correct.6',
    ]);
  });

  it('a right second try hears "You kept trying" about half the time, and other lines too', () => {
    const lines = seeds.map((s) => praiseKey('clock-read', s, 2));
    const kept = lines.filter((l) => l === KEPT_TRYING).length;
    expect(kept / lines.length).toBeCloseTo(0.5, 1);
    expect(new Set(lines.filter((l) => l !== KEPT_TRYING)).size).toBeGreaterThanOrEqual(3);
  });

  it('is deterministic', () => {
    expect(praiseKey('make-set', 17, 1)).toBe(praiseKey('make-set', 17, 1));
    expect(praiseKey('make-set', 17, 2)).toBe(praiseKey('make-set', 17, 2));
  });
});
