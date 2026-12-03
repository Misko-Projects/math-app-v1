import type { AvatarSpec } from '@number-island/shared';
import { CVD_FILTERS, simulateCvd } from '@number-island/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { loadAvatarArt } from './avatarArt';
import { ACCENTS, ChildAvatar } from './ChildAvatar';

/** The six pre-felt ring colours (before Felt slice 9), in the same order. */
const PRE_FELT_RINGS = ['#2a9d8f', '#e9c46a', '#e76f51', '#5c9e4f', '#8fb8e8', '#c7a0ea'];

/** CIEDE2000 colour difference of two #rrggbb colours (D65). */
function deltaE2000(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
  };
  const [L1, a1, b1] = lab(a);
  const [L2, a2, b2] = lab(b);
  const rad = Math.PI / 180;
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = a1 * (1 + G);
  const a2p = a2 * (1 + G);
  const C1 = Math.hypot(a1p, b1);
  const C2 = Math.hypot(a2p, b2);
  const hue = (y: number, x: number) => (((Math.atan2(y, x) / rad) % 360) + 360) % 360;
  const h1 = hue(b1, a1p);
  const h2 = hue(b2, a2p);
  let dh = h2 - h1;
  if (C1 * C2 === 0) dh = 0;
  else if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const Lb = (L1 + L2) / 2;
  const Cp = (C1 + C2) / 2;
  let hb = h1 + h2;
  if (C1 * C2 !== 0) {
    if (Math.abs(h1 - h2) > 180) hb += h1 + h2 < 360 ? 360 : -360;
    hb /= 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hb - 30) * rad) +
    0.24 * Math.cos(2 * hb * rad) +
    0.32 * Math.cos((3 * hb + 6) * rad) -
    0.2 * Math.cos((4 * hb - 63) * rad);
  const SL = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2);
  const SC = 1 + 0.045 * Cp;
  const SH = 1 + 0.015 * Cp * T;
  const RT =
    -2 *
    Math.sqrt(Cp ** 7 / (Cp ** 7 + 25 ** 7)) *
    Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad);
  const dL = (L2 - L1) / SL;
  const dC = (C2 - C1) / SC;
  const dHs = dH / SH;
  return Math.sqrt(dL ** 2 + dC ** 2 + dHs ** 2 + RT * dC * dHs);
}

describe('child colour rings in felt (Felt slice 9)', () => {
  it('keeps every pair at least as distinct as the pre-felt six, with and without red-green CVD', () => {
    const views = CVD_FILTERS.filter((f) => ['none', 'protanopia', 'deuteranopia'].includes(f.id));
    const rings = ACCENTS.map((a) => a.ring);
    for (const view of views) {
      for (let i = 0; i < 6; i++) {
        for (let j = i + 1; j < 6; j++) {
          const sim = (c: string) => simulateCvd(c, view);
          const before = deltaE2000(sim(PRE_FELT_RINGS[i] ?? ''), sim(PRE_FELT_RINGS[j] ?? ''));
          const after = deltaE2000(sim(rings[i] ?? ''), sim(rings[j] ?? ''));
          expect(after, `${view.id} ring ${i}–${j}`).toBeGreaterThanOrEqual(before);
        }
      }
    }
  });
});

const SKINS = Array.from({ length: 12 }, (_, i) => `s${String(i + 1).padStart(2, '0')}` as const);

const draw = (size: number, avatar: Partial<AvatarSpec> = { skinTone: 's03' }, plain = false) =>
  renderToStaticMarkup(
    <ChildAvatar name="Ada" avatar={avatar} index={0} size={size} plain={plain} />,
  );

describe('ChildAvatar (issue #19)', () => {
  it('draws the lettered disc until the avatar art has loaded, never another face', () => {
    const svg = draw(168);
    expect(svg).toContain('data-avatar="plain"');
    expect(svg).toContain('>A<');
    expect(svg).not.toContain('data-part="eye"');
  });

  it('never swaps a shown disc for the doll when the art arrives late (19a follow-up)', async () => {
    const { render, act } = await import('@testing-library/react');
    const view = render(
      <ChildAvatar name="Ada" avatar={{ skinTone: 's03' }} index={0} size={168} />,
    );
    expect(view.container.querySelector('[data-avatar="plain"]')).not.toBeNull();
    await act(async () => {
      await loadAvatarArt();
    });
    // The same card on screen keeps its disc; a card drawn after the art arrived shows the doll.
    expect(view.container.querySelector('[data-avatar="plain"]')).not.toBeNull();
    expect(view.container.querySelector('[data-avatar="full"]')).toBeNull();
    view.unmount();
    expect(draw(168)).toContain('data-avatar="full"');
  });

  it('draws the whole doll from 96 px, a bust below, the lettered disc under 16 px', async () => {
    expect(await loadAvatarArt()).not.toBeNull();
    expect(draw(168)).toContain('data-avatar="full"');
    expect(draw(120)).toContain('data-avatar="full"');
    expect(draw(64)).toContain('data-avatar="bust"');
    expect(draw(28)).toContain('data-avatar="bust"');
    expect(draw(28)).toContain('data-avatar-tier="sm"');
    expect(draw(14)).toContain('data-avatar="plain"');
    expect(draw(36, { skinTone: 's03' }, true)).toContain('data-avatar="plain"');
    // The letter tag stays on the doll (children are told apart without colour alone).
    expect(draw(168)).toContain('data-part="letter"');
  });

  it('draws a profile made before #19 (unknown and old ids) as a sensible character', async () => {
    await loadAvatarArt();
    const old = draw(168, {
      skinTone: 's06',
      hairColor: 'grey',
      hairStyle: 'mohawk-2019',
    } as Partial<AvatarSpec>);
    expect(old).toContain('data-option="short"');
    expect(old).not.toContain('NaN');
  });

  it('keeps every skin tone its own choice, and no stitch on skin', async () => {
    await loadAvatarArt();
    const faces = new Set(SKINS.map((s) => draw(168, { skinTone: s })));
    expect(faces.size).toBe(SKINS.length);
    for (const s of SKINS) {
      const skin = draw(168, { skinTone: s }).match(/<g data-part="skin"[\s\S]*?<\/g>/)?.[0] ?? '';
      expect(skin).not.toContain('stroke-dasharray');
    }
  });
});
