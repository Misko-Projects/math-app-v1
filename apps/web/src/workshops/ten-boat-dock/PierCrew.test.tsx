// The Pebblings on the pier show how many do not fit, however many the answer makes (R1 of #175):
// ten are drawn, and beyond ten a felt tag says how many there are.

import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PierCrew, TenBoat } from './DockScene';

/** Every root a test mounted: each is unmounted and its host removed after the test. */
const mounted: { root: Root; host: HTMLDivElement }[] = [];
afterEach(() => {
  for (const { root, host } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

function mount(node: ReactNode): HTMLDivElement {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ root, host });
  act(() => root.render(node));
  return host;
}

const render = (aboard: number, wait = 0) =>
  mount(<PierCrew view={{ seats: true, sails: false, aboard, wait }} />);

describe('the boat moored and under way (evidence note on #175)', () => {
  const boat = (view: Parameters<typeof TenBoat>[0]['view']) =>
    mount(<TenBoat view={view} momentKey={1} />);

  it('a right answer on an item not about ten sets the sail; moored, it is furled', () => {
    const moored = boat(null);
    expect(moored.querySelector('[data-part="sail-furled"]')).not.toBeNull();
    expect(moored.querySelector('[data-part="sail"]')).toBeNull();
    const underWay = boat({ seats: false, sails: true });
    expect(underWay.querySelector('[data-part="sail"]')).not.toBeNull();
    expect(underWay.querySelector('[data-part="sail-furled"]')).toBeNull();
    expect(underWay.querySelector('[data-testid="dock-boat"]')?.getAttribute('data-sails')).toBe(
      'true',
    );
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
