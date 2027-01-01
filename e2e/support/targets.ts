// The parent area's hit boxes (06 §3): shared by the Overview's and the Skills section's specs.

import { expect, type Page } from '@playwright/test';

/** Every action in the header and on the page, except links inside a sentence (06 §3). */
export async function expectTargets(page: Page, what: string): Promise<void> {
  const { small, overlaps, sideways } = await page
    .locator('header a, header button, main a, main button, main summary, main label:has(input)')
    .evaluateAll((els) => {
      const boxes = els
        .filter((el) => !el.closest('p'))
        .map((el) => ({
          r: el.getBoundingClientRect(),
          text: el.textContent?.trim() ?? '',
          bar: el.closest('header') !== null,
        }))
        .filter(({ r }) => r.width > 0 && r.height > 0);
      return {
        small: boxes
          .filter(({ r }) => Math.min(r.width, r.height) < 44)
          .map(({ r, text }) => `${text} ${r.width.toFixed(1)}×${r.height.toFixed(1)}`),
        // The bar stays while the page scrolls below it: only boxes on one layer are compared.
        overlaps: boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                a.bar === b.bar &&
                Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0.01 &&
                Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0.01,
            )
            .map((b) => `${a.text} | ${b.text}`),
        ),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
  expect(small, `${what}: targets ≥ 44 px`).toEqual([]);
  expect(overlaps, `${what}: hit boxes that overlap`).toEqual([]);
  expect(sideways, `${what}: no sideways scroll`).toBeLessThanOrEqual(0);
}
