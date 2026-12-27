// What a request brought back, on the island (#364), in Chromium: the box's height is taken from the
// map's, so even the most a request makes, with a laid stone or a piece of decor, stays low, leaves
// the request column its place, and draws every piece whole and large enough to count, in fives.
//
// Named "layout fit" so that `stories (fit K)` runs it (ci.yml FIT_K); a second or two.

import type { DecorId } from '@number-island/shared';
import { inkBox, planLine, UiProvider } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { content, frame, root, setupFitHarness } from '@/workshops/practice-pier/pierFitHarness';
import { ArrivedThings } from './ArrivedThings';

setupFitHarness();

/** Two rows of goods and the box's padding, px: the map loses no more than this. */
const HIGHEST = 100;
/** The request column starts at 634 px on the smallest screen, 473 px upright (800 wide). */
const WIDEST = 416;

const times = (id: string, n: number) => Array.from({ length: n }, () => id);
const CASES: Record<string, { stored: string[]; laid?: number; decor: string[] }> = {
  'the most, two products, and decor': {
    stored: [...times('light', 5), ...times('beam', 5)],
    decor: ['telescope'],
  },
  'the most of one product, and a laid stone': {
    stored: times('stone', 9),
    laid: 120,
    decor: [],
  },
  'the first stone': { stored: ['stone', 'stone'], laid: 1, decor: [] },
  'one thing': { stored: ['plank'], decor: [] },
  'only decor': { stored: [], decor: ['telescope'] },
};

async function show({ stored, laid, decor }: { stored: string[]; laid?: number; decor: string[] }) {
  root.render(
    <UiProvider
      ageMode="k"
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <div className="absolute bottom-24 left-4">
        <ArrivedThings
          stored={stored}
          laid={laid}
          decor={decor as DecorId[]}
          gameData={content.store.gameData}
          hidden={false}
        />
      </div>
    </UiProvider>,
  );
  for (let i = 0; i < 6; i += 1) await frame();
  return document.querySelector('[data-testid="arrived"]') as HTMLElement;
}

describe.each(['960x600', '800x1280'])("the arrivals' layout fit at %s", (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];

  it('every piece of decor is drawn whole inside the box', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const { id } of content.store.gameData.decor) {
      const chip = await show({ stored: times('light', 9), decor: [id] });
      const box = chip.getBoundingClientRect();
      const art = inkBox(chip.querySelector(`[data-decor-art="${id}"]`) as Element);
      if (!art) failing.push(`${id}: not drawn`);
      else if (
        art.left < box.left ||
        art.right > box.right ||
        art.top < box.top ||
        art.bottom > box.bottom
      )
        failing.push(`${id}: past the box`);
      // It is moved to its own middle, never onto the goods beside it.
      const goods = chip.querySelector('[data-arrived="stored"]')?.getBoundingClientRect();
      if (art && goods && art.left < goods.right + 4) failing.push(`${id}: on the goods`);
      if (box.height > HIGHEST) failing.push(`${id}: a box ${box.height} px high`);
    }
    expect(failing).toEqual([]);
  });

  it('a piece of decor alone is centred in the box on what it draws, its twinkle lit or not', async () => {
    await page.viewport(width, height);
    const off: string[] = [];
    for (const { id } of content.store.gameData.decor) {
      const chip = await show({ stored: [], decor: [id] });
      const box = chip.getBoundingClientRect();
      const svg = chip.querySelector(`[data-decor-art="${id}"]`) as Element;
      const twinkles = svg.querySelector('.art-glint') !== null;
      for (const skip of [undefined, '.art-glint']) {
        const art = inkBox(svg, skip);
        const x = ((art?.left ?? 0) + (art?.right ?? 0) - box.left - box.right) / 2;
        const y = ((art?.top ?? 0) + (art?.bottom ?? 0) - box.top - box.bottom) / 2;
        const most = twinkles ? 4 : 1;
        if (Math.abs(x) > most || Math.abs(y) > most)
          off.push(`${id}${skip ? ', twinkle out' : ''}: ${x.toFixed(1)}, ${y.toFixed(1)}`);
      }
    }
    expect(off).toEqual([]);
  });

  it.each(Object.entries(CASES))('%s', async (_, { stored, laid, decor }) => {
    await page.viewport(width, height);
    const chip = await show({ stored, laid, decor });
    const box = chip.getBoundingClientRect();
    expect(box.height).toBeLessThanOrEqual(HIGHEST);
    expect(box.width).toBeLessThanOrEqual(WIDEST);
    const pictures = [...chip.querySelectorAll('svg')].map((el) => el.getBoundingClientRect());
    expect(pictures).toHaveLength(
      (stored.length > 0 ? 1 : 0) + stored.length + (laid === undefined ? 0 : 1) + decor.length,
    );
    for (const p of pictures) {
      expect(p.left).toBeGreaterThanOrEqual(box.left);
      expect(p.right).toBeLessThanOrEqual(box.right);
      expect(p.top).toBeGreaterThanOrEqual(box.top);
      expect(p.bottom).toBeLessThanOrEqual(box.bottom);
      expect(Math.max(p.width, p.height)).toBeGreaterThanOrEqual(22);
    }
    // The stone's number is read by the child: at least 20 px, however long it is.
    const numeral = chip.querySelector('[data-arrived="road"] text');
    expect(numeral === null).toBe(laid === undefined);
    if (numeral) {
      const scale = (numeral as SVGTextElement).getScreenCTM()?.a ?? 0;
      expect(Number.parseFloat(getComputedStyle(numeral).fontSize) * scale).toBeGreaterThan(20);
    }
    // Goods in rows of five: the sixth starts a new row under the first.
    const goods = pictures.slice(1, 1 + stored.length);
    if (goods.length > 5) {
      expect(goods[5]?.left).toBeCloseTo(goods[0]?.left ?? -1, 0);
      expect(goods[5]?.top).toBeGreaterThanOrEqual(goods[0]?.bottom ?? Number.POSITIVE_INFINITY);
    }
  });
});
