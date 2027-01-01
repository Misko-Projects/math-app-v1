// @vitest-environment node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

/*
 * A finger dragged down the page must never refresh it: a child would lose the activity. WebKit
 * (every iPad browser) reads the page's `overscroll-behavior` from <html> alone, Chromium has read
 * it from <body>, so both must say `none`. No desktop browser shows the difference, hence this check
 * of the stylesheet itself.
 */
const styles = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'styles.css'),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

it.each(['html', 'body'])('pulling down on %s does not refresh the page', (element) => {
  const rules = [...styles.matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter(([, selectors]) =>
    selectors?.split(',').some((s) => s.trim() === element),
  );
  expect(rules.map(([, , body]) => body).join('\n')).toMatch(/overscroll-behavior:\s*none;/);
});
