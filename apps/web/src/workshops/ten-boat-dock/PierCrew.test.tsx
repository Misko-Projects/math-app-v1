// The Pebblings on the pier show how many do not fit, however many the answer makes (R1 of #175):
// ten are drawn, and beyond ten a felt tag says how many there are.

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PierCrew, TenBoat } from './DockScene';

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

function render(aboard: number, wait = 0) {
  host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<PierCrew view={{ seats: true, sails: false, aboard, wait }} />));
  return host;
}

describe('the boat moored and under way (evidence note on #175)', () => {
  const boat = (view: Parameters<typeof TenBoat>[0]['view']) => {
    host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(<TenBoat view={view} momentKey={1} />));
    return host;
  };

  it('a right answer on an item not about ten sets the sail; moored, it is furled', () => {
    const moored = boat(null);
    expect(moored.querySelector('[data-part="sail-furled"]')).not.toBeNull();
    expect(moored.querySelector('[data-part="sail"]')).toBeNull();
    host?.remove();
    const underWay = boat({ seats: false, sails: true });
    expect(underWay.querySelector('[data-part="sail"]')).not.toBeNull();
    expect(underWay.querySelector('[data-part="sail-furled"]')).toBeNull();
    expect(underWay.querySelector('[data-testid="dock-boat"]')?.getAttribute('data-sails')).toBe(
      'true',
    );
    host?.remove();
    // A wrong answer leaves it furled.
    expect(boat({ seats: false, sails: false }).querySelector('[data-part="sail"]')).toBeNull();
  });
});

describe('the Pebblings who do not fit', () => {
  it('7 + 15 on the pad: ten drawn and a tag of twelve', () => {
    const el = render(7 + 15);
    expect(el.querySelector('[data-testid="dock-pier-over"]')?.children).toHaveLength(10);
    const tag = el.querySelector('[data-testid="dock-pier-more"]');
    expect(tag?.textContent).toBe('12');
  });

  it('up to ten: every one drawn, no tag', () => {
    const el = render(13);
    expect(el.querySelector('[data-testid="dock-pier-over"]')?.children).toHaveLength(3);
    expect(el.querySelector('[data-testid="dock-pier-more"]')).toBeNull();
  });

  it('with some waiting too, the pier never holds more than five columns; the tag counts all', () => {
    const el = render(99, 4);
    const drawn = (id: string) =>
      el.querySelector(`[data-testid="dock-pier-${id}"]`)?.children.length ?? 0;
    expect(drawn('wait')).toBe(4);
    expect(Math.ceil(drawn('over') / 2) + Math.ceil(drawn('wait') / 2)).toBeLessThanOrEqual(5);
    expect(el.querySelector('[data-testid="dock-pier-more"]')?.textContent).toBe('89');
    // Ten waiting fill the pier: only the tag tells who does not fit.
    const full = render(15, 10);
    expect(full.querySelector('[data-testid="dock-pier-over"]')).toBeNull();
    expect(full.querySelector('[data-testid="dock-pier-more"]')?.textContent).toBe('5');
  });

  it('nobody over and nobody waiting: nothing on the pier', () => {
    expect(render(8).children).toHaveLength(0);
  });
});
