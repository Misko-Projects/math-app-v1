// Refs #36: the place-parts picture shows a numeral beside one piece per place, names itself with
// the prompt's own words, and adds those words on screen only in text mode.
import type { PlacePart } from '@number-island/shared';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UiProvider, type UiProviderProps } from '../../preferences/UiProvider';
import { describePlaceParts, PlacePartsView } from './PlacePartsView';

const WORDS: Record<string, string> = {
  'word.hundreds-3': '3 hundreds',
  'word.tens-0': '0 tens',
  'word.tens-1': '1 ten',
  'word.tens-3': '3 tens',
  'word.ones-5': '5 ones',
  'word.ones-13': '13 ones',
  'ui.widget.and': 'and',
};
const t = (key: string) => WORDS[key] ?? key;

const regrouped: PlacePart[] = [
  { place: 'tens', count: 3 },
  { place: 'ones', count: 13 },
];
const threePlaces: PlacePart[] = [
  { place: 'hundreds', count: 3 },
  { place: 'tens', count: 0 },
  { place: 'ones', count: 5 },
];

const render = (parts: PlacePart[], textLabels: boolean) =>
  renderToStaticMarkup(
    createElement(
      UiProvider,
      // `children` is required by the props type; it is passed as the third argument instead.
      { textLabels, narrationText: (k: string) => WORDS[k] } as UiProviderProps,
      createElement(PlacePartsView, { parts }),
    ),
  );

describe('PlacePartsView', () => {
  it('names itself with the words the prompt says', () => {
    expect(describePlaceParts(t, regrouped)).toBe('3 tens and 13 ones');
    expect(describePlaceParts(t, threePlaces)).toBe('3 hundreds, 0 tens and 5 ones');
    expect(describePlaceParts(t, [{ place: 'tens', count: 1 }])).toBe('1 ten');
  });

  it('draws a numeral and one piece per part, the words only in text mode', () => {
    const k = render(regrouped, false);
    expect(k).toContain('role="img"');
    expect(k).toContain('aria-label="3 tens and 13 ones"');
    expect(k.match(/ni-place-parts__numeral/g)?.length).toBe(2);
    expect(k).toContain('>3<');
    expect(k).toContain('>13<');
    // One piece per part, never the quantity: one rod, one cube.
    expect(k.match(/ni-baseten__block--rod/g)?.length).toBe(1);
    expect(k.match(/ni-baseten__unit/g)?.length).toBe(1);
    expect(k).not.toContain('ni-place-parts__words');

    const text = render(threePlaces, true);
    expect(text.match(/ni-baseten__block--flat/g)?.length).toBe(1);
    expect(text).toContain('>3 hundreds<');
    expect(text).toContain('>0 tens<');
    expect(text).toContain('>5 ones<');
  });
});
