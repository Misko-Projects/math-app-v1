import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE } from '../../tokens/tokens';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = read('./pattern-extend.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tsx = read('./PatternExtendWidget.tsx');

describe('pattern-extend furniture in felt (slice 10)', () => {
  it('has no pre-felt colour literal', () => {
    expect(css).not.toMatch(/rgb\((38 70 83|42 157 143)/);
  });

  it('keeps ink only on the marks of a state, never on a tile, a blank or a table cell', () => {
    const inkEdges = [
      ...css.matchAll(/\n([^\n{}]+) \{[^}]*(?:border|outline)[^;]*var\(--color-ink\)/g),
    ].map((m) => m[1]?.trim());
    expect(inkEdges).toEqual([
      // The core the child marked: the app's picked ink, with the band under it.
      '.ni-pattern__cell[data-core]',
      // The first tap of a core: a dashed ink ring until the second tap.
      '.ni-pattern__cell[data-pending="true"]',
    ]);
  });

  it('draws the tiles to pick as the felt choice tile and the blanks as the entry box', () => {
    expect(css).toMatch(/\.ni-pattern__unit \{[^}]*border-color: var\(--color-sea-dark\)/);
    expect(css).toMatch(/\.ni-pattern__unit::before \{[^}]*dashed/);
    expect(css).toMatch(
      /\.ni-pattern__blank:not\(\[data-empty\]\) \{[^}]*var\(--color-sea-dark\)[^}]*inset/,
    );
    expect(css).toMatch(/\.ni-pattern__blank\[data-state="active"\] \{[^}]*border-style: solid/);
    expect(css).toMatch(/\.ni-pattern__blank \{[^}]*3px dashed var\(--color-ink-soft\)/);
    expect(contrastRatio(PALETTE['ink-soft'], PALETTE['sky-light'])).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE['sea-dark'], PALETTE.paper)).toBeGreaterThanOrEqual(3);
  });

  it('draws the machine picture in felt with same-hue edges; only its arrow stays ink', () => {
    const art = tsx.slice(
      tsx.indexOf('function MachineArt'),
      tsx.indexOf('</svg>', tsx.indexOf('function MachineArt')),
    );
    expect(art.match(/var\(--color-ink\)/g)).toHaveLength(1);
    expect(art).toMatch(
      /d="M32 86v30M23 107l9 10 9-10"\s+fill="none"\s+stroke="var\(--color-ink\)"/,
    );
  });
});
