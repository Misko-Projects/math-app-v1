import { describe, expect, it } from 'vitest';
import { askAgainForFailedStyles } from './partStyles';

// What the page does with it, against the bundler's real helper: e2e/tests/part-styles.spec.ts.

const SITE = 'https://x.test';
const BAKERY = '/assets/Bakery-1.css';
const SHARED = '/assets/sprites-1.css';

/** The entry chunk's `import.meta`, once the app has started. */
function started(resolve: ImportMeta['resolve'] | null = (s) => new URL(s, SITE).href): ImportMeta {
  const meta = { url: `${SITE}/assets/index-1.js`, resolve } as unknown as ImportMeta;
  askAgainForFailedStyles(meta);
  return meta;
}

/** A tag the bundler added for `href`, that could not be loaded. */
function fails(href: string, rel = 'stylesheet'): void {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  document.head.append(link);
  link.dispatchEvent(new Event('error'));
  link.remove();
}

const file = (address: string) => address.split('#')[0];

describe('askAgainForFailedStyles (#378)', () => {
  it('gives a stylesheet that failed a new address each time, for the same file', () => {
    const meta = started();
    const first = meta.resolve(BAKERY);
    expect(first).toBe(`${SITE}${BAKERY}`);

    fails(first);
    const second = meta.resolve(BAKERY);
    fails(second);
    const third = meta.resolve(BAKERY);
    expect(new Set([first, second, third]).size).toBe(3);
    expect([second, third].map(file)).toEqual([first, first]);
  });

  it('keeps an address until it fails, so a stylesheet that loaded is not asked for again', () => {
    const meta = started();
    fails(meta.resolve(BAKERY));
    expect(meta.resolve(BAKERY)).toBe(meta.resolve(BAKERY));
  });

  it('remembers every stylesheet that failed, and leaves the others alone', () => {
    const meta = started();
    const before = [BAKERY, SHARED, '/assets/Other-1.css'].map((s) => meta.resolve(s));
    fails(before[0] as string);
    fails(before[1] as string);
    const after = [BAKERY, SHARED, '/assets/Other-1.css'].map((s) => meta.resolve(s));
    expect(after.map((address, i) => address === before[i])).toEqual([false, false, true]);
  });

  it('leaves scripts alone: a failed import is asked for again by the browser itself', () => {
    const meta = started();
    const script = meta.resolve('/assets/Bakery-1.js');
    fails(script, 'modulepreload');
    expect(meta.resolve('/assets/Bakery-1.js')).toBe(script);
  });

  it('works in a browser without import.meta.resolve', () => {
    const meta = started(null);
    const first = meta.resolve(BAKERY);
    expect(first).toBe(`${SITE}${BAKERY}`);
    fails(first);
    expect(meta.resolve(BAKERY)).not.toBe(first);
  });
});
