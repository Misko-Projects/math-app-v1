// The lantern string's tally (#27 W2): one lantern per question, lit only when the runner counted a
// light for it, so the lit lanterns are always the lights made (`materialEarned`).

import { describe, expect, it } from 'vitest';
import { createGroveTally, newMarks } from './GroveScene';

describe('the lantern tally', () => {
  it('lights a resolved question while the runner has a light for it, else passes it', () => {
    expect(newMarks({ done: 0, lit: 0 }, 1, 1)).toEqual(['lit']);
    // A second wrong: resolved, no light.
    expect(newMarks({ done: 1, lit: 1 }, 2, 1)).toEqual(['passed']);
    // A right answer past the request's reward: the runner deals no light, the lantern is passed.
    expect(newMarks({ done: 6, lit: 6 }, 7, 6)).toEqual(['passed']);
    // Seen late: two questions at once, one light between them.
    expect(newMarks({ done: 2, lit: 1 }, 4, 2)).toEqual(['lit', 'passed']);
    // Nothing new: a light counted before its question is resolved waits for it.
    expect(newMarks({ done: 3, lit: 2 }, 3, 3)).toEqual([]);
  });

  it('keeps the marks in order and tells its listeners', () => {
    const tally = createGroveTally();
    let told = 0;
    tally.subscribe(() => {
      told += 1;
    });
    tally.add(['lit']);
    tally.add([]);
    tally.add(['passed', 'lit']);
    expect(tally.marks()).toEqual(['lit', 'passed', 'lit']);
    expect(told).toBe(2);
  });
});
