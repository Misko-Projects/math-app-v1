import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { trackInputModality } from './inputModality';

// #36: a sheet or a moment card opened or closed by a touch shows no focus ring (WebKit draws one
// round the button `showModal()` or `autoFocus` focused, and round the opener given the focus
// back); a key shows them again.

/** A document's listeners and its root's attributes, enough for the tracker. */
function fakeDocument() {
  const attrs = new Map<string, string>();
  const listeners = new Map<string, ((e: { key?: string }) => void)[]>();
  const doc = {
    documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) },
    addEventListener: (type: string, fn: (e: { key?: string }) => void) =>
      listeners.set(type, [...(listeners.get(type) ?? []), fn]),
  };
  const fire = (type: string, e: { key?: string } = {}) => {
    for (const fn of listeners.get(type) ?? []) fn(e);
  };
  return { doc: doc as unknown as Document, fire, input: () => attrs.get('data-input') };
}

describe('trackInputModality', () => {
  it('marks the document by the last kind of input: a press, then a key', () => {
    const { doc, fire, input } = fakeDocument();
    trackInputModality(doc);
    trackInputModality(doc);
    fire('pointerdown');
    expect(input()).toBe('pointer');
    fire('keydown', { key: 'Tab' });
    expect(input()).toBe('keyboard');
    fire('pointerdown');
    // A modifier on its own is not moving through the controls.
    fire('keydown', { key: 'Shift' });
    expect(input()).toBe('pointer');
  });

  it("is what the kit's focus ring answers to", () => {
    const css = readFileSync(new URL('../styles/primitives.css', import.meta.url), 'utf8');
    expect(css).toMatch(
      /\[data-input="pointer"\] \.ni-root :focus-visible \{\s*outline-color: transparent;/,
    );
  });
});
