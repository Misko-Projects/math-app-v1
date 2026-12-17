// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import {
  PORTRAIT_FIT_KINDS,
  PORTRAIT_FIT_TRACKED,
  type PortraitFitEntry,
  trackedKinds,
} from './pierPortraitFitTracking';

const graph = fixtureContent().graph;
const gradeOf = (id: string) => {
  const t = graph.templates[id];
  return t ? graph.skills[t.skillId]?.grade : undefined;
};
const source = readFileSync(new URL('./pierPortraitFitTracking.ts', import.meta.url), 'utf8');

describe('the portrait fit tracking list (#260)', () => {
  const sections = Object.entries(PORTRAIT_FIT_TRACKED) as [string, readonly PortraitFitEntry[]][];

  it('every entry is real content of its section, in a mode it is played in, listed once', () => {
    const seen = new Set<string>();
    for (const [format, entries] of sections) {
      expect(entries.length, format).toBeGreaterThan(0);
      for (const e of entries) {
        const key = `${e.template} ${e.mode}`;
        expect(graph.templates[e.template]?.format, key).toBe(format);
        // Own mode, or a grade 1 to 3 template in kindergarten mode.
        const grade = gradeOf(e.template);
        if (e.mode === 'g1-up') expect(grade, key).not.toBe('K');
        else expect(['K', '1', '2', '3'], key).toContain(grade);
        expect(seen.has(key), `${key} listed twice`).toBe(false);
        seen.add(key);
        expect(e.measured.length, key).toBeGreaterThan(5);
      }
    }
  });

  it('every entry names its seeds and exact kinds: no wildcard, each seed once', () => {
    for (const [, entries] of sections) {
      for (const e of entries) {
        const key = `${e.template} ${e.mode}`;
        expect(e.breaks.length, key).toBeGreaterThan(0);
        const seeds = e.breaks.flatMap((b) => b.seeds);
        expect(new Set(seeds).size, `${key}: a seed listed twice`).toBe(seeds.length);
        for (const b of e.breaks) {
          expect(b.seeds.length, key).toBeGreaterThan(0);
          expect(b.kinds.length, key).toBeGreaterThan(0);
          for (const s of b.seeds) expect(Number.isInteger(s) && s >= 1 && s <= 9, key).toBe(true);
          expect(
            [...b.seeds].sort((x, y) => x - y),
            `${key}: seeds in order`,
          ).toEqual(b.seeds);
          // In PORTRAIT_FIT_KINDS order, each once.
          expect(b.kinds, key).toEqual(PORTRAIT_FIT_KINDS.filter((k) => b.kinds.includes(k)));
        }
        // Two groups with the same kinds would be one.
        const kindSets = e.breaks.map((b) => b.kinds.join('+'));
        expect(new Set(kindSets).size, `${key}: two groups with the same kinds`).toBe(
          kindSets.length,
        );
      }
    }
  });

  it('is laid out by format, each block delimited and sorted, so a fix deletes one block', () => {
    const formats = sections.map(([f]) => f);
    expect(formats, 'formats in order').toEqual([...formats].sort());
    for (const [format, entries] of sections) {
      const ids = entries.map((e) => `${e.template} ${e.mode === 'g1-up' ? 'g' : 'k'}`);
      expect(ids, `${format}: by template id, then mode`).toEqual([...ids].sort());
      const head = source.indexOf(`// ── ${format}`);
      const end = source.indexOf(`// ── end ${format}`);
      expect(head, `${format}: its header line`).toBeGreaterThan(0);
      expect(end, `${format}: its end line`).toBeGreaterThan(head);
      const block = source.slice(head, end);
      // The formatter drops the quotes from a key that needs none (`order`).
      expect(
        block.includes(`'${format}': [`) || block.includes(`\n  ${format}: [`),
        `${format}: its entries inside its block`,
      ).toBe(true);
      for (const e of entries) expect(block, e.template).toContain(`'${e.template}'`);
    }
  });

  it('answers by template, mode and seed', () => {
    const [, entries] = sections[0] ?? [];
    const e = entries?.[0];
    if (!e) return;
    const b = e.breaks[0];
    expect(b && trackedKinds(e.template, e.mode, b.seeds[0] as number)).toEqual(b?.kinds);
    expect(trackedKinds(e.template, e.mode, 99)).toBeUndefined();
    expect(trackedKinds('X.01.t1', 'k', 1)).toBeUndefined();
  });
});
