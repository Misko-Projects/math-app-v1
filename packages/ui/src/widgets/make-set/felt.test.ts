import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE, type PaletteColor } from '../../tokens/tokens';

/** The hex of `var(--color-x)`, `var(--felt-edge)` or `color-mix(in srgb, var(--color-a) N%, var(--color-b))`. */
function resolve(css: string): string {
  const v = /^var\(--color-([a-z-]+)\)$/.exec(css);
  if (v) return PALETTE[v[1] as PaletteColor];
  if (css === 'var(--felt-edge)') return resolve(FELT_EDGE);
  const m =
    /^color-mix\(in srgb, var\(--color-([a-z-]+)\) (\d+)%, var\(--color-([a-z-]+)\)\)$/.exec(css);
  if (!m) throw new Error(`cannot resolve ${css}`);
  const [a, pct, b] = [PALETTE[m[1] as PaletteColor], Number(m[2]), PALETTE[m[3] as PaletteColor]];
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const out = [0, 1, 2].map((i) => Math.round((ch(a, i) * pct + ch(b, i) * (100 - pct)) / 100));
  return `#${out.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const FELT_EDGE = 'color-mix(in srgb, var(--color-wood-deep) 65%, var(--color-sand-deep))';
const ROPE_EDGE = 'color-mix(in srgb, var(--color-sunshine-deep) 60%, var(--color-wood-deep))';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = read('./make-set.css').replace(/\/\*[\s\S]*?\*\//g, '');
const art = read('./containers.tsx');

/** The declarations of the first rule whose selector is exactly `sel`. */
function rule(sel: string): string {
  const at = css.indexOf(`\n${sel} {`);
  if (at < 0) throw new Error(`no rule ${sel}`);
  return css.slice(at, css.indexOf('}', at));
}

describe('make-set furniture in felt (slice 10)', () => {
  it('draws no furniture edge in ink and no pre-felt colour literal', () => {
    expect(css).not.toMatch(/(border|outline)[^;]*var\(--color-ink\)/);
    expect(css).not.toMatch(/rgb\((38 70 83|42 157 143)/);
    expect(art).not.toMatch(/--color-ink\b/);
  });

  it('makes the ten-frame the kit felt mat, ≥ 2:1 on every container it sits in', () => {
    const frame = rule('.ni-mset__frame');
    expect(frame).toContain('4px solid var(--color-sea-deep)');
    expect(frame).toContain('var(--color-sea)');
    // The frame sits on the wooden hulls (boat, raft, basket), the jar's glass and the shell.
    for (const ground of ['wood', 'sky-light', 'horizon', 'sun'] as const) {
      expect(contrastRatio(PALETTE['sea-deep'], PALETTE[ground])).toBeGreaterThanOrEqual(2);
    }
    // Cream cells on the denim mat: the two rows of five stand apart with no outline.
    expect(contrastRatio(PALETTE.cloud, PALETTE.sea)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE['sunshine-light'], PALETTE.sea)).toBeGreaterThanOrEqual(2);
  });

  it('keeps one edge width in every frame state and the tied ten in the same box', () => {
    expect(rule('.ni-mset__frame[data-bundled="true"]')).not.toMatch(/border/);
    // 4 px edge + 16 px padding = the old 6 + 14: the band moves in with the padding.
    expect(rule('.ni-mset__frame[data-bundled="true"]')).toContain('padding: 16px');
    expect(rule('.ni-mset__band')).toContain('top: 16px');
    // A tied ten has no cell stitch that could be counted as an open slot.
    expect(rule('.ni-mset__frame[data-bundled="true"] .ni-mset__slot::before')).toContain(
      'content: none',
    );
  });

  it('edges the rope, the stickers and the sails in their own hue, as dark as they need', () => {
    expect(contrastRatio(resolve(ROPE_EDGE), PALETTE['sunshine-light'])).toBeGreaterThanOrEqual(2);
    // Across the denim gaps the rope's own felt carries it.
    expect(contrastRatio(PALETTE.sunshine, PALETTE.sea)).toBeGreaterThanOrEqual(2);
    expect(contrastRatio(resolve(ROPE_EDGE), PALETTE.paper)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(resolve(FELT_EDGE), PALETTE.paper)).toBeGreaterThanOrEqual(3);
    expect(art).toContain(`'${ROPE_EDGE}'`);
    for (const sel of ['.ni-mset__more', '.ni-mset__mark', '.ni-mset__tens-tag']) {
      expect(rule(sel)).toContain(ROPE_EDGE);
    }
    // The sticker numerals stay ink, ≥ 3:1 on their sunny felt.
    expect(contrastRatio(PALETTE.ink, PALETTE.sunshine)).toBeGreaterThanOrEqual(3);
  });
});
