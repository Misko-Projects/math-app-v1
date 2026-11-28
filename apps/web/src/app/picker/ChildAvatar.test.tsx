import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChildAvatar } from './ChildAvatar';

const SKINS = Array.from({ length: 12 }, (_, i) => `s${String(i + 1).padStart(2, '0')}` as const);
const HAIRS = [
  'black',
  'brown',
  'dark-brown',
  'light-brown',
  'blonde',
  'red',
  'auburn',
  'gray',
  'white',
];

const draw = (skinTone: `s${string}`, hairColor: string, plain = false) =>
  renderToStaticMarkup(
    <ChildAvatar name="Ada" avatar={{ skinTone, hairColor }} index={0} plain={plain} />,
  );

describe('ChildAvatar in felt (slice 6)', () => {
  it('never runs a stitch on the skin, for every skin tone and hair colour', () => {
    for (const skin of SKINS)
      for (const hair of HAIRS) {
        const svg = draw(skin, hair);
        // Every dashed line is the ring's running stitch or the parting inside the hair.
        const dashed = svg.match(/<path[^>]*stroke-dasharray[^>]*>/g) ?? [];
        expect(dashed.length, `${skin} ${hair}`).toBe(2);
        expect(dashed.filter((d) => d.includes('data-part="parting"')).length).toBe(1);
        expect(svg).not.toContain('data-part="seam"');
        // The face: its skin piece, big bead eyes and the open felt smile.
        expect(svg).toContain('data-part="skin"');
        expect(svg.match(/data-part="eye"/g)?.length).toBe(2);
        expect(svg).toContain('data-part="mouth"');
      }
  });

  it('keeps every skin tone and hair colour its own choice', () => {
    const faces = new Set(SKINS.map((s) => draw(s, 'brown')));
    const hairs = new Set(HAIRS.map((h) => draw('s03', h)));
    expect(faces.size).toBe(SKINS.length);
    expect(hairs.size).toBe(HAIRS.length);
  });

  it('draws no grey ground shadow', () => {
    expect(draw('s03', 'brown')).not.toContain('<ellipse');
  });

  it('under 16 px is a plain disc carrying the letter, never a face', () => {
    const svg = draw('s03', 'brown', true);
    expect(svg).toContain('data-part="letter"');
    expect(svg).toContain('>A<');
    expect(svg).not.toContain('data-part="eye"');
    expect(svg).not.toContain('data-part="skin"');
  });
});
