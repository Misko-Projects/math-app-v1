// The lantern tally (#27 W2): the lanterns lit and the task whose right answer made the full string
// glow; listeners hear only real changes.

import { describe, expect, it } from 'vitest';
import { createGroveTally } from './GroveScene';

describe('the lantern tally', () => {
  it('keeps the lanterns lit and the glow, and tells its listeners only of changes', () => {
    const tally = createGroveTally();
    let told = 0;
    tally.subscribe(() => {
      told += 1;
    });
    tally.set({ lit: 1 });
    tally.set({ lit: 1 });
    tally.set({ glow: 'task-3' });
    expect([tally.lit(), tally.glow(), told]).toEqual([1, 'task-3', 2]);
    tally.set({ lit: 2 });
    expect(tally.glow()).toBe('task-3');
  });
});
