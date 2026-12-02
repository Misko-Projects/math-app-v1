import { AVATAR_OPTIONS, type ResolvedAvatar } from '@number-island/shared';
import { HAIR_STYLES_ART } from './hair';

/*
 * Seeded avatar specs for the layering check (issue #19: "every attribute combination renders
 * without layering glitches, a visual test over a sampled set of 200 random specs") and the
 * evidence sheet. The set always holds every option of every field at least once, every hair
 * volume class × hat kind (none, a covering hat, the flower crown) × glasses on/off, and the
 * lightest and deepest skin with every face feature; the rest is random from the seed.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = (f: keyof typeof AVATAR_OPTIONS) => AVATAR_OPTIONS[f].map((o) => o.id);
const pick = <T>(xs: readonly T[], r: number): T => xs[Math.floor(r * xs.length) % xs.length] as T;

function specAt(i: number, rnd: () => number): ResolvedAvatar {
  // Each field walks its own list from a different offset, so the first 16 specs cover every option.
  const at = (f: keyof typeof AVATAR_OPTIONS, k: number) => {
    const xs = ids(f);
    return xs[(i + k) % xs.length] as string;
  };
  const optional = (f: 'glasses' | 'hat' | 'accessory', k: number) =>
    rnd() < 0.35 ? null : at(f, k);
  return {
    skinTone: at('skinTone', 0) as `s${string}`,
    faceShape: at('faceShape', 1),
    hairStyle: ids('hairStyle')[i % 16] as string,
    hairColor: at('hairColor', 3),
    eyeShape: at('eyeShape', 4),
    eyeColor: at('eyeColor', 5),
    eyebrows: at('eyebrows', 6),
    glasses: i < 16 ? (ids('glasses')[i % 6] as string) : optional('glasses', 7),
    freckles: i % 2 === 0,
    beautyMark: i % 3 === 0,
    top: at('top', 8),
    topColor: at('topColor', 9),
    bottom: at('bottom', 10),
    bottomColor: at('bottomColor', 11),
    shoes: at('shoes', 12),
    shoesColor: at('shoesColor', 13),
    hat: i < 16 ? (i % 7 === 6 ? null : (ids('hat')[i % 6] as string)) : optional('hat', 14),
    accessory: i < 16 ? (ids('accessory')[i % 4] as string) : optional('accessory', 15),
  };
}

function randomSpec(rnd: () => number): ResolvedAvatar {
  const r = (f: keyof typeof AVATAR_OPTIONS) => pick(ids(f), rnd());
  const maybe = (f: 'glasses' | 'hat' | 'accessory') => (rnd() < 0.5 ? null : r(f));
  return {
    skinTone: r('skinTone') as `s${string}`,
    faceShape: r('faceShape'),
    hairStyle: r('hairStyle'),
    hairColor: r('hairColor'),
    eyeShape: r('eyeShape'),
    eyeColor: r('eyeColor'),
    eyebrows: r('eyebrows'),
    glasses: maybe('glasses'),
    freckles: rnd() < 0.4,
    beautyMark: rnd() < 0.3,
    top: r('top'),
    topColor: r('topColor'),
    bottom: r('bottom'),
    bottomColor: r('bottomColor'),
    shoes: r('shoes'),
    shoesColor: r('shoesColor'),
    hat: maybe('hat'),
    accessory: maybe('accessory'),
  };
}

/** `n` specs (at least the covering set) from `seed`. */
export function sampleAvatars(n = 200, seed = 19): ResolvedAvatar[] {
  const rnd = mulberry32(seed);
  const out: ResolvedAvatar[] = [];
  for (let i = 0; i < 16; i += 1) out.push(specAt(i, rnd));
  // Every hair volume class × hat kind × glasses, on the lightest and the deepest skin in turn.
  const byClass = new Map<string, string>();
  for (const [style, def] of Object.entries(HAIR_STYLES_ART)) {
    if (!byClass.has(def.cls)) byClass.set(def.cls, style);
  }
  let k = 0;
  for (const style of byClass.values()) {
    for (const hat of [null, 'cap', 'sun-hat', 'hat-flower-crown']) {
      for (const glasses of [null, 'round']) {
        const base = randomSpec(rnd);
        out.push({
          ...base,
          hairStyle: style,
          hat,
          glasses,
          skinTone: k % 2 ? 's12' : 's01',
          freckles: true,
          beautyMark: true,
        });
        k += 1;
      }
    }
  }
  while (out.length < n) out.push(randomSpec(rnd));
  return out.slice(0, Math.max(n, out.length));
}
