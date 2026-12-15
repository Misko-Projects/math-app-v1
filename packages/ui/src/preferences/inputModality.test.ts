import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { trackInputModality } from './inputModality';

// #36: a sheet or a moment card opened or closed by a touch shows no focus ring (WebKit draws one
// round the button `showModal()` or `autoFocus` focused, and round the opener given the focus
// back); a key shows them again.

describe('trackInputModality', () => {
  it('marks the document by the last kind of input: a press, then a key', () => {
    trackInputModality(document);
    const input = () => document.documentElement.getAttribute('data-input');
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(input()).toBe('pointer');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(input()).toBe('keyboard');
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    // A modifier on its own is not moving through the controls.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
    expect(input()).toBe('pointer');
  });

  it("is what the kit's focus ring answers to", () => {
    const css = readFileSync(new URL('../styles/primitives.css', import.meta.url), 'utf8');
    expect(css).toMatch(
      /\[data-input="pointer"\] \.ni-root :focus-visible \{\s*outline-color: transparent;/,
    );
  });
});
