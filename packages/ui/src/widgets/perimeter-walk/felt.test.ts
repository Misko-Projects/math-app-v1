import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE } from '../../tokens/tokens';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = read('./perimeter-walk.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tsx = read('./PerimeterWalkWidget.tsx');

describe('perimeter-walk in felt (#17 slice 6a)', () => {
  it('has no colour literal and no pre-felt ink', () => {
    expect(css).not.toMatch(/rgb\(/);
  });

  it('draws no dash pattern on a length a child measures: the fence and the reference', () => {
    const block = (sel: string) => css.match(new RegExp(`\\n${sel} \\{([^}]*)\\}`))?.[1] ?? '';
    for (const sel of ['\\.ni-pwalk__side', '\\.ni-pwalk__side--walked', '\\.ni-pwalk__ref-rect']) {
      expect(block(sel), sel).not.toMatch(/dasharray/);
    }
    // Walked against not walked: 9 px against 3 px (weight, not only colour).
    expect(block('\\.ni-pwalk__side')).toMatch(/stroke-width: 3px/);
    expect(block('\\.ni-pwalk__side--walked')).toMatch(/stroke-width: 9px/);
  });

  it('puts side numbers on cream felt plaques with a wood edge, never an ink-outlined pad key', () => {
    const label = css.match(/\n\.ni-pwalk__label \{([^}]*)\}/)?.[1] ?? '';
    expect(label).toMatch(/border: 3px solid var\(--color-wood-deep\)/);
    expect(label).toMatch(/var\(--color-paper\)/);
    expect(label).not.toMatch(/border[^;]*--color-ink\)/);
    expect(tsx).not.toMatch(/ni-pwalk__label[^']*ni-pad__key/);
    // The edge holds 3:1 on the paper and on the sand the widget sits on.
    expect(contrastRatio(PALETTE['wood-deep'], PALETTE.paper)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE['wood-deep'], PALETTE.sand)).toBeGreaterThanOrEqual(3);
  });

  it('uses the app\u2019s felt stepper keys for the design steppers', () => {
    expect(tsx.match(/ni-pad__key ni-stepper__key ni-pwalk__step/g)).toHaveLength(2);
    expect(css).not.toMatch(/\.ni-pwalk__step \{[^}]*border: 3px solid var\(--color-ink\)/);
  });
});
