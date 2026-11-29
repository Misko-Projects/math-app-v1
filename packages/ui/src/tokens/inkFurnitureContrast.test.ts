/**
 * Felt & Stitch slice 11, review round 1: the felt edges that replaced ink must keep the cues a
 * child reads at 3:1 on every surface they meet in shipped content.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE } from './tokens';

const read = (rel: string) => readFileSync(resolve(__dirname, '..', rel), 'utf8');

/** `a` with `t` of `b` mixed over it (srgb), as color-mix(in srgb, b t, a). */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [ch(a), ch(b)];
  return `#${x
    .map((v, i) =>
      Math.round(v * (1 - t) + (y[i] as number) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

describe('felt edges that replaced ink keep 3:1 (slice 11 review)', () => {
  it("fraction-cut's knife buttons: the wooden knife reads on the paper face, at rest and on", () => {
    const css = read('widgets/fraction-cut/fraction-cut.css');
    expect(css).toContain('var(--disc-bg, var(--color-paper))');
    for (const face of [PALETTE.paper, PALETTE['sunshine-light']]) {
      // The knife's handle and blade are both edged in wood-deep.
      expect(contrastRatio(PALETTE['wood-deep'], face)).toBeGreaterThanOrEqual(3);
    }
  });

  it("compare's thumb: its silhouette reads on the cream tile and on the picked sunshine tile", () => {
    const tsx = read('widgets/compare/CompareWidget.tsx');
    expect(tsx).toMatch(
      /fill="var\(--color-sunshine-light\)"[\s\S]{0,260}stroke="var\(--color-wood-deep\)"/,
    );
    for (const face of [PALETTE.cloud, PALETTE['sunshine-light']]) {
      expect(contrastRatio(PALETTE['wood-deep'], face)).toBeGreaterThanOrEqual(3);
    }
  });

  it("the hundred-chart token's inner band reads on every cell, also under the demo's column tint", () => {
    const css = read('widgets/hundred-chart/hundred-chart.css');
    expect(css).toContain('box-shadow: inset 0 0 0 3px var(--color-wood-deep)');
    expect(css).toContain('color-mix(in srgb, var(--color-sea-deep) 12%, transparent)');
    // On the picked cell (the dark ink face, review R2) the band is light sunshine instead.
    expect(css).toMatch(
      /\.ni-hc__token\[data-on="picked"\] \{\s*box-shadow: inset 0 0 0 3px var\(--color-sunshine\);/,
    );
    expect(read('widgets/hundred-chart/HundredChartWidget.tsx')).toContain('data-on={');
    for (const ground of [PALETTE.ink, mix(PALETTE.ink, PALETTE['sea-deep'], 0.12)]) {
      expect(contrastRatio(PALETTE.sunshine, ground)).toBeGreaterThanOrEqual(3);
    }
    for (const cell of [PALETTE.cloud, PALETTE.paper]) {
      for (const ground of [cell, mix(cell, PALETTE['sea-deep'], 0.12)]) {
        expect(contrastRatio(PALETTE['wood-deep'], ground)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
