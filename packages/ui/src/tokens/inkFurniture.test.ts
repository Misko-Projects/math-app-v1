/**
 * The ink-furniture guard (Felt & Stitch slice 11). Felt & Stitch draws no dark outlines on
 * furniture: every border, outline, ring or stroke in an ink colour in child-facing code must be a
 * maths mark, a state ring, a control's glyph or a small detail inside a felt picture, each listed
 * in inkAllowlist.ts with its reason and how many ink edges it allows. New ink furniture fails here,
 * also a new outline in a component that already has an allowed ink detail.
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INK_ALLOWLIST, type InkAllowed, NEXT_SLICE_MAX } from './inkAllowlist';
import { scanRepo } from './inkFiles';
import { type InkHit, scanCss, scanTsx } from './inkScan';

const REPO = resolve(__dirname, '../../../..');
const key = (file: string, where: string) => `${file} :: ${where}`;

/** What the guard reports for a set of hits against an allowlist: furniture and stale entries. */
function judge(hits: readonly InkHit[], allowlist: readonly InkAllowed[]) {
  const counts = new Map<string, InkHit[]>();
  for (const h of hits) {
    const k = key(h.file, h.where);
    counts.set(k, [...(counts.get(k) ?? []), h]);
  }
  const allowed = new Map(allowlist.map((a) => [key(a.file, a.where), a]));
  const furniture: string[] = [];
  for (const [k, found] of counts) {
    const a = allowed.get(k);
    const extra = found.slice(a ? a.hits : 0);
    for (const h of extra) {
      furniture.push(
        `Ink border on furniture: ${h.file} \`${h.where}\` ${h.what}. Move it onto a felt recipe ` +
          '(tag, card, key, button, choice tile, entry box) or a same-hue edge; if it is a maths ' +
          'mark or state ring, add it to inkAllowlist.ts with a one-line reason' +
          (a
            ? ` (this place allows ${a.hits} ink edge${a.hits === 1 ? '' : 's'}: ${a.reason})`
            : '') +
          '.',
      );
    }
  }
  const stale = allowlist
    .filter((a) => (counts.get(key(a.file, a.where))?.length ?? 0) < a.hits)
    .map(
      (a) =>
        `${key(a.file, a.where)}: fewer ink edges than the ${a.hits} listed; lower or remove the entry`,
    );
  return { furniture, stale };
}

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
      .ni-f { box-shadow: 0 0 0 5px var(--color-ink), 0 6px 0 5px var(--color-ink); }
      .ni-e { border: 3px solid var(--color-wood-deep); fill: var(--color-ink); }`;
    expect(scanCss('x.css', css).map((h) => `${h.where} | ${h.what}`)).toEqual([
      '.ni-a | border: 3px solid var(--color-ink)',
      '.ni-b, .ni-c[data-x="1"] | box-shadow: 0 0 0 3px var(--color-cloud), 0 0 0 5px var(--color-ink)',
      '.ni-d | outline: 4px solid #264653',
      // Two ink layers in one shadow list: two edges, so a second ring counts.
      '.ni-f | box-shadow: 0 0 0 5px var(--color-ink), 0 6px 0 5px var(--color-ink)',
      '.ni-f | box-shadow: 0 0 0 5px var(--color-ink), 0 6px 0 5px var(--color-ink)',
    ]);
  });

  it('finds ink strokes, spread stroke helpers, style objects and Tailwind classes, by component', () => {
    const tsx = `
const INK = 'var(--color-ink)';
export function Badge() {
  // stroke={INK} in a comment is not a hit
  return <svg><path d="M0 0" fill="var(--color-sun)" stroke={INK} /><path stroke="var(--color-sun-deep)" /></svg>;
}
function Chip({ have }: { have: boolean }) {
  return <span className="focus-visible:outline-ink rounded" style={{ outline: '2px dashed rgb(58 45 41 / 0.5)' }} />;
}
const Art = () => <rect stroke={paint('ink-soft')} />;
function Tower() {
  return <g><circle r={4} fill={paint('cloud')} {...stroke('ink', 2)} /><path {...line('ink-soft', Math.max(1, w))} /><path {...line('wood-deep', 1)} /></g>;
}`;
    expect(scanTsx('x.tsx', tsx).map((h) => `${h.where} | ${h.what}`)).toEqual([
      'Badge | stroke={INK}',
      "Art | stroke={paint('ink-soft')}",
      "Chip | outline: '2px dashed rgb(58 45 41 / 0.5)'",
      "Tower | {...stroke('ink', 2)}",
      "Tower | {...line('ink-soft', Math.max(1, w))}",
      'Chip | class focus-visible:outline-ink',
    ]);
  });

  it('a second ink outline in a component with an allowed ink detail still fails', () => {
    const hit = (what: string): InkHit => ({ file: 'x.tsx', where: 'Thumb', what });
    const list: InkAllowed[] = [
      {
        file: 'x.tsx',
        where: 'Thumb',
        category: 'control-glyph',
        hits: 1,
        reason: 'the finger lines',
      },
    ];
    expect(judge([hit('stroke={ink}')], list)).toEqual({ furniture: [], stale: [] });
    const twice = judge([hit('stroke={ink}'), hit('stroke={ink}')], list);
    expect(twice.furniture).toHaveLength(1);
    expect(twice.furniture[0]).toContain('allows 1 ink edge');
    expect(judge([], list).stale).toHaveLength(1);
  });
});

describe('child-facing code draws no ink furniture (Felt & Stitch)', () => {
  const { files, hits } = scanRepo(REPO);
  const { furniture, stale } = judge(hits, INK_ALLOWLIST);

  it('scans the child-facing code', () => {
    // A broken walk would pass everything: the app has hundreds of files.
    expect(files).toBeGreaterThan(300);
  });

  it('every ink border, outline, ring or stroke is on the allowlist, as many as it allows', () => {
    expect(furniture).toEqual([]);
  });

  it('every allowlist entry still matches as many ink edges as it lists (no stale entries)', () => {
    expect(stale).toEqual([]);
  });

  it('entries are narrow and explained, one per place', () => {
    const keys = INK_ALLOWLIST.map((a) => key(a.file, a.where));
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of INK_ALLOWLIST) {
      expect(a.where, a.file).not.toBe('');
      expect(a.where, a.file).not.toBe('(module)');
      expect(a.hits, key(a.file, a.where)).toBeGreaterThan(0);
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
