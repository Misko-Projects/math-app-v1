import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE } from '../../tokens/tokens';

const FELT_EDGE = '#9f7c55'; // color-mix(wood-deep 65%, sand-deep), as theme.css --felt-edge
const css = readFileSync(
  fileURLToPath(new URL('./base-ten-trade.css', import.meta.url)),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of the first rule whose selector is exactly `sel`. */
function rule(sel: string): string {
  const at = css.indexOf(`\n${sel} {`);
  if (at < 0) throw new Error(`no rule ${sel}`);
  return css.slice(at, css.indexOf('}', at));
}

describe('base-ten-trade furniture in felt (slice 10)', () => {
  it('has no pre-felt colour literal', () => {
    expect(css).not.toMatch(/rgb\((38 70 83|42 157 143)/);
  });

  it('draws no furniture edge in ink: only the picked ring and the pictorial pieces stay ink', () => {
    const inkEdges = [
      ...css.matchAll(/\n([^\n{}]+) \{[^}]*(?:border|outline)[^;]*var\(--color-ink\)/g),
    ].map((m) => m[1]?.trim());
    expect(inkEdges).toEqual([
      // A pictorial base-ten piece is a maths mark: its outline is its shape.
      '[data-tier="pictorial"] .ni-btt__piece',
      // The app's one picked ring (ink, 4 px), as .ni-pick.
      '.ni-btt__grab[data-selected="true"] > .ni-btt__piece',
    ]);
  });

  it('gives every focus ring the app ring (4 px sea-deep) and no box a third ring', () => {
    for (const m of css.matchAll(/:focus-visible[^{]*\{([^}]*)\}/g)) {
      const body = m[1] ?? '';
      if (body.includes('outline:'))
        expect(body).toContain('outline: 4px solid var(--color-sea-deep)');
    }
    // The box being typed into shows the entry box's writing line, never a halo ring.
    const active = rule('.ni-btt__box[data-state="active"]');
    expect(active).not.toMatch(/box-shadow/);
    // …and reads at a glance: solid navy on cream, unlike an empty box (dashed ink-soft on pale sky).
    expect(active).toContain('border-style: solid');
    expect(active).toContain('border-color: var(--color-sea-dark)');
    expect(active).toContain('--box-bg: var(--color-cloud)');
  });

  it('puts the answer boxes on the entry box: navy edge, dashed ink-soft only when empty', () => {
    expect(rule('.ni-btt__box')).toContain('3px solid var(--color-sea-dark)');
    expect(rule('.ni-btt__box[data-empty="true"]')).toContain('border-style: dashed');
    expect(rule('.ni-btt__box[data-empty="true"]')).toContain('var(--color-ink-soft)');
    expect(contrastRatio(PALETTE['ink-soft'], PALETTE['sky-light'])).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE['sea-dark'], PALETTE.paper)).toBeGreaterThanOrEqual(3);
  });

  it('edges the plus disc in warm felt, ≥ 3:1 on the tray and the card it sits on', () => {
    expect(rule('.ni-btt__plus')).toContain('3px solid var(--felt-edge)');
    for (const ground of ['sky-light', 'cloud'] as const) {
      expect(contrastRatio(FELT_EDGE, PALETTE[ground])).toBeGreaterThanOrEqual(3);
    }
  });

  it('draws the nest seagull in felt: only its eye and brow stay ink', () => {
    const tsx = readFileSync(
      fileURLToPath(new URL('./BaseTenTradeWidget.tsx', import.meta.url)),
      'utf8',
    );
    const at = tsx.indexOf('<svg className="ni-btt__gull"');
    const gull = tsx.slice(at, tsx.indexOf('</svg>', at));
    expect(gull.match(/stroke=\{GULL_EDGE\}/g)).toHaveLength(4);
    expect(gull.match(/var\(--color-ink\)/g)).toHaveLength(2);
  });

  it('presses Split and Group in the guide demo with the felt squish, not a slide', () => {
    const hi = rule('.ni-btt__trade.ni-btt__hi');
    expect(hi).toContain('scale(0.96, 0.94)');
    expect(hi).not.toContain('translateY');
  });
});
