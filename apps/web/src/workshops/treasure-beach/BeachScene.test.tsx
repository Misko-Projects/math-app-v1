// What the beach shows for the moment on screen (#28 W4, review R1 of PR #176): a lesson turn
// answered wrong shows its dig or its closed chest, though no cue is on screen; and the result is
// said in a polite live region, outside the picture, so a screen reader hears it without moving
// focus.

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import type { SceneMoment } from '@/workshops/play/RequestPlay';
import { createTrayTally } from '../play/tray';
import { BeachBottom, viewFor } from './BeachScene';

const LINE = {
  widget: {
    format: 'number-line-place',
    min: 0,
    max: 20,
    ticksEvery: 1,
    labelsEvery: 5,
    target: 3,
    mode: 'place',
    snap: 'tick',
    vertical: false,
    valueScale: 1,
  },
  response: { kind: 'placement', value: 1 },
} as const satisfies NonNullable<SceneMoment['given']>;

const ORDER = {
  widget: { format: 'order' } as never,
  response: { kind: 'numbers', values: [3, 2, 1] },
} as const satisfies NonNullable<SceneMoment['given']>;

describe('the beach after a lesson turn', () => {
  it('a missed turn shows its dig, or its closed chest; nothing without a miss or a cue', () => {
    expect(viewFor({ cue: null, given: LINE, missed: true })).toEqual({
      kind: 'dig',
      dig: expect.objectContaining({ warmth: 'warm' }),
    });
    expect(viewFor({ cue: null, given: ORDER, missed: true })).toEqual({
      kind: 'chest',
      open: false,
    });
    expect(viewFor({ cue: null, given: LINE })).toBeNull();
    expect(viewFor({ cue: null, given: null, missed: true })).toBeNull();
  });

  it('draws the rays and says the result outside the picture', () => {
    const html = (moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>) => {
      const host = document.createElement('div');
      const root = createRoot(host);
      act(() =>
        root.render(
          <BeachBottom done={1} total={4} reward={3} tally={createTrayTally()} moment={moment} />,
        ),
      );
      const out = host.innerHTML;
      act(() => root.unmount());
      return out;
    };
    const missed = html({ key: 'lesson:1:0', cue: null, given: LINE, missed: true });
    expect(missed).toContain('data-rays="2"');
    expect(missed).toMatch(/aria-live="polite"[^>]*>[^<]+</);
    const idle = html({ key: 'lesson:1:0', cue: null, given: null });
    expect(idle).toContain('data-rays="0"');
    expect(idle).toMatch(/aria-live="polite"[^>]*><\/span>/);
    // The live region is not inside the picture (role="img" hides its children).
    expect(missed.indexOf('aria-live')).toBeLessThan(missed.indexOf('role="img"'));
  });
});
