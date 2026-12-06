// The parent area's accessibility check (06 §7: WCAG 2.2 AA): axe-core on the page as it is now,
// with the WCAG 2.0/2.1/2.2 A and AA rules. A failure lists each rule, its impact and the first
// elements it found, so the fix is visible in the test output.

import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export async function expectNoAxeViolations(page: Page, where: string): Promise<void> {
  const result = await new AxeBuilder({ page }).withTags(WCAG_AA_TAGS).analyze();
  const found = result.violations.map(
    (v) =>
      `${v.id} (${v.impact ?? 'n/a'}): ${v.help} at ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(', ')}`,
  );
  expect(found, `axe on ${where}`).toEqual([]);
}
