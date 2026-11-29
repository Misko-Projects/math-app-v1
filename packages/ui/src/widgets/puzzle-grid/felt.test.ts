import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE } from '../../tokens/tokens';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = read('./puzzle-grid.css').replace(/\/\*[\s\S]*?\*\//g, '');
const art = read('./art.tsx');
/** color-mix(in srgb, sunshine-deep 60%, wood-deep), the rectangle piece's edge. */
const SUN_EDGE = (() => {
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const [a, b] = [PALETTE['sunshine-deep'], PALETTE['wood-deep']];
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round((ch(a, i) * 60 + ch(b, i) * 40) / 100)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
})();

/** The declarations of the first rule whose selector is exactly `sel`. */
function rule(sel: string): string {
  const at = css.indexOf(`\n${sel} {`);
  if (at < 0) throw new Error(`no rule ${sel}`);
  return css.slice(at, css.indexOf('}', at));
}

describe('puzzle-grid furniture in felt (slice 10)', () => {
  it('has no pre-felt colour literal', () => {
    expect(css).not.toMatch(/rgb\((38 70 83|42 157 143)/);
  });

  it('makes a card the wood felt key: same edge width, its lift, stitch and squish', () => {
    const card = rule('.ni-pz__card');
    expect(card).toContain('3px solid var(--color-wood-deep)');
    expect(card).toContain('var(--card-bg, var(--color-wood))');
    expect(rule('.ni-pz__card::before')).toContain('dashed');
    expect(rule('.ni-pz__card:active:not(:disabled)')).toContain('scale(0.96, 0.94)');
    expect(css).not.toContain('translateY');
    // Spent = a disabled key: dashed ink-soft, flat, no stitch; the border keeps its width.
    expect(rule('.ni-pz .ni-pz__card[data-spent="true"]')).not.toMatch(/border-width/);
    expect(rule('.ni-pz__card[data-spent="true"]::before')).toContain('display: none');
    expect(contrastRatio(PALETTE.ink, PALETTE.wood)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(PALETTE['ink-soft'], PALETTE.pebble)).toBeGreaterThanOrEqual(3);
  });

  it('keeps the card rings ≥ 3:1 on what they sit on (review R1)', () => {
    // Focus: the pad key's ring, outside the card on the tray's paper (inside, on wood, 2.6:1).
    const focus = rule('.ni-pz__card:focus-visible');
    expect(focus).toContain('outline: 4px solid var(--color-sea-deep)');
    expect(focus).toContain('outline-offset: 3px');
    expect(contrastRatio(PALETTE['sea-deep'], PALETTE.paper)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE['sea-deep'], PALETTE.wood)).toBeLessThan(3);
    // The demo's ring stays inside the card, in navy (the pad key's invite on wood).
    expect(rule('.ni-pz__card--lit')).toContain('var(--color-sea-dark)');
    for (const face of ['wood', 'sand', 'pebble'] as const) {
      expect(contrastRatio(PALETTE['sea-dark'], PALETTE[face])).toBeGreaterThanOrEqual(3);
    }
    // Spent wins over the piece cards' sand face (it is more specific).
    expect(rule('.ni-pz .ni-pz__card[data-spent="true"]')).toContain('var(--color-pebble)');
  });

  it('keeps a piece ≥ 2:1 on the sand face of its card', () => {
    expect(contrastRatio(PALETTE.sea, PALETTE.sand)).toBeGreaterThanOrEqual(2);
    expect(contrastRatio(SUN_EDGE, PALETTE.sand)).toBeGreaterThanOrEqual(2);
    expect(art).not.toMatch(/stroke=\{INK\}\s+strokeWidth="3"\s*\/>\s*\)/);
    // Only the rectangle's half line (meaning) stays ink; the Clear glyph's key shape takes the
    // pad's backspace glyph edge (wood-deep, slice 11: no ink outline around a filled shape).
    expect(art.match(/\{INK\}/g)).toHaveLength(1);
    expect(art).toContain('stroke="var(--color-wood-deep)"');
  });

  it('draws the look mark without an ink ring, ≥ 3:1 on every box it marks', () => {
    for (const ground of ['cloud', 'pebble', 'paper', 'sunshine-light'] as const) {
      expect(contrastRatio(PALETTE['coral-deep'], PALETTE[ground])).toBeGreaterThanOrEqual(3);
    }
  });

  it('tells a filled box from a given one by its sunk fill, not colour alone', () => {
    expect(rule('.ni-pz__cell[data-kind="filled"]')).toContain('inset 0 0 6px');
    expect(rule('.ni-pz__cell')).not.toContain('inset');
    expect(rule('.ni-pz__cell[data-kind="empty"]')).toContain('border-style: dashed');
  });
});
