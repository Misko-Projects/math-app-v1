// @vitest-environment node
// Which helper phrases go with an item (07 §2 `phraseBank`): every shipped phrase has a group, and
// the lines true on fewer items than their group go only where they are true.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import type { ItemFormat, SkillId } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BRIEF_FORMATS,
  MAX_PHRASE_IDS,
  OBJECT_COUNTING_FORMATS,
  PHRASE_GROUPS,
  PHRASE_LIMITS,
  phraseGroup,
  phraseIdsFor,
} from './phraseBank';

let keys: string[] = [];
let formats: ItemFormat[] = [];
let strandSkill: Map<string, SkillId>;

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  keys = Object.keys(compiled.narration);
  formats = [...new Set(compiled.templates.map((t) => t.format))];
  strandSkill = new Map();
  for (const s of compiled.skills) {
    const strand = s.id.split('.')[0] as string;
    if (!strandSkill.has(strand)) strandSkill.set(strand, s.id);
  }
});

const phrases = () => keys.filter((k) => k.startsWith('ph.'));

describe('the phrase groups', () => {
  it('every shipped phrase is in a group, and every group has phrases', () => {
    const groups = new Set(phrases().map(phraseGroup));
    expect(phrases().length).toBeGreaterThan(100);
    for (const g of groups) expect(PHRASE_GROUPS, String(g)).toHaveProperty(String(g));
    for (const g of Object.keys(PHRASE_GROUPS)) expect(groups.has(g), g).toBe(true);
    for (const id of Object.keys(PHRASE_LIMITS)) expect(keys, id).toContain(id);
  });

  it('a format group goes only with its formats, and every format it names is shipped', () => {
    for (const [group, rule] of Object.entries(PHRASE_GROUPS)) {
      if (!('formats' in rule)) continue;
      for (const f of rule.formats) expect(formats, `${group}: ${f}`).toContain(f);
    }
    const frame = phraseIdsFor('CPS.03' as SkillId, 'number-line-jump', keys);
    expect(frame.some((k) => k.startsWith('ph.frame.'))).toBe(false);
    expect(frame.some((k) => k.startsWith('ph.jumps.'))).toBe(true);
  });

  it('puts the format’s lines first, then the strand’s, then the ones for every item, at most 60', () => {
    const ids = phraseIdsFor('CNT.02' as SkillId, 'tap-count', keys);
    expect(ids.length).toBeLessThanOrEqual(MAX_PHRASE_IDS);
    const tier = (k: string) => {
      const rule = PHRASE_GROUPS[phraseGroup(k) as string];
      return rule && 'formats' in rule ? 0 : rule && 'strands' in rule ? 1 : 2;
    };
    const tiers = ids.map(tier);
    expect(tiers).toEqual([...tiers].sort());
    expect(tiers[0]).toBe(0);
  });
});

describe('lines true on fewer items than their group', () => {
  const skill = (strand: string) => strandSkill.get(strand) as SkillId;

  it('"start at one" goes only with formats that count objects from one', () => {
    for (const f of formats) {
      const sent = phraseIdsFor(skill('CNT'), f, keys).includes('ph.count.start-at-one' as never);
      expect(sent, f).toBe(OBJECT_COUNTING_FORMATS.includes(f));
    }
  });

  it('"any order" never goes with taking away', () => {
    const order = 'ph.addsub.order-does-not';
    expect(phraseIdsFor(skill('ADD'), 'story-problem', keys)).toContain(order);
    for (const f of formats) {
      expect(phraseIdsFor(skill('SUB'), f, keys), f).not.toContain(order);
    }
  });

  it('"take your time" and "no rush" never go with a brief item or a paced round', () => {
    const calm = ['ph.kind.take-your-time', 'ph.kind.no-rush'];
    for (const f of formats) {
      for (const paced of [false, true]) {
        const ids = phraseIdsFor(skill('CNT'), f, keys, { paced });
        const expected = !paced && !BRIEF_FORMATS.includes(f);
        for (const id of calm)
          expect(ids.includes(id as never), `${f} paced=${paced}`).toBe(expected);
      }
    }
    expect(BRIEF_FORMATS).toEqual(['dot-flash']);
  });
});
