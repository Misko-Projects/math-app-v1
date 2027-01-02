// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  handOver,
  isWaiting,
  noteShown,
  onWaiting,
  resetHandoverForTests,
  takeWaiting,
  together,
} from './handover';
import type { RequestResult } from './hub';

const ADA = 'ADA';
const LEO = 'leo';
const result = (over: Partial<RequestResult> = {}): RequestResult => ({
  requestId: 'r1',
  materials: { stone: 2 },
  decor: ['telescope'],
  ...over,
});

afterEach(resetHandoverForTests);

describe('what a request earned while its island was gone (#376)', () => {
  it('waits for the child who earned it, and is taken once', () => {
    handOver(ADA, result());
    expect(isWaiting(LEO)).toBe(false);
    expect(takeWaiting(LEO)).toBeNull();
    // The id's letter case is the address bar's.
    expect(takeWaiting('ada')).toEqual(result());
    expect(isWaiting(ADA)).toBe(false);
    expect(takeWaiting(ADA)).toBeNull();
    // Told again, nothing of it is new.
    handOver(ADA, result());
    expect(isWaiting(ADA)).toBe(false);
  });

  it('a later result of the same request replaces the earlier one', () => {
    handOver(ADA, result({ materials: {}, decor: [] }));
    expect(isWaiting(ADA)).toBe(false);
    handOver(ADA, result({ decor: [] }));
    handOver(ADA, result());
    expect(takeWaiting(ADA)).toEqual(result());
  });

  it('keeps what the materials did for the Lighthouse with them (#369)', () => {
    const lighthouse = {
      line: 'ui.project.lighthouse.more',
      // Its own code's (`lighthouse/rules.test.ts`).
      after: (earlier: unknown) => ({ earlier }),
    } as unknown as RequestResult['lighthouse'];
    handOver(ADA, result({ lighthouse }));
    expect(takeWaiting(ADA)).toEqual(result({ lighthouse }));
    // The materials were shown: what comes later brings neither again.
    handOver(ADA, result({ lighthouse, decor: ['telescope', 'moon-lamp'] }));
    const later = takeWaiting(ADA);
    expect(later).toEqual(result({ materials: {}, decor: ['moon-lamp'] }));
    // Beside what shows, it takes nothing away: neither later decor nor materials that are no help.
    const shows = result({ lighthouse });
    expect(together(shows, later as RequestResult).lighthouse).toBe(lighthouse);
    expect(together(shows, result({ lighthouse: null })).lighthouse).toBe(lighthouse);
    expect(together(result({}), shows).lighthouse).toEqual({ earlier: undefined });
    // Two that helped are one box: the later one is told of the first.
    expect(together(shows, shows).lighthouse).toEqual({ earlier: lighthouse });
  });

  it('brings only what no island has shown', async () => {
    const moments = Promise.resolve({ jarFilled: { places: 5, shells: 5 } });
    noteShown(ADA, result({ decor: ['telescope'], moments }));
    handOver(ADA, result({ decor: ['telescope', 'moon-lamp'], road: 4, moments }));
    expect(takeWaiting(ADA)).toEqual({
      requestId: 'r1',
      materials: {},
      decor: ['moon-lamp'],
      road: 4,
    });
    // The road and the second piece are shown by now as well.
    handOver(ADA, result({ decor: ['telescope', 'moon-lamp'], road: 4, moments }));
    expect(takeWaiting(ADA)).toBeNull();
  });

  it('two requests are one arrival: sums, every piece, the furthest stone and all their cards', async () => {
    handOver(
      ADA,
      result({
        road: 5,
        moments: Promise.resolve({ workshopId: 'bakery', mastered: ['ADD.01' as never] }),
      }),
    );
    handOver(
      ADA,
      result({
        requestId: 'r2',
        materials: { stone: 1, gem: 1 },
        road: 4,
        moments: Promise.resolve({ workshopId: 'market', jarFilled: { places: 5, shells: 5 } }),
      }),
    );
    const { moments, ...both } = takeWaiting(ADA) as RequestResult;
    expect(both).toEqual({
      requestId: 'r2',
      materials: { stone: 3, gem: 1 },
      decor: ['telescope', 'telescope'],
      road: 5,
    });
    expect(await moments).toEqual({
      workshopId: 'bakery',
      mastered: ['ADD.01'],
      jarFilled: { places: 5, shells: 5 },
    });
  });

  it('keeps the one request’s cards when the other brought none', async () => {
    const jarFilled = { places: 5, shells: 5 };
    handOver(ADA, result({ moments: Promise.resolve({ jarFilled }) }));
    handOver(ADA, result({ requestId: 'r2' }));
    expect(await takeWaiting(ADA)?.moments).toEqual({ jarFilled });
  });

  it('tells the open island when a result starts and stops waiting', () => {
    const tell = vi.fn();
    const stop = onWaiting(tell);
    handOver(ADA, result());
    expect(tell).toHaveBeenCalledTimes(1);
    takeWaiting(ADA);
    expect(tell).toHaveBeenCalledTimes(2);
    takeWaiting(ADA);
    stop();
    handOver(ADA, result({ requestId: 'r2' }));
    expect(tell).toHaveBeenCalledTimes(2);
  });
});
