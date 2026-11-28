import { contrastRatio, PALETTE } from '@number-island/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PICTURE_IDS, PictureArt } from './pictures';

/** The key a picture sits on: the pad's paper button (PicturePad, `bg-paper`). */
const KEY = PALETTE.paper;

describe('picture-password pictures in felt (Felt slice 9)', () => {
  it('keeps the nine ids in their grid order (a child’s stored password)', () => {
    expect(PICTURE_IDS).toEqual([
      'shell',
      'fish',
      'boat',
      'sun',
      'tree',
      'crab',
      'flower',
      'kite',
      'turtle',
    ]);
  });

  it('draws every felt piece at 3:1 on the key, by its felt or by its same-hue edge', () => {
    const weak: string[] = [];
    for (const id of PICTURE_IDS) {
      const html = renderToStaticMarkup(<PictureArt id={id} />);
      for (const m of html.matchAll(/<path[^>]*paint-order="stroke"[^>]*>/g)) {
        if (m[0].includes('data-felt="scenery"')) continue;
        const tag = m[0];
        const fill = /fill="(#[0-9a-f]{6})"/i.exec(tag)?.[1];
        const edge = /stroke="(#[0-9a-f]{6})"/i.exec(tag)?.[1];
        if (!fill || !edge) continue;
        const best = Math.max(contrastRatio(fill, KEY), contrastRatio(edge, KEY));
        if (best < 3) weak.push(`${id} ${fill}/${edge} ${best.toFixed(2)}`);
      }
    }
    expect(weak).toEqual([]);
  });

  it('draws no ink outline, no gloss and no shadow oval', () => {
    for (const id of PICTURE_IDS) {
      const html = renderToStaticMarkup(<PictureArt id={id} />);
      expect(html, id).not.toMatch(/<ellipse|stroke="#fff"|#264653|#243b53/i);
    }
  });
});
