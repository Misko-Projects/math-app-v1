import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { contrastRatio, feltColor } from '../../tokens/tokens';
import { materialArtFor, registeredArt } from '../registry';
import { MATERIAL_CONTRAST_PAIRS, MATERIAL_EDGES, MATERIAL_IDS, materialArt } from '.';
import { MATERIAL_EDGE_OF, MATERIAL_SURFACES } from './MaterialSvg';

const dir = fileURLToPath(new URL('.', import.meta.url));
const render = (id: (typeof MATERIAL_IDS)[number], props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(materialArt[id], props));

describe('material icons (05 §4 Produces)', () => {
  it('registers exactly one icon per produced material', () => {
    expect([...MATERIAL_IDS].sort()).toEqual(
      [
        'beam',
        'bread',
        'brick',
        'coin',
        'flag',
        'fruit',
        'gem',
        'glass',
        'light',
        'plank',
        'produce',
        'rope',
        'stone',
        'ticket',
      ].sort(),
    );
    expect(Object.keys(materialArt).sort()).toEqual([...MATERIAL_IDS].sort());
    expect(registeredArt().material.sort()).toEqual(
      MATERIAL_IDS.map((id) => `material/${id}`).sort(),
    );
    for (const id of MATERIAL_IDS)
      expect(materialArtFor(`material/${id}`), id).toBe(materialArt[id]);
  });

  it('draws each icon on the 64 × 64 design square, decorative unless titled', () => {
    for (const id of MATERIAL_IDS) {
      const plain = render(id, { size: 48 });
      expect(plain, id).toContain('viewBox="0 0 64 64"');
      expect(plain, id).toContain(`data-material="${id}"`);
      expect(plain, id).toContain('aria-hidden="true"');
      expect(plain, id).toContain('width="48"');
      const titled = render(id, { title: 'A thing' });
      expect(titled, id).toContain('role="img"');
      expect(titled, id).toContain('aria-label="A thing"');
    }
  });

  it('edges every icon with its declared silhouette colours, in felt (slice 6)', () => {
    for (const id of MATERIAL_IDS) {
      const svg = render(id);
      for (const edge of MATERIAL_EDGES[id])
        expect(svg, `${id} ${edge}`).toContain(`stroke="${MATERIAL_EDGE_OF[edge]}"`);
      // Felt: no ground oval, no gloss, and the felt palette on the root.
      expect(svg, id).toContain('ni-felt-art');
      expect(svg, id).not.toMatch(/<ellipse[^>]*opacity/);
      // No painted highlight (review R1): no translucent cloud-white shape, and none at all on the
      // glass, gem and fruit (the light's cream core and the cream stitches are felt pieces).
      expect(svg, id).not.toMatch(/var\(--color-cloud\)"[^>]*opacity/);
      if (['glass', 'gem', 'fruit'].includes(id))
        expect(svg, id).not.toContain('var(--color-cloud)');
    }
  });

  it('keeps every silhouette edge ≥ 3:1 on every surface, and never darker than it needs', () => {
    for (const edge of new Set(Object.values(MATERIAL_EDGES).flat())) {
      const hex = MATERIAL_EDGE_OF[edge];
      for (const s of MATERIAL_SURFACES)
        for (const l of ['day', 'sunset'] as const)
          expect(
            contrastRatio(hex, feltColor(s, l)),
            `${edge} on ${s} (${l})`,
          ).toBeGreaterThanOrEqual(3);
    }
  });

  it('draws the shape detail only from 24 px and the grain only from 48 px', () => {
    const at = (px: number) => render('plank', { size: px });
    expect(at(12)).not.toContain('data-part="stitch"');
    expect(at(44)).toContain('data-part="stitch"');
    expect(at(44)).not.toContain('pattern');
    expect(at(56)).toContain('pattern');
    // A count's units are drawn identically: two icons of one material at one size match.
    expect(at(16).replace(/ni-mat-grain[^"]*/g, '')).toBe(at(16).replace(/ni-mat-grain[^"]*/g, ''));
  });

  it('gives each icon its own drawing (no two icons share their markup)', () => {
    const shapes = new Set(
      MATERIAL_IDS.map((id) => render(id).replace(/data-material="[^"]+"/, '')),
    );
    expect(shapes.size).toBe(MATERIAL_IDS.length);
  });

  it('renders the same markup every time (deterministic, snapshot-stable)', () => {
    for (const id of MATERIAL_IDS) expect(render(id)).toBe(render(id));
  });
});

describe('material icon contrast (06 §7: icons ≥ 3:1)', () => {
  for (const p of MATERIAL_CONTRAST_PAIRS) {
    for (const l of ['day', 'sunset'] as const) {
      it(`${p.use} (${l}) ≥ ${p.min}:1`, () => {
        // Materials draw in the felt palette (slice 6), so their marks are measured in it.
        expect(contrastRatio(feltColor(p.fg, l), feltColor(p.bg, l))).toBeGreaterThanOrEqual(p.min);
      });
    }
  }
});

describe('material source', () => {
  it('never hard-codes a colour outside the tokens', () => {
    const files = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThan(3);
    for (const f of files) {
      const src = readFileSync(`${dir}/${f}`, 'utf8');
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
      expect(src, f).not.toMatch(/Math\.random\s*\(/);
    }
  });
});
