/**
 * The ink-furniture guard (Felt & Stitch slice 11). Felt & Stitch draws no dark outlines on
 * furniture: every border, outline, ring or stroke in an ink colour in child-facing code must be a
 * maths mark, a state ring, a control's glyph or a small detail inside a felt picture, each listed
 * in inkAllowlist.ts with its reason. New ink furniture fails here.
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INK_ALLOWLIST, NEXT_SLICE_MAX } from './inkAllowlist';
import { scanRepo } from './inkFiles';
import { scanCss, scanTsx } from './inkScan';

const REPO = resolve(__dirname, '../../../..');
const key = (file: string, where: string) => `${file} :: ${where}`;

describe('the ink scan', () => {
  it('finds ink edges in CSS, including multi-line rings, and ignores comments and fills', () => {
    const css = `
      /* .ni-a { border: 3px solid var(--color-ink); } */
      .ni-a { border: 3px solid var(--color-ink); color: var(--color-ink); }
      .ni-b,
      .ni-c[data-x="1"] {
        box-shadow:
          0 0 0 3px var(--color-cloud),
          0 0 0 5px var(--color-ink);
        background: var(--color-ink);
      }
      @media (prefers-reduced-motion: reduce) { .ni-d { outline: 4px solid #264653; } }
      .ni-e { border: 3px solid var(--color-wood-deep); fill: var(--color-ink); }`;
    expect(scanCss('x.css', css).map((h) => `${h.where} | ${h.what}`)).toEqual([
      '.ni-a | border: 3px solid var(--color-ink)',
      '.ni-b, .ni-c[data-x="1"] | box-shadow: 0 0 0 3px var(--color-cloud), 0 0 0 5px var(--color-ink)',
      '.ni-d | outline: 4px solid #264653',
    ]);
  });

  it('finds ink strokes, style objects and Tailwind classes in components, by component', () => {
    const tsx = `
const INK = 'var(--color-ink)';
export function Badge() {
  // stroke={INK} in a comment is not a hit
  return <svg><path d="M0 0" fill="var(--color-sun)" stroke={INK} /><path stroke="var(--color-sun-deep)" /></svg>;
}
function Chip({ have }: { have: boolean }) {
  return <span className="focus-visible:outline-ink rounded" style={{ outline: '2px dashed rgb(58 45 41 / 0.5)' }} />;
}
const Art = () => <rect stroke={paint('ink-soft')} />;`;
    expect(scanTsx('x.tsx', tsx).map((h) => `${h.where} | ${h.what}`)).toEqual([
      'Badge | stroke={INK}',
      "Art | stroke={paint('ink-soft')}",
      "Chip | outline: '2px dashed rgb(58 45 41 / 0.5)'",
      'Chip | class focus-visible:outline-ink',
    ]);
  });
});

describe('child-facing code draws no ink furniture (Felt & Stitch)', () => {
  const { files, hits } = scanRepo(REPO);
  const allowed = new Map(INK_ALLOWLIST.map((a) => [key(a.file, a.where), a]));

  it('scans the child-facing code', () => {
    // A broken walk would pass everything: the app has hundreds of files.
    expect(files).toBeGreaterThan(300);
  });

  it('every ink border, outline, ring or stroke is on the allowlist', () => {
    const furniture = hits
      .filter((h) => !allowed.has(key(h.file, h.where)))
      .map(
        (h) =>
          `Ink border on furniture: ${h.file} \`${h.where}\` ${h.what}. Move it onto a felt recipe ` +
          '(tag, card, key, button, choice tile, entry box) or a same-hue edge; if it is a maths ' +
          'mark or state ring, add it to inkAllowlist.ts with a one-line reason.',
      );
    expect(furniture).toEqual([]);
  });

  it('every allowlist entry still matches something (no stale entries)', () => {
    const found = new Set(hits.map((h) => key(h.file, h.where)));
    const stale = INK_ALLOWLIST.filter((a) => !found.has(key(a.file, a.where))).map(
      (a) => `${key(a.file, a.where)}: no ink here any more; remove the entry`,
    );
    expect(stale).toEqual([]);
  });

  it('entries are narrow and explained, one per place', () => {
    const keys = INK_ALLOWLIST.map((a) => key(a.file, a.where));
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of INK_ALLOWLIST) {
      expect(a.where, a.file).not.toBe('');
      expect(a.where, a.file).not.toBe('(module)');
      expect(a.reason.trim().length, key(a.file, a.where)).toBeGreaterThan(10);
    }
  });

  it('ink outlines left for a later picture slice do not grow', () => {
    const next = INK_ALLOWLIST.filter((a) => a.category === 'next-slice');
    console.info(
      `ink guard: ${hits.length} ink edges in ${files} files; ${next.length} next-slice entries`,
    );
    expect(next.length).toBeLessThanOrEqual(NEXT_SLICE_MAX);
  });
});
