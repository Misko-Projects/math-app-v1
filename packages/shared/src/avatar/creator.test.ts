import { describe, expect, it } from 'vitest';
import type { AvatarSpec } from '../avatar';
import {
  CREATOR_TABS,
  creatorStartFromSuggestion,
  describeLook,
  hiddenPieces,
  lockedOptions,
  randomLook,
  sameLook,
} from './creator';
import { AVATAR_OPTIONS, COVERED_HAIR_STYLES } from './options';

const LOOK: AvatarSpec = {
  skinTone: 's09',
  faceShape: 'oval',
  hairStyle: 'curly',
  hairColor: 'black',
  eyeShape: 'round',
  eyeColor: 'brown',
  eyebrows: 'soft',
  glasses: null,
  freckles: true,
  beautyMark: false,
  top: 'tee',
  topColor: 'sea',
  bottom: 'shorts',
  bottomColor: 'sand',
  shoes: 'sneakers',
  shoesColor: 'coral',
  hat: null,
  accessory: null,
  buddy: 'nib',
};

/** A seeded generator in [0, 1) (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOCKED = lockedOptions(
  [
    { option: 'hat-captain' },
    { option: 'hat-flower-crown' },
    { option: 'hat-festival' },
    { option: 'accessory-shell-necklace' },
    { option: 'accessory-star-cape' },
    { option: 'top-festival' },
  ],
  ['hat-festival'],
);

describe('the creator model (05 §9, issue #19)', () => {
  it('has 7 tabs that cover every option field once, plus the marks and the buddy', () => {
    const sections = CREATOR_TABS.flatMap((t) => t.pages.flatMap((p) => p.sections));
    expect(CREATOR_TABS).toHaveLength(7);
    expect(new Set(sections).size).toBe(sections.length);
    expect([...sections].sort()).toEqual(
      [...Object.keys(AVATAR_OPTIONS), 'marks', 'buddy'].sort(),
    );
  });

  it('locks what the data starts locked and the family has not unlocked', () => {
    expect([...LOCKED].sort()).toEqual([
      'accessory-shell-necklace',
      'accessory-star-cape',
      'hat-captain',
      'hat-flower-crown',
      'top-festival',
    ]);
  });

  it('the dice change the outfit, never the child, never a locked option', () => {
    const rnd = seeded(19);
    for (let i = 0; i < 300; i += 1) {
      const next = randomLook(LOOK, rnd, LOCKED);
      expect(sameLook(next, LOOK)).toBe(false);
      for (const keep of ['skinTone', 'faceShape', 'freckles', 'beautyMark', 'buddy'] as const) {
        expect(next[keep]).toBe(LOOK[keep]);
      }
      for (const v of [next.hat, next.accessory, next.top]) {
        if (v !== null) expect(LOCKED.has(v)).toBe(false);
      }
      expect(COVERED_HAIR_STYLES).not.toContain(next.hairStyle);
    }
  });

  it('the dice never take a covering off, nor put one on', () => {
    const rnd = seeded(7);
    for (const hairStyle of COVERED_HAIR_STYLES) {
      for (let i = 0; i < 50; i += 1) {
        expect(randomLook({ ...LOOK, hairStyle }, rnd, LOCKED).hairStyle).toBe(hairStyle);
      }
    }
  });

  it('tells when a hat hides the bow, and only then', () => {
    expect(hiddenPieces({ hat: 'cap', accessory: 'bow' })).toEqual(['bow']);
    expect(hiddenPieces({ hat: null, accessory: 'bow' })).toEqual([]);
    expect(hiddenPieces({ hat: 'cap', accessory: 'scarf' })).toEqual([]);
  });

  it('the photo entry (#24) lays a suggestion over the stored look; anything invalid changes nothing', () => {
    const fixture = {
      skinTone: 's04',
      hairStyle: 'afro-puffs',
      hairColor: 'dark-brown',
      eyeColor: 'hazel',
      eyebrows: 'thick',
      glasses: 'round',
      freckles: false,
    };
    const start = creatorStartFromSuggestion(LOOK, fixture, LOCKED);
    expect(start).toEqual({ ...LOOK, ...fixture });
    // Unknown ids keep the stored option; a failing suggestion changes nothing.
    expect(
      creatorStartFromSuggestion(LOOK, { ...fixture, hairStyle: 'mohawk-3000' }, LOCKED).hairStyle,
    ).toBe('curly');
    expect(creatorStartFromSuggestion(LOOK, { skinTone: 'pink' }, LOCKED)).toBe(LOOK);
    expect(creatorStartFromSuggestion(LOOK, null, LOCKED)).toBe(LOOK);
  });

  it('describes the doll in words that follow the choices, with no gendered words', () => {
    const words = describeLook(LOOK);
    expect(words).toContain('Curly hair, black');
    expect(words).toContain('T-shirt, sea blue');
    expect(words).toContain('freckles');
    expect(describeLook({ ...LOOK, hairStyle: 'hijab' })).toContain('Hijab');
    expect(describeLook({ ...LOOK, hat: 'cap' })).toContain('Cap');
    expect(words).not.toMatch(/\b(boy|girl|he|she|his|her)\b/i);
    expect(describeLook({ hairStyle: 'unknown' })).not.toContain('undefined');
  });
});
