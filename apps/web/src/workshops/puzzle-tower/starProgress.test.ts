// @vitest-environment node
// The Puzzle Tower's star (#33 W13): one run per finished puzzle, closed exactly when the request
// is finished; the summary's piece and line only when the piece was really granted; the needle's
// view for each cue.

import { PARAMS } from '@number-island/engine';
import { describe, expect, it } from 'vitest';
import { needleView } from './PuzzleScene';
import { earnedPiece, starStitch, summaryLine } from './starProgress';

describe('starStitch: the star stitched so far', () => {
  it('nothing finished: no run, open', () => {
    expect(starStitch(0, 6)).toEqual({ runs: 0, total: 6, stitched: 0, closed: false });
  });

  it('part finished: one run per finished puzzle, open', () => {
    expect(starStitch(2, 8)).toEqual({ runs: 2, total: 8, stitched: 0.25, closed: false });
  });

  it('all finished: closed', () => {
    expect(starStitch(7, 7)).toEqual({ runs: 7, total: 7, stitched: 1, closed: true });
  });

  it('a request of no puzzle stitches nothing and never closes', () => {
    expect(starStitch(0, 0)).toEqual({ runs: 0, total: 0, stitched: 0, closed: false });
    expect(starStitch(3, 0)).toEqual({ runs: 0, total: 0, stitched: 0, closed: false });
  });

  it('a request of one puzzle: open, then closed by it', () => {
    expect(starStitch(0, 1).closed).toBe(false);
    expect(starStitch(1, 1)).toEqual({ runs: 1, total: 1, stitched: 1, closed: true });
  });

  it('never more runs than puzzles, never fewer than none', () => {
    expect(starStitch(9, 6)).toEqual({ runs: 6, total: 6, stitched: 1, closed: true });
    expect(starStitch(-2, 6).runs).toBe(0);
  });

  // The planner's requests hold 5–10 items (K and G1: 5–8; G2 up: 6–10) and a lesson or two
  // before them; every length up to 16 is tried, every step of it.
  const longest = PARAMS.planner.requestItemsG2[1] + 6;
  it.each(Array.from({ length: longest }, (_, i) => i + 1))(
    'a request of %i: a run per step, closed only at the last',
    (total) => {
      for (let done = 0; done <= total; done += 1) {
        const s = starStitch(done, total);
        expect(s.runs).toBe(done);
        expect(s.stitched).toBeCloseTo(done / total);
        expect(s.closed).toBe(done === total);
      }
    },
  );

  it('the planner’s lengths are within those tried', () => {
    expect(PARAMS.planner.requestItemsK[0]).toBeGreaterThanOrEqual(1);
    expect(PARAMS.planner.requestItemsK[1]).toBeLessThanOrEqual(longest);
  });
});

describe('the summary’s piece and line: only what was really granted', () => {
  it('complete with decor: the piece and the new-thing line', () => {
    expect(earnedPiece('complete', ['moon-lamp'])).toBe('moon-lamp');
    expect(summaryLine('complete', ['moon-lamp'])).toBe('ui.puzzle.done');
  });

  it('complete without decor: no piece, the plain line', () => {
    expect(earnedPiece('complete', [])).toBeNull();
    expect(earnedPiece('complete', undefined)).toBeNull();
    expect(summaryLine('complete', [])).toBe('ui.pier.done');
    expect(summaryLine('complete', undefined)).toBe('ui.pier.done');
  });

  it.each(['wind-down', 'child-exit'])('%s: no piece, the plain line', (reason) => {
    expect(earnedPiece(reason, ['telescope'])).toBeNull();
    expect(summaryLine(reason, ['telescope'])).toBe('ui.pier.done');
  });
});

describe('needleView: the needle for the cue on screen', () => {
  const given = { widget: {}, response: { kind: 'number', value: 0 } };
  it('no cue: idle at the thread’s end', () => {
    expect(needleView({ cue: null, given: null } as never)).toBe('idle');
  });
  it.each(['right', 'onward'] as const)('%s: a run is made', (kind) => {
    expect(needleView({ cue: { kind }, given } as never)).toBe('made');
  });
  it('again: the needle waits beside the star', () => {
    expect(needleView({ cue: { kind: 'again' }, given } as never)).toBe('waiting');
  });
  it('again, and the child is at work on the next try: back at the thread’s end', () => {
    expect(needleView({ cue: { kind: 'again' }, given: null } as never)).toBe('idle');
  });
  it('a missed lesson turn: waiting, until the child touches the widget', () => {
    expect(needleView({ cue: null, given, missed: true } as never)).toBe('waiting');
    expect(needleView({ cue: null, given: null } as never)).toBe('idle');
  });
});
