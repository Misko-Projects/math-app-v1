import { describe, expect, it } from 'vitest';
import {
  AVATAR_ALIASES,
  AVATAR_FALLBACK,
  AVATAR_OPTIONS,
  COVERED_HAIR_STYLES,
  HAIR_COLORS,
  knownOption,
  resolveAvatar,
} from './options';

describe('avatar option lists (05 §9)', () => {
  it('meet the spec counts', () => {
    expect(AVATAR_OPTIONS.skinTone).toHaveLength(12);
    expect(AVATAR_OPTIONS.faceShape).toHaveLength(4);
    expect(AVATAR_OPTIONS.hairStyle).toHaveLength(16);
    expect(HAIR_COLORS.filter((c) => c.group === 'natural')).toHaveLength(10);
    expect(HAIR_COLORS.filter((c) => c.group === 'fun')).toHaveLength(6);
    expect(AVATAR_OPTIONS.eyeShape).toHaveLength(6);
    expect(AVATAR_OPTIONS.eyeColor).toHaveLength(8);
    expect(AVATAR_OPTIONS.glasses).toHaveLength(6);
    expect(AVATAR_OPTIONS.top).toHaveLength(12);
    expect(AVATAR_OPTIONS.bottom).toHaveLength(8);
    expect(AVATAR_OPTIONS.shoes).toHaveLength(6);
  });

  it('hold the inclusive hair styles', () => {
    const hair = AVATAR_OPTIONS.hairStyle.map((o) => o.id);
    for (const id of ['hijab', 'short', 'long', 'curly', 'coily', 'braids', 'locs']) {
      expect(hair).toContain(id);
    }
    for (const id of COVERED_HAIR_STYLES) expect(hair).toContain(id);
  });

  it('have unique ids and plain labels (nothing called normal or default)', () => {
    for (const [field, list] of Object.entries(AVATAR_OPTIONS)) {
      const ids = list.map((o) => o.id);
      expect(new Set(ids).size, field).toBe(ids.length);
      for (const o of list) {
        expect(o.label.trim().length, `${field}.${o.id}`).toBeGreaterThan(0);
        expect(o.label, `${field}.${o.id}`).not.toMatch(/normal|default|regular/i);
      }
    }
  });

  it('list the options that start locked in the game data (progression.yaml)', () => {
    for (const id of ['hat-captain', 'hat-flower-crown', 'hat-festival']) {
      expect(knownOption('hat', id)).toBe(id);
    }
    for (const id of ['accessory-shell-necklace', 'accessory-star-cape']) {
      expect(knownOption('accessory', id)).toBe(id);
    }
    expect(knownOption('top', 'top-festival')).toBe('top-festival');
  });

  it('keep fallbacks and aliases pointing at real options', () => {
    for (const [field, id] of Object.entries(AVATAR_FALLBACK)) {
      expect(knownOption(field as keyof typeof AVATAR_OPTIONS, id), field).toBe(id);
    }
    for (const [field, map] of Object.entries(AVATAR_ALIASES)) {
      for (const to of Object.values(map ?? {})) {
        expect(knownOption(field as keyof typeof AVATAR_OPTIONS, to)).toBe(to);
      }
    }
  });
});

describe('resolveAvatar', () => {
  it('keeps every id a stored profile already holds (setup default, seed, tests)', () => {
    const look = resolveAvatar({
      skinTone: 's06',
      faceShape: 'round',
      hairStyle: 'braids',
      hairColor: 'dark-brown',
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'sea',
      bottom: 'shorts',
      bottomColor: 'sand',
      shoes: 'sneakers',
      shoesColor: 'coral',
      hat: null,
      accessory: null,
    });
    expect(look.hairStyle).toBe('braids');
    expect(look.hairColor).toBe('dark-brown');
    expect(look.topColor).toBe('sea');
  });

  it('draws unknown, old or missing ids as the fallback, and never throws', () => {
    expect(resolveAvatar({})).toEqual(expect.objectContaining(AVATAR_FALLBACK));
    const look = resolveAvatar({
      skinTone: 's99',
      hairColor: 'grey',
      hairStyle: 42,
      glasses: 'monocle',
      hat: 'hat-captain',
      freckles: 'yes',
    });
    expect(look.skinTone).toBe('s06');
    expect(look.hairColor).toBe('gray');
    expect(look.hairStyle).toBe('short');
    expect(look.glasses).toBeNull();
    expect(look.hat).toBe('hat-captain');
    expect(look.freckles).toBe(false);
  });
});
